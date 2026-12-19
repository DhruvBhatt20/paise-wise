import { Transaction } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AlertType } from '@prisma/client';

export const detectAnomalies = async (userId: string, transaction: Transaction) => {
  if (transaction.type !== 'EXPENSE') return;

  // Get last 3 months of transactions in same category
  const threeMonthsAgo = new Date();
  threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

  const historicalTx = await prisma.transaction.findMany({
    where: {
      userId,
      category: transaction.category,
      type: 'EXPENSE',
      date: { gte: threeMonthsAgo },
      id: { not: transaction.id },
    },
  });

  if (historicalTx.length < 3) return; // Not enough data

  const amounts = historicalTx.map(t => t.amountUSD);
  const avg = amounts.reduce((s, a) => s + a, 0) / amounts.length;
  const variance = amounts.reduce((s, a) => s + Math.pow(a - avg, 2), 0) / amounts.length;
  const stdDev = Math.sqrt(variance);

  const isAnomaly = transaction.amountUSD > avg + 2 * stdDev || transaction.amountUSD > avg * 3;

  if (isAnomaly) {
    const reason = `This ${transaction.category} transaction ($${transaction.amountUSD.toFixed(2)}) is ${((transaction.amountUSD / avg) * 100 - 100).toFixed(0)}% higher than your average of $${avg.toFixed(2)}`;

    await prisma.transaction.update({ where: { id: transaction.id }, data: { isAnomaly: true, anomalyReason: reason } });
    await prisma.alert.create({
      data: {
        userId,
        type: AlertType.ANOMALY_DETECTED,
        message: `Unusual transaction detected: ${reason}`,
        data: { transactionId: transaction.id, amount: transaction.amountUSD, category: transaction.category, avg },
      },
    });
  }

  // Large transaction alert (> $1000)
  if (transaction.amountUSD > 1000) {
    await prisma.alert.create({
      data: {
        userId,
        type: AlertType.LARGE_TRANSACTION,
        message: `Large transaction of $${transaction.amountUSD.toFixed(2)} in ${transaction.category}`,
        data: { transactionId: transaction.id, amount: transaction.amountUSD },
      },
    });
  }
};
