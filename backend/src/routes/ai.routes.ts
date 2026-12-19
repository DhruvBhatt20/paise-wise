import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middleware/auth.middleware';
import { chat, generateReport, getChats, getChatById, deleteChat } from '../controllers/ai.controller';

const aiLimiter = rateLimit({ windowMs: 60 * 1000, max: 20, message: { error: 'AI rate limit exceeded' } });

export const aiRouter = Router();
aiRouter.use(authenticate);
aiRouter.post('/chat', aiLimiter, chat);
aiRouter.post('/report', aiLimiter, generateReport);
aiRouter.get('/chats', getChats);
aiRouter.get('/chats/:id', getChatById);
aiRouter.delete('/chats/:id', deleteChat);
