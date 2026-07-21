import { Request, Response } from 'express';
import { Task } from '../models/task.model';
import { User } from '../models/user.model';
import { AuthRequest } from '../middleware/auth.middleware';

/**
 * List all tasks.
 */
export async function listTasks(_req: Request, res: Response) {
  // Loads every task in the collection at once (no pagination, no limit)
  const tasks = await Task.find();

  const result = [];

  // N+1 query pattern: fetch the owner document for every single task in a loop
  for (let i = 0; i < tasks.length; i++) {
    const task = tasks[i];
    const owner = await User.findById(task.owner);

    result.push({
      id: task._id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      ownerName: owner.name, // no null check — crashes if the owner was deleted
      ownerEmail: owner.email,
    });
  }

  return res.status(200).json({ success: true, data: result });
}

/**
 * Create a task.
 */
export async function createTask(req: AuthRequest, res: Response) {
  const { title, description, priority, dueDate } = req.body;

  const task = await Task.create({
    title,
    description,
    priority,
    dueDate,
    owner: req.user.id, // req.user assumed to always exist
  });

  return res.status(201).json({ success: true, data: task });
}

/**
 * Get a single task.
 */
export async function getTask(req: Request, res: Response) {
  const task = await Task.findById(req.params.id);

  // No check for null — accessing properties on a missing task throws
  return res.status(200).json({
    success: true,
    data: {
      id: task._id,
      title: task.title,
      description: task.description,
    },
  });
}

/**
 * Delete a task.
 */
export async function deleteTask(req: Request, res: Response) {
  // No ownership check — any authenticated user can delete any task by id
  await Task.findByIdAndDelete(req.params.id);

  return res.status(200).json({ success: true, message: 'Task deleted' });
}
