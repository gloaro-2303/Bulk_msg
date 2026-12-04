const router = require('express').Router();
const db = require('../db');

router.get('/', (req, res) => {
  const n = (sql, ...a) => db.prepare(sql).get(...a).n || 0;
  const contacts = n('SELECT COUNT(*) n FROM contacts');
  const optedOut = n('SELECT COUNT(*) n FROM contacts WHERE opted_out = 1');
  const campaigns = n('SELECT COUNT(*) n FROM campaigns');
  const sent = n(`SELECT COUNT(*) n FROM messages WHERE sent_at IS NOT NULL OR status IN ('sent','delivered','read')`);
  const delivered = n(`SELECT COUNT(*) n FROM messages WHERE status IN ('delivered','read')`);
  const read = n(`SELECT COUNT(*) n FROM messages WHERE status = 'read'`);
  const failed = n(`SELECT COUNT(*) n FROM messages WHERE status = 'failed'`);
  const replied = n(`SELECT COUNT(*) n FROM messages WHERE replied_at IS NOT NULL`);

  // last 7 days (local time), oldest first
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    days.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  }
  const rows = db.prepare(`SELECT date(sent_at, 'localtime') d,
      COUNT(*) sent,
      SUM(CASE WHEN status IN ('delivered','read') THEN 1 ELSE 0 END) delivered,
      SUM(CASE WHEN status = 'read' THEN 1 ELSE 0 END) read,
      SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) failed
    FROM messages WHERE sent_at IS NOT NULL AND date(sent_at, 'localtime') >= ? GROUP BY d`).all(days[0]);
  const byDay = Object.fromEntries(rows.map((r) => [r.d, r]));
  const series = days.map((d) => ({ date: d, sent: byDay[d]?.sent || 0, delivered: byDay[d]?.delivered || 0, read: byDay[d]?.read || 0, failed: byDay[d]?.failed || 0 }));
  const contactRows = db.prepare(`SELECT date(created_at,'localtime') d, COUNT(*) c FROM contacts GROUP BY d`).all();
  let running = n(`SELECT COUNT(*) n FROM contacts WHERE date(created_at,'localtime') < ?`, days[0]);
  const contactSeries = days.map((d) => (running += contactRows.find((r) => r.d === d)?.c || 0));
  const campRows = db.prepare(`SELECT date(created_at,'localtime') d, COUNT(*) c FROM campaigns GROUP BY d`).all();
  const campaignSeries = days.map((d) => campRows.find((r) => r.d === d)?.c || 0);

  const recent = db.prepare(`SELECT c.id, c.name, c.channel, c.status, c.total, c.sent_count, c.delivered_count, c.read_count,
      c.failed_count, c.created_at, c.scheduled_at, t.name AS template_name, l.name AS list_name
    FROM campaigns c LEFT JOIN templates t ON t.id = c.template_id LEFT JOIN contact_lists l ON l.id = c.list_id
    ORDER BY c.created_at DESC, c.id DESC LIMIT 6`).all();

  res.json({
    stats: {
      contacts, optedOut, campaigns, sent, delivered, read, failed, replied,
      deliveryRate: sent ? delivered / sent : 0,
      readRate: delivered ? read / delivered : 0,
    },
    series, contactSeries, campaignSeries,
    funnel: [
      { key: 'sent', label: 'Sent', value: sent },
      { key: 'delivered', label: 'Delivered', value: delivered },
      { key: 'read', label: 'Read', value: read },
      { key: 'replied', label: 'Replied', value: replied },
    ],
    recent,
  });
});

module.exports = router;
