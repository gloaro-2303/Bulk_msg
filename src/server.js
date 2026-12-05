const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const config = require('./config');
const db = require('./db');
const { requireAuth } = require('./middleware/auth');
const queue = require('./services/queue');
const scheduler = require('./services/scheduler');
const { mode } = require('./services/sender');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

app.get('/health', (req, res) => res.status(200).json({ ok: true }));
app.get('/api/health', (req, res) => res.json({ ok: true, mode: mode(), time: new Date().toISOString() }));
app.use('/webhook', require('./routes/webhook'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/dashboard', requireAuth, require('./routes/dashboard'));
app.use('/api/contacts', requireAuth, require('./routes/contacts'));
app.use('/api/lists', requireAuth, require('./routes/lists'));
app.use('/api/templates', requireAuth, require('./routes/templates'));
app.use('/api/campaigns', requireAuth, require('./routes/campaigns'));
app.use('/api/inbox', requireAuth, require('./routes/inbox'));
app.use('/api/auto-replies', requireAuth, require('./routes/autoReplies'));
app.use('/api/settings', requireAuth, require('./routes/settings'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

// JSON error handler (multer limits, bad JSON, etc.)
app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'File is too large (max 10 MB)' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  console.error('[error]', err.message);
  res.status(500).json({ error: 'Something went wrong — please try again' });
});

// Auto-seed on first boot (e.g. a fresh Render instance) so the demo always works.
const userCount = db.prepare('SELECT COUNT(*) n FROM users').get().n;
if (!userCount) {
  console.log('  Empty database detected — seeding demo data…');
  require('./db/seed').runSeed();
}

queue.init();
scheduler.init();

app.listen(config.port, '0.0.0.0', () => {
  console.log(`\n  GLOARO BULK MSG is running → http://localhost:${config.port}`);
  console.log(`  Send mode: ${mode()}  ·  Login: ${config.adminEmail}\n`);
});
