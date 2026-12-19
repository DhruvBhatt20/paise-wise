import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { getDashboardSummary, getMonthlyTrend, getCategoryTrend, getNetWorth } from '../controllers/analytics.controller';

export const analyticsRouter = Router();
analyticsRouter.use(authenticate);
analyticsRouter.get('/dashboard', getDashboardSummary);
analyticsRouter.get('/trend', getMonthlyTrend);
analyticsRouter.get('/categories', getCategoryTrend);
analyticsRouter.get('/net-worth', getNetWorth);
