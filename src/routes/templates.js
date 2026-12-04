const router = require('express').Router();
const db = require('../db');
const meta = require('../services/meta');
const { mode } = require('../services/sender');

router.get('/', (req, res) => {
  res.json(db.prepare('SELECT * FROM templates ORDER BY created_at DESC, id DESC').all());
});

router.post('/', (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim().toLowerCase();
  const body = String(b.body || '').trim();
  if (!/^[a-z0-9_]{1,512}$/.test(name)) return res.status(400).json({ error: 'Template name must use lowercase letters, numbers and underscores only' });
  if (!body) return res.status(400).json({ error: 'Template body is required' });
  if (body.length > 1024) return res.status(400).json({ error: 'Template body must be 1024 characters or fewer' });
  const nums = [...body.matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) => Number(m[1]));
  const uniq = [...new Set(nums)].sort((a, b) => a - b);
  if (uniq.some((n, i) => n !== i + 1)) return res.status(400).json({ error: 'Variables must be numbered in order: {{1}}, {{2}}, …' });
  const language = String(b.language || 'en').trim();
  const category = ['MARKETING', 'UTILITY', 'AUTHENTICATION'].includes(b.category) ? b.category : 'MARKETING';
  if (db.prepare('SELECT 1 FROM templates WHERE name = ? AND language = ?').get(name, language)) {
    return res.status(409).json({ error: 'A template with this name and language already exists' });
  }
  const id = db.prepare(`INSERT INTO templates(name, language, category, body, header, footer, variables_count, status, source)
    VALUES (?,?,?,?,?,?,?, 'APPROVED', 'manual')`).run(name, language, category, body, b.header || null, b.footer || null, uniq.length).lastInsertRowid;
  res.json({ ok: true, id });
});

router.delete('/:id', (req, res) => {
  const r = db.prepare('DELETE FROM templates WHERE id = ?').run(Number(req.params.id));
  if (!r.changes) return res.status(404).json({ error: 'Template not found' });
  res.json({ ok: true });
});

router.post('/sync', async (req, res) => {
  if (mode() !== 'direct') return res.status(400).json({ error: 'Sync from Meta is available in Direct mode only. Switch mode in Settings.' });
  try {
    const list = await meta.fetchTemplates();
    const up = db.prepare(`INSERT INTO templates(name, language, category, body, header, footer, variables_count, status, source)
      VALUES (@name, @language, @category, @body, @header, @footer, @variables_count, @status, 'meta')
      ON CONFLICT(name, language) DO UPDATE SET category=excluded.category, body=excluded.body, header=excluded.header,
        footer=excluded.footer, variables_count=excluded.variables_count, status=excluded.status, source='meta'`);
    db.transaction(() => list.forEach((t) => up.run(t)))();
    res.json({ ok: true, count: list.length });
  } catch (e) {
    res.status(502).json({ error: 'Meta sync failed: ' + e.message });
  }
});

module.exports = router;
