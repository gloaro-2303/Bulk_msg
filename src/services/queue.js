// In-process, DB-backed send queue. Throttled to rate_per_second, resumes "running" campaigns after restart.
const db = require('../db');
const settings = require('./settings');
const { getSender } = require('./sender');
const { syncCampaign, emitMessage } = require('./status');
const { nowSql } = require('./util');

const MAX_ATTEMPTS = 3;
const MAX_INFLIGHT = 10;
let inflight = 0;
let timer = null;
let started = false;

function resolveVariables(mapping, contact) {
  return (mapping || []).map((v) => {
    if (!v || v.type === 'static') return (v && v.value) || '';
    const name = (contact.name || '').trim();
    switch (v.field) {
      case 'name': return name || v.fallback || 'Customer';
      case 'first_name': return name.split(/\s+/)[0] || v.fallback || 'Customer';
      case 'phone': return '+' + contact.phone;
      default: return v.fallback || '';
    }
  });
}

/** Build the recipient rows for a campaign and mark it running. */
function startCampaign(campaignId) {
  const c = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
  if (!c) throw new Error('Campaign not found');
  if (!c.list_id) throw new Error('Campaign has no contact list');
  const tx = db.transaction(() => {
    const members = db.prepare(`SELECT ct.id, ct.phone, ct.opted_out FROM contact_list_members m
      JOIN contacts ct ON ct.id = m.contact_id WHERE m.list_id = ? ORDER BY ct.id`).all(c.list_id);
    const ins = db.prepare('INSERT OR IGNORE INTO messages(campaign_id, contact_id, phone, status) VALUES (?,?,?,\'queued\')');
    let skipped = 0;
    for (const m of members) {
      if (m.opted_out) { skipped++; continue; }
      ins.run(c.id, m.id, m.phone); // UNIQUE(campaign_id, phone) => never twice
    }
    const total = db.prepare('SELECT COUNT(*) n FROM messages WHERE campaign_id = ?').get(c.id).n;
    db.prepare(`UPDATE campaigns SET status='running', started_at=COALESCE(started_at, ?), total=?, skipped_count=? WHERE id=?`)
      .run(nowSql(), total, skipped, c.id);
    return total;
  });
  const total = tx();
  if (total === 0) {
    db.prepare(`UPDATE campaigns SET status='completed', completed_at=? WHERE id=?`).run(nowSql(), campaignId);
  }
  syncCampaign(campaignId);
  kick();
  return total;
}

function retryFailed(campaignId) {
  const r = db.prepare(`UPDATE messages SET status='queued', error=NULL, wamid=NULL, attempts=0, next_attempt_at=NULL,
      sent_at=NULL, delivered_at=NULL, read_at=NULL WHERE campaign_id=? AND status='failed'`).run(campaignId);
  if (r.changes) {
    db.prepare(`UPDATE campaigns SET status='running', completed_at=NULL WHERE id=?`).run(campaignId);
    syncCampaign(campaignId);
    kick();
  }
  return r.changes;
}

function claimNext() {
  const now = nowSql();
  const row = db.prepare(`SELECT m.id FROM messages m JOIN campaigns c ON c.id = m.campaign_id
      WHERE c.status = 'running' AND m.status = 'queued' AND (m.next_attempt_at IS NULL OR m.next_attempt_at <= ?)
      ORDER BY m.id LIMIT 1`).get(now);
  if (!row) return null;
  const r = db.prepare(`UPDATE messages SET status='sending', attempts = attempts + 1 WHERE id=? AND status='queued'`).run(row.id);
  if (!r.changes) return null;
  return db.prepare(`SELECT m.*, ct.name AS contact_name, c.variables, c.channel, t.name AS template_name, t.language
      FROM messages m JOIN campaigns c ON c.id = m.campaign_id
      LEFT JOIN contacts ct ON ct.id = m.contact_id
      LEFT JOIN templates t ON t.id = c.template_id WHERE m.id = ?`).get(row.id);
}

async function processMessage(msg) {
  inflight++;
  try {
    if (!msg.template_name) throw Object.assign(new Error('Template no longer exists'), { transient: false });
    let mapping = [];
    try { mapping = JSON.parse(msg.variables || '[]'); } catch { /* ignore */ }
    const variables = resolveVariables(mapping, { name: msg.contact_name, phone: msg.phone });
    const { messageId } = await getSender().sendTemplate({
      campaignId: msg.campaign_id, to: msg.phone, templateName: msg.template_name, languageCode: msg.language, variables,
    });
    if (!messageId) throw Object.assign(new Error('Provider returned no message id'), { transient: false });
    // Keep status 'sent' pending webhook confirmation; sent_at set when provider accepts.
    db.prepare(`UPDATE messages SET wamid=?, status=CASE WHEN status='sending' THEN 'sent' ELSE status END,
        sent_at=COALESCE(sent_at, ?), error=NULL WHERE id=?`).run(messageId, nowSql(), msg.id);
  } catch (e) {
    const transient = !!e.transient;
    if (transient && msg.attempts < MAX_ATTEMPTS) {
      const backoffMs = 2000 * Math.pow(2, msg.attempts - 1) + Math.random() * 500;
      db.prepare(`UPDATE messages SET status='queued', error=?, next_attempt_at=? WHERE id=?`)
        .run(`Retrying (attempt ${msg.attempts}/${MAX_ATTEMPTS}): ${e.message}`, nowSql(new Date(Date.now() + backoffMs)), msg.id);
    } else {
      db.prepare(`UPDATE messages SET status='failed', error=? WHERE id=?`).run(String(e.message).slice(0, 500), msg.id);
    }
  } finally {
    inflight--;
    emitMessage(msg.id);
    syncCampaign(msg.campaign_id);
    maybeComplete(msg.campaign_id);
  }
}

function maybeComplete(campaignId) {
  const pending = db.prepare(`SELECT COUNT(*) n FROM messages WHERE campaign_id=? AND status IN ('queued','sending')`).get(campaignId).n;
  if (pending === 0) {
    const r = db.prepare(`UPDATE campaigns SET status='completed', completed_at=? WHERE id=? AND status='running'`).run(nowSql(), campaignId);
    if (r.changes) syncCampaign(campaignId);
  }
}

function interval() {
  const rate = Math.max(0.2, Math.min(80, parseFloat(settings.get('rate_per_second')) || 5));
  return 1000 / rate;
}

function tick() {
  timer = null;
  let next = interval();
  try {
    if (inflight < MAX_INFLIGHT) {
      const msg = claimNext();
      if (msg) processMessage(msg);
      else next = 1000; // idle poll
    }
  } catch (e) {
    console.error('[queue] tick error', e);
  }
  timer = setTimeout(tick, next);
}

function kick() {
  if (!started) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(tick, 0);
}

function init() {
  // Messages stuck in 'sending' at shutdown may or may not have reached the provider.
  // To guarantee we never double-send, mark them failed; the user can explicitly "Retry failed".
  const stuck = db.prepare(`UPDATE messages SET status='failed', error='Interrupted by server restart — use Retry failed'
      WHERE status='sending'`).run();
  if (stuck.changes) console.log(`[queue] marked ${stuck.changes} interrupted message(s) as failed`);
  const running = db.prepare(`SELECT id FROM campaigns WHERE status='running'`).all();
  for (const c of running) { syncCampaign(c.id); maybeComplete(c.id); }
  if (running.length) console.log(`[queue] resuming ${running.length} running campaign(s)`);
  started = true;
  kick();
}

module.exports = { init, startCampaign, retryFailed, kick, resolveVariables };
