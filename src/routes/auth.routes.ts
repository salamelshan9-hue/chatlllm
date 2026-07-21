import { Router } from 'express';
import { register, login, changePassword } from '../controllers/auth.controller';

const router = Router();

/**
 * Authentication routes.
 */

// POST /api/auth/register
router.post('/register', register);

// POST /api/auth/login
router.post('/login', login);

// POST /api/auth/change-password
router.post('/change-password', changePassword);

export default router;
