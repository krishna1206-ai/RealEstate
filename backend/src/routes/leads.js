/** Public forms: Post Requirement, enquiries, site visits and the contact form. */
const express = require('express');
const { query } = require('../db');
const { fail, text, longText, int, num, digits, list, oneOf, rateLimit } = require('../util');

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
});

r.post('/enquiries', rateLimit('lead', 40), async (req, res) => {
  const b = req.body, c = contact(b);
  let pid = int(b.pid) || null;
  if (pid) {
    const ok = await query('SELECT 1 FROM listings WHERE id = $1', [pid]);
    if (!ok.rowCount) pid = null; // a listing from the website that is not in this database
  }
  const { rows } = await query(
    `INSERT INTO enquiries (user_id, kind, name, phone, email, listing_id, day, time, msg)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [req.user?.id ?? null, oneOf(b.kind, ['Enquiry', 'Site visit', 'Contact'], 'Enquiry'), c.name, c.phone, c.email, pid,
      text(b.day, 30), text(b.time, 30), longText(b.msg, 2000)],
  );
  res.status(201).json({ id: rows[0].id, ok: true });
});

module.exports = r;
