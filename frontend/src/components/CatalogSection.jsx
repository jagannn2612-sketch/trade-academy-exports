import { useEffect, useMemo, useState } from 'react';
import { Palette, Search, Tag, Package, ShoppingBag, X } from 'lucide-react';
import { apiRequest } from '../api';
import { CATALOG_THEMES } from '../themes';

export default function CatalogSection({ user, onThemeChange }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedItem, setSelectedItem] = useState(null);
  const [orderForm, setOrderForm] = useState({ quantity: '', phone: '', notes: '' });
  const [orderMsg, setOrderMsg] = useState('');
  const [orderErr, setOrderErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const themeKey = user?.preferredTheme && CATALOG_THEMES[user.preferredTheme]
    ? user.preferredTheme
    : localStorage.getItem('catalog_theme') || 'ocean';
  const theme = CATALOG_THEMES[themeKey] || CATALOG_THEMES.ocean;

  useEffect(() => {
    let active = true;
    apiRequest('/api/catalog')
      .then((data) => {
        if (active) setItems(data.items || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSelectTheme(nextKey) {
    localStorage.setItem('catalog_theme', nextKey);
    onThemeChange(nextKey);
    try {
      await apiRequest('/api/user/theme', {
        method: 'PATCH',
        body: JSON.stringify({ theme: nextKey }),
      });
    } catch {
      // Local preference is already saved
    }
  }

  const categories = useMemo(() => {
    const set = new Set(items.map((i) => i.category).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const matchesCat = category === 'All' || item.category === category;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.title?.toLowerCase().includes(q) ||
        item.description?.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [items, category, search]);

  return (
    <section
      className="catalog-section"
      style={{
        backgroundColor: theme.bg,
        color: theme.text,
        borderColor: theme.border,
      }}
    >
      <div className="catalog-topbar">
        <div>
          <h2>Export-Import &amp; Training Catalog</h2>
          <p style={{ color: theme.muted }}>
            Pick your preferred catalog theme and explore courses &amp; wholesale trade lots.
          </p>
        </div>

        <div className="theme-switcher">
          <span className="theme-label" style={{ color: theme.muted }}>
            <Palette size={15} />
            Theme:
          </span>
          <div className="theme-pills">
            {Object.values(CATALOG_THEMES).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTheme(t.id)}
                className={`theme-pill ${themeKey === t.id ? 'active' : ''}`}
                style={{
                  backgroundColor: themeKey === t.id ? t.accent : t.surface,
                  color: themeKey === t.id ? t.accentText : t.text,
                  borderColor: t.border,
                }}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="catalog-filters">
        <div
          className="search-box"
          style={{ backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }}
        >
          <Search size={16} style={{ color: theme.muted }} />
          <input
            type="text"
            placeholder="Search courses, products, HS codes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ color: theme.text }}
          />
        </div>

        <div className="category-pills">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className="cat-pill"
              style={{
                backgroundColor: category === cat ? theme.accent : theme.surface,
                color: category === cat ? theme.accentText : theme.text,
                borderColor: theme.border,
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading && <p style={{ color: theme.muted }}>Loading catalog...</p>}
      {error && <div className="error-banner">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="empty-state" style={{ backgroundColor: theme.surface, borderColor: theme.border }}>
          <Package size={28} style={{ color: theme.muted }} />
          <p>No catalog items match your filter.</p>
        </div>
      )}

      <div className="catalog-grid">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="catalog-card"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.border,
            }}
          >
            <div className="card-top">
              <span
                className="cat-badge"
                style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
              >
                <Tag size={12} />
                {item.category}
              </span>
              <span className="price-tag" style={{ color: theme.accent }}>
                {item.price}
              </span>
            </div>
            <h3>{item.title}</h3>
            <p style={{ color: theme.muted }}>{item.description}</p>
            {item.moq && (
              <div className="card-meta" style={{ color: theme.muted, borderTopColor: theme.border }}>
                MOQ / Format: <strong>{item.moq}</strong>
              </div>
            )}
            <button
              type="button"
              className="btn-primary"
              style={{ backgroundColor: theme.accent, color: theme.accentText, marginTop: '6px' }}
              onClick={() => {
                setSelectedItem(item);
                setOrderErr('');
                setOrderMsg('');
              }}
            >
              <ShoppingBag size={15} />
              Place Order / Enquire
            </button>
          </article>
        ))}
      </div>

      {orderMsg && <div className="success-banner" style={{ marginTop: '16px' }}>{orderMsg}</div>}

      {selectedItem && (
        <div className="modal-backdrop" onClick={() => setSelectedItem(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>Order / Enquire: {selectedItem.title}</h3>
              <button type="button" className="icon-btn" onClick={() => setSelectedItem(null)}>
                <X size={16} />
              </button>
            </div>
            <form
              className="auth-form"
              onSubmit={async (e) => {
                e.preventDefault();
                setOrderErr('');
                setSubmitting(true);
                try {
                  await apiRequest('/api/orders', {
                    method: 'POST',
                    body: JSON.stringify({
                      catalogId: selectedItem.id,
                      ...orderForm,
                    }),
                  });
                  setOrderMsg(`Inquiry sent for "${selectedItem.title}"! The admin will contact you shortly.`);
                  setOrderForm({ quantity: '', phone: '', notes: '' });
                  setSelectedItem(null);
                } catch (err) {
                  setOrderErr(err.message);
                } finally {
                  setSubmitting(false);
                }
              }}
            >
              <label className="field">
                <span>Quantity / Batch</span>
                <input
                  required
                  placeholder="e.g. 500 kg or 1 seat"
                  value={orderForm.quantity}
                  onChange={(e) => setOrderForm({ ...orderForm, quantity: e.target.value })}
                />
              </label>
              <label className="field">
                <span>Phone / WhatsApp Number</span>
                <input
                  required
                  placeholder="e.g. +91 98765 43210"
                  value={orderForm.phone}
                  onChange={(e) => setOrderForm({ ...orderForm, phone: e.target.value })}
                />
              </label>
              <label className="field">
                <span>Notes / Shipping Port (optional)</span>
                <textarea
                  rows={3}
                  placeholder="Any specific requirements..."
                  value={orderForm.notes}
                  onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })}
                />
              </label>
              {orderErr && <div className="error-banner">{orderErr}</div>}
              <button type="submit" className="btn-primary" disabled={submitting}>
                {submitting ? 'Sending...' : 'Submit Order / Inquiry'}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
