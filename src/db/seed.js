// npm run seed — resets the database with realistic GLOARO BULK MSG demo data.
const bcrypt = require('bcryptjs');
const config = require('../config');
const db = require('./index');
const { nowSql } = require('../services/util');

// deterministic RNG so every seed looks the same
let s = 20251204;
const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const at = (daysAgo, h = 10, m = 0, sec = 0) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(h, m, sec, 0); return d; };
const plus = (d, ms) => new Date(d.getTime() + ms);

const FIRST = ['Priya', 'Arjun', 'Divya', 'Karthik', 'Meena', 'Suresh', 'Lakshmi', 'Vignesh', 'Anitha', 'Rajesh', 'Deepa', 'Senthil',
  'Kavya', 'Pradeep', 'Revathi', 'Ganesh', 'Sangeetha', 'Harish', 'Nithya', 'Bala', 'Janani', 'Murugan', 'Swathi', 'Ashwin', 'Keerthana',
  'Dinesh', 'Gayathri', 'Saravanan', 'Pooja', 'Ramesh', 'Aishwarya', 'Vijay', 'Shruthi', 'Manoj', 'Indhu', 'Prakash', 'Sowmya', 'Hari',
  'Bhavani', 'Naveen', 'Ramya', 'Selvam', 'Harini', 'Aravind', 'Yamini', 'Kumar', 'Sneha', 'Mohan', 'Abinaya', 'Tharun'];
const LAST = ['Raman', 'Kumar', 'Subramanian', 'Iyer', 'Krishnan', 'Natarajan', 'Venkatesh', 'Srinivasan', 'Rajan', 'Pillai',
  'Sundaram', 'Mohan', 'Balaji', 'Chandran', 'Murthy', 'Shankar', 'Ganesan', 'Ravi', 'Annamalai', 'Selvaraj', 'Nair', 'Reddy'];
const AREAS = ['anna-nagar', 't-nagar', 'velachery', 'adyar', 'tambaram', 'porur', 'omr', 'mylapore'];

const STATUS_ERRORS = [
  'Number not on WhatsApp (code 131026: Message undeliverable)',
  'Healthy ecosystem engagement — Meta chose not to deliver (code 131049)',
  'Re-engagement message — more than 24 hours since last reply (code 131047)',
];

function runSeed() {
s = 20251204;
console.log('Seeding GLOARO BULK MSG demo data…');

db.transaction(() => {
  for (const t of ['inbound_messages', 'messages', 'campaigns', 'contact_list_members', 'contact_lists', 'contacts', 'templates', 'auto_replies', 'users', 'settings']) {
    db.prepare(`DELETE FROM ${t}`).run();
  }
  try { db.prepare('DELETE FROM sqlite_sequence').run(); } catch { /* table may not exist yet */ }

  // users
  db.prepare('INSERT INTO users(email, password_hash, name) VALUES (?,?,?)')
    .run(config.adminEmail.toLowerCase(), bcrypt.hashSync(config.adminPassword, 10), 'Admin');

  // contacts
  const used = new Set();
  const insC = db.prepare('INSERT INTO contacts(name, phone, tags, opted_out, created_at) VALUES (?,?,?,?,?)');
  const contacts = [];
  for (let i = 0; i < 120; i++) {
    let name;
    do { name = `${pick(FIRST)} ${pick(LAST)}`; } while (used.has(name));
    used.add(name);
    const phone = '91' + pick(['98', '97', '94', '90', '88', '78', '63', '99']) + String(Math.floor(rnd() * 1e8)).padStart(8, '0');
    const tags = [pick(AREAS), i < 70 ? 'customer' : 'lead', rnd() < 0.15 ? 'vip' : null].filter(Boolean).join(',');
    const optedOut = [17, 58, 103].includes(i) ? 1 : 0;
    const created = at(Math.floor(i < 70 ? 20 + rnd() * 10 : rnd() * 9), 9 + Math.floor(rnd() * 9), Math.floor(rnd() * 60));
    const id = insC.run(name, phone, tags, optedOut, nowSql(created)).lastInsertRowid;
    contacts.push({ id, name, phone, optedOut });
  }

  // lists
  const insL = db.prepare('INSERT INTO contact_lists(name, created_at) VALUES (?,?)');
  const insM = db.prepare('INSERT INTO contact_list_members(list_id, contact_id) VALUES (?,?)');
  const chennai = insL.run('Customers – Chennai', nowSql(at(25))).lastInsertRowid;
  const leads = insL.run('Leads – December', nowSql(at(3))).lastInsertRowid;
  contacts.slice(0, 70).forEach((c) => insM.run(chennai, c.id));
  contacts.slice(60).forEach((c) => insM.run(leads, c.id));

  // templates
  const insT = db.prepare(`INSERT INTO templates(name, language, category, body, header, footer, variables_count, status, source, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);
  const festival = insT.run('festival_offer', 'en', 'MARKETING',
    'Hi {{1}}, celebrate the festive season with us! Enjoy {{2}} off on all products at GLOARO BULK MSG Demo Store. Use code {{3}} at checkout — valid till 31 Dec.',
    'Festive Offer is here!', 'Reply STOP to unsubscribe', 3, 'APPROVED', 'manual', nowSql(at(28))).lastInsertRowid;
  insT.run('order_update', 'en', 'UTILITY',
    'Hi {{1}}, your order {{2}} has been shipped and will reach you by {{3}}. Thank you for shopping with GLOARO BULK MSG Demo Store!',
    'Order shipped', null, 3, 'APPROVED', 'manual', nowSql(at(27)));
  const appt = insT.run('appointment_reminder', 'en', 'UTILITY',
    'Hello {{1}}, this is a reminder for your showroom appointment on {{2}} at our T. Nagar branch. Reply YES to confirm or call us to reschedule.',
    null, 'GLOARO BULK MSG Demo Store, Chennai', 2, 'APPROVED', 'manual', nowSql(at(26))).lastInsertRowid;

  // campaigns with realistic stats
  const insCamp = db.prepare(`INSERT INTO campaigns(name, channel, template_id, list_id, variables, status, started_at, completed_at, total,
    sent_count, delivered_count, read_count, failed_count, skipped_count, cost_per_message, created_at)
    VALUES (?, 'whatsapp', ?, ?, ?, 'completed', ?, ?, ?, ?, ?, ?, ?, ?, 0.78, ?)`);
  const insMsg = db.prepare(`INSERT INTO messages(campaign_id, contact_id, phone, wamid, status, error, attempts, created_at, sent_at, delivered_at, read_at, replied_at)
    VALUES (?,?,?,?,?,?,1,?,?,?,?,?)`);
  const insIn = db.prepare('INSERT INTO inbound_messages(from_phone, contact_name, text, auto_reply, received_at) VALUES (?,?,?,?,?)');
  const REPLY_TXT = [
    ['Interested! Please share more details', null],
    ['PRICE', 'Here is our latest price list: https://gloaro.example/prices — reply ORDER to place an order.'],
    ['What time are you open on Sunday?', null],
    ['HOURS', 'We are open Mon–Sat 10 AM – 9 PM and Sunday 11 AM – 7 PM. See you soon!'],
    ['Thank you, will visit this weekend', null],
    ['YES', null],
    ['Is the offer valid at Anna Nagar branch?', null],
  ];

  function seedCampaign({ name, tpl, list, vars, members, day, hour, failRate, readRate, replyRate }) {
    const start = at(day, hour, 0);
    const msgs = [];
    let ts = start;
    members.forEach((c, i) => {
      if (c.optedOut) return;
      ts = plus(start, i * 220 + rnd() * 150);
      const sent = ts;
      let status = 'read', error = null, delivered = plus(sent, 1500 + rnd() * 20000), read = plus(delivered, 60000 + rnd() * 6 * 3600 * 1000), replied = null;
      const r = rnd();
      if (r < failRate) { status = 'failed'; error = pick(STATUS_ERRORS); delivered = null; read = null; }
      else if (r > failRate + (1 - failRate) * readRate) { status = 'delivered'; read = null; }
      if (status === 'read' && rnd() < replyRate) replied = plus(read, 30000 + rnd() * 1800000);
      msgs.push({ c, status, error, sent, delivered, read, replied });
    });
    const sentN = msgs.length;
    const delN = msgs.filter((m) => m.delivered).length;
    const readN = msgs.filter((m) => m.read).length;
    const failN = msgs.filter((m) => m.status === 'failed').length;
    const skipped = members.length - sentN;
    const cid = insCamp.run(name, tpl, list, JSON.stringify(vars), nowSql(start), nowSql(plus(ts, 2000)), sentN, sentN, delN, readN, failN, skipped, nowSql(plus(start, -600000))).lastInsertRowid;
    for (const m of msgs) {
      insMsg.run(cid, m.c.id, m.c.phone, 'wamid.SEED' + cid + 'X' + m.c.id + Math.floor(rnd() * 1e9).toString(16).toUpperCase(), m.status, m.error,
        nowSql(start), nowSql(m.sent), m.delivered && nowSql(m.delivered), m.read && nowSql(m.read), m.replied && nowSql(m.replied));
      if (m.replied) {
        const [text, auto] = pick(REPLY_TXT);
        insIn.run(m.c.phone, m.c.name, text, auto, nowSql(m.replied));
      }
    }
  }

  seedCampaign({
    name: 'Karthigai Deepam Festive Offer', tpl: festival, list: chennai,
    vars: [{ type: 'field', field: 'first_name' }, { type: 'static', value: '20%' }, { type: 'static', value: 'DEEPAM20' }],
    members: contacts.slice(0, 70), day: 5, hour: 11, failRate: 0.05, readRate: 0.8, replyRate: 0.14,
  });
  seedCampaign({
    name: 'December Showroom Visit Reminder', tpl: appt, list: leads,
    vars: [{ type: 'field', field: 'name' }, { type: 'static', value: 'Saturday, 10:30 AM' }],
    members: contacts.slice(60), day: 2, hour: 17, failRate: 0.04, readRate: 0.76, replyRate: 0.12,
  });

  // A STOP reply from an opted-out contact
  const oo = contacts[17];
  insIn.run(oo.phone, oo.name, 'STOP', 'You have been unsubscribed and will not receive further messages. Reply START to subscribe again.', nowSql(at(4, 19, 12)));

  // auto-replies
  const insA = db.prepare('INSERT INTO auto_replies(keyword, reply_text, enabled) VALUES (?,?,?)');
  insA.run('PRICE', 'Here is our latest price list: https://gloaro.example/prices — reply ORDER to place an order.', 1);
  insA.run('HOURS', 'We are open Mon–Sat 10 AM – 9 PM and Sunday 11 AM – 7 PM. See you soon!', 1);
  insA.run('LOCATION', 'Find us at 42, Usman Road, T. Nagar, Chennai 600017. Google Maps: https://maps.example/gloaro', 1);
  insA.run('OFFER', 'Use code DEEPAM20 for 20% off on all products till 31 Dec. Happy shopping!', 0);

  // settings
  const insS = db.prepare('INSERT INTO settings(key, value) VALUES (?,?)');
  insS.run('business_name', 'GLOARO BULK MSG Demo Store');
  insS.run('cost_per_message', '0.78');
  insS.run('currency', 'INR');
})();

const c = (t) => db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n;
console.log(`  ✓ admin user        ${config.adminEmail} / ${config.adminPassword}`);
console.log(`  ✓ contacts          ${c('contacts')} in ${c('contact_lists')} lists`);
console.log(`  ✓ templates         ${c('templates')}`);
console.log(`  ✓ campaigns         ${c('campaigns')} (completed, ${c('messages')} messages)`);
console.log(`  ✓ inbound replies   ${c('inbound_messages')}`);
console.log(`  ✓ auto-replies      ${c('auto_replies')}`);
console.log('Done. Run "npm start" and open http://localhost:' + config.port);
}

module.exports = { runSeed };
if (require.main === module) runSeed();
