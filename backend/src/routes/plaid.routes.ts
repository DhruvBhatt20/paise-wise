import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { createLinkToken, exchangePublicToken, syncTransactions, getAccounts, disconnectAccount } from '../controllers/plaid.controller';

export const plaidRouter = Router();
plaidRouter.use(authenticate);
plaidRouter.post('/link-token', createLinkToken);
plaidRouter.post('/exchange-token', exchangePublicToken);
plaidRouter.post('/sync', syncTransactions);
plaidRouter.get('/accounts', getAccounts);
plaidRouter.delete('/accounts/:itemId', disconnectAccount);
