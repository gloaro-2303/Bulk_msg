// Inbound message handling: store, built-in STOP opt-out, keyword auto-replies.
const db = require('../db');
const bus = require('./events');
const { getSender } = require('./sender');
const { nowSql } = require('./util');

const STOP_WORDS = ['stop', 'unsubscribe', 'stop all', 'opt out', 'optout'];

async function handleInbound({ from, text, wamid = null, name = null, timestamp = null }) {
  const phone = String(from).replace(/\D/g, '');
  const body = String(text || '').trim();
  const contact = db.prepare('SELECT id, name FROM contacts WHERE phone = ?').get(phone);
  const receivedAt = timestamp ? nowSql(new Date(Number(timestamp) * 1000)) : nowSql();

  if (wamid && db.prepare('SELECT 1 FROM inbound_messages WHERE wamid = ?').get(wamid)) return null; // dedupe webhook retries

  let reply = null;
  const norm = body.toLowerCase();
  if (STOP_WORDS.includes(norm)) {
    if (contact) db.prepare('UPDATE contacts SET opted_out = 1 WHERE id = ?').run(contact.id);
    reply = 'You have been unsubscribed and will not receive further messages. Reply START to subscribe again.';
  } else if (norm === 'start') {
    if (contact) db.prepare('UPDATE contacts SET opted_out = 0 WHERE id = ?').run(contact.id);
    reply = 'Welcome back! You are subscribed again.';
  } else {
    const rules = db.prepare('SELECT keyword, reply_text FROM auto_replies WHERE enabled = 1').all();
    const rule = rules.find((r) => {
      const k = r.keyword.trim().toLowerCase();
      return norm === k || new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(norm);
    });
    if (rule) reply = rule.reply_text;
  }

  const info = db.prepare('INSERT INTO inbound_messages(from_phone, contact_name, text, wamid, auto_reply, received_at) VALUES (?,?,?,?,?,?)')
    .run(phone, contact?.name || name || null, body, wamid, reply, receivedAt);

  // Mark the latest campaign message to this phone as replied (for the funnel)
  db.prepare(`UPDATE messages SET replied_at = COALESCE(replied_at, ?) WHERE id = (
      SELECT id FROM messages WHERE phone = ? AND sent_at IS NOT NULL ORDER BY sent_at DESC LIMIT 1)`).run(receivedAt, phone);

  if (reply) {
    try {
      await getSender().sendText({ to: phone, text: reply }); // within 24h service window: free-form text allowed
    } catch (e) {
      console.warn('[inbound] auto-reply failed:', e.message);
      db.prepare('UPDATE inbound_messages SET auto_reply = ? WHERE id = ?').run(`(failed to send) ${reply}`, info.lastInsertRowid);
    }
  }
  bus.emit('inbound', { id: info.lastInsertRowid });
  return { id: info.lastInsertRowid, reply };
}

module.exports = { handleInbound };
