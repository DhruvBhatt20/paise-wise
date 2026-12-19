import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { authApi, alertApi } from '../services/api';
import { useAuth, authActions } from '../store/authStore';
import { User, Bell, Shield, Palette, Save, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD', 'SGD', 'AED', 'CHF'];

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState({
    name: user?.name || '',
    currency: user?.currency || 'USD',
    monthlyIncome: String(user?.monthlyIncome || ''),
  });
  const [alerts, setAlerts] = useState<{ id: string; message: string; type: string; isRead: boolean; createdAt: string }[]>([]);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const [section, setSection] = useState<'profile' | 'alerts' | 'security'>('profile');

  const profileMutation = useMutation({
    mutationFn: () => authApi.updateProfile({ name: profile.name, currency: profile.currency, monthlyIncome: Number(profile.monthlyIncome) }),
    onSuccess: (res) => {
      authActions.updateUser(res.data);
      toast.success('Profile updated!');
    },
    onError: () => toast.error('Failed to update profile'),
  });

  const loadAlerts = async () => {
    setLoadingAlerts(true);
    try {
      const res = await alertApi.getAll();
      setAlerts(res.data);
    } catch { toast.error('Failed to load alerts'); }
    finally { setLoadingAlerts(false); }
  };

  const markAllRead = async () => {
    try {
      await alertApi.markAsRead('all');
      setAlerts(prev => prev.map(a => ({ ...a, isRead: true })));
      toast.success('All alerts marked as read');
    } catch { toast.error('Failed to mark alerts'); }
  };

  React.useEffect(() => {
    if (section === 'alerts') loadAlerts();
  }, [section]);

  const alertTypeColor: Record<string, string> = {
    BUDGET_EXCEEDED: 'var(--red)',
    BUDGET_WARNING: 'var(--yellow)',
    ANOMALY_DETECTED: 'var(--yellow)',
    LARGE_TRANSACTION: 'var(--accent)',
    GOAL_ACHIEVED: 'var(--green)',
  };

  const sideNav = [
    { key: 'profile', icon: User, label: 'Profile' },
    { key: 'alerts', icon: Bell, label: 'Alerts & Notifications' },
    { key: 'security', icon: Shield, label: 'Security' },
  ] as const;

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Manage your account and preferences</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 24 }}>
        {/* Settings nav */}
        <div style={{ width: 220, flexShrink: 0 }}>
          <div className="card" style={{ padding: '8px' }}>
            {sideNav.map(({ key, icon: Icon, label }) => (
              <button key={key} onClick={() => setSection(key)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 12px',
                  background: section === key ? 'var(--accent-glow)' : 'transparent',
                  border: `1px solid ${section === key ? 'rgba(59,130,246,0.3)' : 'transparent'}`,
                  borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 500,
                  color: section === key ? 'var(--text-primary)' : 'var(--text-secondary)',
                  textAlign: 'left', transition: 'all 0.15s',
                }}>
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div style={{ flex: 1 }}>
          {/* Profile section */}
          {section === 'profile' && (
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
                <User size={20} color="var(--accent)" />
                <h2 style={{ fontFamily: 'Syne', fontSize: 18, fontWeight: 700 }}>Profile Settings</h2>
              </div>

              {/* Avatar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 28, padding: '16px 20px', background: 'var(--bg-secondary)', borderRadius: 10 }}>
                <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 700 }}>
                  {user?.name?.split(' ').map(n => n[0]).join('').toUpperCase()}
                </div>
                <div>
                  <div style={{ fontWeight: 600 }}>{user?.name}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{user?.email}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Member since {new Date(user?.createdAt || '').toLocaleDateString()}</div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input className="form-input" style={{ maxWidth: 400 }} value={profile.name}
                    onChange={e => setProfile({ ...profile, name: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input className="form-input" style={{ maxWidth: 400 }} value={user?.email} disabled
                    style={{ maxWidth: 400, opacity: 0.6, cursor: 'not-allowed' } as React.CSSProperties} />
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Email cannot be changed</span>
                </div>
                <div className="grid-2" style={{ maxWidth: 400, gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label">Currency</label>
                    <select className="form-input form-select" value={profile.currency} onChange={e => setProfile({ ...profile, currency: e.target.value })}>
                      {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Monthly Income ($)</label>
                    <input className="form-input" type="number" min="0" placeholder="5000"
                      value={profile.monthlyIncome} onChange={e => setProfile({ ...profile, monthlyIncome: e.target.value })} />
                  </div>
                </div>
                <div>
                  <button className="btn btn-primary" onClick={() => profileMutation.mutate()} disabled={profileMutation.isPending}>
                    <Save size={15} /> {profileMutation.isPending ? 'Saving...' : 'Save Changes'}
                  </button>
                  {profileMutation.isSuccess && (
                    <span style={{ marginLeft: 12, fontSize: 13, color: 'var(--green)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <CheckCircle size={14} /> Saved!
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Alerts section */}
          {section === 'alerts' && (
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Bell size={20} color="var(--accent)" />
                  <h2 style={{ fontFamily: 'Syne', fontSize: 18, fontWeight: 700 }}>Alerts & Notifications</h2>
                </div>
                {alerts.some(a => !a.isRead) && (
                  <button className="btn btn-secondary btn-sm" onClick={markAllRead}>
                    <CheckCircle size={13} /> Mark all read
                  </button>
                )}
              </div>

              {loadingAlerts ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="spinner" /></div>
              ) : alerts.length === 0 ? (
                <div className="empty-state">
                  <Bell size={40} />
                  <h3>No alerts</h3>
                  <p>Budget alerts and anomaly detections will appear here</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {alerts.map(alert => (
                    <div key={alert.id} style={{
                      padding: '14px 16px', borderRadius: 8,
                      background: alert.isRead ? 'var(--bg-secondary)' : 'rgba(59,130,246,0.05)',
                      border: `1px solid ${alert.isRead ? 'var(--border)' : 'rgba(59,130,246,0.2)'}`,
                      display: 'flex', alignItems: 'flex-start', gap: 12,
                    }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: alertTypeColor[alert.type] || 'var(--accent)', marginTop: 6, flexShrink: 0 }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 14, color: alert.isRead ? 'var(--text-secondary)' : 'var(--text-primary)' }}>{alert.message}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{new Date(alert.createdAt).toLocaleString()}</div>
                      </div>
                      {!alert.isRead && (
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0, marginTop: 6 }} />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Security section */}
          {section === 'security' && (
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
                <Shield size={20} color="var(--accent)" />
                <h2 style={{ fontFamily: 'Syne', fontSize: 18, fontWeight: 700 }}>Security</h2>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {[
                  { label: 'JWT Authentication', status: 'Active', color: 'var(--green)', desc: 'Access tokens expire in 15 minutes, auto-refreshed' },
                  { label: 'Refresh Token Rotation', status: 'Active', color: 'var(--green)', desc: 'Refresh tokens rotate on every use (7-day expiry)' },
                  { label: 'Password Hashing', status: 'bcrypt (12 rounds)', color: 'var(--green)', desc: 'Passwords are hashed using bcrypt with 12 salt rounds' },
                  { label: 'API Rate Limiting', status: 'Active', color: 'var(--green)', desc: '200 requests/15min globally, 10 req/15min for auth' },
                  { label: 'CORS Protection', status: 'Active', color: 'var(--green)', desc: `Origin restricted to ${window.location.origin}` },
                  { label: 'Helmet.js Headers', status: 'Active', color: 'var(--green)', desc: 'Security headers set: CSP, HSTS, X-Frame-Options, etc.' },
                ].map(({ label, status, color, desc }) => (
                  <div key={label} style={{ padding: '14px 16px', background: 'var(--bg-secondary)', borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontWeight: 500, fontSize: 14 }}>{label}</span>
                      <span style={{ fontSize: 12, fontWeight: 600, color, background: `${color}15`, padding: '3px 10px', borderRadius: 20 }}>{status}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{desc}</div>
                  </div>
                ))}

                <div style={{ marginTop: 8, padding: '16px', background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8 }}>
                  <h4 style={{ fontSize: 14, fontWeight: 600, color: 'var(--red)', marginBottom: 8 }}>Danger Zone</h4>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
                    Logging out will invalidate your current session. All refresh tokens will be removed.
                  </p>
                  <button className="btn btn-danger btn-sm" onClick={() => authActions.logout()}>
                    Sign out of all sessions
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
