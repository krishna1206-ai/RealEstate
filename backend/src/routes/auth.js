const express = require('express');
const bcrypt = require('bcrypt');
const { query } = require('../db');
const { sign, requireUser } = require('../auth');
const { fail, text, digits, oneOf, rateLimit, userOut, ROLES } = require('../util');

const r = express.Router();

r.post('/register', rateLimit('register', 10), async (req, res) => {
  const username = text(req.body.username, 40).toLowerCase();
  const email = text(req.body.email, 120).toLowerCase();
  const mobile = text(req.body.mobile, 20);
  const password = String(req.body.password ?? '');
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) fail(400, 'Username needs at least 3 letters or numbers (no spaces).');
  if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Enter a valid email address.');
  if (digits(mobile).length < 10) fail(400, 'Enter a 10-digit mobile number.');
  if (password.length < 6) fail(400, 'Password needs at least 6 characters.');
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
  res.json({ token: sign(rows[0]), user: userOut(rows[0]) });
});

// Tokens are stateless; the app forgets its token. Kept so clients can call it.
r.post('/logout', (req, res) => res.json({ ok: true }));

r.get('/me', requireUser, (req, res) => res.json(userOut(req.user)));

/** Update your own name, email, mobile or password. A new password needs the current one. */
r.put('/me', requireUser, async (req, res) => {
  const u = req.user;
  const email = req.body.email !== undefined ? text(req.body.email, 120).toLowerCase() : u.email;
  if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Enter a valid email address.');
  if (email !== u.email) {
    const t = await query('SELECT 1 FROM users WHERE email = $1 AND id <> $2', [email, u.id]);
    if (t.rowCount) fail(409, 'Another account uses that email.');
  }
  let hash = u.password_hash;
  if (req.body.newPassword) {
    if (!(await bcrypt.compare(String(req.body.password ?? ''), u.password_hash))) fail(400, 'Your current password is incorrect.');
    if (String(req.body.newPassword).length < 6) fail(400, 'The new password needs at least 6 characters.');
    hash = await bcrypt.hash(String(req.body.newPassword), 10);
  }
  const { rows } = await query(
    'UPDATE users SET name = $2, email = $3, mobile = $4, password_hash = $5 WHERE id = $1 RETURNING *',
    [u.id, req.body.name !== undefined ? text(req.body.name, 80) : u.name, email, req.body.mobile !== undefined ? text(req.body.mobile, 20) : u.mobile, hash],
  );
  res.json(userOut(rows[0]));
});

module.exports = r;
