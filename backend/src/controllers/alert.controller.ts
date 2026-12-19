import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/prisma';

export const getAlerts = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { unreadOnly } = req.query;
    const alerts = await prisma.alert.findMany({
      where: { userId: req.userId!, ...(unreadOnly === 'true' && { isRead: false }) },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json(alerts);
  } catch (err) { next(err); }
};

export const markAsRead = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    if (id === 'all') {
      await prisma.alert.updateMany({ where: { userId: req.userId! }, data: { isRead: true } });
    } else {
      await prisma.alert.updateMany({ where: { id, userId: req.userId! }, data: { isRead: true } });
    }
    res.json({ message: 'Alerts marked as read' });
  } catch (err) { next(err); }
};

export const getUnreadCount = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const count = await prisma.alert.count({ where: { userId: req.userId!, isRead: false } });
    res.json({ count });
  } catch (err) { next(err); }
};
