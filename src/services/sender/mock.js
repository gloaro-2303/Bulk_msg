// Mock adapter: no external calls. Simulates the Meta status lifecycle and a few inbound replies.
const crypto = require('crypto');
const { rand } = require('../util');

const REPLIES = [
  'Interested! Please share more details',
  'What are the store timings?',
  'Thank you 🙏',
  'Is this offer valid in Anna Nagar branch?',
  'PRICE',
  'Can I get this delivered tomorrow?',
  'HOURS',
  'Super, will visit this weekend',
];

const wamid = () => 'wamid.MOCK' + crypto.randomBytes(12).toString('hex').toUpperCase();

function simulate(id, to) {
  // late require to avoid circular deps
  const { applyStatusByWamid } = require('../status');
  const step = () => rand(1000, 4000);
  let t = step();
  setTimeout(() => applyStatusByWamid(id, 'sent'), t);
  if (Math.random() < 0.05) {
    t += step();
    setTimeout(() => applyStatusByWamid(id, 'failed', { error: 'Number not on WhatsApp (code 131026: Message undeliverable)' }), t);
    return;
  }
  t += step();
  setTimeout(() => applyStatusByWamid(id, 'delivered'), t);
  if (Math.random() < 0.82) {
    t += step();
    setTimeout(() => applyStatusByWamid(id, 'read'), t);
    if (Math.random() < 0.06) {
      t += rand(3000, 9000);
      setTimeout(() => {
        const { handleInbound } = require('../inbound');
        handleInbound({ from: to, text: REPLIES[Math.floor(Math.random() * REPLIES.length)] }).catch(() => {});
      }, t);
    }
  }
}

module.exports = {
  name: 'mock',
  async sendTemplate({ to }) {
    await new Promise((r) => setTimeout(r, rand(40, 160))); // fake network latency
    const id = wamid();
    simulate(id, to);
    return { messageId: id };
  },
  async sendText() {
    return { messageId: wamid() };
  },
};
