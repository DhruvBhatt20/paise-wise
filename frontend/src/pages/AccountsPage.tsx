import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { plaidApi } from '../services/api';
import { CreditCard, RefreshCw, Trash2, Plus, Building, CheckCircle, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

interface PlaidAccount {
  id: string;
  accountId: string;
  name: string;
  mask: string;
  type: string;
  subtype: string;
  balance: number;
}

interface PlaidItem {
  id: string;
  institutionName: string;
  createdAt: string;
  accounts: PlaidAccount[];
}

export const AccountsPage: React.FC = () => {
  const qc = useQueryClient();
  const [syncing, setSyncing] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const { data: items = [], isLoading } = useQuery<PlaidItem[]>({
    queryKey: ['plaid-accounts'],
    queryFn: () => plaidApi.getAccounts().then(r => r.data),
  });

  const disconnectMutation = useMutation({
    mutationFn: plaidApi.disconnect,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['plaid-accounts'] }); toast.success('Account disconnected'); },
    onError: () => toast.error('Failed to disconnect account'),
  });

  const handleConnect = async () => {
    setConnecting(true);
    try {
      const { data } = await plaidApi.createLinkToken();
      // In sandbox, we simulate the link flow
      // In production, you'd use Plaid Link SDK:
      // const handler = Plaid.create({ token: data.link_token, onSuccess: ... })
      // handler.open()
      toast.success(`Plaid Link Token generated!\n\nIn production, this opens the Plaid bank connection UI.\nToken: ${data.link_token.slice(0, 20)}...`, { duration: 6000 });

      // Simulate sandbox connection
      setTimeout(() => {
        toast('To complete: integrate @plaid/link package and call plaidApi.exchangeToken(public_token)', { icon: 'ℹ️', duration: 5000 });
      }, 2000);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || 'Failed to connect. Check your Plaid API keys in .env');
    } finally { setConnecting(false); }
  };

  const handleSync = async () => {
    if (!items.length) { toast.error('Connect a bank account first'); return; }
    setSyncing(true);
    try {
      const { data } = await plaidApi.sync();
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(`Synced ${data.count} transactions!`);
    } catch { toast.error('Sync failed. Check your Plaid configuration.'); }
    finally { setSyncing(false); }
  };

  const totalBalance = items.flatMap(i => i.accounts).reduce((s, a) => s + a.balance, 0);

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Connected Accounts</h1>
          <p className="page-subtitle">Manage your bank connections via Plaid</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {items.length > 0 && (
            <button className="btn btn-secondary btn-sm" onClick={handleSync} disabled={syncing}>
              <RefreshCw size={14} className={syncing ? 'spin' : ''} />
              {syncing ? 'Syncing...' : 'Sync Transactions'}
            </button>
          )}
          <button className="btn btn-primary btn-sm" onClick={handleConnect} disabled={connecting}>
            <Plus size={14} /> {connecting ? 'Connecting...' : 'Connect Bank'}
          </button>
        </div>
      </div>

      {/* Plaid setup notice */}
      <div style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.25)', borderRadius: 10, padding: '14px 18px', marginBottom: 24, display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <AlertCircle size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: 1 }} />
        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          <strong style={{ color: 'var(--text-primary)' }}>Plaid Integration</strong>: Add your Plaid API keys in <code style={{ background: 'var(--bg-card)', padding: '1px 6px', borderRadius: 4 }}>.env</code> to connect real bank accounts. Uses sandbox mode by default — you can test with Plaid's sample credentials (username: <code style={{ background: 'var(--bg-card)', padding: '1px 6px', borderRadius: 4 }}>user_good</code>, password: <code style={{ background: 'var(--bg-card)', padding: '1px 6px', borderRadius: 4 }}>pass_good</code>).
        </div>
      </div>

      {/* Total balance summary */}
      {items.length > 0 && (
        <div className="stat-card" style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(59,130,246,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Building size={20} color="var(--accent)" />
            </div>
          </div>
          <div style={{ fontFamily: 'Syne', fontSize: 28, fontWeight: 700, marginBottom: 4 }}>
            ${totalBalance.toLocaleString()}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Total across {items.flatMap(i => i.accounts).length} account{items.flatMap(i => i.accounts).length !== 1 ? 's' : ''}
          </div>
        </div>
      )}

      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
      ) : items.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <CreditCard size={48} />
            <h3>No accounts connected</h3>
            <p>Connect your bank account to automatically import transactions</p>
            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={handleConnect}>
              <Plus size={16} /> Connect Your Bank
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {items.map((item: PlaidItem) => (
            <div key={item.id} className="card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 42, height: 42, borderRadius: 10, background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border)' }}>
                    <Building size={20} color="var(--text-secondary)" />
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 16 }}>{item.institutionName}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                      <CheckCircle size={12} color="var(--green)" />
                      Connected since {new Date(item.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
                <button className="btn btn-danger btn-sm" onClick={() => disconnectMutation.mutate(item.id)}>
                  <Trash2 size={13} /> Disconnect
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {item.accounts.map((acc: PlaidAccount) => (
                  <div key={acc.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-secondary)', borderRadius: 8, padding: '12px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <CreditCard size={16} color="var(--text-muted)" />
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 500 }}>{acc.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {acc.type} {acc.subtype && `• ${acc.subtype}`} {acc.mask && `• ****${acc.mask}`}
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 600, fontSize: 15 }}>${acc.balance.toLocaleString()}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Current Balance</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* How to set up section */}
      <div className="card" style={{ marginTop: 24 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>🔧 Setting Up Plaid</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            { step: '1', text: 'Sign up for a free Plaid account at dashboard.plaid.com' },
            { step: '2', text: 'Get your Client ID and Sandbox Secret from Plaid Dashboard' },
            { step: '3', text: 'Add PLAID_CLIENT_ID and PLAID_SECRET to your .env file' },
            { step: '4', text: 'Install @plaid/link: npm install react-plaid-link' },
            { step: '5', text: 'Click "Connect Bank" — use Plaid sandbox credentials to test' },
          ].map(({ step, text }) => (
            <div key={step} style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--accent-glow)', border: '1px solid rgba(59,130,246,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: 'var(--accent)', flexShrink: 0 }}>
                {step}
              </div>
              <span style={{ fontSize: 13, color: 'var(--text-secondary)', paddingTop: 3 }}>{text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
