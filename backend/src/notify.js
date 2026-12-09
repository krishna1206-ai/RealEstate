/**
 * In-app notifications: a buyer enquires about your listing, your listing is approved, a new lead comes in...
 * The app shows them under the bell and checks for new ones every minute while it is open.
 */
const { query } = require('./db');
const { sendMail } = require('./mail');

const TABLE = `
CREATE TABLE IF NOT EXISTS notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL DEFAULT '',
  link       TEXT NOT NULL DEFAULT '',
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, id DESC);`;

// The table is created on first use, so an existing database needs no setup step.
let ready = null;
const ensure = () => (ready ??= query(TABLE).catch(e => { ready = null; throw e; }));

/** Sends one notification to each user id. Never fails the request that caused it. */
async function notifyUsers(ids, { kind, title, body = '', link = '' }) {
  const to = [...new Set(ids.filter(Boolean))];
  if (!to.length) return;
  try {
    await ensure();
    await query(
      `INSERT INTO notifications (user_id, kind, title, body, link)
       SELECT u, $2, $3, $4, $5 FROM UNNEST($1::int[]) AS u`,
      [to, kind, title.slice(0, 160), body.slice(0, 500), link.slice(0, 200)],
    );
  } catch (e) {
    console.error('Could not save notification:', e.message);
    return;
  }
  // The same alert by email, so it is seen even when the app is closed.
  try {
    const { rows } = await query('SELECT email, name, username FROM users WHERE id = ANY($1::int[])', [to]);
    for (const u of rows) {
      sendMail({
        to: u.email,
        subject: title,
        text: `Hello ${u.name || u.username},\n\n${title}\n${body ? `${body.split(' · ').join('\n')}\n` : ''}\n`
          + 'Open the India Residential app and tap the bell to see it.\n\nIndia Residential',
      });
    }
  } catch (e) {
    console.error('Could not email notification:', e.message);
  }
}

/** To every staff and admin account, except `skip` (the person who did it). */
async function notifyStaff(n, skip) {
  try {
    const { rows } = await query('SELECT id FROM users WHERE is_staff OR is_admin');
    await notifyUsers(rows.map(r => r.id).filter(id => id !== skip), n);
  } catch (e) {
    console.error('Could not notify staff:', e.message);
  }
}

/** To every administrator: listings waiting for their approval. */
async function notifyAdmins(n, skip) {
  try {
    const { rows } = await query('SELECT id FROM users WHERE is_admin');
    await notifyUsers(rows.map(r => r.id).filter(id => id !== skip), n);
  } catch (e) {
    console.error('Could not notify administrators:', e.message);
  }
}

module.exports = { ensure, notifyUsers, notifyStaff, notifyAdmins };
