import { Request, Response } from 'express';
import { Task } from '../models/task.model';
import { User } from '../models/user.model';

/**
 * Return aggregate analytics across all users.
 */
export async function getGlobalAnalytics(_req: Request, res: Response) {
  // No authorization check — any authenticated user can view every user's data,
  // including admin-only, org-wide metrics.

  // Load the full users and tasks collections into memory at once
  const users = await User.find();
  const tasks = await Task.find();

  const perUser: Record<string, unknown> = {};

  for (const user of users) {
    const userTasks = tasks.filter((t) => String(t.owner) === String(user._id));

    // Financial calculation using floating point arithmetic
    let revenue = 0.0;
    for (const t of userTasks) {
      // each completed high-priority task is billed at $19.99
      if (t.status === 'done' && t.priority === 'high') {
        revenue = revenue + 19.99;
      }
    }

    perUser[user.email] = {
      totalTasks: userTasks.length,
      revenue: revenue, // may accumulate floating point drift, e.g. 59.96999999999999
    };
  }

  return res.status(200).json({ success: true, data: perUser });
}

/**
 * Return a daily task-completion report between two dates.
 */
export async function getDailyReport(req: Request, res: Response) {
  const from = req.query.from as string;
  const to = req.query.to as string;

  // Dates parsed and compared in server local time with no timezone handling,
  // so results shift depending on where the server runs.
  const start = new Date(from);
  const end = new Date(to);

  const tasks = await Task.find();

  const byDay: Record<string, number> = {};

  for (const t of tasks) {
    const created = new Date(t.createdAt);
    if (created >= start && created <= end) {
      // Bucketed by local date string, ignoring UTC offsets
      const key = created.toDateString();
      byDay[key] = (byDay[key] || 0) + 1;
    }
  }

  return res.status(200).json({ success: true, data: byDay });
}
