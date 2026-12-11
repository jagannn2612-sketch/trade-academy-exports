const isLocal =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (isLocal ? 'http://localhost:5000' : 'https://trade-academy-exports.onrender.com');

export async function apiRequest(path, options = {}) {
  const savedToken = localStorage.getItem('auth_token');
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(savedToken ? { Authorization: `Bearer ${savedToken}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `Request failed (${res.status})`);
  }
  if (data.token) {
    localStorage.setItem('auth_token', data.token);
  }
  if (path === '/api/auth/logout') {
    localStorage.removeItem('auth_token');
  }
  return data;
}
