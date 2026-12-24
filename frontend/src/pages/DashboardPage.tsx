import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { analyticsApi } from '../services/api';
import { useAuth } from '../store/authStore';
import { ArrowUpRight, ArrowDownRight, TrendingUp, AlertTriangle, Wallet, PiggyBank, DollarSign } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { CATEGORY_COLORS, DashboardSummary, MonthlyTrend, CategoryData } from '../types';
import { format } from 'date-fns';

const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
const pct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`;

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { data: summary, isLoading: summaryLoading } = useQuery<DashboardSummary>({
    queryKey: ['dashboard'],
    queryFn: () => analyticsApi.getDashboard().then(r => r.data),
  });
  const { data: trend } = useQuery<MonthlyTrend[]>({
    queryKey: ['trend'],
    queryFn: () => analyticsApi.getTrend().then(r => r.data),
  });
  const { data: categories } = useQuery<CategoryData[]>({
    queryKey: ['categories'],
    queryFn: () => analyticsApi.getCategories().then(r => r.data),
  });

  if (summaryLoading) return <div className="loading-screen"><div className="spinner" /></div>;

  const StatCard = ({ title, value, change, icon: Icon, color }: { title: string; value: string; change?: number; icon: React.ElementType; color: string }) => (
    <div className="stat-card">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: `${color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={20} color={color} />
        </div>
        {change !== undefined && (
          <span style={{ fontSize: 12, fontWeight: 600, color: change >= 0 ? 'var(--red)' : 'var(--green)', display: 'flex', alignItems: 'center', gap: 2 }}>
            {change >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
            {pct(Math.abs(change))}
          </span>
        )}
      </div>
      <div style={{ fontSize: 26, fontWeight: 700, fontFamily: 'Syne', marginBottom: 4 }}>{value}</div>
      <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{title}</div>
    </div>
  );

  const savingsRate = summary && summary.currentMonth.income > 0
    ? (summary.currentMonth.savings / summary.currentMonth.income) * 100 : 0;

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Good {new Date().getHours() < 12 ? 'morning' : 'afternoon'}, {user?.name?.split(' ')[0]} 👋</h1>
          <p className="page-subtitle">Here's your financial overview for {format(new Date(), 'MMMM yyyy')}</p>
        </div>
      </div>

      {/* Anomaly alert */}
      {summary && summary.anomalies.length > 0 && (
        <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 10, padding: '12px 16px', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 10 }}>
          <AlertTriangle size={18} color="var(--yellow)" />
          <span style={{ fontSize: 14, color: 'var(--yellow)' }}>
            <strong>{summary.anomalies.length} anomalous transaction{summary.anomalies.length > 1 ? 's' : ''}</strong> detected this period
          </span>
        </div>
      )}

      {/* Stats grid */}
      <div className="grid-4" style={{ marginBottom: 28 }}>
        <StatCard title="Income this month" value={fmt(summary?.currentMonth.income || 0)} change={summary?.changePercent.income} icon={DollarSign} color="var(--green)" />
        <StatCard title="Expenses this month" value={fmt(summary?.currentMonth.expenses || 0)} change={summary?.changePercent.expenses} icon={Wallet} color="var(--red)" />
        <StatCard title="Net savings" value={fmt(summary?.currentMonth.savings || 0)} icon={PiggyBank} color="var(--accent)" />
        <StatCard title="Savings rate" value={`${savingsRate.toFixed(1)}%`} icon={TrendingUp} color="var(--purple)" />
      </div>

      {/* Charts row */}
      <div className="grid-2" style={{ marginBottom: 28 }}>
        {/* Area chart */}
        <div className="card">
          <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 20 }}>6-Month Trend</h3>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={trend || []} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gIncome" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22c55e" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gExpenses" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ef4444" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,58,95,0.5)" />
              <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #1e3a5f', borderRadius: 8 }} formatter={(v: number) => [`$${v.toLocaleString()}`, '']} />
              <Area type="monotone" dataKey="income" stroke="#22c55e" fill="url(#gIncome)" strokeWidth={2} />
              <Area type="monotone" dataKey="expenses" stroke="#ef4444" fill="url(#gExpenses)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
          <div style={{ display: 'flex', gap: 20, marginTop: 8, justifyContent: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: '#22c55e' }} /> Income
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: '#ef4444' }} /> Expenses
            </div>
          </div>
        </div>

        {/* Donut chart */}
        <div className="card">
          <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 20 }}>Spending by Category</h3>
          {categories && categories.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={categories.slice(0, 6)} cx="50%" cy="50%" innerRadius={60} outerRadius={90}
                  dataKey="value" nameKey="name" paddingAngle={3}>
                  {categories.slice(0, 6).map((entry, i) => (
                    <Cell key={i} fill={CATEGORY_COLORS[entry.name] || '#64748b'} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #1e3a5f', borderRadius: 8 }} formatter={(v: number) => [`$${v.toLocaleString()}`, '']} />
                <Legend iconType="circle" iconSize={10} wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <div className="empty-state" style={{ padding: 40 }}><p>No expense data yet</p></div>}
        </div>
      </div>

      {/* Recent transactions */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h3 style={{ fontSize: 16, fontWeight: 600 }}>Recent Transactions</h3>
          <a href="/transactions" style={{ fontSize: 13, color: 'var(--accent)', textDecoration: 'none' }}>View all →</a>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th>Category</th>
                <th>Date</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {summary?.recentTransactions?.map(tx => (
                <tr key={tx.id}>
                  <td>
                    <div style={{ fontWeight: 500 }}>{tx.merchant || tx.description}</div>
                    {tx.isAnomaly && <span className="badge badge-yellow" style={{ marginTop: 4 }}>⚠ Anomaly</span>}
                  </td>
                  <td>
                    <span className="badge badge-blue">{tx.category}</span>
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{format(new Date(tx.date), 'MMM d, yyyy')}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600, color: tx.type === 'INCOME' ? 'var(--green)' : 'var(--red)' }}>
                    {tx.type === 'INCOME' ? '+' : '-'}${tx.amountUSD.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!summary?.recentTransactions?.length && (
            <div className="empty-state"><p>No transactions yet</p></div>
          )}
        </div>
      </div>
    </div>
  );
};
