import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/prisma';
import { cacheDelPattern } from '../config/redis';
import { detectAnomalies } from '../services/anomaly.service';
import { checkBudgetAlerts } from '../services/alert.service';
import { AppError } from '../middleware/error.middleware';
import { TransactionType } from '@prisma/client';

export const getTransactions = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { page = 1, limit = 20, category, type, startDate, endDate, search } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where: Record<string, unknown> = { userId: req.userId };
    if (category) where.category = category;
    if (type) where.type = type;
    if (search) where.description = { contains: search as string, mode: 'insensitive' };
    if (startDate || endDate) {
      where.date = {
        ...(startDate && { gte: new Date(startDate as string) }),
        ...(endDate && { lte: new Date(endDate as string) }),
      };
    }

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        orderBy: { date: 'desc' },
        skip,
        take: Number(limit),
      }),
      prisma.transaction.count({ where }),
    ]);

    res.json({ transactions, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) { next(err); }
};

export const createTransaction = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { amount, currency = 'USD', category, subcategory, merchant, description, date, type, tags } = req.body;

    const transaction = await prisma.transaction.create({
      data: {
        userId: req.userId!,
        amount: Number(amount),
        currency,
        amountUSD: Number(amount),
        category,
        subcategory,
        merchant,
        description,
        date: new Date(date),
        type: type as TransactionType,
        tags: tags || [],
      },
    });

    // Run anomaly detection and budget alerts in background
    detectAnomalies(req.userId!, transaction).catch(console.error);
    if (type === 'EXPENSE') checkBudgetAlerts(req.userId!, category, Number(amount)).catch(console.error);
    await cacheDelPattern(`analytics:${req.userId}:*`);

    res.status(201).json(transaction);
  } catch (err) { next(err); }
};

export const updateTransaction = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const tx = await prisma.transaction.findFirst({ where: { id, userId: req.userId } });
    if (!tx) throw new AppError('Transaction not found', 404);

    const updated = await prisma.transaction.update({
      where: { id },
      data: req.body,
    });
    await cacheDelPattern(`analytics:${req.userId}:*`);
    res.json(updated);
  } catch (err) { next(err); }
};

export const deleteTransaction = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const tx = await prisma.transaction.findFirst({ where: { id, userId: req.userId } });
    if (!tx) throw new AppError('Transaction not found', 404);

    await prisma.transaction.delete({ where: { id } });
    await cacheDelPattern(`analytics:${req.userId}:*`);
    res.json({ message: 'Transaction deleted' });
  } catch (err) { next(err); }
};

export const exportTransactions = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const transactions = await prisma.transaction.findMany({
      where: { userId: req.userId },
      orderBy: { date: 'desc' },
    });

    const csv = [
      'Date,Description,Category,Merchant,Amount,Currency,Type',
      ...transactions.map(t =>
        `${t.date.toISOString().split('T')[0]},"${t.description}",${t.category},"${t.merchant || ''}",${t.amount},${t.currency},${t.type}`
      ),
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=transactions.csv');
    res.send(csv);
  } catch (err) { next(err); }
};
