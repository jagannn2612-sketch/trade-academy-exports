require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const { authenticator } = require('otplib');
const QRCode = require('qrcode');

const db = require('./db');
const {
  COOKIE_NAME,
  getCookieOptions,
  signAuthToken,
  signTemp2FAToken,
  verifyToken,
  sanitizeUser,
  requireAuth,
  requireAdmin,
} = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (
        !origin ||
        origin.startsWith('http://localhost') ||
        origin.endsWith('.vercel.app') ||
        origin === FRONTEND_URL
      ) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please try again later.' },
});

const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many admin requests, please slow down.' },
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Auth: Signup (always creates role: 'user')
app.post('/api/auth/signup', authLimiter, (req, res) => {
  const { name, email, password } = req.body || {};

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare(
      `INSERT INTO users (name, email, passwordHash, role, theme, twoFactorEnabled)
       VALUES (?, ?, ?, 'user', 'classic', 0)`
    )
    .run(String(name).trim(), normalizedEmail, passwordHash);

  const created = db
    .prepare('SELECT id, name, email, role, theme, twoFactorEnabled, createdAt FROM users WHERE id = ?')
    .get(result.lastInsertRowid);

  const token = signAuthToken(created);
  res.cookie(COOKIE_NAME, token, getCookieOptions());
  return res.status(201).json({ user: sanitizeUser(created), token });
});

// Auth: Login
app.post('/api/auth/login', authLimiter, (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
  if (!user || !bcrypt.compareSync(String(password), user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  if (user.role === 'admin' && user.twoFactorEnabled) {
    const tempToken = signTemp2FAToken(user);
    return res.json({ requires2FA: true, tempToken });
  }

  const token = signAuthToken(user);
  res.cookie(COOKIE_NAME, token, getCookieOptions());
  return res.json({ user: sanitizeUser(user), token });
});

// Auth: Verify 2FA
app.post('/api/auth/verify-2fa', authLimiter, (req, res) => {
  const { tempToken, code } = req.body || {};
  if (!tempToken || !code) {
    return res.status(400).json({ error: 'Temporary token and 2FA code are required.' });
  }

  try {
    const decoded = verifyToken(tempToken);
    if (decoded.purpose !== '2fa') {
      return res.status(401).json({ error: 'Invalid 2FA token.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(decoded.id);
    if (!user || !user.twoFactorEnabled || !user.twoFactorSecret) {
      return res.status(401).json({ error: '2FA is not enabled for this account.' });
    }

    const isValid = authenticator.verify({
      token: String(code).trim(),
      secret: user.twoFactorSecret,
    });

    if (!isValid) {
      return res.status(401).json({ error: 'Invalid 2FA verification code.' });
    }

    const token = signAuthToken(user);
    res.cookie(COOKIE_NAME, token, getCookieOptions());
    return res.json({ user: sanitizeUser(user), token });
  } catch {
    return res.status(401).json({ error: 'Expired or invalid 2FA session.' });
  }
});

// Auth: Logout
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie(COOKIE_NAME, { ...getCookieOptions(), maxAge: 0 });
  res.json({ message: 'Logged out successfully' });
});

// Auth: Current user
app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// User: Update preferred catalog theme
app.patch('/api/user/theme', requireAuth, (req, res) => {
  const { theme } = req.body || {};
  const allowedThemes = ['classic', 'emerald', 'slate', 'amber'];
  if (!theme || !allowedThemes.includes(theme)) {
    return res.status(400).json({ error: `Theme must be one of: ${allowedThemes.join(', ')}` });
  }

  db.prepare('UPDATE users SET theme = ? WHERE id = ?').run(theme, req.user.id);
  const updated = db
    .prepare('SELECT id, name, email, role, theme, twoFactorEnabled, createdAt FROM users WHERE id = ?')
    .get(req.user.id);

  res.json({ user: sanitizeUser(updated) });
});

// Catalog: View items (authenticated users & admin)
app.get('/api/catalog', requireAuth, (req, res) => {
  const items = db.prepare('SELECT * FROM catalog ORDER BY id ASC').all();
  res.json({
    items: items.map((item) => ({ ...item, inStock: Boolean(item.inStock) })),
  });
});

// Admin: 2FA Setup (generate secret + QR data URL)
app.post('/api/admin/2fa/setup', adminLimiter, requireAdmin, async (req, res) => {
  try {
    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(req.user.email, 'TradeAcademy', secret);
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

    db.prepare('UPDATE users SET twoFactorSecret = ? WHERE id = ?').run(secret, req.user.id);

    res.json({ secret, qrCodeDataUrl });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate 2FA setup.' });
  }
});

// Admin: 2FA Enable (verify TOTP token and enable 2FA)
app.post('/api/admin/2fa/enable', adminLimiter, requireAdmin, (req, res) => {
  const { code } = req.body || {};
  if (!code) {
    return res.status(400).json({ error: 'Verification code is required.' });
  }

  const admin = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!admin || !admin.twoFactorSecret) {
    return res.status(400).json({ error: '2FA setup has not been initiated.' });
  }

  const isValid = authenticator.verify({
    token: String(code).trim(),
    secret: admin.twoFactorSecret,
  });

  if (!isValid) {
    return res.status(400).json({ error: 'Invalid verification code.' });
  }

  db.prepare('UPDATE users SET twoFactorEnabled = 1 WHERE id = ?').run(req.user.id);
  const updated = db
    .prepare('SELECT id, name, email, role, theme, twoFactorEnabled, createdAt FROM users WHERE id = ?')
    .get(req.user.id);

  res.json({ user: sanitizeUser(updated), message: '2FA enabled successfully.' });
});

// Admin: Create catalog item
app.post('/api/admin/catalog', adminLimiter, requireAdmin, (req, res) => {
  const { title, category, type, price, unit, moq, description, hsCode, origin, inStock } = req.body || {};

  if (!title || !category || price === undefined || !description) {
    return res.status(400).json({ error: 'Title, category, price, and description are required.' });
  }

  const numericPrice = Number(String(price).replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(numericPrice) || numericPrice < 0) {
    return res.status(400).json({ error: 'Please enter a valid numeric price.' });
  }

  const result = db
    .prepare(
      `INSERT INTO catalog (title, category, type, price, unit, moq, description, hsCode, origin, inStock)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(title).trim(),
      String(category).trim(),
      type ? String(type).trim() : 'product',
      numericPrice,
      unit ? String(unit).trim() : 'unit',
      moq ? String(moq).trim() : '1',
      String(description).trim(),
      hsCode ? String(hsCode).trim() : '',
      origin ? String(origin).trim() : '',
      inStock === false ? 0 : 1
    );

  const created = db.prepare('SELECT * FROM catalog WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ item: { ...created, inStock: Boolean(created.inStock) } });
});

// Admin: Update catalog item
app.put('/api/admin/catalog/:id', adminLimiter, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM catalog WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Catalog item not found.' });
  }

  const { title, category, type, price, unit, moq, description, hsCode, origin, inStock } = req.body || {};

  db.prepare(
    `UPDATE catalog
     SET title = ?, category = ?, type = ?, price = ?, unit = ?, moq = ?,
         description = ?, hsCode = ?, origin = ?, inStock = ?, updatedAt = datetime('now')
     WHERE id = ?`
  ).run(
    title !== undefined ? String(title).trim() : existing.title,
    category !== undefined ? String(category).trim() : existing.category,
    type !== undefined ? String(type).trim() : existing.type,
    price !== undefined ? Number(price) : existing.price,
    unit !== undefined ? String(unit).trim() : existing.unit,
    moq !== undefined ? String(moq).trim() : existing.moq,
    description !== undefined ? String(description).trim() : existing.description,
    hsCode !== undefined ? String(hsCode).trim() : existing.hsCode,
    origin !== undefined ? String(origin).trim() : existing.origin,
    inStock !== undefined ? (inStock ? 1 : 0) : existing.inStock,
    id
  );

  const updated = db.prepare('SELECT * FROM catalog WHERE id = ?').get(id);
  res.json({ item: { ...updated, inStock: Boolean(updated.inStock) } });
});

// Admin: Delete catalog item
app.delete('/api/admin/catalog/:id', adminLimiter, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM catalog WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Catalog item not found.' });
  }

  db.prepare('DELETE FROM catalog WHERE id = ?').run(id);
  res.json({ message: 'Catalog item deleted successfully.' });
});

// Admin: List registered users (without password hashes)
app.get('/api/admin/users', adminLimiter, requireAdmin, (req, res) => {
  const users = db
    .prepare('SELECT id, name, email, role, theme, twoFactorEnabled, createdAt FROM users ORDER BY id ASC')
    .all();

  res.json({ users: users.map(sanitizeUser) });
});

// User: Place Order / Inquiry
app.post('/api/orders', requireAuth, (req, res) => {
  const { catalogId, quantity, phone, notes } = req.body || {};
  if (!catalogId || !quantity || !phone) {
    return res.status(400).json({ error: 'Item, quantity, and phone/WhatsApp number are required.' });
  }

  const item = db.prepare('SELECT id, title FROM catalog WHERE id = ?').get(Number(catalogId));
  if (!item) {
    return res.status(404).json({ error: 'Catalog item not found.' });
  }

  const result = db
    .prepare(
      `INSERT INTO orders (userId, userName, userEmail, catalogId, itemTitle, quantity, phone, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      req.user.name,
      req.user.email,
      item.id,
      item.title,
      String(quantity).trim(),
      String(phone).trim(),
      notes ? String(notes).trim() : ''
    );

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ order });
});

// Admin: List all orders / inquiries
app.get('/api/admin/orders', adminLimiter, requireAdmin, (req, res) => {
  const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
  res.json({ orders });
});

// Admin: Update order / CRM lead
app.patch('/api/admin/orders/:id', adminLimiter, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { status, adminNotes, followUpDate } = req.body || {};
  const allowed = ['new', 'pending', 'contacted', 'quoted', 'won', 'completed', 'closed'];
  if (status !== undefined && !allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Order not found.' });
  }
  db.prepare(
    'UPDATE orders SET status = ?, adminNotes = ?, followUpDate = ? WHERE id = ?'
  ).run(
    status !== undefined ? status : existing.status,
    adminNotes !== undefined ? String(adminNotes) : (existing.adminNotes || ''),
    followUpDate !== undefined ? String(followUpDate) : (existing.followUpDate || ''),
    id
  );
  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  res.json({ order: updated });
});

app.listen(PORT, () => {
  console.log(`TradeAcademy backend running on port ${PORT}`);
});
