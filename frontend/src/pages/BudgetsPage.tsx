import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { budgetApi } from '../services/api';
import { Budget, CATEGORIES, CATEGORY_COLORS } from '../types';
import { Plus, Trash2, X, Target, TrendingDown } from 'lucide-react';
import toast from 'react-hot-toast';

export const BudgetsPage: React.FC = () => {
  const qc = useQueryClient();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ category: 'Food & Dining', amount: '' });

  const { data: budgets = [], isLoading } = useQuery<Budget[]>({
    queryKey: ['budgets', month, year],
    queryFn: () => budgetApi.getAll(month, year).then(r => r.data),
  });

  const upsertMutation = useMutation({
    mutationFn: (d: { category: string; amount: number; month: number; year: number }) => budgetApi.upsert(d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['budgets'] }); toast.success('Budget saved'); setShowModal(false); setForm({ category: 'Food & Dining', amount: '' }); },
    onError: () => toast.error('Failed to save budget'),
  });

  const deleteMutation = useMutation({
    mutationFn: budgetApi.delete,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['budgets'] }); toast.success('Budget removed'); },
    onError: () => toast.error('Failed to delete budget'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) { toast.error('Enter a valid amount'); return; }
    upsertMutation.mutate({ category: form.category, amount: Number(form.amount), month, year });
  };

  const totalBudget = budgets.reduce((s, b) => s + b.amount, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);
  const overBudget = budgets.filter(b => b.percentage >= 100).length;

  const months = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  const getBarColor = (pct: number) => {
    if (pct >= 100) return 'var(--red)';
    if (pct >= 80) return 'var(--yellow)';
    return 'var(--green)';
  };

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Budgets</h1>
          <p className="page-subtitle">Set and track your monthly spending limits</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <select className="form-input form-select" style={{ width: 140 }} value={month} onChange={e => setMonth(Number(e.target.value))}>
            {months.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
          </select>
          <select className="form-input form-select" style={{ width: 100 }} value={year} onChange={e => setYear(Number(e.target.value))}>
            {[year - 1, year, year + 1].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <button className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}><Plus size={14} /> Add Budget</button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid-3" style={{ marginBottom: 24 }}>
        {[
          { label: 'Total Budget', value: `$${totalBudget.toLocaleString()}`, icon: Target, color: 'var(--accent)' },
          { label: 'Total Spent', value: `$${totalSpent.toLocaleString()}`, icon: TrendingDown, color: totalSpent > totalBudget ? 'var(--red)' : 'var(--green)' },
          { label: 'Remaining', value: `$${Math.max(0, totalBudget - totalSpent).toLocaleString()}`, icon: Target, color: 'var(--purple)' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div className="stat-card" key={label}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: `${color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={18} color={color} />
              </div>
              {overBudget > 0 && label === 'Total Spent' && (
                <span className="badge badge-red">{overBudget} over limit</span>
              )}
            </div>
            <div style={{ fontFamily: 'Syne', fontSize: 24, fontWeight: 700, marginBottom: 4 }}>{value}</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Overall progress */}
      {totalBudget > 0 && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>Overall Budget Usage</span>
            <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
              ${totalSpent.toLocaleString()} / ${totalBudget.toLocaleString()}
            </span>
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{
              width: `${Math.min((totalSpent / totalBudget) * 100, 100)}%`,
              background: getBarColor((totalSpent / totalBudget) * 100),
            }} />
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
            {((totalSpent / totalBudget) * 100).toFixed(1)}% used this {months[month - 1]}
          </div>
        </div>
      )}

      {/* Budget cards */}
      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
      ) : budgets.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <Target size={48} />
            <h3>No budgets set</h3>
            <p>Create budgets to track your spending by category</p>
            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => setShowModal(true)}>
              <Plus size={16} /> Create First Budget
            </button>
          </div>
        </div>
      ) : (
        <div className="grid-2">
          {budgets.map((b: Budget) => {
            const color = CATEGORY_COLORS[b.category] || 'var(--accent)';
            const barColor = getBarColor(b.percentage);
            return (
              <div className="card" key={b.id} style={{ position: 'relative' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: color, flexShrink: 0 }} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 15 }}>{b.category}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                        Budget: <strong style={{ color: 'var(--text-primary)' }}>${b.amount.toLocaleString()}</strong>
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={`badge ${b.percentage >= 100 ? 'badge-red' : b.percentage >= 80 ? 'badge-yellow' : 'badge-green'}`}>
                      {b.percentage}%
                    </span>
                    <button className="btn btn-danger" style={{ padding: '4px 6px' }} onClick={() => deleteMutation.mutate(b.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="progress-bar" style={{ marginBottom: 10 }}>
                  <div className="progress-fill" style={{ width: `${Math.min(b.percentage, 100)}%`, background: barColor }} />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Spent: <strong style={{ color: barColor }}>${b.spent.toFixed(2)}</strong></span>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {b.remaining >= 0
                      ? <span style={{ color: 'var(--green)' }}>${b.remaining.toFixed(2)} left</span>
                      : <span style={{ color: 'var(--red)' }}>${Math.abs(b.remaining).toFixed(2)} over</span>
                    }
                  </span>
                </div>

                {b.percentage >= 100 && (
                  <div style={{ marginTop: 10, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 6, padding: '6px 10px', fontSize: 12, color: 'var(--red)' }}>
                    ⚠ Budget exceeded by ${Math.abs(b.remaining).toFixed(2)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">Set Budget</h2>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Category</label>
                <select className="form-input form-select" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Monthly Budget Limit ($)</label>
                <input className="form-input" type="number" step="0.01" min="1" placeholder="e.g. 500"
                  value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required />
              </div>
              <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Setting budget for <strong style={{ color: 'var(--text-primary)' }}>{months[month - 1]} {year}</strong>
              </p>
              <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={upsertMutation.isPending}>
                  {upsertMutation.isPending ? 'Saving...' : 'Save Budget'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
