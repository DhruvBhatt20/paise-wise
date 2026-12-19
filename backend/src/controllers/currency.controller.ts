import { Request, Response, NextFunction } from 'express';
import { cacheGet, cacheSet } from '../config/redis';
import { AppError } from '../middleware/error.middleware';

const EXCHANGE_API_BASE = 'https://v6.exchangerate-api.com/v6';

export const getRates = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const base = (req.query.base as string || 'USD').toUpperCase();
    const cacheKey = `currency:rates:${base}`;
    const cached = await cacheGet(cacheKey);
    if (cached) { res.json(cached); return; }

    const apiKey = process.env.EXCHANGE_RATE_API_KEY;
    if (!apiKey) throw new AppError('Exchange rate API not configured', 500);

    const response = await fetch(`${EXCHANGE_API_BASE}/${apiKey}/latest/${base}`);
    const data = await response.json() as { result: string; conversion_rates: Record<string, number>; time_last_update_utc?: string };

    if (data.result !== 'success') throw new AppError('Failed to fetch exchange rates', 500);

    const result = { base, rates: data.conversion_rates, lastUpdated: data.time_last_update_utc };
    await cacheSet(cacheKey, result, 3600); // Cache 1 hour
    res.json(result);
  } catch (err) { next(err); }
};

export const convert = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { from, to, amount } = req.query;
    if (!from || !to || !amount) throw new AppError('from, to, and amount are required', 400);

    const cacheKey = `currency:rates:${from}`;
    let rates = await cacheGet<{ rates: Record<string, number> }>(cacheKey);

    if (!rates) {
      const apiKey = process.env.EXCHANGE_RATE_API_KEY;
      const response = await fetch(`${EXCHANGE_API_BASE}/${apiKey}/latest/${from}`);
      const data = await response.json() as { result: string; conversion_rates: Record<string, number> };
      rates = { rates: data.conversion_rates };
      await cacheSet(cacheKey, rates, 3600);
    }

    const rate = rates.rates[(to as string).toUpperCase()];
    if (!rate) throw new AppError(`Currency ${to} not found`, 404);

    const converted = Number(amount) * rate;
    res.json({ from, to, amount: Number(amount), converted: Math.round(converted * 100) / 100, rate });
  } catch (err) { next(err); }
};
