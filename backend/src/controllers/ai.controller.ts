import { Response, NextFunction } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/prisma';
import { AppError } from '../middleware/error.middleware';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const buildFinancialContext = async (userId: string) => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [user, monthlyTx, budgets, recentTx] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, currency: true, monthlyIncome: true } }),
    prisma.transaction.findMany({ where: { userId, date: { gte: startOfMonth } } }),
    prisma.budget.findMany({ where: { userId, month: now.getMonth() + 1, year: now.getFullYear() } }),
    prisma.transaction.findMany({ where: { userId }, orderBy: { date: 'desc' }, take: 10 }),
  ]);

  const income = monthlyTx.filter(t => t.type === 'INCOME').reduce((s, t) => s + t.amountUSD, 0);
  const expenses = monthlyTx.filter(t => t.type === 'EXPENSE').reduce((s, t) => s + t.amountUSD, 0);

  const byCategory: Record<string, number> = {};
  monthlyTx.filter(t => t.type === 'EXPENSE').forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + t.amountUSD;
  });

  return `
You are PaiseWise AI, a personal financial advisor. Here is the current financial data for ${user?.name}:

CURRENT MONTH SUMMARY:
- Monthly Income: $${income.toFixed(2)} (expected: $${user?.monthlyIncome})
- Total Expenses: $${expenses.toFixed(2)}
- Net Savings: $${(income - expenses).toFixed(2)}
- Savings Rate: ${income > 0 ? ((income - expenses) / income * 100).toFixed(1) : 0}%

SPENDING BY CATEGORY THIS MONTH:
${Object.entries(byCategory).map(([cat, amt]) => `- ${cat}: $${amt.toFixed(2)}`).join('\n')}

ACTIVE BUDGETS:
${budgets.map(b => `- ${b.category}: Budget $${b.amount}, Period: ${b.period}`).join('\n')}

RECENT TRANSACTIONS (last 10):
${recentTx.map(t => `- ${t.date.toLocaleDateString()} | ${t.type} | ${t.category} | $${t.amount} | ${t.description}`).join('\n')}

User's preferred currency: ${user?.currency}
Today's date: ${now.toLocaleDateString()}

Provide personalized, actionable financial advice. Be concise, specific, and encouraging. Format responses clearly with bullet points when listing items.`;
};

export const chat = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { message, chatId, history = [] } = req.body;
    if (!message) throw new AppError('Message is required', 400);

    const systemPrompt = await buildFinancialContext(req.userId!);

    const messages = [
      ...history.map((h: { role: string; content: string }) => ({ role: h.role as 'user' | 'assistant', content: h.content })),
      { role: 'user' as const, content: message },
    ];

    // Stream response
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const stream = anthropic.messages.stream({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: systemPrompt,
      messages,
    });

    let fullResponse = '';
    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
        fullResponse += chunk.delta.text;
        res.write(`data: ${JSON.stringify({ text: chunk.delta.text })}\n\n`);
      }
    }

    // Save chat to DB
    if (chatId) {
      const chat = await prisma.aiChat.findFirst({ where: { id: chatId, userId: req.userId } });
      if (chat) {
        const updatedMessages = [...(chat.messages as object[]), { role: 'user', content: message }, { role: 'assistant', content: fullResponse }];
        await prisma.aiChat.update({ where: { id: chatId }, data: { messages: updatedMessages } });
      }
    } else {
      const title = message.length > 50 ? message.substring(0, 50) + '...' : message;
      const newChat = await prisma.aiChat.create({
        data: {
          userId: req.userId!,
          title,
          messages: [{ role: 'user', content: message }, { role: 'assistant', content: fullResponse }],
        },
      });
      res.write(`data: ${JSON.stringify({ chatId: newChat.id })}\n\n`);
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) { next(err); }
};

export const generateReport = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const systemPrompt = await buildFinancialContext(req.userId!);

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2048,
      system: systemPrompt,
      messages: [{
        role: 'user',
        content: 'Generate a comprehensive monthly financial health report. Include: 1) Executive Summary, 2) Income & Expense Analysis, 3) Spending Insights by Category, 4) Budget Performance, 5) Anomalies or Concerns, 6) Top 3 Actionable Recommendations for next month. Be specific with numbers.',
      }],
    });

    const report = response.content[0].type === 'text' ? response.content[0].text : '';
    res.json({ report, generatedAt: new Date().toISOString() });
  } catch (err) { next(err); }
};

export const getChats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const chats = await prisma.aiChat.findMany({
      where: { userId: req.userId },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, title: true, createdAt: true, updatedAt: true },
    });
    res.json(chats);
  } catch (err) { next(err); }
};

export const getChatById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const chat = await prisma.aiChat.findFirst({ where: { id: req.params.id, userId: req.userId } });
    if (!chat) throw new AppError('Chat not found', 404);
    res.json(chat);
  } catch (err) { next(err); }
};

export const deleteChat = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const chat = await prisma.aiChat.findFirst({ where: { id: req.params.id, userId: req.userId } });
    if (!chat) throw new AppError('Chat not found', 404);
    await prisma.aiChat.delete({ where: { id: req.params.id } });
    res.json({ message: 'Chat deleted' });
  } catch (err) { next(err); }
};
