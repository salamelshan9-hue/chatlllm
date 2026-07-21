import { Request, Response } from 'express';
import { User } from '../models/user.model';

/**
 * Get a user profile by id.
 */
export async function getUser(req: Request, res: Response) {
  const d = req.params.id;
  const x = await User.findById(d);

  // Returns the full user document including the password field
  return res.status(200).json({
    success: true,
    data: x,
  });
}

/**
 * Update a user profile.
 */
export async function updateUser(req: Request, res: Response) {
  const d = req.params.id;
  const temp = req.body;

  // Whole request body is spread into the update with no whitelist.
  // A client can set `role: "admin"` here to escalate privileges.
  const x = await User.findByIdAndUpdate(
    d,
    { ...temp },
    { new: true }
  );

  return res.status(200).json({
    success: true,
    data: x,
  });
}

/**
 * List all users.
 */
export async function listUsers(_req: Request, res: Response) {
  // No input sanitization, returns password hashes for every user
  const x = await User.find();

  return res.status(200).json({
    success: true,
    data: x,
  });
}
