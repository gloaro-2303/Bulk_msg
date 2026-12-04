const fs = require('fs');
const path = require('path');
const config = require('../config');

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

let db;
try {
  const Database = require('better-sqlite3');
  db = new Database(config.dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
} catch (e) {
  // Fallback: Node's built-in SQLite (Node 22.5+) wrapped to the better-sqlite3 API subset we use.
  console.warn('[db] better-sqlite3 unavailable (' + e.message.split('\n')[0] + '), using node:sqlite');
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(config.dbPath);
  raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const norm = (args) => args.map((a) => (typeof a === 'boolean' ? (a ? 1 : 0) : a === undefined ? null : a));
  db = {
    exec: (sql) => raw.exec(sql),
    pragma: (p) => raw.exec('PRAGMA ' + p),
    prepare(sql) {
      const st = raw.prepare(sql);
      return {
        run: (...a) => { const r = st.run(...norm(a)); return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) }; },
        get: (...a) => st.get(...norm(a)),
        all: (...a) => st.all(...norm(a)),
      };
    },
    transaction(fn) {
      return (...args) => {
        raw.exec('BEGIN');
        try { const r = fn(...args); raw.exec('COMMIT'); return r; } catch (err) { raw.exec('ROLLBACK'); throw err; }
      };
    },
  };
}

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  phone TEXT UNIQUE NOT NULL,
  tags TEXT DEFAULT '',
  opted_out INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS contact_lists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS contact_list_members (
  list_id INTEGER NOT NULL REFERENCES contact_lists(id) ON DELETE CASCADE,
  contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  PRIMARY KEY (list_id, contact_id)
);
CREATE TABLE IF NOT EXISTS templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  category TEXT DEFAULT 'MARKETING',
  body TEXT NOT NULL,
  header TEXT,
  footer TEXT,
  variables_count INTEGER DEFAULT 0,
  status TEXT DEFAULT 'APPROVED',
  source TEXT DEFAULT 'manual',
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(name, language)
);
CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'whatsapp',
  template_id INTEGER REFERENCES templates(id) ON DELETE SET NULL,
  list_id INTEGER REFERENCES contact_lists(id) ON DELETE SET NULL,
  variables TEXT DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft',
  scheduled_at TEXT,
  started_at TEXT,
  completed_at TEXT,
  total INTEGER DEFAULT 0,
  sent_count INTEGER DEFAULT 0,
  delivered_count INTEGER DEFAULT 0,
  read_count INTEGER DEFAULT 0,
  failed_count INTEGER DEFAULT 0,
  skipped_count INTEGER DEFAULT 0,
  cost_per_message REAL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  contact_id INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
  phone TEXT NOT NULL,
  wamid TEXT,
  status TEXT NOT NULL DEFAULT 'queued',
  error TEXT,
  attempts INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  sent_at TEXT,
  delivered_at TEXT,
  read_at TEXT,
  replied_at TEXT,
  next_attempt_at TEXT,
  UNIQUE(campaign_id, phone)
);
CREATE INDEX IF NOT EXISTS idx_messages_wamid ON messages(wamid);
CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(campaign_id, status);
CREATE TABLE IF NOT EXISTS inbound_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_phone TEXT NOT NULL,
  contact_name TEXT,
  text TEXT,
  wamid TEXT,
  auto_reply TEXT,
  received_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS auto_replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  keyword TEXT NOT NULL UNIQUE,
  reply_text TEXT NOT NULL,
  enabled INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
`);

module.exports = db;
