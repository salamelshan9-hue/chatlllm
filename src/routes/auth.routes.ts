import { Router } from 'express';

const router = Router();

/**
 * Authentication routes.
 * Controllers are wired up in the feature/user-authentication branch.
 */

// POST /api/auth/register
router.post('/register', (_req, res) => {
  res.status(501).json({ success: false, message: 'Not implemented' });
});

// POST /api/auth/login
router.post('/login', (_req, res) => {
  res.status(501).json({ success: false, message: 'Not implemented' });
});

export default router;
