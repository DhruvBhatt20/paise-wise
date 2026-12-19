import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/prisma';
import { cacheGet, cacheSet } from '../config/redis';

export const getDashboardSummary = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const cacheKey = `analytics:${req.userId}:dashboard`;
    const cached = await cacheGet(cacheKey);
    if (cached) { res.json(cached); return; }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    const [currentMonthTx, lastMonthTx, totalTx, anomalies] = await Promise.all([
      prisma.transaction.findMany({ where: { userId: req.userId!, date: { gte: startOfMonth } } }),
      prisma.transaction.findMany({ where: { userId: req.userId!, date: { gte: startOfLastMonth, lte: endOfLastMonth } } }),
      prisma.transaction.findMany({ where: { userId: req.userId! }, orderBy: { date: 'desc' }, take: 5 }),
      prisma.transaction.findMany({ where: { userId: req.userId!, isAnomaly: true }, orderBy: { date: 'desc' }, take: 3 }),
    ]);

    const calcSummary = (txs: typeof currentMonthTx) => ({
      income: txs.filter(t => t.type === 'INCOME').reduce((s, t) => s + t.amountUSD, 0),
      expenses: txs.filter(t => t.type === 'EXPENSE').reduce((s, t) => s + t.amountUSD, 0),
    });

    const current = calcSummary(currentMonthTx);
    const last = calcSummary(lastMonthTx);

    // Category breakdown this month
    const categoryBreakdown: Record<string, number> = {};
    currentMonthTx.filter(t => t.type === 'EXPENSE').forEach(t => {
      categoryBreakdown[t.category] = (categoryBreakdown[t.category] || 0) + t.amountUSD;
    });

    const result = {
      currentMonth: { ...current, savings: current.income - current.expenses },
      lastMonth: { ...last, savings: last.income - last.expenses },
      changePercent: {
        expenses: last.expenses > 0 ? ((current.expenses - last.expenses) / last.expenses) * 100 : 0,
        income: last.income > 0 ? ((current.income - last.income) / last.income) * 100 : 0,
      },
      categoryBreakdown,
      recentTransactions: totalTx,
      anomalies,
    };

    await cacheSet(cacheKey, result, 300);
    res.json(result);
  } catch (err) { next(err); }
};

export const getMonthlyTrend = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const cacheKey = `analytics:${req.userId}:trend`;
    const cached = await cacheGet(cacheKey);
    if (cached) { res.json(cached); return; }

    const months = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
      const txs = await prisma.transaction.findMany({
        where: { userId: req.userId!, date: { gte: start, lte: end } },
      });
      const income = txs.filter(t => t.type === 'INCOME').reduce((s, t) => s + t.amountUSD, 0);
      const expenses = txs.filter(t => t.type === 'EXPENSE').reduce((s, t) => s + t.amountUSD, 0);
      months.push({
        month: start.toLocaleString('default', { month: 'short', year: '2-digit' }),
        income: Math.round(income * 100) / 100,
        expenses: Math.round(expenses * 100) / 100,
        savings: Math.round((income - expenses) * 100) / 100,
      });
    }

    await cacheSet(cacheKey, months, 300);
    res.json(months);
  } catch (err) { next(err); }
};

export const getCategoryTrend = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { months = 6 } = req.query;
    const start = new Date();
    start.setMonth(start.getMonth() - Number(months));

    const transactions = await prisma.transaction.findMany({
      where: { userId: req.userId!, type: 'EXPENSE', date: { gte: start } },
    });

    const byCategory: Record<string, number> = {};
    transactions.forEach(t => {
      byCategory[t.category] = (byCategory[t.category] || 0) + t.amountUSD;
    });

    const result = Object.entries(byCategory)
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value);

    res.json(result);
  } catch (err) { next(err); }
};

export const getNetWorth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { monthlyIncome: true },
    });

    const totalIncome = await prisma.transaction.aggregate({
      where: { userId: req.userId!, type: 'INCOME' },
      _sum: { amountUSD: true },
    });
    const totalExpense = await prisma.transaction.aggregate({
      where: { userId: req.userId!, type: 'EXPENSE' },
      _sum: { amountUSD: true },
    });

    const income = totalIncome._sum.amountUSD || 0;
    const expenses = totalExpense._sum.amountUSD || 0;

    res.json({
      totalIncome: Math.round(income * 100) / 100,
      totalExpenses: Math.round(expenses * 100) / 100,
      netSavings: Math.round((income - expenses) * 100) / 100,
      monthlyIncome: user?.monthlyIncome || 0,
    });
  } catch (err) { next(err); }
};
