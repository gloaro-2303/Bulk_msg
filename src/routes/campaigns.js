const router = require('express').Router();
const db = require('../db');
const bus = require('../services/events');
const settings = require('../services/settings');
const { startCampaign, retryFailed } = require('../services/queue');
const { campaignStats } = require('../services/status');
const { formatPhone } = require('../services/phone');
const { nowSql } = require('../services/util');

const SELECT = `SELECT c.*, t.name AS template_name, t.body AS template_body, t.language AS template_language,
    l.name AS list_name FROM campaigns c LEFT JOIN templates t ON t.id = c.template_id LEFT JOIN contact_lists l ON l.id = c.list_id`;

router.get('/', (req, res) => {
  res.json(db.prepare(`${SELECT} ORDER BY c.created_at DESC, c.id DESC`).all());
});

router.get('/estimate', (req, res) => {
  const listId = Number(req.query.list_id);
  const r = db.prepare(`SELECT COUNT(*) total, SUM(CASE WHEN c.opted_out = 1 THEN 1 ELSE 0 END) opted_out
    FROM contact_list_members m JOIN contacts c ON c.id = m.contact_id WHERE m.list_id = ?`).get(listId);
  const cost = parseFloat(settings.get('cost_per_message')) || 0;
  const recipients = (r.total || 0) - (r.opted_out || 0);
  res.json({ total: r.total || 0, opted_out: r.opted_out || 0, recipients, cost_per_message: cost, currency: settings.get('currency'), estimated_cost: +(recipients * cost).toFixed(2) });
});

router.post('/', (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Campaign name is required' });
  if ((b.channel || 'whatsapp') !== 'whatsapp') return res.status(400).json({ error: 'SMS is coming soon — DLT registration required' });
  const tpl = db.prepare('SELECT * FROM templates WHERE id = ?').get(Number(b.template_id));
  if (!tpl) return res.status(400).json({ error: 'Please choose a template' });
  if (tpl.status !== 'APPROVED') return res.status(400).json({ error: 'Only APPROVED templates can be sent' });
  const list = db.prepare('SELECT * FROM contact_lists WHERE id = ?').get(Number(b.list_id));
  if (!list) return res.status(400).json({ error: 'Please choose a contact list' });
  const vars = Array.isArray(b.variables) ? b.variables : [];
  if (vars.length < tpl.variables_count) return res.status(400).json({ error: `This template needs ${tpl.variables_count} variable(s)` });
  for (let i = 0; i < tpl.variables_count; i++) {
    const v = vars[i] || {};
    if (v.type === 'static' && !String(v.value || '').trim()) return res.status(400).json({ error: `Variable {{${i + 1}}} is empty` });
  }
  let scheduledAt = null;
  if (b.schedule_at) {
    const d = new Date(b.schedule_at);
    if (isNaN(d)) return res.status(400).json({ error: 'Invalid schedule date' });
    if (d.getTime() < Date.now() - 60_000) return res.status(400).json({ error: 'Schedule time must be in the future' });
    scheduledAt = nowSql(d);
  }
  const id = db.prepare(`INSERT INTO campaigns(name, channel, template_id, list_id, variables, status, scheduled_at, cost_per_message)
    VALUES (?, 'whatsapp', ?, ?, ?, ?, ?, ?)`).run(name, tpl.id, list.id, JSON.stringify(vars.slice(0, tpl.variables_count)),
    scheduledAt ? 'scheduled' : 'draft', scheduledAt, parseFloat(settings.get('cost_per_message')) || 0).lastInsertRowid;
  if (!scheduledAt) {
    try { startCampaign(id); } catch (e) { return res.status(400).json({ error: e.message }); }
  }
  res.json({ ok: true, id });
});

router.get('/:id', (req, res) => {
  const c = db.prepare(`${SELECT} WHERE c.id = ?`).get(Number(req.params.id));
  if (!c) return res.status(404).json({ error: 'Campaign not found' });
  res.json({ ...c, stats: campaignStats(c.id), currency: settings.get('currency') });
});

router.get('/:id/messages', (req, res) => {
  const id = Number(req.params.id);
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const size = Math.min(200, parseInt(req.query.size, 10) || 50);
  const status = String(req.query.status || '');
  const args = [id];
  let w = 'WHERE m.campaign_id = ?';
  if (status === 'queued') w += ` AND m.status IN ('queued','sending')`;
  else if (status) { w += ' AND m.status = ?'; args.push(status); }
  const order = req.query.order === 'recent' ? 'ORDER BY COALESCE(m.read_at, m.delivered_at, m.sent_at, m.created_at) DESC, m.id DESC' : 'ORDER BY m.id';
  const total = db.prepare(`SELECT COUNT(*) n FROM messages m ${w}`).get(...args).n;
  const rows = db.prepare(`SELECT m.id, m.phone, m.status, m.error, m.wamid, m.sent_at, m.delivered_at, m.read_at, m.attempts,
      c.name AS contact_name FROM messages m LEFT JOIN contacts c ON c.id = m.contact_id ${w} ${order} LIMIT ? OFFSET ?`)
    .all(...args, size, (page - 1) * size);
  res.json({ rows, total, page, size });
});

router.get('/:id/stream', (req, res) => {
  const id = Number(req.params.id);
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 3000\n\n');
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  const c = db.prepare('SELECT status FROM campaigns WHERE id = ?').get(id);
  send('campaign', { campaignId: id, stats: campaignStats(id), status: c && c.status });
  const onMsg = (m) => { if (m.campaign_id === id) send('message', m); };
  const onCamp = (e) => { if (e.campaignId === id) send('campaign', e); };
  bus.on('message', onMsg);
  bus.on('campaign', onCamp);
  const ping = setInterval(() => res.write(': ping\n\n'), 20000);
  req.on('close', () => { clearInterval(ping); bus.off('message', onMsg); bus.off('campaign', onCamp); });
});

router.post('/:id/retry', (req, res) => {
  const c = db.prepare('SELECT id FROM campaigns WHERE id = ?').get(Number(req.params.id));
  if (!c) return res.status(404).json({ error: 'Campaign not found' });
  const n = retryFailed(c.id);
  res.json({ ok: true, retried: n });
});

router.post('/:id/cancel', (req, res) => {
  const id = Number(req.params.id);
  const c = db.prepare('SELECT status FROM campaigns WHERE id = ?').get(id);
  if (!c) return res.status(404).json({ error: 'Campaign not found' });
  if (!['scheduled', 'running', 'draft'].includes(c.status)) return res.status(400).json({ error: 'Campaign cannot be cancelled' });
  db.prepare(`UPDATE campaigns SET status='cancelled', completed_at=? WHERE id=?`).run(nowSql(), id);
  db.prepare(`UPDATE messages SET status='failed', error='Cancelled' WHERE campaign_id=? AND status='queued'`).run(id);
  res.json({ ok: true });
});

router.post('/:id/start', (req, res) => {
  const id = Number(req.params.id);
  const c = db.prepare('SELECT status FROM campaigns WHERE id = ?').get(id);
  if (!c) return res.status(404).json({ error: 'Campaign not found' });
  if (!['scheduled', 'draft'].includes(c.status)) return res.status(400).json({ error: 'Campaign already started' });
  try { const n = startCampaign(id); res.json({ ok: true, recipients: n }); } catch (e) { res.status(400).json({ error: e.message }); }
});

router.get('/:id/export.csv', (req, res) => {
  const c = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(Number(req.params.id));
  if (!c) return res.status(404).send('Campaign not found');
  const rows = db.prepare(`SELECT m.*, ct.name AS contact_name FROM messages m LEFT JOIN contacts ct ON ct.id = m.contact_id
    WHERE m.campaign_id = ? ORDER BY m.id`).all(c.id);
  const esc = (v) => (v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const lines = [['name', 'phone', 'status', 'error', 'message_id', 'sent_at', 'delivered_at', 'read_at'].join(',')];
  for (const r of rows) lines.push([r.contact_name, formatPhone(r.phone), r.status, r.error, r.wamid, r.sent_at, r.delivered_at, r.read_at].map(esc).join(','));
  const fname = c.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'campaign';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${fname}-report.csv"`);
  res.send('﻿' + lines.join('\n'));
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const c = db.prepare('SELECT status FROM campaigns WHERE id = ?').get(id);
  if (!c) return res.status(404).json({ error: 'Campaign not found' });
  if (c.status === 'running') return res.status(400).json({ error: 'Cancel the campaign before deleting it' });
  db.prepare('DELETE FROM campaigns WHERE id = ?').run(id);
  res.json({ ok: true });
});

module.exports = router;
