const router = require('express').Router();
const config = require('../config');
const { applyStatusByWamid } = require('../services/status');
const { handleInbound } = require('../services/inbound');

// Verification handshake
router.get('/meta', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === config.meta.verifyToken) return res.status(200).send(String(challenge));
  res.sendStatus(403);
});

// Events: respond 200 immediately, process afterwards
router.post('/meta', (req, res) => {
  res.sendStatus(200);
  const body = req.body || {};
  setImmediate(() => {
    try {
      for (const entry of body.entry || []) {
        for (const change of entry.changes || []) {
          const v = change.value || {};
          for (const s of v.statuses || []) {
            const err = s.errors && s.errors[0];
            const msg = err ? `${err.title || err.message || 'Failed'}${err.error_data?.details ? ' — ' + err.error_data.details : ''} (code ${err.code})` : null;
            applyStatusByWamid(s.id, s.status, { error: msg, timestamp: s.timestamp });
          }
          const names = Object.fromEntries((v.contacts || []).map((c) => [c.wa_id, c.profile?.name]));
          for (const m of v.messages || []) {
            const text = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? `[${m.type}]`;
            handleInbound({ from: m.from, text, wamid: m.id, name: names[m.from], timestamp: m.timestamp }).catch((e) => console.error('[webhook] inbound error', e.message));
          }
        }
      }
    } catch (e) {
      console.error('[webhook] processing error', e.message);
    }
  });
});

module.exports = router;
