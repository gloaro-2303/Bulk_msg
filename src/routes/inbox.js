const router = require('express').Router();
const db = require('../db');
const { handleInbound } = require('../services/inbound');
const { normalizePhone } = require('../services/phone');
const { mode } = require('../services/sender');

router.get('/', (req, res) => {
  const limit = Math.min(500, parseInt(req.query.limit, 10) || 200);
  const rows = db.prepare(`SELECT i.*, COALESCE(c.name, i.contact_name) AS name, c.opted_out FROM inbound_messages i
    LEFT JOIN contacts c ON c.phone = i.from_phone ORDER BY i.received_at DESC, i.id DESC LIMIT ?`).all(limit);
  res.json(rows);
});

// Demo helper: simulate an inbound WhatsApp message (mock mode only)
router.post('/simulate', async (req, res) => {
  if (mode() !== 'mock') return res.status(400).json({ error: 'Simulation is available in Mock mode only' });
  const { phone, text } = req.body || {};
  const p = normalizePhone(phone);
  if (!p) return res.status(400).json({ error: 'Please enter a valid phone number' });
  if (!String(text || '').trim()) return res.status(400).json({ error: 'Message text is required' });
  const r = await handleInbound({ from: p, text: String(text).slice(0, 1000) });
  res.json({ ok: true, ...r });
});

module.exports = router;
