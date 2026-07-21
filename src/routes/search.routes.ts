import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { searchTasks, suggest } from '../controllers/search.controller';

const router = Router();

router.use(authenticate);

// GET /api/search?q=...
router.get('/', searchTasks);

// GET /api/search/suggest?prefix=...
router.get('/suggest', suggest);

export default router;
