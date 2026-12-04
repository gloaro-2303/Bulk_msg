const config = require('../../config');
const { SendError } = require('../meta');

async function post(payload) {
  if (!config.n8nWebhookUrl) throw new SendError('N8N_WEBHOOK_URL is not configured');
  let res;
  try {
    res = await fetch(config.n8nWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });
  } catch (e) {
    throw new SendError('Network error contacting n8n: ' + (e.cause?.code || e.name), { transient: true });
  }
  let json = {};
  try { json = await res.json(); } catch { /* ignore */ }
  if (!res.ok) {
    throw new SendError(json.error || json.message || `n8n responded HTTP ${res.status}`, { transient: res.status === 429 || res.status >= 500, status: res.status });
  }
  if (!json.messageId) throw new SendError('n8n response did not include messageId');
  return { messageId: json.messageId };
}

module.exports = {
  name: 'n8n',
  sendTemplate: ({ campaignId, to, templateName, languageCode, variables }) =>
    post({ campaignId, to, templateName, languageCode, variables }),
  sendText: ({ to, text }) => post({ type: 'text', to, text }),
};
