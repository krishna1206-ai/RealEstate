const express = require('express');
const { query } = require('../db');
const { requireUser, isStaff } = require('../auth');
const { fail, text, longText, int, list, oneOf, listingOut, rateLimit, TYPES, LISTING_TYPES } = require('../util');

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

r.get('/:id', async (req, res) => {
  const { rows } = await query('SELECT * FROM listings WHERE id = $1', [int(req.params.id)]);
  const l = rows[0];
  if (!l || (l.status !== 'published' && !isStaff(req.user) && l.owner_id !== req.user?.id)) fail(404, 'Listing not found.');
  res.json(listingOut(req, l, true));
});

// Staff listings are published at once; everyone else's wait for review.
r.post('/', requireUser, rateLimit('listing', 30), async (req, res) => {
  const f = fields(localPaths(req, req.body));
  const status = isStaff(req.user) ? 'published' : 'pending';
  const cols = Object.keys(f);
  const { rows } = await query(
    `INSERT INTO listings (${cols.join(', ')}, status, owner_id)
     VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}, $${cols.length + 1}, $${cols.length + 2}) RETURNING *`,
    [...Object.values(f), status, req.user.id],
  );
  res.status(201).json(listingOut(req, rows[0], true));
});

async function ownedOrStaff(req) {
  const { rows } = await query('SELECT * FROM listings WHERE id = $1', [int(req.params.id)]);
  const l = rows[0];
  if (!l) fail(404, 'Listing not found.');
  if (!isStaff(req.user) && l.owner_id !== req.user.id) fail(403, 'You can only change your own listings.');
  return l;
}

// Edit. When an owner edits a listing it goes back for review.
r.put('/:id', requireUser, async (req, res) => {
  const l = await ownedOrStaff(req);
  const f = fields(localPaths(req, req.body));
  const status = isStaff(req.user) ? l.status : 'pending';
  const cols = Object.keys(f);
  const { rows } = await query(
    `UPDATE listings SET ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')}, status = $${cols.length + 2}, updated_at = NOW()
     WHERE id = $1 RETURNING *`,
    [l.id, ...Object.values(f), status],
  );
  res.json(listingOut(req, rows[0], true));
});

r.delete('/:id', requireUser, async (req, res) => {
  const l = await ownedOrStaff(req);
  await query('DELETE FROM listings WHERE id = $1', [l.id]);
  res.json({ id: l.id, deleted: true });
});

module.exports = r;
