import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { getBudgets, upsertBudget, deleteBudget } from '../controllers/budget.controller';

export const budgetRouter = Router();
budgetRouter.use(authenticate);
budgetRouter.get('/', getBudgets);
budgetRouter.post('/', upsertBudget);
budgetRouter.delete('/:id', deleteBudget);
