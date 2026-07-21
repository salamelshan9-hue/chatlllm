import { Response } from 'express';
import { Task } from '../models/task.model';
import { User } from '../models/user.model';
import { AuthRequest } from '../middleware/auth.middleware';

// Billing amount per completed high-priority task, expressed in integer cents
// to avoid floating point drift.
const HIGH_PRIORITY_TASK_CENTS = 1999;

// Pagination defaults for the per-user analytics response.
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

interface UserAnalytics {
  email: string;
  totalTasks: number;
  revenue: number; // dollars, derived from integer cents
}

interface GlobalAnalyticsResponse {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  users: UserAnalytics[];
}

/**
 * Parse and clamp a positive integer query parameter.
 */
function parsePositiveInt(value: unknown, fallback: number, max?: number): number {
  const parsed = Number.parseInt(String(value), 10);
  if (Number.isNaN(parsed) || parsed < 1) {
    return fallback;
  }
  return max ? Math.min(parsed, max) : parsed;
}

/**
 * Convert integer cents to a dollar amount rounded to 2 decimals.
 */
function centsToDollars(cents: number): number {
  return Math.round(cents) / 100;
}

/**
 * Parse a date query param strictly as UTC.
 * Accepts YYYY-MM-DD (treated as UTC midnight) or a full ISO string.
 */
function parseUtcDate(raw: string, endOfDay = false): Date | null {
  if (!raw) {
    return null;
  }
  // Bare calendar date -> explicit UTC boundary.
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return new Date(`${raw}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`);
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Return aggregate analytics across users (admin-only, paginated).
 */
export async function getGlobalAnalytics(
  req: AuthRequest,
  res: Response
): Promise<Response> {
  try {
    // Authorization: admin-only access to org-wide metrics.
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Administrator access required' });
    }

    const page = parsePositiveInt(req.query.page, DEFAULT_PAGE);
    const limit = parsePositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);
    const skip = (page - 1) * limit;

    const total = await User.countDocuments();

    // Paginate users so we never load the entire collection into memory.
    const users = await User.find().select('_id email').skip(skip).limit(limit).lean();

    const userAnalytics: UserAnalytics[] = [];

    for (const user of users) {
      // Aggregate on the database side per user (revenue in integer cents).
      const [agg] = await Task.aggregate<{ totalTasks: number; billableTasks: number }>([
        { $match: { owner: user._id } },
        {
          $group: {
            _id: null,
            totalTasks: { $sum: 1 },
            billableTasks: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$status', 'done'] }, { $eq: ['$priority', 'high'] }] },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]);

      const totalTasks = agg?.totalTasks ?? 0;
      const billableTasks = agg?.billableTasks ?? 0;
      const revenueCents = billableTasks * HIGH_PRIORITY_TASK_CENTS;

      userAnalytics.push({
        email: user.email,
        totalTasks,
        revenue: centsToDollars(revenueCents),
      });
    }

    const payload: GlobalAnalyticsResponse = {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      users: userAnalytics,
    };

    return res.status(200).json({ success: true, data: payload });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to compute analytics',
    });
  }
}

/**
 * Return a daily task-completion report between two dates (UTC, streamed).
 */
export async function getDailyReport(
  req: AuthRequest,
  res: Response
): Promise<Response> {
  try {
    // Authorization: admin-only access to org-wide reporting.
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Administrator access required' });
    }

    const start = parseUtcDate(req.query.from as string, false);
    const end = parseUtcDate(req.query.to as string, true);

    if (!start || !end) {
      return res.status(400).json({
        success: false,
        message: 'Valid `from` and `to` dates are required (YYYY-MM-DD or ISO)',
      });
    }
    if (start > end) {
      return res.status(400).json({ success: false, message: '`from` must be before `to`' });
    }

    const byDay: Record<string, number> = {};

    // Filter in the query and stream with a cursor instead of loading all tasks.
    const cursor = Task.find({ createdAt: { $gte: start, $lte: end } })
      .select('createdAt')
      .lean()
      .cursor();

    for await (const task of cursor) {
      const created = new Date(task.createdAt);
      // Bucket by explicit UTC calendar date (YYYY-MM-DD).
      const key = created.toISOString().slice(0, 10);
      byDay[key] = (byDay[key] || 0) + 1;
    }

    return res.status(200).json({ success: true, data: byDay });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to generate report',
    });
  }
}
