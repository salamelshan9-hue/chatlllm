import { Request, Response } from 'express';
import { Task, TaskPriority } from '../models/task.model';
import { AuthRequest } from '../middleware/auth.middleware';

// Pagination defaults and bounds.
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const VALID_PRIORITIES: TaskPriority[] = ['low', 'medium', 'high'];

/**
 * Parse and clamp a pagination query parameter.
 */
function parsePositiveInt(value: unknown, fallback: number, max?: number): number {
  const parsed = Number.parseInt(String(value), 10);
  if (Number.isNaN(parsed) || parsed < 1) {
    return fallback;
  }
  return max ? Math.min(parsed, max) : parsed;
}

/**
 * List tasks with pagination.
 * Uses populate() to fetch owners in a single query (no N+1).
 */
export async function listTasks(req: Request, res: Response): Promise<Response> {
  try {
    const page = parsePositiveInt(req.query.page, DEFAULT_PAGE);
    const limit = parsePositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);
    const skip = (page - 1) * limit;

    // Single query with owner populated — avoids the N+1 pattern.
    const [tasks, total] = await Promise.all([
      Task.find()
        .populate('owner', 'name email')
        .skip(skip)
        .limit(limit)
        .lean(),
      Task.countDocuments(),
    ]);

    const result = tasks.map((task) => {
      // Null check: owner may have been deleted.
      const owner = task.owner as unknown as { name?: string; email?: string } | null;
      return {
        id: task._id,
        title: task.title,
        status: task.status,
        priority: task.priority,
        ownerName: owner?.name ?? null,
        ownerEmail: owner?.email ?? null,
      };
    });

    return res.status(200).json({
      success: true,
      data: result,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to list tasks',
    });
  }
}

/**
 * Create a task.
 */
export async function createTask(req: AuthRequest, res: Response): Promise<Response> {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const { title, description, priority, dueDate } = req.body ?? {};

    // Input validation.
    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'title is required' });
    }
    if (priority && !VALID_PRIORITIES.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: `priority must be one of: ${VALID_PRIORITIES.join(', ')}`,
      });
    }
    if (dueDate && Number.isNaN(new Date(dueDate).getTime())) {
      return res.status(400).json({ success: false, message: 'dueDate must be a valid date' });
    }

    const task = await Task.create({
      title: title.trim(),
      description,
      priority,
      dueDate,
      owner: req.user.id,
    });

    return res.status(201).json({ success: true, data: task });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to create task',
    });
  }
}

/**
 * Get a single task.
 */
export async function getTask(req: Request, res: Response): Promise<Response> {
  try {
    const task = await Task.findById(req.params.id);

    // Null check for a missing task.
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    return res.status(200).json({
      success: true,
      data: {
        id: task._id,
        title: task.title,
        description: task.description,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to fetch task',
    });
  }
}

/**
 * Delete a task (owner-only).
 */
export async function deleteTask(req: AuthRequest, res: Response): Promise<Response> {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    // Ownership check: only the owner may delete the task.
    if (String(task.owner) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: 'You do not have permission to delete this task' });
    }

    await task.deleteOne();

    return res.status(200).json({ success: true, message: 'Task deleted' });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to delete task',
    });
  }
}
