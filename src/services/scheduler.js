const db = require('../db');
const { startCampaign } = require('./queue');
const { nowSql } = require('./util');

function checkScheduled() {
  const due = db.prepare(`SELECT id, name FROM campaigns WHERE status='scheduled' AND scheduled_at <= ?`).all(nowSql());
  for (const c of due) {
    try {
      const n = startCampaign(c.id);
      console.log(`[scheduler] started scheduled campaign #${c.id} "${c.name}" (${n} recipients)`);
    } catch (e) {
      console.error(`[scheduler] failed to start campaign #${c.id}:`, e.message);
      db.prepare(`UPDATE campaigns SET status='failed' WHERE id=?`).run(c.id);
    }
  }
}

function init() {
  checkScheduled();
  setInterval(checkScheduled, 30_000).unref();
}
module.exports = { init, checkScheduled };
