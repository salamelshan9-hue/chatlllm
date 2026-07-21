import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

/**
 * Task routes.
 * Controllers are wired up in the feature/task-crud branch.
 */

router.use(authenticate);

// GET /api/tasks
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'Not implemented' });
});

// POST /api/tasks
router.post('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'Not implemented' });
});

// DELETE /api/tasks/:id
router.delete('/:id', (_req, res) => {
  res.status(501).json({ success: false, message: 'Not implemented' });
});

export default router;
