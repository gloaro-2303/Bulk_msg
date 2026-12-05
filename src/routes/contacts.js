const router = require('express').Router();
const crypto = require('crypto');
const multer = require('multer');
const { parse } = require('csv-parse/sync');
const XLSX = require('xlsx');
const db = require('../db');
const { normalizePhone } = require('../services/phone');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const previews = new Map(); // token -> { rows, expires }

const SAMPLE = `name,phone,tags
Priya Raman,9840012345,vip;chennai
Arjun Kumar,+91 98765 43210,lead
Divya Subramanian,044-2434 5678,
Karthik Iyer,919003456789,customer
Meena Lakshmi,98400 12345,duplicate-example
Invalid Row,12345,
`;

router.get('/sample.csv', (req, res) => {
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="gloaro-bulk-msg-contacts-sample.csv"');
  res.send(SAMPLE);
});

function readRows(file) {
  const ext = (file.originalname.split('.').pop() || '').toLowerCase();
  let records;
  if (ext === 'xlsx' || ext === 'xls') {
    const wb = XLSX.read(file.buffer, { type: 'buffer' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    records = XLSX.utils.sheet_to_json(ws, { defval: '', raw: false });
  } else if (ext === 'csv' || ext === 'txt') {
    records = parse(file.buffer.toString('utf8').replace(/^﻿/, ''), {
      columns: (h) => h.map((x) => String(x).trim().toLowerCase()), skip_empty_lines: true, trim: true, relax_column_count: true,
    });
  } else {
    throw new Error('Unsupported file type — please upload a .csv or .xlsx file');
  }
  return records.map((r) => {
    const o = {};
    for (const [k, v] of Object.entries(r)) o[String(k).trim().toLowerCase()] = v;
    return {
      name: String(o.name ?? o['full name'] ?? o.contact ?? '').trim(),
      phone: String(o.phone ?? o.mobile ?? o['phone number'] ?? o.number ?? o.whatsapp ?? '').trim(),
      tags: String(o.tags ?? o.tag ?? '').trim(),
    };
  });
}

router.post('/upload/preview', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Please choose a CSV or XLSX file' });
  let raw;
  try { raw = readRows(req.file); } catch (e) { return res.status(400).json({ error: e.message }); }
  if (!raw.length) return res.status(400).json({ error: 'The file has no data rows' });
  if (!raw.some((r) => r.phone)) return res.status(400).json({ error: 'No "phone" column found. Expected columns: name, phone, tags' });

  const seen = new Set();
  const existing = new Set(db.prepare('SELECT phone FROM contacts').all().map((r) => r.phone));
  const rows = raw.map((r, i) => {
    const phone = normalizePhone(r.phone);
    let status = 'valid';
    let reason = null;
    if (!phone) { status = 'invalid'; reason = r.phone ? 'Invalid phone number' : 'Missing phone'; }
    else if (seen.has(phone)) { status = 'duplicate'; reason = 'Repeated in file'; }
    if (phone) seen.add(phone);
    return { row: i + 2, name: r.name, raw_phone: r.phone, phone, tags: r.tags, status, reason, exists: !!(phone && existing.has(phone)) };
  });
  const token = crypto.randomBytes(16).toString('hex');
  previews.set(token, { rows, expires: Date.now() + 30 * 60 * 1000 });
  for (const [k, v] of previews) if (v.expires < Date.now()) previews.delete(k);
  const valid = rows.filter((r) => r.status === 'valid');
  res.json({
    token,
    filename: req.file.originalname,
    counts: {
      total: rows.length,
      valid: valid.length,
      duplicate: rows.filter((r) => r.status === 'duplicate').length,
      invalid: rows.filter((r) => r.status === 'invalid').length,
      existing: valid.filter((r) => r.exists).length,
    },
    rows: rows.slice(0, 200),
  });
});

router.post('/import', (req, res) => {
  const { token, list_id, list_name } = req.body || {};
  const p = previews.get(token);
  if (!p) return res.status(400).json({ error: 'Upload preview expired — please upload the file again' });
  const valid = p.rows.filter((r) => r.status === 'valid');
  if (!valid.length) return res.status(400).json({ error: 'There are no valid contacts to import' });
  try {
    const result = db.transaction(() => {
      let listId = list_id ? Number(list_id) : null;
      if (!listId && list_name && String(list_name).trim()) {
        const name = String(list_name).trim();
        const ex = db.prepare('SELECT id FROM contact_lists WHERE name = ?').get(name);
        listId = ex ? ex.id : db.prepare('INSERT INTO contact_lists(name) VALUES (?)').run(name).lastInsertRowid;
      }
      const upsert = db.prepare(`INSERT INTO contacts(name, phone, tags) VALUES (?,?,?)
        ON CONFLICT(phone) DO UPDATE SET name = CASE WHEN excluded.name <> '' THEN excluded.name ELSE contacts.name END,
          tags = CASE WHEN excluded.tags <> '' THEN excluded.tags ELSE contacts.tags END`);
      const getId = db.prepare('SELECT id FROM contacts WHERE phone = ?');
      const addMember = db.prepare('INSERT OR IGNORE INTO contact_list_members(list_id, contact_id) VALUES (?,?)');
      let created = 0, updated = 0;
      for (const r of valid) {
        const existed = getId.get(r.phone);
        upsert.run(r.name || '', r.phone, (r.tags || '').replace(/;/g, ','));
        existed ? updated++ : created++;
        if (listId) addMember.run(listId, getId.get(r.phone).id);
      }
      return { created, updated, list_id: listId };
    })();
    previews.delete(token);
    res.json({ ok: true, ...result });
  } catch (e) {
    res.status(500).json({ error: 'Import failed: ' + e.message });
  }
});

router.get('/', (req, res) => {
  const search = String(req.query.search || '').trim();
  const listId = req.query.list_id ? Number(req.query.list_id) : null;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const size = Math.min(100, parseInt(req.query.size, 10) || 25);
  const where = [];
  const args = [];
  if (search) { where.push('(c.name LIKE ? OR c.phone LIKE ? OR c.tags LIKE ?)'); const s = `%${search}%`; args.push(s, s.replace(/[^\d%]/g, '') || s, s); }
  if (listId) { where.push('c.id IN (SELECT contact_id FROM contact_list_members WHERE list_id = ?)'); args.push(listId); }
  if (req.query.opted_out === '1') where.push('c.opted_out = 1');
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const total = db.prepare(`SELECT COUNT(*) n FROM contacts c ${w}`).get(...args).n;
  const rows = db.prepare(`SELECT c.*, (SELECT GROUP_CONCAT(l.name, '|') FROM contact_list_members m JOIN contact_lists l ON l.id = m.list_id WHERE m.contact_id = c.id) AS lists
    FROM contacts c ${w} ORDER BY c.created_at DESC, c.id DESC LIMIT ? OFFSET ?`).all(...args, size, (page - 1) * size);
  res.json({ rows, total, page, size });
});

router.post('/', (req, res) => {
  const { name, phone, tags, list_id } = req.body || {};
  const p = normalizePhone(phone);
  if (!p) return res.status(400).json({ error: 'Please enter a valid phone number' });
  if (db.prepare('SELECT 1 FROM contacts WHERE phone = ?').get(p)) return res.status(409).json({ error: 'A contact with this phone already exists' });
  const id = db.prepare('INSERT INTO contacts(name, phone, tags) VALUES (?,?,?)').run(String(name || '').trim(), p, String(tags || '').trim()).lastInsertRowid;
  if (list_id) db.prepare('INSERT OR IGNORE INTO contact_list_members(list_id, contact_id) VALUES (?,?)').run(Number(list_id), id);
  res.json({ ok: true, id });
});

router.patch('/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM contacts WHERE id = ?').get(Number(req.params.id));
  if (!c) return res.status(404).json({ error: 'Contact not found' });
  const b = req.body || {};
  if ('opted_out' in b) db.prepare('UPDATE contacts SET opted_out = ? WHERE id = ?').run(b.opted_out ? 1 : 0, c.id);
  if ('name' in b) db.prepare('UPDATE contacts SET name = ? WHERE id = ?').run(String(b.name).trim(), c.id);
  if ('tags' in b) db.prepare('UPDATE contacts SET tags = ? WHERE id = ?').run(String(b.tags).trim(), c.id);
  res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  const r = db.prepare('DELETE FROM contacts WHERE id = ?').run(Number(req.params.id));
  if (!r.changes) return res.status(404).json({ error: 'Contact not found' });
  res.json({ ok: true });
});

router.post('/bulk', (req, res) => {
  const { ids, action, list_id } = req.body || {};
  if (!Array.isArray(ids) || !ids.length) return res.status(400).json({ error: 'No contacts selected' });
  const tx = db.transaction(() => {
    for (const id of ids.map(Number)) {
      if (action === 'delete') db.prepare('DELETE FROM contacts WHERE id = ?').run(id);
      else if (action === 'opt_out') db.prepare('UPDATE contacts SET opted_out = 1 WHERE id = ?').run(id);
      else if (action === 'opt_in') db.prepare('UPDATE contacts SET opted_out = 0 WHERE id = ?').run(id);
      else if (action === 'add_to_list' && list_id) db.prepare('INSERT OR IGNORE INTO contact_list_members(list_id, contact_id) VALUES (?,?)').run(Number(list_id), id);
      else throw new Error('Unknown action');
    }
  });
  try { tx(); res.json({ ok: true, count: ids.length }); } catch (e) { res.status(400).json({ error: e.message }); }
});

module.exports = router;
