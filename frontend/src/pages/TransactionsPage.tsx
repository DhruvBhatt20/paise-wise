import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { transactionApi } from '../services/api';
import { Transaction, CATEGORIES } from '../types';
import { Plus, Search, Download, Trash2, Edit2, X, Filter, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const TYPES = ['INCOME', 'EXPENSE'];

interface TxForm {
  description: string;
  amount: string;
  category: string;
  merchant: string;
  date: string;
  type: 'INCOME' | 'EXPENSE';
}

const emptyForm = (): TxForm => ({
  description: '', amount: '', category: 'Food & Dining',
  merchant: '', date: new Date().toISOString().split('T')[0], type: 'EXPENSE',
});

export const TransactionsPage: React.FC = () => {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editTx, setEditTx] = useState<Transaction | null>(null);
  const [form, setForm] = useState<TxForm>(emptyForm());
  const [showFilters, setShowFilters] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['transactions', page, search, catFilter, typeFilter],
    queryFn: () => transactionApi.getAll({
      page, limit: 20,
      ...(search && { search }),
      ...(catFilter && { category: catFilter }),
      ...(typeFilter && { type: typeFilter }),
    }).then(r => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (d: TxForm) => transactionApi.create({ ...d, amount: Number(d.amount) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['transactions'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); toast.success('Transaction added'); closeModal(); },
    onError: () => toast.error('Failed to add transaction'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: TxForm }) => transactionApi.update(id, { ...data, amount: Number(data.amount) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['transactions'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); toast.success('Transaction updated'); closeModal(); },
    onError: () => toast.error('Failed to update transaction'),
  });

  const deleteMutation = useMutation({
    mutationFn: transactionApi.delete,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['transactions'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); toast.success('Transaction deleted'); },
    onError: () => toast.error('Failed to delete'),
  });

  const openCreate = () => { setEditTx(null); setForm(emptyForm()); setShowModal(true); };
  const openEdit = (tx: Transaction) => {
    setEditTx(tx);
    setForm({ description: tx.description, amount: String(tx.amount), category: tx.category, merchant: tx.merchant || '', date: tx.date.split('T')[0], type: tx.type });
    setShowModal(true);
  };
  const closeModal = () => { setShowModal(false); setEditTx(null); setForm(emptyForm()); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editTx) updateMutation.mutate({ id: editTx.id, data: form });
    else createMutation.mutate(form);
  };

  const handleExport = async () => {
    try {
      const res = await transactionApi.exportCsv();
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a'); a.href = url; a.download = 'transactions.csv'; a.click();
      URL.revokeObjectURL(url);
      toast.success('Exported!');
    } catch { toast.error('Export failed'); }
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Delete this transaction?')) deleteMutation.mutate(id);
  };

  const isBusy = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Transactions</h1>
          <p className="page-subtitle">{data?.total || 0} total transactions</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-secondary btn-sm" onClick={handleExport}><Download size={14} /> Export CSV</button>
          <button className="btn btn-primary btn-sm" onClick={openCreate}><Plus size={14} /> Add Transaction</button>
        </div>
      </div>

      {/* Search + Filters */}
      <div className="card" style={{ marginBottom: 20, padding: '16px 20px' }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input className="form-input" style={{ paddingLeft: 36 }} placeholder="Search transactions..."
              value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowFilters(!showFilters)}>
            <Filter size={14} /> Filters {(catFilter || typeFilter) ? '●' : ''}
          </button>
          {(catFilter || typeFilter) && (
            <button className="btn btn-secondary btn-sm" onClick={() => { setCatFilter(''); setTypeFilter(''); }}>
              <X size={14} /> Clear
            </button>
          )}
        </div>
        {showFilters && (
          <div style={{ display: 'flex', gap: 12, marginTop: 14, flexWrap: 'wrap' }}>
            <select className="form-input form-select" style={{ width: 200 }} value={catFilter} onChange={e => { setCatFilter(e.target.value); setPage(1); }}>
              <option value="">All Categories</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <select className="form-input form-select" style={{ width: 160 }} value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setPage(1); }}>
              <option value="">All Types</option>
              {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Category</th>
                  <th>Merchant</th>
                  <th>Date</th>
                  <th>Type</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data?.transactions?.map((tx: Transaction) => (
                  <tr key={tx.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 500 }}>{tx.description}</span>
                        {tx.isAnomaly && <span title={tx.anomalyReason || 'Anomaly detected'}><AlertTriangle size={14} color="var(--yellow)" /></span>}
                      </div>
                    </td>
                    <td><span className="badge badge-blue">{tx.category}</span></td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{tx.merchant || '—'}</td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{format(new Date(tx.date), 'MMM d, yyyy')}</td>
                    <td>
                      <span className={`badge ${tx.type === 'INCOME' ? 'badge-green' : 'badge-red'}`}>{tx.type}</span>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 600, color: tx.type === 'INCOME' ? 'var(--green)' : 'var(--red)' }}>
                      {tx.type === 'INCOME' ? '+' : '-'}${tx.amountUSD.toFixed(2)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button className="btn btn-secondary btn-sm" style={{ padding: '5px 8px' }} onClick={() => openEdit(tx)}>
                          <Edit2 size={13} />
                        </button>
                        <button className="btn btn-danger btn-sm" style={{ padding: '5px 8px' }} onClick={() => handleDelete(tx.id)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data?.transactions?.length && (
              <div className="empty-state">
                <Plus size={40} />
                <h3>No transactions found</h3>
                <p>Add your first transaction to get started</p>
              </div>
            )}
          </div>
        )}

        {/* Pagination */}
        {data && data.pages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', borderTop: '1px solid var(--border)' }}>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Page {page} of {data.pages} ({data.total} total)
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-secondary btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
              <button className="btn btn-secondary btn-sm" disabled={page === data.pages} onClick={() => setPage(p => p + 1)}>Next →</button>
            </div>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && closeModal()}>
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">{editTx ? 'Edit Transaction' : 'Add Transaction'}</h2>
              <button onClick={closeModal} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Description *</label>
                <input className="form-input" placeholder="e.g. Lunch at restaurant" value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })} required />
              </div>
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Amount ($) *</label>
                  <input className="form-input" type="number" step="0.01" min="0" placeholder="0.00"
                    value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Type *</label>
                  <select className="form-input form-select" value={form.type} onChange={e => setForm({ ...form, type: e.target.value as 'INCOME' | 'EXPENSE' })}>
                    <option value="EXPENSE">Expense</option>
                    <option value="INCOME">Income</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Category *</label>
                <select className="form-input form-select" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  <option value="Income">Income</option>
                </select>
              </div>
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Merchant</label>
                  <input className="form-input" placeholder="e.g. McDonald's" value={form.merchant}
                    onChange={e => setForm({ ...form, merchant: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Date *</label>
                  <input className="form-input" type="date" value={form.date}
                    onChange={e => setForm({ ...form, date: e.target.value })} required />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={closeModal}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={isBusy}>
                  {isBusy ? 'Saving...' : editTx ? 'Update' : 'Add Transaction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
