const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'db.sqlite');
const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    passwordHash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    theme TEXT NOT NULL DEFAULT 'classic',
    twoFactorEnabled INTEGER NOT NULL DEFAULT 0,
    twoFactorSecret TEXT,
    createdAt TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS catalog (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'product',
    price REAL NOT NULL,
    unit TEXT NOT NULL DEFAULT 'unit',
    moq TEXT NOT NULL DEFAULT '1',
    description TEXT NOT NULL,
    hsCode TEXT,
    origin TEXT,
    inStock INTEGER NOT NULL DEFAULT 1,
    createdAt TEXT NOT NULL DEFAULT (datetime('now')),
    updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId INTEGER NOT NULL,
    userName TEXT NOT NULL,
    userEmail TEXT NOT NULL,
    catalogId INTEGER NOT NULL,
    itemTitle TEXT NOT NULL,
    quantity TEXT NOT NULL,
    phone TEXT NOT NULL,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    adminNotes TEXT DEFAULT '',
    followUpDate TEXT DEFAULT '',
    createdAt TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

try {
  db.exec(`ALTER TABLE orders ADD COLUMN adminNotes TEXT DEFAULT '';`);
} catch {}
try {
  db.exec(`ALTER TABLE orders ADD COLUMN followUpDate TEXT DEFAULT '';`);
} catch {}

function seedDatabase() {
  const adminEmail = 'admin@tradeacademy.com';
  const existingAdmin = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(adminEmail);

  if (!existingAdmin) {
    const passwordHash = bcrypt.hashSync('Admin@12345', 10);
    db.prepare(
      `INSERT INTO users (name, email, passwordHash, role, theme, twoFactorEnabled)
       VALUES (?, ?, ?, 'admin', 'classic', 0)`
    ).run('Trade Academy Admin', adminEmail, passwordHash);
  }

  const catalogCount = db.prepare('SELECT COUNT(*) AS count FROM catalog').get();
  if (catalogCount.count === 0) {
    const insertItem = db.prepare(`
      INSERT INTO catalog (title, category, type, price, unit, moq, description, hsCode, origin, inStock)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const items = [
      [
        'Export-Import Masterclass',
        'Trade Education',
        'course',
        299.0,
        'seat',
        '1',
        'Comprehensive 8-week live & recorded curriculum covering customs clearance, letters of credit, buyer sourcing, and international trade compliance.',
        'N/A',
        'Online / Global',
        1,
      ],
      [
        'HS Code & Customs Guide',
        'Compliance & Documentation',
        'resource',
        79.0,
        'license',
        '1',
        'Updated 2026 harmonized tariff classification handbook with duty-rate lookup templates and commercial invoice checklists.',
        '4901.99',
        'Digital Edition',
        1,
      ],
      [
        'Organic Spices Bulk Export',
        'Agro Commodities',
        'product',
        1850.0,
        'metric ton',
        '2 MT',
        'Lab-tested, USDA & EU organic certified turmeric, cardamom, and black pepper packed in moisture-barrier export bags.',
        '0910.30',
        'India',
        1,
      ],
      [
        'Handcrafted Textiles Lot',
        'Apparel & Fabrics',
        'product',
        3200.0,
        'lot (500 pcs)',
        '1 lot',
        'Artisanal handloom cotton & linen home textiles with OEKO-TEX certification, ready for boutique retail or private-label export.',
        '6302.31',
        'India',
        1,
      ],
      [
        'International Freight & Incoterms Kit',
        'Logistics & Operations',
        'resource',
        149.0,
        'kit',
        '1',
        'Practical SOPs, Incoterms 2020 risk-transfer matrices, Bill of Lading templates, and freight forwarder negotiation scripts.',
        '4901.99',
        'Digital + Print',
        1,
      ],
      [
        'Cold-Chain Agro Produce',
        'Perishable Exports',
        'product',
        2400.0,
        'reefer pallet',
        '4 pallets',
        'Temperature-controlled export-grade Alphonso mangoes and pomegranates with phytosanitary certification and air/sea cold-chain logistics.',
        '0804.50',
        'India',
        1,
      ],
    ];

    for (const item of items) {
      insertItem.run(...item);
    }
  }
}

seedDatabase();

module.exports = db;
