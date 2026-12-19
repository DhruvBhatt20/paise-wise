import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/prisma';
import { AppError } from '../middleware/error.middleware';

export const getBudgets = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const now = new Date();
    const month = Number(req.query.month) || now.getMonth() + 1;
    const year = Number(req.query.year) || now.getFullYear();

    const budgets = await prisma.budget.findMany({ where: { userId: req.userId!, month, year } });

    const startOfMonth = new Date(year, month - 1, 1);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59);

    const budgetsWithSpending = await Promise.all(budgets.map(async (b) => {
      const agg = await prisma.transaction.aggregate({
        where: { userId: req.userId!, category: b.category, type: 'EXPENSE', date: { gte: startOfMonth, lte: endOfMonth } },
        _sum: { amountUSD: true },
      });
      const spent = agg._sum.amountUSD || 0;
      return { ...b, spent: Math.round(spent * 100) / 100, remaining: Math.round((b.amount - spent) * 100) / 100, percentage: Math.round((spent / b.amount) * 100) };
    }));

    res.json(budgetsWithSpending);
  } catch (err) { next(err); }
};

export const upsertBudget = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const now = new Date();
    const { category, amount, month = now.getMonth() + 1, year = now.getFullYear() } = req.body;

    const budget = await prisma.budget.upsert({
      where: { userId_category_month_year: { userId: req.userId!, category, month: Number(month), year: Number(year) } },
      update: { amount: Number(amount) },
      create: { userId: req.userId!, category, amount: Number(amount), month: Number(month), year: Number(year) },
    });
    res.json(budget);
  } catch (err) { next(err); }
};

export const deleteBudget = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const b = await prisma.budget.findFirst({ where: { id, userId: req.userId } });
    if (!b) throw new AppError('Budget not found', 404);
    await prisma.budget.delete({ where: { id } });
    res.json({ message: 'Budget deleted' });
  } catch (err) { next(err); }
};
