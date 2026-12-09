const express = require('express');
const { query } = require('../db');
const { requireUser, isStaff } = require('../auth');
const { notifyAdmins } = require('../notify');
const { deleteMedia } = require('../media');
const { fail, text, longText, int, list, oneOf, listingOut, enquiryOut, rateLimit, TYPES, LISTING_TYPES, LEAD_STATUSES } = require('../util');

const r = express.Router();
const CARD = `id, wp_id, title, type, listing_type, status, featured, tag, possession, city, area, state, pin, address, price, rate,
  price_note, bhk, baths, sqft, amenities, images[1:1] AS images, builder, link, owner_id, created_at`;

/** The fields a listing form sets, checked. Used for create and update. */
function fields(b) {
  const type = oneOf(b.type, TYPES, null);
  if (!type) fail(400, 'Choose a category: apartment, independent house, villa or plot.');
  const title = text(b.title, 150);
  if (title.length < 3) fail(400, 'Enter the property title.');
  const price = int(b.price, 1e11), sqft = int(b.sqft, 1e8);
  if (!price) fail(400, 'Enter the price.');
  if (!sqft) fail(400, 'Enter the size in sq ft.');
  if (!text(b.city, 60)) fail(400, 'Enter the city.');
  return {
    title, type, listing_type: oneOf(b.listing, LISTING_TYPES, 'New Booking'), possession: text(b.possession, 20),
    city: text(b.city, 60), area: text(b.area, 60), state: text(b.state, 60), pin: text(b.pin, 10), address: text(b.address, 200),
    price, rate: int(b.rate, 1e7), price_note: text(b.priceNote, 40),
    bhk: type === 'Plot' ? 0 : int(b.bhk, 20), baths: type === 'Plot' ? 0 : int(b.baths, 20), sqft,
    amenities: list(b.amenities, 40, 60),
    images: list(b.images, 12, 500).filter(u => u.startsWith('/uploads/') || u.startsWith('https://')),
    description: longText(b.description), builder: text(b.builder, 100),
  };
}

/** Accepts photo addresses this API gave out, whole or as /uploads/ paths. */
function localPaths(req, b) {
  const base = `${req.protocol}://${req.get('host')}`;
  return { ...b, images: (Array.isArray(b.images) ? b.images : []).map(u => (typeof u === 'string' && u.startsWith(base + '/uploads/') ? u.slice(base.length) : u)) };
}

// Published listings for the app, newest first. Descriptions and galleries are left out to keep it small.
r.get('/', async (req, res) => {
  const { rows } = await query(`SELECT ${CARD} FROM listings WHERE status = 'published' ORDER BY created_at DESC, id DESC`);
  res.json({ count: rows.length, items: rows.map(x => listingOut(req, x)) });
});

// Your own listings, in any status.
r.get('/mine', requireUser, async (req, res) => {
  const { rows } = await query('SELECT * FROM listings WHERE owner_id = $1 ORDER BY created_at DESC', [req.user.id]);
  res.json(rows.map(x => listingOut(req, x, true)));
});

// Enquiries and site visits on your listings, so the owner or agent who listed a property hears from buyers too.
r.get('/mine/leads', requireUser, async (req, res) => {
  const { rows } = await query(
    `SELECT e.*, l.title AS listing_title FROM enquiries e JOIN listings l ON l.id = e.listing_id
     WHERE l.owner_id = $1 ORDER BY e.created_at DESC LIMIT 500`, [req.user.id]);
  res.json(rows.map(x => ({ ...enquiryOut(x), listing: x.listing_title })));
});

// The owner marks how a lead on their listing is going.
r.patch('/mine/leads/:id', requireUser, async (req, res) => {
  const status = oneOf(req.body.status, LEAD_STATUSES, null) || fail(400, 'Unknown status.');
  const { rows } = await query(
    `UPDATE enquiries e SET status = $3 FROM listings l
     WHERE e.id = $1 AND l.id = e.listing_id AND l.owner_id = $2 RETURNING e.id, e.status`, [int(req.params.id), req.user.id, status]);
  if (!rows[0]) fail(404, 'Lead not found.');
  res.json(rows[0]);
});

r.get('/:id', async (req, res) => {
  const { rows } = await query('SELECT * FROM listings WHERE id = $1', [int(req.params.id)]);
  const l = rows[0];
  if (!l || (l.status !== 'published' && !isStaff(req.user) && l.owner_id !== req.user?.id)) fail(404, 'Listing not found.');
  res.json(listingOut(req, l, true));
});

// Only an administrator's own listings go live at once. Everyone else's, staff included, wait until an
// administrator publishes them; until then only the person who added it and the admin side can see it.
r.post('/', requireUser, rateLimit('listing', 30), async (req, res) => {
  const f = fields(localPaths(req, req.body));
  const status = req.user.is_admin ? 'published' : 'pending';
  const cols = Object.keys(f);
  const { rows } = await query(
    `INSERT INTO listings (${cols.join(', ')}, status, owner_id)
     VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}, $${cols.length + 1}, $${cols.length + 2}) RETURNING *`,
    [...Object.values(f), status, req.user.id],
  );
  res.status(201).json(listingOut(req, rows[0], true));
  if (status === 'pending') {
    notifyAdmins({
      kind: 'review', title: `New listing to review: ${rows[0].title}`,
      body: [req.user.name || req.user.username, [rows[0].area, rows[0].city].filter(Boolean).join(', ')].filter(Boolean).join(' · '),
      link: '/admin',
    });
  }
});

async function ownedOrStaff(req) {
  const { rows } = await query('SELECT * FROM listings WHERE id = $1', [int(req.params.id)]);
  const l = rows[0];
  if (!l) fail(404, 'Listing not found.');
  if (!isStaff(req.user) && l.owner_id !== req.user.id) fail(403, 'You can only change your own listings.');
  return l;
}

// Edit. Unless an administrator makes the change, the listing goes back to the administrator for review.
r.put('/:id', requireUser, async (req, res) => {
  const l = await ownedOrStaff(req);
  const f = fields(localPaths(req, req.body));
  const status = req.user.is_admin ? l.status : 'pending';
  const cols = Object.keys(f);
  const { rows } = await query(
    `UPDATE listings SET ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')}, status = $${cols.length + 2}, updated_at = NOW()
     WHERE id = $1 RETURNING *`,
    [l.id, ...Object.values(f), status],
  );
  res.json(listingOut(req, rows[0], true));
  if (status === 'pending') {
    notifyAdmins({
      kind: 'review', title: `Listing changed, please review: ${rows[0].title}`,
      body: req.user.name || req.user.username, link: '/admin',
    });
  }
});

r.delete('/:id', requireUser, async (req, res) => {
  const l = await ownedOrStaff(req);
  await query('DELETE FROM listings WHERE id = $1', [l.id]);
  res.json({ id: l.id, deleted: true });
  deleteMedia(l.images).catch(() => {});
});

module.exports = r;
