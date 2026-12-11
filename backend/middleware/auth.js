const jwt = require('jsonwebtoken');
const db = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_fallback_secret_change_in_production';
const COOKIE_NAME = 'token';

function getCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/',
  };
}

function signAuthToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function signTemp2FAToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, purpose: '2fa' },
    JWT_SECRET,
    { expiresIn: '5m' }
  );
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    theme: row.theme,
    twoFactorEnabled: Boolean(row.twoFactorEnabled),
    createdAt: row.createdAt,
  };
}

function requireAuth(req, res, next) {
  const bearer =
    req.headers.authorization && req.headers.authorization.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : null;
  const token = (req.cookies && req.cookies[COOKIE_NAME]) || bearer;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const decoded = verifyToken(token);
    if (decoded.purpose === '2fa') {
      return res.status(401).json({ error: 'Two-factor verification incomplete' });
    }

    const user = db
      .prepare('SELECT id, name, email, role, theme, twoFactorEnabled, createdAt FROM users WHERE id = ?')
      .get(decoded.id);

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = sanitizeUser(user);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    next();
  });
}

module.exports = {
  COOKIE_NAME,
  getCookieOptions,
  signAuthToken,
  signTemp2FAToken,
  verifyToken,
  sanitizeUser,
  requireAuth,
  requireAdmin,
};
