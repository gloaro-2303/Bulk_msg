// Applies message status changes (from Meta webhooks, mock simulator, n8n callbacks)
// and keeps campaign counters in sync. Emits SSE events.
const db = require('../db');
const bus = require('./events');
const { nowSql } = require('./util');

const RANK = { queued: 0, sending: 1, sent: 2, delivered: 3, read: 4, failed: 5 };

function campaignStats(campaignId) {
  const r = db.prepare(`
    SELECT COUNT(*) AS total,
      SUM(CASE WHEN status IN ('queued','sending') THEN 1 ELSE 0 END) AS queued,
      SUM(CASE WHEN sent_at IS NOT NULL OR status IN ('sent','delivered','read') THEN 1 ELSE 0 END) AS sent,
      SUM(CASE WHEN status IN ('delivered','read') THEN 1 ELSE 0 END) AS delivered,
      SUM(CASE WHEN status = 'read' THEN 1 ELSE 0 END) AS read,
      SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed
    FROM messages WHERE campaign_id = ?`).get(campaignId);
  const out = {};
  for (const k of Object.keys(r)) out[k] = r[k] || 0;
  return out;
}

function syncCampaign(campaignId) {
  const s = campaignStats(campaignId);
  db.prepare(`UPDATE campaigns SET sent_count=?, delivered_count=?, read_count=?, failed_count=? WHERE id=?`)
    .run(s.sent, s.delivered, s.read, s.failed, campaignId);
  const c = db.prepare('SELECT status FROM campaigns WHERE id=?').get(campaignId);
  bus.emit('campaign', { campaignId, stats: s, status: c && c.status });
  return s;
}

function messageRow(id) {
  return db.prepare(`SELECT m.id, m.campaign_id, m.phone, m.status, m.error, m.wamid, m.sent_at, m.delivered_at, m.read_at,
      c.name AS contact_name FROM messages m LEFT JOIN contacts c ON c.id = m.contact_id WHERE m.id = ?`).get(id);
}

function emitMessage(id) {
  const row = messageRow(id);
  if (row) bus.emit('message', row);
  return row;
}

/** Update by wamid (webhook / mock). Only moves status forward. */
function applyStatusByWamid(wamid, status, { error = null, timestamp = null } = {}) {
  const m = db.prepare('SELECT id, campaign_id, status FROM messages WHERE wamid = ?').get(wamid);
  if (!m) return false;
  if (!(status in RANK)) return false;
  // forward-only, but 'failed' may only override queued/sending/sent
  if (status === 'failed') {
    if (['delivered', 'read', 'failed'].includes(m.status)) return false;
  } else if (m.status === 'failed' || RANK[status] <= RANK[m.status]) {
    return false;
  }
  const ts = timestamp ? nowSql(new Date(Number(timestamp) * 1000)) : nowSql();
  const col = { sent: 'sent_at', delivered: 'delivered_at', read: 'read_at' }[status];
  if (col) {
    db.prepare(`UPDATE messages SET status=?, ${col}=COALESCE(${col}, ?), error=NULL WHERE id=?`).run(status, ts, m.id);
    if (status === 'read') db.prepare('UPDATE messages SET delivered_at = COALESCE(delivered_at, ?) WHERE id=?').run(ts, m.id);
    if (status !== 'sent') db.prepare('UPDATE messages SET sent_at = COALESCE(sent_at, ?) WHERE id=?').run(ts, m.id);
  } else {
    db.prepare('UPDATE messages SET status=?, error=? WHERE id=?').run(status, error || 'Failed', m.id);
  }
  emitMessage(m.id);
  syncCampaign(m.campaign_id);
  return true;
}

module.exports = { applyStatusByWamid, syncCampaign, campaignStats, emitMessage, messageRow };
