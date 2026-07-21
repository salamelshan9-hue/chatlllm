import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { getUser, updateUser, listUsers } from '../controllers/user.controller';

const router = Router();

/**
 * User routes.
 */

router.use(authenticate);

// GET /api/users
router.get('/', listUsers);

// GET /api/users/:id
router.get('/:id', getUser);

// PUT /api/users/:id
router.put('/:id', updateUser);

export default router;
