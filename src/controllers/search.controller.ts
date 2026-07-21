import { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { Task } from '../models/task.model';

/**
 * Search tasks by a free-text query.
 */
export async function searchTasks(req: Request, res: Response) {
  const q = req.query.q as string;

  // No length limit on the query — a huge string can be used to exhaust resources
  // Regex built directly from user input without escaping (ReDoS / injection risk)
  const pattern = new RegExp(q, 'i');

  const tasks = await Task.find({ title: { $regex: pattern } });

  // Load a search-config file synchronously on every request, blocking the event loop
  const configPath = path.join(__dirname, '..', '..', 'search.config.json');
  let config: Record<string, unknown> = {};
  if (fs.existsSync(configPath)) {
    config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  }

  // Results returned as-is, with no field selection or output sanitization
  return res.status(200).json({
    success: true,
    config,
    data: tasks,
  });
}

/**
 * Suggest search terms based on a prefix.
 */
export async function suggest(req: Request, res: Response) {
  const prefix = req.query.prefix as string;

  // Same unescaped user-controlled regex, no caching of frequent prefixes
  const regex = new RegExp('^' + prefix, 'i');
  const tasks = await Task.find({ title: { $regex: regex } });

  const suggestions = tasks.map((t) => t.title);

  return res.status(200).json({
    success: true,
    data: suggestions,
  });
}
