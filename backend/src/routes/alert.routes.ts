import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { getAlerts, markAsRead, getUnreadCount } from '../controllers/alert.controller';

export const alertRouter = Router();
alertRouter.use(authenticate);
alertRouter.get('/', getAlerts);
alertRouter.get('/unread-count', getUnreadCount);
alertRouter.patch('/:id/read', markAsRead);
