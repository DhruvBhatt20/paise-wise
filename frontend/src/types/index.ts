export interface User {
  id: string;
  email: string;
  name: string;
  currency: string;
  monthlyIncome: number;
  createdAt: string;
}

export interface Transaction {
  id: string;
  amount: number;
  amountUSD: number;
  currency: string;
  category: string;
  subcategory?: string;
  merchant?: string;
  description: string;
  date: string;
  type: 'INCOME' | 'EXPENSE';
  isAnomaly: boolean;
  anomalyReason?: string;
  tags: string[];
}

export interface Budget {
  id: string;
  category: string;
  amount: number;
  period: string;
  month: number;
  year: number;
  spent: number;
  remaining: number;
  percentage: number;
}

export interface Alert {
  id: string;
  type: 'BUDGET_EXCEEDED' | 'BUDGET_WARNING' | 'ANOMALY_DETECTED' | 'LARGE_TRANSACTION' | 'GOAL_ACHIEVED';
  message: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

export interface AiChat {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface DashboardSummary {
  currentMonth: { income: number; expenses: number; savings: number };
  lastMonth: { income: number; expenses: number; savings: number };
  changePercent: { expenses: number; income: number };
  categoryBreakdown: Record<string, number>;
  recentTransactions: Transaction[];
  anomalies: Transaction[];
}

export interface MonthlyTrend {
  month: string;
  income: number;
  expenses: number;
  savings: number;
}

export interface CategoryData {
  name: string;
  value: number;
}

export const CATEGORIES = [
  'Food & Dining', 'Shopping', 'Transportation', 'Entertainment',
  'Bills & Utilities', 'Health', 'Travel', 'Education', 'Personal Care', 'Other',
];

export const CATEGORY_COLORS: Record<string, string> = {
  'Food & Dining': '#f97316',
  'Shopping': '#8b5cf6',
  'Transportation': '#3b82f6',
  'Entertainment': '#ec4899',
  'Bills & Utilities': '#ef4444',
  'Health': '#10b981',
  'Travel': '#f59e0b',
  'Education': '#6366f1',
  'Personal Care': '#14b8a6',
  'Other': '#64748b',
  'Income': '#22c55e',
};
