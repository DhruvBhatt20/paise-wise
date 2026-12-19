import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { analyticsApi, currencyApi } from '../services/api';
import { useAuth } from '../store/authStore';
import { MonthlyTrend, CategoryData, CATEGORY_COLORS } from '../types';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
  AreaChart, Area,
} from 'recharts';
import { TrendingUp, TrendingDown, DollarSign, RefreshCw } from 'lucide-react';

const fmt = (n: number) => `$${n.toLocaleString()}`;

export const AnalyticsPage: React.FC = () => {
  const { user } = useAuth();
  const [catMonths, setCatMonths] = useState(6);
  const [convertFrom, setConvertFrom] = useState('USD');
  const [convertTo, setConvertTo] = useState('INR');
  const [convertAmount, setConvertAmount] = useState('1000');
  const [convertResult, setConvertResult] = useState<{ converted: number; rate: number } | null>(null);
  const [converting, setConverting] = useState(false);

  const { data: trend = [] } = useQuery<MonthlyTrend[]>({
    queryKey: ['trend'],
    queryFn: () => analyticsApi.getTrend().then(r => r.data),
  });

  const { data: categories = [] } = useQuery<CategoryData[]>({
    queryKey: ['categories', catMonths],
    queryFn: () => analyticsApi.getCategories(catMonths).then(r => r.data),
  });

  const { data: netWorth } = useQuery({
    queryKey: ['netWorth'],
    queryFn: () => analyticsApi.getNetWorth().then(r => r.data),
  });

  const { data: rates } = useQuery({
    queryKey: ['rates'],
    queryFn: () => currencyApi.getRates('USD').then(r => r.data),
  });

  const handleConvert = async () => {
    setConverting(true);
    try {
      const res = await currencyApi.convert(convertFrom, convertTo, Number(convertAmount));
      setConvertResult(res.data);
    } catch { setConvertResult(null); }
    finally { setConverting(false); }
  };

  const savingsData = trend.map(t => ({
    month: t.month,
    savings: t.savings,
    savingsRate: t.income > 0 ? Math.round((t.savings / t.income) * 100) : 0,
  }));

  const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD', 'SGD', 'AED', 'CHF'];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">Deep dive into your financial patterns</p>
        </div>
      </div>

      {/* Net Worth summary */}
      {netWorth && (
        <div className="grid-3" style={{ marginBottom: 28 }}>
          {[
            { label: 'Total Income (all time)', value: fmt(netWorth.totalIncome), icon: TrendingUp, color: 'var(--green)' },
            { label: 'Total Expenses (all time)', value: fmt(netWorth.totalExpenses), icon: TrendingDown, color: 'var(--red)' },
            { label: 'Net Savings (all time)', value: fmt(netWorth.netSavings), icon: DollarSign, color: netWorth.netSavings >= 0 ? 'var(--accent)' : 'var(--red)' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div className="stat-card" key={label}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: `${color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={18} color={color} />
                </div>
              </div>
              <div style={{ fontFamily: 'Syne', fontSize: 22, fontWeight: 700, color, marginBottom: 4 }}>{value}</div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Income vs Expenses bar chart */}
      <div className="grid-2" style={{ marginBottom: 28 }}>
        <div className="card">
          <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 20 }}>Income vs Expenses</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={trend} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,58,95,0.5)" />
              <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={v => `$${v / 1000}k`} />
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #1e3a5f', borderRadius: 8 }} formatter={(v: number) => [`$${v.toLocaleString()}`, '']} />
              <Bar dataKey="income" fill="#22c55e" radius={[4, 4, 0, 0]} name="Income" />
              <Bar dataKey="expenses" fill="#ef4444" radius={[4, 4, 0, 0]} name="Expenses" />
              <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Savings rate line chart */}
        <div className="card">
          <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 20 }}>Monthly Savings & Rate</h3>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={savingsData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gSavings" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,58,95,0.5)" />
              <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="left" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={v => `$${v / 1000}k`} />
              <YAxis yAxisId="right" orientation="right" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #1e3a5f', borderRadius: 8 }}
                formatter={(v: number, name: string) => [name === 'savings' ? `$${v.toLocaleString()}` : `${v}%`, name === 'savings' ? 'Savings' : 'Rate']} />
              <Area yAxisId="left" type="monotone" dataKey="savings" stroke="#8b5cf6" fill="url(#gSavings)" strokeWidth={2} />
              <Line yAxisId="right" type="monotone" dataKey="savingsRate" stroke="#f59e0b" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category breakdown */}
      <div className="grid-2" style={{ marginBottom: 28 }}>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <h3 style={{ fontSize: 16, fontWeight: 600 }}>Spending by Category</h3>
            <select className="form-input form-select" style={{ width: 120 }} value={catMonths} onChange={e => setCatMonths(Number(e.target.value))}>
              <option value={1}>1 month</option>
              <option value={3}>3 months</option>
              <option value={6}>6 months</option>
              <option value={12}>1 year</option>
            </select>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={categories} cx="50%" cy="50%" outerRadius={100} dataKey="value" nameKey="name" paddingAngle={2}>
                {categories.map((entry, i) => (
                  <Cell key={i} fill={CATEGORY_COLORS[entry.name] || '#64748b'} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #1e3a5f', borderRadius: 8 }}
                formatter={(v: number) => [`$${v.toLocaleString()}`, '']} />
              <Legend iconType="circle" iconSize={10} wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Top categories list */}
        <div className="card">
          <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 20 }}>Category Breakdown</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {categories.slice(0, 7).map((cat, i) => {
              const total = categories.reduce((s, c) => s + c.value, 0);
              const pct = total > 0 ? (cat.value / total) * 100 : 0;
              const color = CATEGORY_COLORS[cat.name] || '#64748b';
              return (
                <div key={i}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, display: 'inline-block' }} />
                      {cat.name}
                    </span>
                    <span style={{ fontSize: 13 }}>
                      <strong>${cat.value.toLocaleString()}</strong>
                      <span style={{ color: 'var(--text-muted)', marginLeft: 6 }}>{pct.toFixed(1)}%</span>
                    </span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${pct}%`, background: color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Currency converter */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <DollarSign size={20} color="var(--accent)" />
          <h3 style={{ fontSize: 16, fontWeight: 600 }}>Live Currency Converter</h3>
          {rates && <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Updated: {new Date(rates.lastUpdated || '').toLocaleDateString()}</span>}
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ flex: 1, minWidth: 120 }}>
            <label className="form-label">Amount</label>
            <input className="form-input" type="number" value={convertAmount} onChange={e => setConvertAmount(e.target.value)} min="0" />
          </div>
          <div className="form-group" style={{ flex: 1, minWidth: 120 }}>
            <label className="form-label">From</label>
            <select className="form-input form-select" value={convertFrom} onChange={e => setConvertFrom(e.target.value)}>
              {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ flex: 1, minWidth: 120 }}>
            <label className="form-label">To</label>
            <select className="form-input form-select" value={convertTo} onChange={e => setConvertTo(e.target.value)}>
              {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <button className="btn btn-primary" onClick={handleConvert} disabled={converting}>
            <RefreshCw size={14} className={converting ? 'spin' : ''} /> Convert
          </button>
        </div>
        {convertResult && (
          <div style={{ marginTop: 20, background: 'var(--bg-secondary)', borderRadius: 10, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16 }}>
            <div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Result</div>
              <div style={{ fontFamily: 'Syne', fontSize: 28, fontWeight: 700, color: 'var(--accent)' }}>
                {convertResult.converted.toLocaleString()} <span style={{ fontSize: 16, color: 'var(--text-secondary)' }}>{convertTo}</span>
              </div>
            </div>
            <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Exchange Rate</div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>1 {convertFrom} = {convertResult.rate.toFixed(4)} {convertTo}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
