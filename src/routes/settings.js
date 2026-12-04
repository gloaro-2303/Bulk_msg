const router = require('express').Router();
const settings = require('../services/settings');
const meta = require('../services/meta');
const config = require('../config');
const { MODES, mode } = require('../services/sender');
const queue = require('../services/queue');

router.get('/', (req, res) => {
  res.json({
    ...settings.all(),
    send_mode: mode(),
    env_send_mode: config.sendMode,
    credentials: meta.credentialsStatus(),
    webhook_path: '/webhook/meta',
    verify_token: config.meta.verifyToken,
    default_country_code: config.defaultCountryCode,
  });
});

router.put('/', (req, res) => {
  const b = req.body || {};
  if ('send_mode' in b) {
    if (!MODES.includes(b.send_mode)) return res.status(400).json({ error: 'Invalid send mode' });
    settings.set('send_mode', b.send_mode);
  }
  if ('rate_per_second' in b) {
    const r = parseFloat(b.rate_per_second);
    if (!(r >= 0.2 && r <= 80)) return res.status(400).json({ error: 'Rate must be between 0.2 and 80 messages per second' });
    settings.set('rate_per_second', r);
  }
  if ('cost_per_message' in b) {
    const c = parseFloat(b.cost_per_message);
    if (!(c >= 0 && c <= 100)) return res.status(400).json({ error: 'Cost per message must be between 0 and 100' });
    settings.set('cost_per_message', c);
  }
  if ('business_name' in b) {
    const n = String(b.business_name).trim();
    if (!n || n.length > 60) return res.status(400).json({ error: 'Business name must be 1–60 characters' });
    settings.set('business_name', n);
  }
  if ('currency' in b) settings.set('currency', String(b.currency).trim().toUpperCase().slice(0, 3) || 'INR');
  queue.kick();
  res.json({ ok: true, send_mode: mode() });
});

router.post('/test-connection', async (req, res) => {
  const m = mode();
  if (m === 'mock') return res.json({ ok: true, mode: m, message: 'Mock mode — no external connection needed. All systems simulated.' });
  if (m === 'n8n') {
    if (!config.n8nWebhookUrl) return res.status(400).json({ error: 'N8N_WEBHOOK_URL is not configured in .env' });
    try {
      const r = await fetch(config.n8nWebhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ test: true }), signal: AbortSignal.timeout(10000) });
      return res.json({ ok: r.ok, mode: m, message: r.ok ? `n8n webhook reachable (HTTP ${r.status})` : `n8n responded HTTP ${r.status}` });
    } catch (e) {
      return res.status(502).json({ error: 'Could not reach n8n webhook: ' + (e.cause?.code || e.message) });
    }
  }
  try {
    const info = await meta.testConnection();
    res.json({ ok: true, mode: m, message: `Connected to ${info.verified_name || 'WhatsApp number'} (${info.display_phone_number}) · quality ${info.quality_rating || 'n/a'}`, info });
  } catch (e) {
    res.status(502).json({ error: 'Meta connection failed: ' + e.message });
  }
});

module.exports = router;
