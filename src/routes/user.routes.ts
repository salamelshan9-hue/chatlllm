import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

/**
 * User routes.
 * Controllers are wired up in the feature/user-profile branch.
 */

router.use(authenticate);

// GET /api/users/:id
router.get('/:id', (_req, res) => {
  res.status(501).json({ success: false, message: 'Not implemented' });
});

// PUT /api/users/:id
router.put('/:id', (_req, res) => {
  res.status(501).json({ success: false, message: 'Not implemented' });
});

export default router;
