const router = require('express').Router();
const db = require('../db');

router.get('/', (req, res) => {
  res.json(db.prepare(`SELECT l.id, l.name, l.created_at,
      COUNT(c.id) AS members,
      SUM(CASE WHEN c.opted_out = 0 THEN 1 ELSE 0 END) AS reachable
    FROM contact_lists l LEFT JOIN contact_list_members m ON m.list_id = l.id LEFT JOIN contacts c ON c.id = m.contact_id
    GROUP BY l.id ORDER BY l.created_at DESC, l.id DESC`).all().map((r) => ({ ...r, reachable: r.reachable || 0 })));
});

router.post('/', (req, res) => {
  const name = String((req.body || {}).name || '').trim();
  if (!name) return res.status(400).json({ error: 'List name is required' });
  if (name.length > 80) return res.status(400).json({ error: 'List name is too long' });
  if (db.prepare('SELECT 1 FROM contact_lists WHERE name = ?').get(name)) return res.status(409).json({ error: 'A list with this name already exists' });
  const id = db.prepare('INSERT INTO contact_lists(name) VALUES (?)').run(name).lastInsertRowid;
  res.json({ ok: true, id });
});

router.get('/:id/sample', (req, res) => {
  const c = db.prepare(`SELECT c.name, c.phone FROM contact_list_members m JOIN contacts c ON c.id = m.contact_id
    WHERE m.list_id = ? AND c.opted_out = 0 ORDER BY c.id LIMIT 1`).get(Number(req.params.id));
  res.json(c || null);
});

router.delete('/:id', (req, res) => {
  const r = db.prepare('DELETE FROM contact_lists WHERE id = ?').run(Number(req.params.id));
  if (!r.changes) return res.status(404).json({ error: 'List not found' });
  res.json({ ok: true });
});

module.exports = router;
