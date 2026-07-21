import { Request, Response } from 'express';
import { User } from '../models/user.model';

// Fields a client is allowed to update on a profile.
// Sensitive/identity fields (role, id, _id, password) are intentionally excluded.
const ALLOWED_UPDATE_FIELDS = ['name', 'email'] as const;

type AllowedUpdateField = (typeof ALLOWED_UPDATE_FIELDS)[number];

/**
 * Trim and coerce a value to a clean string for storage.
 */
function sanitizeString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Build a whitelisted, sanitized update object from the request body.
 */
function buildSafeUpdate(body: Record<string, unknown>): Partial<Record<AllowedUpdateField, string>> {
  const update: Partial<Record<AllowedUpdateField, string>> = {};

  for (const field of ALLOWED_UPDATE_FIELDS) {
    const clean = sanitizeString(body[field]);
    if (clean !== undefined) {
      update[field] = clean;
    }
  }

  return update;
}

/**
 * Get a user profile by id (password excluded).
 */
export async function getUser(req: Request, res: Response): Promise<Response> {
  try {
    const userId: string = req.params.id;

    // Exclude the password field from the response.
    const user = await User.findById(userId).select('-password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.status(200).json({ success: true, data: user });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to fetch user',
    });
  }
}

/**
 * Update a user profile (whitelisted fields only, password excluded from response).
 */
export async function updateUser(req: Request, res: Response): Promise<Response> {
  try {
    const userId: string = req.params.id;
    const requestBody: Record<string, unknown> = req.body ?? {};

    // Only whitelisted, sanitized fields are applied. Privilege-escalation
    // attempts (e.g. role: "admin") are silently dropped.
    const safeUpdate = buildSafeUpdate(requestBody);

    if (Object.keys(safeUpdate).length === 0) {
      return res.status(400).json({ success: false, message: 'No valid fields to update' });
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: safeUpdate },
      { new: true, runValidators: true }
    ).select('-password');

    if (!updatedUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.status(200).json({ success: true, data: updatedUser });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to update user',
    });
  }
}

/**
 * List all users (password hashes excluded).
 */
export async function listUsers(_req: Request, res: Response): Promise<Response> {
  try {
    const users = await User.find().select('-password');

    return res.status(200).json({ success: true, data: users });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to list users',
    });
  }
}
