const express = require('express');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { pool, query } = require('../db');
const { sign, requireUser } = require('../auth');
const { sendMail } = require('../mail');
const { fail, text, digits, oneOf, rateLimit, userOut, ROLES } = require('../util');

const r = express.Router();
const WEAK = new Set(['password', 'admin', 'admin123', '12345678', '123456789', 'password1', 'qwerty123', 'indiaresidential']);

r.post('/register', rateLimit('register', 10), async (req, res) => {
  const username = text(req.body.username, 40).toLowerCase();
  const email = text(req.body.email, 120).toLowerCase();
  const mobile = text(req.body.mobile, 20);
  const password = String(req.body.password ?? '');
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) fail(400, 'Username needs at least 3 letters or numbers (no spaces).');
  if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Enter a valid email address.');
  if (digits(mobile).length < 10) fail(400, 'Enter a 10-digit mobile number.');
  if (password.length < 8) fail(400, 'Password needs at least 8 characters.');
  if (WEAK.has(password.toLowerCase())) fail(400, 'That password is too easy to guess. Choose another.');
  const taken = await query('SELECT username, email FROM users WHERE username = $1 OR email = $2', [username, email]);
  if (taken.rows.some(u => u.username === username)) fail(409, 'That username is taken.');
  if (taken.rowCount) fail(409, 'An account with that email already exists. Log in instead.');
  const { rows } = await query(
    'INSERT INTO users (username, email, name, mobile, role, password_hash) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
    [username, email, text(req.body.name, 80) || username, mobile, oneOf(req.body.role, ROLES, 'Buyer'), await bcrypt.hash(password, 10)],
  );
  res.status(201).json({ token: sign(rows[0]), user: userOut(rows[0]) });
});

r.post('/login', rateLimit('login', 30), async (req, res) => {
  const login = text(req.body.login, 120).toLowerCase();
  const { rows } = await query('SELECT * FROM users WHERE username = $1 OR email = $1', [login]);
  const ok = rows[0] && (await bcrypt.compare(String(req.body.password ?? ''), rows[0].password_hash));
  if (!ok) fail(401, 'Username or password is incorrect.');
  // A password anyone could guess (such as the first admin's "password"): the app asks the person to change it.
  const weak = WEAK.has(String(req.body.password).toLowerCase()) || String(req.body.password).length < 8;
  res.json({ token: sign(rows[0]), user: userOut(rows[0]), weak });
});

// Tokens are stateless; the app forgets its token. Kept so clients can call it.
r.post('/logout', (req, res) => res.json({ ok: true }));

r.get('/me', requireUser, (req, res) => res.json(userOut(req.user)));

/** Update your own name, email, mobile or password. A new password needs the current one. */
r.put('/me', requireUser, rateLimit('profile', 30), async (req, res) => {
  const u = req.user;
  const email = req.body.email !== undefined ? text(req.body.email, 120).toLowerCase() : u.email;
  if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Enter a valid email address.');
  if (req.body.name !== undefined && !text(req.body.name, 80)) fail(400, 'Enter your name.');
  if (req.body.mobile !== undefined && digits(req.body.mobile).length < 10) fail(400, 'Enter a 10-digit mobile number.');
  if (email !== u.email) {
    const t = await query('SELECT 1 FROM users WHERE email = $1 AND id <> $2', [email, u.id]);
    if (t.rowCount) fail(409, 'Another account uses that email.');
  }
  let hash = u.password_hash;
  if (req.body.newPassword) {
    if (!(await bcrypt.compare(String(req.body.password ?? ''), u.password_hash))) fail(400, 'Your current password is incorrect.');
    const next = String(req.body.newPassword);
    if (next.length < 8) fail(400, 'The new password needs at least 8 characters.');
    if (WEAK.has(next.toLowerCase())) fail(400, 'That password is too easy to guess. Choose another.');
    if (next === String(req.body.password)) fail(400, 'The new password must be different from the current one.');
    hash = await bcrypt.hash(next, 10);
  }
  const { rows } = await query(
    'UPDATE users SET name = $2, email = $3, mobile = $4, password_hash = $5 WHERE id = $1 RETURNING *',
    [u.id, req.body.name !== undefined ? text(req.body.name, 80) : u.name, email, req.body.mobile !== undefined ? text(req.body.mobile, 20) : u.mobile, hash],
  );
  res.json(userOut(rows[0]));
});

/* ------------------------------------------------------------ forgot password */

const RESETS = `
CREATE TABLE IF NOT EXISTS password_resets (
  user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code_hash  TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  tries      INTEGER NOT NULL DEFAULT 0
);`;
let resetsReady = null;
const resets = () => (resetsReady ??= query(RESETS).catch(e => { resetsReady = null; throw e; }));
const RESET_MINUTES = 15, RESET_TRIES = 5;

/**
 * Step 1: emails a 6-digit code to the account's email. The answer is the same whether or not the
 * account exists, so this cannot be used to find out who has an account.
 */
r.post('/forgot', rateLimit('forgot', 10), async (req, res) => {
  await resets();
  const login = text(req.body.login, 120).toLowerCase();
  if (!login) fail(400, 'Enter your username or email.');
  const { rows } = await query('SELECT * FROM users WHERE username = $1 OR email = $1', [login]);
  const u = rows[0];
  if (u) {
    const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
    await query(
      `INSERT INTO password_resets (user_id, code_hash, expires_at, tries) VALUES ($1, $2, NOW() + INTERVAL '${RESET_MINUTES} minutes', 0)
       ON CONFLICT (user_id) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, tries = 0`,
      [u.id, await bcrypt.hash(code, 8)],
    );
    sendMail({
      to: u.email,
      subject: `${code} is your India Residential password reset code`,
      text: `Hello ${u.name || u.username},\n\nYour code to reset your India Residential password is:\n\n    ${code}\n\n`
        + `It works for ${RESET_MINUTES} minutes. If you did not ask for it, you can ignore this email; your password stays the same.\n\nIndia Residential`,
    });
  }
  res.json({ ok: true, minutes: RESET_MINUTES });
});

/** Step 2: the code and a new password. Signs you in. */
r.post('/reset', rateLimit('reset', 20), async (req, res) => {
  await resets();
  const login = text(req.body.login, 120).toLowerCase();
  const code = String(req.body.code ?? '').replace(/\D/g, '');
  const next = String(req.body.password ?? '');
  const wrong = 'That code is not right, or it has expired. Ask for a new code.';
  const { rows } = await query(
    `SELECT u.*, p.code_hash, p.expires_at, p.tries FROM users u JOIN password_resets p ON p.user_id = u.id
     WHERE u.username = $1 OR u.email = $1`, [login]);
  const u = rows[0];
  if (!u || code.length !== 6 || u.tries >= RESET_TRIES || new Date(u.expires_at) < new Date()) fail(400, wrong);
  if (!(await bcrypt.compare(code, u.code_hash))) {
    await query('UPDATE password_resets SET tries = tries + 1 WHERE user_id = $1', [u.id]);
    fail(400, u.tries + 1 >= RESET_TRIES ? 'Too many wrong codes. Ask for a new code.' : wrong);
  }
  if (next.length < 8) fail(400, 'The new password needs at least 8 characters.');
  if (WEAK.has(next.toLowerCase())) fail(400, 'That password is too easy to guess. Choose another.');
  const up = await query('UPDATE users SET password_hash = $2 WHERE id = $1 RETURNING *', [u.id, await bcrypt.hash(next, 10)]);
  await query('DELETE FROM password_resets WHERE user_id = $1', [u.id]);
  res.json({ token: sign(up.rows[0]), user: userOut(up.rows[0]), weak: false });
});

/**
 * Delete your own account and everything tied to it: your listings (with their photos and the enquiries
 * buyers sent about them), the requirements and enquiries you sent, and your notifications.
 * Needs your password. The last administrator cannot delete themselves.
 */
r.delete('/me', requireUser, rateLimit('delete-account', 10), async (req, res) => {
  const u = req.user;
  if (!(await bcrypt.compare(String(req.body?.password ?? ''), u.password_hash))) fail(400, 'Your password is incorrect.');
  if (u.is_admin) {
    const { rows } = await query('SELECT COUNT(*)::int AS n FROM users WHERE is_admin AND id <> $1', [u.id]);
    if (!rows[0].n) fail(400, 'You are the only administrator. Make another account an administrator first.');
  }
  const c = await pool.connect();
  let photos = [];
  try {
    await c.query('BEGIN');
    const mine = await c.query('SELECT id, images FROM listings WHERE owner_id = $1', [u.id]);
    const ids = mine.rows.map(l => l.id);
    photos = mine.rows.flatMap(l => l.images).filter(x => /\/uploads\//.test(x));
    await c.query('DELETE FROM enquiries WHERE listing_id = ANY($1::int[]) OR user_id = $2', [ids, u.id]);
    await c.query('DELETE FROM listings WHERE id = ANY($1::int[])', [ids]);
    await c.query('DELETE FROM requirements WHERE user_id = $1', [u.id]);
    await c.query('DELETE FROM users WHERE id = $1', [u.id]); // notifications go with it
    await c.query('COMMIT');
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
  // Uploaded photos of the deleted listings.
  for (const p of photos) fs.promises.unlink(path.join(__dirname, '../../uploads', path.basename(p))).catch(() => {});
  res.json({ ok: true, deleted: true });
});

module.exports = r;
