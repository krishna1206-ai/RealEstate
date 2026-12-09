/**
 * Uploaded photos are kept in the database (table media), not on the server's disk: hosts such as Render
 * wipe the disk on every restart and deploy, which would lose every photo.
 * Photos keep their /uploads/<file> address; files already on this computer's disk are still served.
 */
const fs = require('fs');
const path = require('path');
const { query } = require('./db');

const DIR = path.join(__dirname, '../uploads');
const TYPES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

const TABLE = `
CREATE TABLE IF NOT EXISTS media (
  file       TEXT PRIMARY KEY,
  mime       TEXT NOT NULL,
  data       BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`;
let ready = null;
const ensure = () => (ready ??= query(TABLE).catch(e => { ready = null; throw e; }));

async function saveMedia(file, buf) {
  await ensure();
  await query('INSERT INTO media (file, mime, data) VALUES ($1, $2, $3)', [file, TYPES[path.extname(file)] || 'application/octet-stream', buf]);
}

/** Removes photos given as /uploads/... addresses (from the database and, if there, the disk). */
async function deleteMedia(urls) {
  const files = urls.filter(u => /\/uploads\//.test(u)).map(u => path.basename(u.split('?')[0]));
  if (!files.length) return;
  await ensure();
  await query('DELETE FROM media WHERE file = ANY($1::text[])', [files]).catch(() => {});
  for (const f of files) fs.promises.unlink(path.join(DIR, f)).catch(() => {});
}

/** GET /uploads/:file: from the database, else from the disk. Cached for 30 days (names never change). */
async function serveMedia(req, res, next) {
  const file = path.basename(req.params.file);
  try {
    await ensure();
    const { rows } = await query('SELECT mime, data FROM media WHERE file = $1', [file]);
    if (rows[0]) {
      res.set({ 'Content-Type': rows[0].mime, 'Cache-Control': 'public, max-age=2592000, immutable' });
      return res.send(rows[0].data);
    }
  } catch (e) {
    return next(e);
  }
  const onDisk = path.join(DIR, file);
  if (fs.existsSync(onDisk)) return res.sendFile(onDisk, { maxAge: '30d' });
  res.status(404).end();
}

module.exports = { saveMedia, deleteMedia, serveMedia };
