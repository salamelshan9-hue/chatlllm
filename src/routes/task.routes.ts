import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { listTasks, createTask, getTask, deleteTask } from '../controllers/task.controller';

const router = Router();

/**
 * Task routes.
 */

router.use(authenticate);

// GET /api/tasks
router.get('/', listTasks);

// POST /api/tasks
router.post('/', createTask);

// GET /api/tasks/:id
router.get('/:id', getTask);

// DELETE /api/tasks/:id
router.delete('/:id', deleteTask);

export default router;
