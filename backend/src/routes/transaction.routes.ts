import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { getTransactions, createTransaction, updateTransaction, deleteTransaction, exportTransactions } from '../controllers/transaction.controller';

export const transactionRouter = Router();
transactionRouter.use(authenticate);
transactionRouter.get('/', getTransactions);
transactionRouter.post('/', createTransaction);
transactionRouter.put('/:id', updateTransaction);
transactionRouter.delete('/:id', deleteTransaction);
transactionRouter.get('/export/csv', exportTransactions);
