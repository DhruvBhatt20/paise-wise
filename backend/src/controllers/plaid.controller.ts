import { Response, NextFunction } from 'express';
import {
  Configuration, PlaidApi, PlaidEnvironments,
  Products, CountryCode, LinkTokenCreateRequest,
} from 'plaid';
import { AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/prisma';
import { AppError } from '../middleware/error.middleware';
import { TransactionType } from '@prisma/client';

const config = new Configuration({
  basePath: PlaidEnvironments[process.env.PLAID_ENV as keyof typeof PlaidEnvironments || 'sandbox'],
  baseOptions: {
    headers: {
      'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
      'PLAID-SECRET': process.env.PLAID_SECRET,
    },
  },
});
const plaidClient = new PlaidApi(config);

const PLAID_CATEGORY_MAP: Record<string, string> = {
  'Food and Drink': 'Food & Dining',
  'Shops': 'Shopping',
  'Travel': 'Transportation',
  'Recreation': 'Entertainment',
  'Service': 'Bills & Utilities',
  'Healthcare': 'Health',
  'Transfer': 'Transfer',
};

export const createLinkToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const request: LinkTokenCreateRequest = {
      user: { client_user_id: req.userId! },
      client_name: 'FinSight AI',
      products: [Products.Transactions],
      country_codes: [CountryCode.Us],
      language: 'en',
    };
    const response = await plaidClient.linkTokenCreate(request);
    res.json({ link_token: response.data.link_token });
  } catch (err) { next(err); }
};

export const exchangePublicToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { public_token, institution } = req.body;
    const response = await plaidClient.itemPublicTokenExchange({ public_token });
    const { access_token, item_id } = response.data;

    // Get institution info
    const itemResponse = await plaidClient.itemGet({ access_token });
    const institutionId = itemResponse.data.item.institution_id;

    let institutionName = institution?.name || 'Unknown Bank';
    try {
      if (institutionId) {
        const instResponse = await plaidClient.institutionsGetById({ institution_id: institutionId, country_codes: [CountryCode.Us] });
        institutionName = instResponse.data.institution.name;
      }
    } catch { /* ignore */ }

    const plaidItem = await prisma.plaidItem.create({
      data: { userId: req.userId!, accessToken: access_token, itemId: item_id, institutionName, institutionId },
    });

    // Sync accounts
    const accountsResponse = await plaidClient.accountsGet({ access_token });
    for (const acc of accountsResponse.data.accounts) {
      await prisma.plaidAccount.upsert({
        where: { accountId: acc.account_id },
        update: { balance: acc.balances.current || 0 },
        create: {
          plaidItemId: plaidItem.id,
          accountId: acc.account_id,
          name: acc.name,
          mask: acc.mask,
          type: acc.type,
          subtype: acc.subtype || '',
          balance: acc.balances.current || 0,
        },
      });
    }

    res.json({ success: true, institutionName, itemId: plaidItem.id });
  } catch (err) { next(err); }
};

export const syncTransactions = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const items = await prisma.plaidItem.findMany({ where: { userId: req.userId }, include: { accounts: true } });
    if (!items.length) throw new AppError('No connected accounts', 400);

    let totalSynced = 0;

    for (const item of items) {
      const accountMap = new Map(item.accounts.map(a => [a.accountId, a.id]));
      const endDate = new Date().toISOString().split('T')[0];
      const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      const response = await plaidClient.transactionsGet({
        access_token: item.accessToken,
        start_date: startDate,
        end_date: endDate,
        options: { count: 500 },
      });

      for (const tx of response.data.transactions) {
        if (tx.pending) continue;
        const plaidAccountId = accountMap.get(tx.account_id);
        const category = PLAID_CATEGORY_MAP[tx.category?.[0] || ''] || 'Other';
        const isIncome = tx.amount < 0;

        await prisma.transaction.upsert({
          where: { plaidTxId: tx.transaction_id },
          update: {},
          create: {
            userId: req.userId!,
            plaidAccountId,
            plaidTxId: tx.transaction_id,
            amount: Math.abs(tx.amount),
            currency: tx.iso_currency_code || 'USD',
            amountUSD: Math.abs(tx.amount),
            category,
            merchant: tx.merchant_name || tx.name,
            description: tx.name,
            date: new Date(tx.date),
            type: isIncome ? TransactionType.INCOME : TransactionType.EXPENSE,
          },
        });
        totalSynced++;
      }
    }

    res.json({ message: `Synced ${totalSynced} transactions`, count: totalSynced });
  } catch (err) { next(err); }
};

export const getAccounts = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const items = await prisma.plaidItem.findMany({
      where: { userId: req.userId },
      include: { accounts: true },
    });
    res.json(items);
  } catch (err) { next(err); }
};

export const disconnectAccount = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { itemId } = req.params;
    const item = await prisma.plaidItem.findFirst({ where: { id: itemId, userId: req.userId } });
    if (!item) throw new AppError('Account not found', 404);

    await plaidClient.itemRemove({ access_token: item.accessToken }).catch(() => {});
    await prisma.plaidItem.delete({ where: { id: itemId } });
    res.json({ message: 'Account disconnected' });
  } catch (err) { next(err); }
};
