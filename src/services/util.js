const nowSql = (d = new Date()) => d.toISOString().replace('T', ' ').slice(0, 19);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
module.exports = { nowSql, sleep, rand };
