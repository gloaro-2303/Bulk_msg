const router = require('express').Router();
const db = require('../db');

const RESERVED = ['stop', 'start', 'unsubscribe'];
function validate(b) {
  const keyword = String(b.keyword || '').trim();
  const reply = String(b.reply_text || '').trim();
  if (!keyword) return 'Keyword is required';
  if (keyword.length > 40) return 'Keyword must be 40 characters or fewer';
  if (RESERVED.includes(keyword.toLowerCase())) return `"${keyword.toUpperCase()}" is a built-in keyword`;
  if (!reply) return 'Reply text is required';
  if (reply.length > 1000) return 'Reply must be 1000 characters or fewer';
  return null;
}

router.get('/', (req, res) => res.json(db.prepare('SELECT * FROM auto_replies ORDER BY id').all()));

router.post('/', (req, res) => {
  const err = validate(req.body || {});
  if (err) return res.status(400).json({ error: err });
  const kw = req.body.keyword.trim().toUpperCase();
  if (db.prepare('SELECT 1 FROM auto_replies WHERE upper(keyword) = ?').get(kw)) return res.status(409).json({ error: 'A rule for this keyword already exists' });
  const id = db.prepare('INSERT INTO auto_replies(keyword, reply_text, enabled) VALUES (?,?,?)').run(kw, req.body.reply_text.trim(), req.body.enabled === false ? 0 : 1).lastInsertRowid;
  res.json({ ok: true, id });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const r = db.prepare('SELECT * FROM auto_replies WHERE id = ?').get(id);
  if (!r) return res.status(404).json({ error: 'Rule not found' });
  const b = { keyword: r.keyword, reply_text: r.reply_text, ...req.body };
  const err = validate(b);
  if (err) return res.status(400).json({ error: err });
  const kw = b.keyword.trim().toUpperCase();
  if (db.prepare('SELECT 1 FROM auto_replies WHERE upper(keyword) = ? AND id <> ?').get(kw, id)) return res.status(409).json({ error: 'A rule for this keyword already exists' });
  const enabled = 'enabled' in req.body ? (req.body.enabled ? 1 : 0) : r.enabled;
  db.prepare('UPDATE auto_replies SET keyword=?, reply_text=?, enabled=? WHERE id=?').run(kw, b.reply_text.trim(), enabled, id);
  res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  const r = db.prepare('DELETE FROM auto_replies WHERE id = ?').run(Number(req.params.id));
  if (!r.changes) return res.status(404).json({ error: 'Rule not found' });
  res.json({ ok: true });
});

module.exports = router;
