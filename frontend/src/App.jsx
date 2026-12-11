import { useEffect, useState } from 'react';
import { Globe, LogOut, ShieldCheck } from 'lucide-react';
import { apiRequest } from './api';
import AuthGate from './components/AuthGate';
import DemoUnit from './components/DemoUnit';
import CatalogSection from './components/CatalogSection';
import AdminPanel from './components/AdminPanel';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [view, setView] = useState(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'user'
  );

  useEffect(() => {
    apiRequest('/api/auth/me')
      .then((data) => {
        if (data.user) setUser(data.user);
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  function navigateTo(nextView) {
    setView(nextView);
    window.history.pushState({}, '', nextView === 'admin' ? '/admin' : '/');
  }

  async function handleLogout() {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
  }

  if (view === 'admin') {
    return <AdminPanel onBackToUser={() => navigateTo('user')} />;
  }

  if (checking) {
    return (
      <div className="auth-shell">
        <p>Loading TradeAcademy &amp; Global Exports...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        onAuthenticated={(u) => setUser(u)}
        onGoAdmin={() => navigateTo('admin')}
      />
    );
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-brand">
          <Globe size={22} />
          <span>TradeAcademy &amp; Global Exports</span>
        </div>
        <div className="header-actions">
          <span className="welcome-pill">Welcome, {user.name}</span>
          <button type="button" className="btn-secondary" onClick={() => navigateTo('admin')}>
            <ShieldCheck size={15} />
            Admin
          </button>
          <button type="button" className="btn-secondary" onClick={handleLogout}>
            <LogOut size={15} />
            Logout
          </button>
        </div>
      </header>

      <main className="main-content">
        <DemoUnit />
        <CatalogSection
          user={user}
          onThemeChange={(theme) => setUser((prev) => ({ ...prev, preferredTheme: theme }))}
        />
      </main>
    </div>
  );
}
