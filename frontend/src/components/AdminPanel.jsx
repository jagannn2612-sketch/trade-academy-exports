import { useEffect, useState } from 'react';
import { ShieldCheck, Lock, Plus, Trash2, Users, Package, KeyRound, LogOut, ArrowLeft, ShoppingBag, Phone, MessageCircle, Download, Save } from 'lucide-react';
import { apiRequest } from '../api';

export default function AdminPanel({ onBackToUser }) {
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState('admin@tradeacademy.com');
  const [password, setPassword] = useState('');
  const [tempToken, setTempToken] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [tab, setTab] = useState('catalog');
  const [items, setItems] = useState([]);
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [setupSecret, setSetupSecret] = useState('');
  const [enableCode, setEnableCode] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [newItem, setNewItem] = useState({
    title: '',
    category: 'Export Lot',
    price: '',
    moq: '',
    description: '',
  });

  useEffect(() => {
    apiRequest('/api/auth/me')
      .then((data) => {
        if (data.user?.role === 'admin') {
          setAdmin(data.user);
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (!admin) return;
    loadDashboardData();
  }, [admin]);

  async function loadDashboardData() {
    try {
      const [catRes, usrRes, ordRes] = await Promise.all([
        apiRequest('/api/catalog'),
        apiRequest('/api/admin/users'),
        apiRequest('/api/admin/orders'),
      ]);
      setItems(catRes.items || []);
      setUsers(usrRes.users || []);
      setOrders(ordRes.orders || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (data.requires2FA) {
        setTempToken(data.tempToken);
        return;
      }
      if (data.user?.role !== 'admin') {
        setError('Access denied: Admin privileges required.');
        return;
      }
      setAdmin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify2FA(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/verify-2fa', {
        method: 'POST',
        body: JSON.stringify({ tempToken, token: totpCode }),
      });
      setAdmin(data.user);
      setTempToken('');
      setTotpCode('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAddCatalog(e) {
    e.preventDefault();
    setError('');
    try {
      const data = await apiRequest('/api/admin/catalog', {
        method: 'POST',
        body: JSON.stringify(newItem),
      });
      setItems((prev) => [data.item, ...prev]);
      setNewItem({ title: '', category: 'Export Lot', price: '', moq: '', description: '' });
      setStatusMsg('Catalog item added.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteCatalog(id) {
    try {
      await apiRequest(`/api/admin/catalog/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSetup2FA() {
    setError('');
    setStatusMsg('');
    try {
      const data = await apiRequest('/api/admin/2fa/setup', { method: 'POST' });
      setQrDataUrl(data.qrCodeUrl);
      setSetupSecret(data.secret);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleEnable2FA(e) {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    try {
      await apiRequest('/api/admin/2fa/enable', {
        method: 'POST',
        body: JSON.stringify({ token: enableCode }),
      });
      setAdmin((prev) => ({ ...prev, twoFactorEnabled: true }));
      setQrDataUrl('');
      setEnableCode('');
      setStatusMsg('2FA is now enabled on your Admin account.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleLogout() {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAdmin(null);
  }

  if (checking) {
    return <div className="admin-shell"><p>Verifying admin session...</p></div>;
  }

  if (!admin) {
    return (
      <div className="admin-shell">
        <div className="admin-login-card">
          <div className="admin-login-head">
            <ShieldCheck size={28} />
            <div>
              <h1>Private Admin Portal</h1>
              <p>Protected by Role-Based Access &amp; TOTP 2FA</p>
            </div>
          </div>

          {!tempToken ? (
            <form onSubmit={handleLogin} className="auth-form">
              <label className="field">
                <span>Admin Email</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  required
                  placeholder="Enter admin password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              {error && <div className="error-banner">{error}</div>}
              <button type="submit" className="btn-primary" disabled={loading}>
                <Lock size={16} />
                {loading ? 'Verifying...' : 'Sign In to Admin'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerify2FA} className="auth-form">
              <p className="muted-text">Enter the 6-digit code from your Authenticator app:</p>
              <label className="field">
                <span>2FA Code</span>
                <input
                  type="text"
                  required
                  maxLength={6}
                  placeholder="123456"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                />
              </label>
              {error && <div className="error-banner">{error}</div>}
              <button type="submit" className="btn-primary" disabled={loading}>
                <KeyRound size={16} />
                {loading ? 'Verifying...' : 'Verify 2FA & Enter'}
              </button>
            </form>
          )}

          <div className="auth-footer">
            <button type="button" className="link-btn" onClick={onBackToUser}>
              <ArrowLeft size={14} />
              Back to User Panel
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-dashboard">
      <header className="admin-topbar">
        <div className="admin-title">
          <ShieldCheck size={22} />
          <div>
            <h1>Admin Control Center</h1>
            <span>Signed in as {admin.email}</span>
          </div>
        </div>
        <div className="admin-actions">
          <button type="button" className="btn-secondary" onClick={onBackToUser}>
            User View
          </button>
          <button type="button" className="btn-secondary" onClick={handleLogout}>
            <LogOut size={15} />
            Logout
          </button>
        </div>
      </header>

      <nav className="admin-tabs">
        <button type="button" className={tab === 'catalog' ? 'active' : ''} onClick={() => setTab('catalog')}>
          <Package size={16} />
          Catalog ({items.length})
        </button>
        <button type="button" className={tab === 'orders' ? 'active' : ''} onClick={() => setTab('orders')}>
          <ShoppingBag size={16} />
          CRM &amp; Orders ({orders.length})
        </button>
        <button type="button" className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>
          <Users size={16} />
          Users ({users.length})
        </button>
        <button type="button" className={tab === 'security' ? 'active' : ''} onClick={() => setTab('security')}>
          <KeyRound size={16} />
          Security &amp; 2FA
        </button>
      </nav>

      {error && <div className="error-banner">{error}</div>}
      {statusMsg && <div className="success-banner">{statusMsg}</div>}

      {tab === 'catalog' && (
        <div className="admin-grid">
          <form onSubmit={handleAddCatalog} className="admin-card">
            <h3>Add Catalog Item</h3>
            <label className="field">
              <span>Title</span>
              <input
                required
                value={newItem.title}
                onChange={(e) => setNewItem({ ...newItem, title: e.target.value })}
                placeholder="e.g. Organic Turmeric Bulk Lot"
              />
            </label>
            <label className="field">
              <span>Category</span>
              <select
                value={newItem.category}
                onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
              >
                <option value="Export Lot">Export Lot</option>
                <option value="Import Guide">Import Guide</option>
                <option value="Training Course">Training Course</option>
              </select>
            </label>
            <label className="field">
              <span>Price</span>
              <input
                required
                value={newItem.price}
                onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                placeholder="e.g. $1,200 / MT or $49"
              />
            </label>
            <label className="field">
              <span>MOQ / Format</span>
              <input
                value={newItem.moq}
                onChange={(e) => setNewItem({ ...newItem, moq: e.target.value })}
                placeholder="e.g. 500 kg or 6-Week Video"
              />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea
                required
                rows={3}
                value={newItem.description}
                onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                placeholder="Brief details for buyers or students..."
              />
            </label>
            <button type="submit" className="btn-primary">
              <Plus size={16} />
              Add to Catalog
            </button>
          </form>

          <div className="admin-card">
            <h3>Current Catalog Items</h3>
            <div className="admin-list">
              {items.map((item) => (
                <div key={item.id} className="admin-list-row">
                  <div>
                    <strong>{item.title}</strong>
                    <div className="row-meta">
                      {item.category} • {item.price}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label="Delete item"
                    onClick={() => handleDeleteCatalog(item.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <h3 style={{ margin: 0 }}>CRM &amp; Orders Pipeline</h3>
            {orders.length > 0 && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  const headers = ['ID', 'Item', 'Quantity', 'Buyer', 'Email', 'Phone', 'Status', 'FollowUpDate', 'AdminNotes', 'BuyerNotes'];
                  const rows = orders.map((o) => [
                    o.id,
                    o.itemTitle,
                    o.quantity,
                    o.userName,
                    o.userEmail,
                    o.phone,
                    o.status,
                    o.followUpDate || '',
                    o.adminNotes || '',
                    o.notes || '',
                  ]);
                  const csv = [headers, ...rows]
                    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
                    .join('\n');
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'crm-orders.csv';
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <Download size={14} />
                Export CSV
              </button>
            )}
          </div>
          {orders.length === 0 ? (
            <p className="muted-text">No orders or inquiries yet.</p>
          ) : (
            <div className="admin-list">
              {orders.map((ord) => {
                const digits = String(ord.phone || '').replace(/[^0-9]/g, '');
                return (
                  <div key={ord.id} className="admin-list-row order-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        <strong>{ord.itemTitle}</strong> — Qty: <strong>{ord.quantity}</strong>
                        <div className="row-meta">
                          Buyer: {ord.userName} ({ord.userEmail}) • Phone: {ord.phone}
                        </div>
                        {ord.notes && <div className="row-meta">Buyer Notes: {ord.notes}</div>}
                      </div>
                      <div className="order-actions">
                        <a href={`tel:${ord.phone}`} className="btn-secondary">
                          <Phone size={14} />
                          Call
                        </a>
                        {digits && (
                          <a
                            href={`https://wa.me/${digits}`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-secondary"
                          >
                            <MessageCircle size={14} />
                            WhatsApp
                          </a>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', paddingTop: '8px', borderTop: '1px solid #e2e8f0' }}>
                      <select
                        value={ord.status || 'new'}
                        onChange={(e) =>
                          setOrders((prev) =>
                            prev.map((o) => (o.id === ord.id ? { ...o, status: e.target.value } : o))
                          )
                        }
                        style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="quoted">Quoted</option>
                        <option value="won">Won</option>
                        <option value="closed">Closed</option>
                      </select>

                      <input
                        type="date"
                        value={ord.followUpDate || ''}
                        onChange={(e) =>
                          setOrders((prev) =>
                            prev.map((o) => (o.id === ord.id ? { ...o, followUpDate: e.target.value } : o))
                          )
                        }
                        style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                      />

                      <input
                        type="text"
                        placeholder="Call / follow-up notes..."
                        value={ord.adminNotes || ''}
                        onChange={(e) =>
                          setOrders((prev) =>
                            prev.map((o) => (o.id === ord.id ? { ...o, adminNotes: e.target.value } : o))
                          )
                        }
                        style={{ flex: 1, minWidth: '180px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                      />

                      <button
                        type="button"
                        className="btn-primary"
                        style={{ padding: '6px 12px', fontSize: '0.82rem' }}
                        onClick={async () => {
                          setError('');
                          setStatusMsg('');
                          try {
                            const res = await apiRequest(`/api/admin/orders/${ord.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({
                                status: ord.status,
                                followUpDate: ord.followUpDate || '',
                                adminNotes: ord.adminNotes || '',
                              }),
                            });
                            setOrders((prev) => prev.map((o) => (o.id === ord.id ? res.order : o)));
                            setStatusMsg(`Saved CRM update for ${ord.userName}.`);
                          } catch (err) {
                            setError(err.message);
                          }
                        }}
                      >
                        <Save size={14} />
                        Save
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="admin-card">
          <h3>Registered Users</h3>
          <div className="admin-list">
            {users.map((u) => (
              <div key={u.id} className="admin-list-row">
                <div>
                  <strong>{u.name}</strong>
                  <div className="row-meta">{u.email} • Theme: {u.preferredTheme || 'ocean'}</div>
                </div>
                <span className="role-pill">{u.role}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'security' && (
        <div className="admin-card">
          <h3>Two-Factor Authentication (TOTP)</h3>
          <p className="muted-text">
            Status: <strong>{admin.twoFactorEnabled ? 'Enabled' : 'Not Enabled'}</strong>
          </p>
          {!admin.twoFactorEnabled && !qrDataUrl && (
            <button type="button" className="btn-primary" onClick={handleSetup2FA}>
              <KeyRound size={16} />
              Setup Authenticator 2FA
            </button>
          )}
          {qrDataUrl && (
            <form onSubmit={handleEnable2FA} className="twofa-setup">
              <p>Scan this QR code with Google Authenticator or Authy:</p>
              <img src={qrDataUrl} alt="2FA QR Code" className="qr-img" />
              <p className="muted-text">Secret: <code>{setupSecret}</code></p>
              <label className="field">
                <span>Enter 6-digit verification code</span>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={enableCode}
                  onChange={(e) => setEnableCode(e.target.value)}
                  placeholder="123456"
                />
              </label>
              <button type="submit" className="btn-primary">
                Verify &amp; Enable 2FA
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
