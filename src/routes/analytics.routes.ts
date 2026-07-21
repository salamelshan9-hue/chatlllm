import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { getGlobalAnalytics, getDailyReport } from '../controllers/analytics.controller';

const router = Router();

router.use(authenticate);

// GET /api/analytics
router.get('/', getGlobalAnalytics);

// GET /api/analytics/daily?from=...&to=...
router.get('/daily', getDailyReport);

export default router;
