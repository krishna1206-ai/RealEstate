/** Public forms: Post Requirement, enquiries, site visits and the contact form. */
const express = require('express');
const { query } = require('../db');
const { fail, text, longText, int, num, digits, list, oneOf, rateLimit } = require('../util');
const { notifyUsers, notifyStaff } = require('../notify');

const r = express.Router();

function contact(b) {
  if (b.website) fail(400, 'Rejected.'); // honeypot field, filled only by bots
  const name = text(b.name, 80), phone = text(b.phone, 20);
  if (name.length < 2) fail(400, 'Enter your name.');
  if (digits(phone).length < 10) fail(400, 'Enter a 10-digit mobile number.');
  return { name, phone, email: text(b.email, 120) };
}

r.post('/requirements', rateLimit('lead', 40), async (req, res) => {
  const b = req.body, c = contact(b);
  const city = text(b.city, 60);
  if (!city) fail(400, 'Choose a city.');
  const { rows } = await query(
    `INSERT INTO requirements (user_id, name, phone, email, city, areas, min_lakh, max_lakh, bhk, type, listing, sqft, poss, amenities, matches)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING id`,
    [req.user?.id ?? null, c.name, c.phone, c.email, city, list(b.areas, 20, 60), num(b.min, 1e6), num(b.max, 1e6), text(b.bhk, 4),
      text(b.type, 30) || 'Any', text(b.listing, 30) || 'Any', int(b.sqft, 1e7), text(b.poss, 10) || 'Any', list(b.amen, 40, 60),
      (Array.isArray(b.matches) ? b.matches : []).map(x => int(x)).filter(Boolean).slice(0, 10)],
  );
  res.status(201).json({ id: rows[0].id, ok: true });
  notifyStaff({
    kind: 'requirement', title: `New requirement from ${c.name}`,
    body: [city, text(b.bhk, 4) ? `${text(b.bhk, 4)} BHK` : '', num(b.max, 1e6) ? `up to ₹${num(b.max, 1e6)} L` : '', c.phone].filter(Boolean).join(' · '),
    link: '/admin',
  }, req.user?.id);
});

r.post('/enquiries', rateLimit('lead', 40), async (req, res) => {
  const b = req.body, c = contact(b);
  let pid = int(b.pid) || null, listing = null;
  if (pid) {
    const found = await query(
      `SELECT l.id, l.title, l.owner_id, COALESCE(u.is_staff OR u.is_admin, FALSE) AS staff_owner
       FROM listings l LEFT JOIN users u ON u.id = l.owner_id WHERE l.id = $1`, [pid]);
    listing = found.rows[0] ?? null;
    if (!listing) pid = null; // a listing from the website that is not in this database
  }
  const kind = oneOf(b.kind, ['Enquiry', 'Site visit', 'Contact'], 'Enquiry');
  const day = text(b.day, 30), time = text(b.time, 30), msg = longText(b.msg, 2000);
  const { rows } = await query(
    `INSERT INTO enquiries (user_id, kind, name, phone, email, listing_id, day, time, msg)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [req.user?.id ?? null, kind, c.name, c.phone, c.email, pid, day, time, msg],
  );
  res.status(201).json({ id: rows[0].id, ok: true });

  // A listing a seller added: only that seller is told; it stays between buyer and seller.
  // Website listings, listings staff added, and general messages: the team is told.
  const what = kind === 'Site visit' ? 'Site visit request' : kind === 'Contact' ? 'New message' : 'New enquiry';
  const detail = kind === 'Site visit' ? [day, time].filter(Boolean).join(', ') : msg.replace(/\s+/g, ' ').slice(0, 140);
  const n = {
    kind: kind === 'Site visit' ? 'visit' : 'enquiry',
    title: listing ? `${what} for ${listing.title}` : `${what} from ${c.name}`,
    body: [listing ? c.name : '', c.phone, detail].filter(Boolean).join(' · '),
  };
  if (listing?.owner_id && listing.owner_id !== req.user?.id) {
    notifyUsers([listing.owner_id], { ...n, link: '/my-listings' });
  }
  if (!listing?.owner_id || listing.staff_owner) {
    notifyStaff({ ...n, link: '/admin' }, listing?.owner_id ?? req.user?.id);
  }
});

module.exports = r;
