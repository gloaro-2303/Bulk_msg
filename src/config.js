const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// dotenv keeps inline "# comments" only if quoted; strip defensively.
const clean = (v) => (v == null ? '' : String(v).replace(/\s+#.*$/, '').trim());
const env = (k, d = '') => clean(process.env[k]) || d;

module.exports = {
  port: parseInt(env('PORT', '3000'), 10),
  jwtSecret: env('JWT_SECRET', 'change-me'),
  adminEmail: env('ADMIN_EMAIL', 'admin@demo.com'),
  adminPassword: env('ADMIN_PASSWORD', 'admin123'),
  sendMode: env('SEND_MODE', 'mock'),
  meta: {
    graphVersion: env('META_GRAPH_VERSION', 'v24.0'),
    phoneNumberId: env('META_PHONE_NUMBER_ID'),
    wabaId: env('META_WABA_ID'),
    accessToken: env('META_ACCESS_TOKEN'),
    verifyToken: env('META_WEBHOOK_VERIFY_TOKEN', 'demo-verify-token'),
  },
  n8nWebhookUrl: env('N8N_WEBHOOK_URL'),
  sendRatePerSecond: parseFloat(env('SEND_RATE_PER_SECOND', '5')) || 5,
  defaultCountryCode: env('DEFAULT_COUNTRY_CODE', '91'),
  dbPath: path.join(__dirname, '..', 'data', 'gloaro.db'),
};
