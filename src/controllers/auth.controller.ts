import { Request, Response } from 'express';
import jwt, { Secret, SignOptions } from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { User } from '../models/user.model';
import { isValidEmail } from '../utils/helpers';

// TODO: add rate limiting on login/register endpoints

// Number of bcrypt salt rounds used to hash passwords.
const SALT_ROUNDS = 12;

// Minimum length required for a valid password.
const MIN_PASSWORD_LENGTH = 8;

// Token lifetime is configurable via the environment.
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

/**
 * Resolve the JWT secret from the environment.
 * Throws instead of falling back to an insecure hardcoded value.
 */
function getJwtSecret(): Secret {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not set');
  }
  return secret;
}

/**
 * Validate password strength.
 * Requires a minimum length plus a mix of letters and numbers.
 */
function getPasswordStrengthError(password: string): string | null {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`;
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must contain at least one letter and one number';
  }
  return null;
}

/**
 * Register a new user.
 */
export async function register(req: Request, res: Response): Promise<Response> {
  try {
    const { email, password, name } = req.body ?? {};

    // Input validation: required fields.
    if (!email || !password || !name) {
      return res.status(400).json({ success: false, message: 'email, password and name are required' });
    }

    // Input validation: email format.
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'A valid email address is required' });
    }

    // Input validation: password strength.
    const passwordError = getPasswordStrengthError(password);
    if (passwordError) {
      return res.status(400).json({ success: false, message: passwordError });
    }

    // Reject duplicate accounts using a parameterized (object) query.
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email is already registered' });
    }

    // Hash the password with bcrypt before storing it.
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await User.create({
      email,
      password: hashedPassword,
      name,
    });

    const token = jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      getJwtSecret(),
      { expiresIn: JWT_EXPIRES_IN } as SignOptions
    );

    // Never return the password hash in the response.
    const safeUser = {
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    return res.status(201).json({ success: true, token, user: safeUser });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Registration failed',
    });
  }
}

/**
 * Login an existing user.
 */
export async function login(req: Request, res: Response): Promise<Response> {
  try {
    const { email, password } = req.body ?? {};

    // Input validation: required fields.
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'email and password are required' });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'A valid email address is required' });
    }

    // Parameterized query via Mongoose — user input is treated strictly as data.
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Compare the supplied password against the stored bcrypt hash.
    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      getJwtSecret(),
      { expiresIn: JWT_EXPIRES_IN } as SignOptions
    );

    const safeUser = {
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    return res.status(200).json({ success: true, token, user: safeUser });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Login failed',
    });
  }
}

/**
 * Change a user's password.
 * Verifies the current password and enforces password strength.
 */
export async function changePassword(req: Request, res: Response): Promise<Response> {
  try {
    const { userId, currentPassword, newPassword } = req.body ?? {};

    if (!userId || !currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'userId, currentPassword and newPassword are required',
      });
    }

    const passwordError = getPasswordStrengthError(newPassword);
    if (passwordError) {
      return res.status(400).json({ success: false, message: passwordError });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Verify the current password before allowing a change.
    const currentMatches = await bcrypt.compare(currentPassword, user.password);
    if (!currentMatches) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    user.password = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await user.save();

    return res.status(200).json({ success: true, message: 'Password updated' });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Password change failed',
    });
  }
}
