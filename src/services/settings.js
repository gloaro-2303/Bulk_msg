const db = require('../db');
const config = require('../config');

const DEFAULTS = {
  send_mode: () => config.sendMode,
  rate_per_second: () => String(config.sendRatePerSecond),
  cost_per_message: () => '0.78',
  currency: () => 'INR',
  business_name: () => 'GLOARO BULK MSG Demo Store',
};

function get(key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (row && row.value !== null && row.value !== '') return row.value;
  return DEFAULTS[key] ? DEFAULTS[key]() : null;
}
function set(key, value) {
  db.prepare('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
}
function all() {
  const out = {};
  for (const k of Object.keys(DEFAULTS)) out[k] = get(k);
  return out;
}
module.exports = { get, set, all };
