require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const path = require('path');
const express = require('express');
const cors = require('cors');
const { pool } = require('./db');
const { readUser } = require('./auth');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(s => s.trim()) : true }));
// One line per request (method, path, status, time, caller) to help trace problems.
app.use((req, res, next) => {
  const t = Date.now();
  res.on('finish', () => console.log(`${new Date().toISOString().slice(11, 19)} ${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${Date.now() - t}ms ${req.ip}`));
  res.on('close', () => { if (!res.writableFinished) console.log(`${req.method} ${req.originalUrl.split('?')[0]} ABORTED after ${Date.now() - t}ms ${req.ip}`); });
  next();
});
const smallJson = express.json({ limit: '1mb' });
app.use((req, res, next) => (req.path.startsWith('/api/media') ? next() : smallJson(req, res, next)));
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), { maxAge: '30d', index: false }));

const api = express.Router();
api.use(readUser);
api.get('/', (req, res) => res.json({ ok: true, service: 'india-residential-api', message: 'The India Residential server is running.' }));
api.get('/health', async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true, service: 'india-residential-api' });
});
api.use('/auth', require('./routes/auth'));
api.use('/listings', require('./routes/listings'));
api.use('/media', require('./routes/media'));
api.use('/', require('./routes/leads'));
api.use('/notifications', require('./routes/notifications'));
// The app reports errors it shows to people, so problems on phones can be traced here.
api.post('/client-log', (req, res) => {
  console.log(`APP ${req.user ? req.user.username : 'guest'} ${req.ip}: ${String(req.body?.where ?? '').slice(0, 60)}: ${String(req.body?.message ?? '').slice(0, 400)}`);
  res.json({ ok: true });
});
api.use('/admin', require('./routes/admin'));
api.use((req, res) => res.status(404).json({ message: 'Not found.', code: 'not_found' }));
app.use('/api', api);

app.get('/', (req, res) => res.json({ ok: true, api: '/api' }));

// Errors as JSON: { message }. Unexpected ones are logged and kept vague.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'The request was not valid JSON.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: req.path.startsWith('/api/media') ? 'Photos must be under 8 MB.' : 'That was too much data to send.' });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ message: 'Photos must be under 8 MB.' });
  if (err.status && err.status < 500) return res.status(err.status).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on our side. Please try again.' });
});

const port = Number(process.env.PORT) || 4000;
app.listen(port, '0.0.0.0', () => console.log(`India Residential API on http://localhost:${port}/api`));

// Pick up listings added or changed on indiaresidential.com. SYNC_MINUTES=0 turns it off.
const every = Number(process.env.SYNC_MINUTES ?? 15);
if (every > 0) {
  const { syncWebsite } = require('./sync');
  const run = () => syncWebsite()
    .then(r => (r.added || r.removed || r.restored) && console.log(`Website sync: ${r.added} added, ${r.updated} updated, ${r.removed} removed, ${r.restored} restored`))
    .catch(e => console.error('Website sync failed:', e.message));
  setTimeout(run, 10e3);
  setInterval(run, every * 60e3);
}
