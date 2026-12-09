/** Your notifications: list, count unread, mark read. */
const express = require('express');
const { query } = require('../db');
const { requireUser } = require('../auth');
const { ensure } = require('../notify');
const { int } = require('../util');

const r = express.Router();
r.use(requireUser);

const out = n => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, link: n.link, read: !!n.read_at, at: n.created_at });

// GET /notifications            the latest 50 and the unread count
// GET /notifications?after=ID   only newer ones (the app checks every minute)
r.get('/', async (req, res) => {
  await ensure();
  const after = int(req.query.after) || 0;
  const [items, unread] = await Promise.all([
    query('SELECT * FROM notifications WHERE user_id = $1 AND id > $2 ORDER BY id DESC LIMIT 50', [req.user.id, after]),
    query('SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND read_at IS NULL', [req.user.id]),
  ]);
  res.json({ unread: unread.rows[0].n, items: items.rows.map(out) });
});

// POST /notifications/read  { ids: [..] } marks those read; with no ids, all of them.
r.post('/read', async (req, res) => {
  await ensure();
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(x => int(x)).filter(Boolean).slice(0, 200) : null;
  await (ids
    ? query('UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL AND id = ANY($2::int[])', [req.user.id, ids])
    : query('UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL', [req.user.id]));
  res.json({ ok: true });
});

// DELETE /notifications  clears all of yours.
r.delete('/', async (req, res) => {
  await ensure();
  await query('DELETE FROM notifications WHERE user_id = $1', [req.user.id]);
  res.json({ ok: true });
});

module.exports = r;
