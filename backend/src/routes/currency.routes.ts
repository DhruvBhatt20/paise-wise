import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { getRates, convert } from '../controllers/currency.controller';

export const currencyRouter = Router();
currencyRouter.use(authenticate);
currencyRouter.get('/rates', getRates);
currencyRouter.get('/convert', convert);
