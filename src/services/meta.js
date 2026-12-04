// Meta WhatsApp Cloud API helpers. Never logs the access token.
const config = require('../config');

const base = () => `https://graph.facebook.com/${config.meta.graphVersion}`;

class SendError extends Error {
  constructor(message, { transient = false, code = null, status = null } = {}) {
    super(message);
    this.transient = transient;
    this.code = code;
    this.status = status;
  }
}

async function graph(path, { method = 'GET', body } = {}) {
  if (!config.meta.accessToken) throw new SendError('META_ACCESS_TOKEN is not configured');
  let res;
  try {
    res = await fetch(base() + path, {
      method,
      headers: { Authorization: `Bearer ${config.meta.accessToken}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
  } catch (e) {
    throw new SendError('Network error contacting Meta: ' + (e.cause?.code || e.name), { transient: true });
  }
  let json = {};
  try { json = await res.json(); } catch { /* ignore */ }
  if (!res.ok || json.error) {
    const err = json.error || {};
    const details = err.error_data?.details ? ` — ${err.error_data.details}` : '';
    const msg = `${err.message || 'HTTP ' + res.status}${details}${err.code ? ` (code ${err.code})` : ''}`;
    throw new SendError(msg, { transient: res.status === 429 || res.status >= 500 || err.code === 130429 || err.code === 131048, code: err.code, status: res.status });
  }
  return json;
}

function countVars(text) {
  const set = new Set();
  for (const m of String(text || '').matchAll(/\{\{\s*(\d+)\s*\}\}/g)) set.add(m[1]);
  return set.size;
}

async function fetchTemplates() {
  if (!config.meta.wabaId) throw new SendError('META_WABA_ID is not configured');
  const out = [];
  let url = `/${config.meta.wabaId}/message_templates?limit=100&fields=name,language,category,status,components`;
  for (let i = 0; i < 20 && url; i++) {
    const json = await graph(url);
    for (const t of json.data || []) {
      const comp = (type) => (t.components || []).find((c) => c.type === type);
      const body = comp('BODY')?.text || '';
      const header = comp('HEADER');
      out.push({
        name: t.name,
        language: t.language,
        category: t.category,
        status: t.status,
        body,
        header: header && header.format === 'TEXT' ? header.text : header ? `[${header.format}]` : null,
        footer: comp('FOOTER')?.text || null,
        variables_count: countVars(body),
      });
    }
    const next = json.paging?.next;
    url = next ? next.replace(base(), '') : null;
  }
  return out;
}

async function testConnection() {
  if (!config.meta.phoneNumberId) throw new SendError('META_PHONE_NUMBER_ID is not configured');
  const j = await graph(`/${config.meta.phoneNumberId}?fields=display_phone_number,verified_name,quality_rating`);
  return { display_phone_number: j.display_phone_number, verified_name: j.verified_name, quality_rating: j.quality_rating };
}

function credentialsStatus() {
  const mask = (v, keep = 4) => (v ? '•'.repeat(6) + String(v).slice(-keep) : null);
  return {
    phone_number_id: { configured: !!config.meta.phoneNumberId, masked: mask(config.meta.phoneNumberId) },
    waba_id: { configured: !!config.meta.wabaId, masked: mask(config.meta.wabaId) },
    access_token: { configured: !!config.meta.accessToken, masked: config.meta.accessToken ? '••••••••' : null },
    graph_version: config.meta.graphVersion,
    n8n_webhook_url: { configured: !!config.n8nWebhookUrl },
  };
}

module.exports = { graph, fetchTemplates, testConnection, credentialsStatus, countVars, SendError };
