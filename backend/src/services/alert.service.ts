import { prisma } from '../config/prisma';
import { AlertType } from '@prisma/client';

export const checkBudgetAlerts = async (userId: string, category: string) => {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const budget = await prisma.budget.findUnique({
    where: { userId_category_month_year: { userId, category, month, year } },
  });
  if (!budget) return;

  const startOfMonth = new Date(year, month - 1, 1);
  const endOfMonth = new Date(year, month, 0, 23, 59, 59);

  const agg = await prisma.transaction.aggregate({
    where: { userId, category, type: 'EXPENSE', date: { gte: startOfMonth, lte: endOfMonth } },
    _sum: { amountUSD: true },
  });

  const totalSpent = (agg._sum.amountUSD || 0);
  const percentage = (totalSpent / budget.amount) * 100;

  if (percentage >= 100) {
    // Alert only once per category per month
    const recentExceeded = await prisma.alert.findFirst({
      where: {
        userId,
        type: AlertType.BUDGET_EXCEEDED,
        createdAt: { gte: startOfMonth },
        data: { path: ['category'], equals: category },
      },
    });
    if (!recentExceeded) {
      await prisma.alert.create({
        data: {
          userId,
          type: AlertType.BUDGET_EXCEEDED,
          message: `Budget exceeded for ${category}! Spent $${totalSpent.toFixed(2)} of $${budget.amount} budget (${percentage.toFixed(0)}%)`,
          data: { category, spent: totalSpent, budget: budget.amount, percentage },
        },
      });
    }
  } else if (percentage >= 80) {
    // Avoid duplicate warning alerts
    const recentWarning = await prisma.alert.findFirst({
      where: {
        userId,
        type: AlertType.BUDGET_WARNING,
        createdAt: { gte: startOfMonth },
        data: { path: ['category'], equals: category },
      },
    });
    if (!recentWarning) {
      await prisma.alert.create({
        data: {
          userId,
          type: AlertType.BUDGET_WARNING,
          message: `Warning: You've used ${percentage.toFixed(0)}% of your ${category} budget ($${totalSpent.toFixed(2)} of $${budget.amount})`,
          data: { category, spent: totalSpent, budget: budget.amount, percentage },
        },
      });
    }
  }
};
