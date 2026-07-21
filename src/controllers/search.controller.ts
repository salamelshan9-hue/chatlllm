import { Request, Response } from 'express';
import { promises as fs } from 'fs';
import path from 'path';
import { Task } from '../models/task.model';

// Maximum allowed length of a search query to prevent resource exhaustion.
const MAX_QUERY_LENGTH = 200;

// Simple in-memory cache TTL for the search config (milliseconds).
const CONFIG_CACHE_TTL_MS = 60_000;
const RESULT_CACHE_TTL_MS = 30_000;

const configPath = path.join(__dirname, '..', '..', 'search.config.json');

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

let configCache: CacheEntry<Record<string, unknown>> | null = null;
const resultCache = new Map<string, CacheEntry<unknown[]>>();

/**
 * Escape special regex characters so user input is treated literally.
 */
function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Validate and normalize a raw query string.
 */
function normalizeQuery(raw: unknown): { value: string } | { error: string } {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return { error: 'A non-empty query is required' };
  }
  const trimmed = raw.trim();
  if (trimmed.length > MAX_QUERY_LENGTH) {
    return { error: `Query must be at most ${MAX_QUERY_LENGTH} characters` };
  }
  return { value: trimmed };
}

/**
 * Load the search config asynchronously, using a short-lived in-memory cache.
 */
async function loadConfig(): Promise<Record<string, unknown>> {
  const now = Date.now();
  if (configCache && configCache.expiresAt > now) {
    return configCache.value;
  }

  let config: Record<string, unknown> = {};
  try {
    const raw = await fs.readFile(configPath, 'utf-8');
    config = JSON.parse(raw);
  } catch {
    // Missing or invalid config falls back to an empty object.
    config = {};
  }

  configCache = { value: config, expiresAt: now + CONFIG_CACHE_TTL_MS };
  return config;
}

/**
 * Sanitize a task document into a safe, whitelisted result shape.
 */
function sanitizeTask(task: { _id: unknown; title: string; status: string; priority: string }): Record<string, unknown> {
  return {
    id: task._id,
    title: task.title,
    status: task.status,
    priority: task.priority,
  };
}

/**
 * Read a cached value if it is still fresh.
 */
function getCached<T>(cache: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = cache.get(key);
  if (entry && entry.expiresAt > Date.now()) {
    return entry.value;
  }
  if (entry) {
    cache.delete(key);
  }
  return null;
}

/**
 * Search tasks by a free-text query.
 */
export async function searchTasks(req: Request, res: Response): Promise<Response> {
  try {
    const normalized = normalizeQuery(req.query.q);
    if ('error' in normalized) {
      return res.status(400).json({ success: false, message: normalized.error });
    }

    const config = await loadConfig();

    // Serve from cache when available.
    const cacheKey = `search:${normalized.value.toLowerCase()}`;
    const cached = getCached(resultCache, cacheKey);
    if (cached) {
      return res.status(200).json({ success: true, config, data: cached, cached: true });
    }

    // Escaped, case-insensitive regex — safe from injection.
    const pattern = new RegExp(escapeRegex(normalized.value), 'i');
    const tasks = await Task.find({ title: { $regex: pattern } }).lean();

    const data = tasks.map(sanitizeTask);
    resultCache.set(cacheKey, { value: data, expiresAt: Date.now() + RESULT_CACHE_TTL_MS });

    return res.status(200).json({ success: true, config, data });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Search failed',
    });
  }
}

/**
 * Suggest search terms based on a prefix.
 */
export async function suggest(req: Request, res: Response): Promise<Response> {
  try {
    const normalized = normalizeQuery(req.query.prefix);
    if ('error' in normalized) {
      return res.status(400).json({ success: false, message: normalized.error });
    }

    const cacheKey = `suggest:${normalized.value.toLowerCase()}`;
    const cached = getCached(resultCache, cacheKey);
    if (cached) {
      return res.status(200).json({ success: true, data: cached, cached: true });
    }

    // Anchored, escaped regex on the user-controlled prefix.
    const regex = new RegExp('^' + escapeRegex(normalized.value), 'i');
    const tasks = await Task.find({ title: { $regex: regex } }).lean();

    const suggestions = tasks.map((t) => t.title);
    resultCache.set(cacheKey, { value: suggestions, expiresAt: Date.now() + RESULT_CACHE_TTL_MS });

    return res.status(200).json({ success: true, data: suggestions });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Suggestion failed',
    });
  }
}
