/** Small helpers shared by the routes. */

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (status, message) => { throw new HttpError(status, message); };

const text = (v, max = 500) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const longText = (v, max = 10000) => String(v ?? '').replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);
const int = (v, max = 2e9) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
const num = (v, max = 1e7) => Math.max(0, Math.min(max, Number(v) || 0));
const digits = v => String(v ?? '').replace(/\D/g, '');
const list = (v, maxItems = 30, maxLen = 80) => (Array.isArray(v) ? v : []).map(x => text(x, maxLen)).filter(Boolean).slice(0, maxItems);
const oneOf = (v, options, fallback) => (options.includes(v) ? v : fallback);
const ymd = d => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d ?? '').slice(0, 10));

const TYPES = ['Apartment', 'Independent House', 'Villa', 'Plot'];
const LISTING_TYPES = ['New Booking', 'Resale'];
const LEAD_STATUSES = ['New', 'Called', 'Site visit booked', 'Closed'];
const ROLES = ['Buyer', 'Owner', 'Agent', 'Builder'];

/** Simple per-IP limit, counted per hour, kept in memory. */
const hits = new Map();
function rateLimit(bucket, limit) {
  return (req, res, next) => {
    const key = `${bucket}:${req.ip}`;
    const now = Date.now();
    const h = hits.get(key);
    if (!h || now - h.start > 3600e3) hits.set(key, { start: now, n: 1 });
    else if (++h.n > limit) return next(new HttpError(429, 'Too many requests. Please try again later or call us.'));
    next();
  };
}

/** Absolute address for photos uploaded to this API. */
const absUrl = (req, url) => (url.startsWith('/uploads/') ? `${req.protocol}://${req.get('host')}${url}` : url);

/** The website's fixed-size crops of an upload: 1110×385 for cards, 300×300 as a fallback. */
const wpCrop = (url, size) => (/\/wp-content\/uploads\//.test(url) ? url.replace(/-scaled(\.\w+)$/i, '$1').replace(/(\.\w+)$/, `-${size}$1`) : url);

/** A listing row in the shape the app uses. */
function listingOut(req, r, full = false) {
  const images = (r.images || []).map(u => absUrl(req, u));
  const first = images[0] || '';
  return {
    id: r.id, name: r.title, builder: r.builder, city: r.city, area: r.area, state: r.state, pin: r.pin,
    type: r.type, listing: r.listing_type, featured: r.featured, tag: r.tag, status: r.possession,
    configs: [{ bhk: r.bhk, sqft: r.sqft, price: Number(r.price) }], rate: r.rate, priceNote: r.price_note, baths: r.baths,
    amen: r.amenities, img: first && wpCrop(first, '1110x385'), imgAlt: first && wpCrop(first, '300x300'),
    photos: full ? images : [], desc: full ? r.description : undefined, address: r.address,
    added: ymd(r.created_at), link: r.link, review: r.status, ownerId: r.owner_id, wpId: r.wp_id,
    ...(r.owner_username !== undefined ? { owner: r.owner_username } : {}),
  };
}

const requirementOut = r => ({
  id: String(r.id), name: r.name, phone: r.phone, email: r.email, city: r.city, areas: r.areas, min: Number(r.min_lakh), max: Number(r.max_lakh),
  bhk: r.bhk, type: r.type, listing: r.listing, sqft: r.sqft, poss: r.poss, amen: r.amenities, matches: r.matches,
  status: r.status, at: ymd(r.created_at), mine: false,
});

const enquiryOut = r => ({
  id: String(r.id), kind: r.kind, name: r.name, phone: r.phone, email: r.email, pid: r.listing_id, day: r.day, time: r.time,
  msg: r.msg, status: r.status, at: ymd(r.created_at),
});

const userOut = u => ({
  id: u.id, username: u.username, name: u.name || u.username, email: u.email, mobile: u.mobile, role: u.role,
  staff: u.is_staff || u.is_admin, admin: u.is_admin, registered: ymd(u.created_at),
});

module.exports = {
  HttpError, fail, text, longText, int, num, digits, list, oneOf, ymd, rateLimit, absUrl, listingOut, requirementOut, enquiryOut, userOut,
  TYPES, LISTING_TYPES, LEAD_STATUSES, ROLES,
};
