const jwt = require('jsonwebtoken');
const { query } = require('./db');
const { HttpError } = require('./util');

const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 32) throw new Error('Set JWT_SECRET in .env to a long random string');

const sign = user => jwt.sign({ sub: user.id }, SECRET, { expiresIn: '30d' });

/** Reads the Bearer token if there is one; routes decide whether a user is required. */
async function readUser(req, res, next) {
  const m = /^Bearer (.+)$/.exec(req.get('authorization') || '');
  if (!m) return next();
  let id;
  try {
    id = jwt.verify(m[1], SECRET).sub;
  } catch {
    return next(new HttpError(401, 'Your sign-in has expired. Please log in again.'));
  }
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [id]);
  if (!rows[0]) return next(new HttpError(401, 'Please log in again.'));
  req.user = rows[0];
  next();
}

const requireUser = (req, res, next) => next(req.user ? undefined : new HttpError(401, 'Please log in.'));
const requireStaff = (req, res, next) =>
  next(!req.user ? new HttpError(401, 'Please log in.') : req.user.is_staff || req.user.is_admin ? undefined : new HttpError(403, 'Staff accounts only.'));
const requireAdmin = (req, res, next) =>
  next(!req.user ? new HttpError(401, 'Please log in.') : req.user.is_admin ? undefined : new HttpError(403, 'Administrators only.'));
const isStaff = u => !!u && (u.is_staff || u.is_admin);

module.exports = { sign, readUser, requireUser, requireStaff, requireAdmin, isStaff };
