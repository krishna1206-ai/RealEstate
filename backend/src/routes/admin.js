/** The admin side: staff manage leads and listings; administrators also manage accounts. */
const express = require('express');
const { query } = require('../db');
const { requireStaff, requireAdmin } = require('../auth');
const { notifyUsers } = require('../notify');
const { fail, text, int, oneOf, listingOut, requirementOut, enquiryOut, userOut, LEAD_STATUSES, ROLES } = require('../util');

const r = express.Router();
r.use(requireStaff);

// Enquiries and site visits for a listing a seller added (owner, agent, builder) stay between buyer and seller.
// Staff see the rest: general contact messages, website listings, and listings staff added.
const OURS = `NOT EXISTS (SELECT 1 FROM listings l JOIN users u ON u.id = l.owner_id
  WHERE l.id = enquiries.listing_id AND NOT (u.is_staff OR u.is_admin))`;

r.get('/stats', async (req, res) => {
  const { rows } = await query(`SELECT
    (SELECT COUNT(*) FROM listings WHERE status = 'published')::int AS published,
    (SELECT COUNT(*) FROM listings WHERE status = 'pending')::int AS pending,
    (SELECT COUNT(*) FROM listings WHERE status = 'rejected')::int AS rejected,
    (SELECT COUNT(*) FROM requirements)::int AS requirements,
    (SELECT COUNT(*) FROM enquiries WHERE ${OURS})::int AS enquiries,
    (SELECT COUNT(*) FROM requirements WHERE status = 'New')::int + (SELECT COUNT(*) FROM enquiries WHERE status = 'New' AND ${OURS})::int AS new_leads,
    (SELECT COUNT(*) FROM users)::int AS users`);
  res.json(rows[0]);
});

/* ------------------------------------------------------------ leads */

r.get('/leads', async (req, res) => {
  const [a, b] = await Promise.all([
    query('SELECT * FROM requirements ORDER BY created_at DESC LIMIT 1000'),
    query(`SELECT * FROM enquiries WHERE ${OURS} ORDER BY created_at DESC LIMIT 1000`),
  ]);
  res.json({ requirements: a.rows.map(requirementOut), enquiries: b.rows.map(enquiryOut) });
});

for (const t of ['requirements', 'enquiries']) {
  r.patch(`/${t}/:id`, async (req, res) => {
    const status = oneOf(req.body.status, LEAD_STATUSES, null) || fail(400, 'Unknown status.');
    const mine = t === 'enquiries' ? ` AND ${OURS}` : '';
    const { rows } = await query(`UPDATE ${t} SET status = $2 WHERE id = $1${mine} RETURNING id, status`, [int(req.params.id), status]);
    if (!rows[0]) fail(404, 'Lead not found.');
    res.json(rows[0]);
  });
  r.delete(`/${t}/:id`, async (req, res) => {
    const mine = t === 'enquiries' ? ` AND ${OURS}` : '';
    const { rowCount } = await query(`DELETE FROM ${t} WHERE id = $1${mine}`, [int(req.params.id)]);
    if (!rowCount) fail(404, 'Lead not found.');
    res.json({ id: int(req.params.id), deleted: true });
  });
}

/* ------------------------------------------------------------ listings */

// Every listing in any status, with who added it. ?status=pending|published|rejected and ?q= to search.
r.get('/listings', async (req, res) => {
  const where = [], args = [];
  const status = oneOf(req.query.status, ['pending', 'published', 'rejected', 'missing'], null);
  if (status === 'missing') {
    // Live listings buyers would skip: no price, no size or no photo.
    where.push(`l.status = 'published' AND ((l.price = 0 AND l.rate = 0) OR l.sqft = 0 OR cardinality(l.images) = 0)`);
  } else if (status) { args.push(status); where.push(`l.status = $${args.length}`); }
  const q = text(req.query.q, 80);
  if (q) { args.push(`%${q}%`); where.push(`(l.title ILIKE $${args.length} OR l.city ILIKE $${args.length} OR l.area ILIKE $${args.length} OR l.id::text = $${args.length + 1})`); args.push(q); }
  const limit = Math.min(int(req.query.limit) || 60, 500);
  const offset = int(req.query.offset);
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [list, count] = await Promise.all([
    query(
      `SELECT l.*, u.username AS owner_username FROM listings l LEFT JOIN users u ON u.id = l.owner_id ${whereSql}
       ORDER BY (l.status = 'pending') DESC, l.created_at DESC, l.id DESC LIMIT ${limit} OFFSET ${offset}`,
      args,
    ),
    query(`SELECT COUNT(*)::int AS n FROM listings l ${whereSql}`, args),
  ]);
  res.json({ total: count.rows[0].n, items: list.rows.map(x => listingOut(req, x, true)) });
});

// Publish, reject, feature or tag a listing. Only an administrator decides what goes live.
r.patch('/listings/:id', async (req, res) => {
  const b = req.body, sets = [], args = [int(req.params.id)];
  if (b.status !== undefined && !req.user.is_admin) fail(403, 'Only an administrator can publish, reject or unpublish a listing.');
  if (b.status !== undefined) { args.push(oneOf(b.status, ['pending', 'published', 'rejected'], null) || fail(400, 'Unknown status.')); sets.push(`status = $${args.length}`); }
  if (b.featured !== undefined) { args.push(!!b.featured); sets.push(`featured = $${args.length}`); }
  if (b.tag !== undefined) { args.push(text(b.tag, 30)); sets.push(`tag = $${args.length}`); }
  if (!sets.length) fail(400, 'Nothing to change.');
  const before = await query('SELECT status FROM listings WHERE id = $1', [args[0]]);
  const { rows } = await query(`UPDATE listings SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $1 RETURNING *`, args);
  if (!rows[0]) fail(404, 'Listing not found.');
  res.json(listingOut(req, rows[0], true));
  // Tell the owner when their listing goes live or is not approved (not when staff change their own).
  const l = rows[0];
  if (l.owner_id && l.owner_id !== req.user.id && before.rows[0]?.status !== l.status) {
    if (l.status === 'published') {
      notifyUsers([l.owner_id], { kind: 'approved', title: `Your listing is live: ${l.title}`, body: 'Buyers can see it in the app now.', link: `/properties/${l.id}` });
    } else if (l.status === 'rejected') {
      notifyUsers([l.owner_id], { kind: 'rejected', title: `Your listing was not approved: ${l.title}`, body: 'Please check the details, edit it and send it again, or call us.', link: '/my-listings' });
    }
  }
});

/* ------------------------------------------------------------ website sync */

const { syncWebsite, syncStatus } = require('../sync');

// When the website was last checked, and what came in.
r.get('/sync', async (req, res) => res.json(await syncStatus()));

// Check the website now for new and changed listings (a few seconds).
r.post('/sync', async (req, res) => {
  try {
    const result = await syncWebsite();
    res.json({ ...(await syncStatus()), ...result });
  } catch (e) {
    fail(502, `Could not read the website just now: ${e.message}`);
  }
});

/* ------------------------------------------------------------ accounts (administrators) */

r.get('/users', requireAdmin, async (req, res) => {
  const { rows } = await query('SELECT * FROM users ORDER BY created_at DESC');
  res.json(rows.map(userOut));
});

r.patch('/users/:id', requireAdmin, async (req, res) => {
  const id = int(req.params.id), b = req.body, sets = [], args = [id];
  if (id === req.user.id && (b.staff === false || b.admin === false)) fail(400, 'You cannot remove your own admin access.');
  if (b.staff !== undefined) { args.push(!!b.staff); sets.push(`is_staff = $${args.length}`); }
  if (b.admin !== undefined) { args.push(!!b.admin); sets.push(`is_admin = $${args.length}`); }
  if (b.role !== undefined) { args.push(oneOf(b.role, ROLES, null) || fail(400, 'Unknown role.')); sets.push(`role = $${args.length}`); }
  if (b.name !== undefined) { args.push(text(b.name, 80)); sets.push(`name = $${args.length}`); }
  if (b.mobile !== undefined) { args.push(text(b.mobile, 20)); sets.push(`mobile = $${args.length}`); }
  if (!sets.length) fail(400, 'Nothing to change.');
  const { rows } = await query(`UPDATE users SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, args);
  if (!rows[0]) fail(404, 'Account not found.');
  res.json(userOut(rows[0]));
});

// Their listings stay, with no owner.
r.delete('/users/:id', requireAdmin, async (req, res) => {
  const id = int(req.params.id);
  if (id === req.user.id) fail(400, 'You cannot delete your own account here.');
  const { rowCount } = await query('DELETE FROM users WHERE id = $1', [id]);
  if (!rowCount) fail(404, 'Account not found.');
  res.json({ id, deleted: true });
});

module.exports = r;
