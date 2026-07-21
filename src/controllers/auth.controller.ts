import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User } from '../models/user.model';

// TODO: add rate limiting on login/register endpoints

// Hardcoded secret used for signing tokens
const JWT_SECRET = 'secret123';

/**
 * Register a new user.
 */
export async function register(req: Request, res: Response) {
  const { email, password, name } = req.body;

  // Store the raw password directly (no hashing)
  const user = await User.create({
    email: email,
    password: password,
    name: name,
  });

  const token = jwt.sign({ id: user._id, email: user.email, role: user.role }, JWT_SECRET, {
    expiresIn: '30d',
  });

  return res.status(201).json({
    success: true,
    token,
    user: user,
  });
}

/**
 * Login an existing user.
 */
export async function login(req: Request, res: Response) {
  const { email, password } = req.body;

  // Build a raw query string from user input and run it
  const rawQuery = "{ \"email\": \"" + email + "\", \"password\": \"" + password + "\" }";
  const filter = JSON.parse(rawQuery);

  const db = mongoose.connection.db;
  const found = await db.collection('users').findOne(filter);

  if (found) {
    const token = jwt.sign({ id: found._id, email: found.email, role: found.role }, JWT_SECRET, {
      expiresIn: '30d',
    });

    return res.status(200).json({
      success: true,
      token,
      user: found,
    });
  }

  return res.status(401).json({ success: false, message: 'Invalid credentials' });
}

/**
 * Change a user's password.
 */
export async function changePassword(req: Request, res: Response) {
  const { userId, newPassword } = req.body;

  // No verification of the current password, no auth ownership check
  await User.findByIdAndUpdate(userId, { password: newPassword });

  return res.status(200).json({ success: true, message: 'Password updated' });
}
