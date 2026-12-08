/**
 * Copies the published listings from indiaresidential.com (WordPress public API) into PostgreSQL.
 * Safe to run again: listings are matched on their website id and updated; staff edits to price, size,
 * amenities or status are kept (only title, place, photos, description and link are refreshed).
 *
 *   npm run import            all listings
 *   npm run import -- 50      the newest 50, for a quick try
 *
 * The public API has no price or size fields, so those are read from the title and description where they are written
 * plainly ("₹45 Lakhs", "1,200 sq.ft", "3 BHK"). Anything unclear is left as 0, which the app shows as "Price on request".
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env'), quiet: true });
const { pool, query } = require('../src/db');

const SITE = (process.env.WP_SITE || 'https://indiaresidential.com').replace(/\/$/, '');
const WP = `${SITE}/wp-json/wp/v2`;
const LIMIT = Number(process.argv[2]) || Infinity;
const TAXES = ['property_category', 'property_action_category', 'property_city', 'property_area', 'property_county_state', 'property_status', 'property_features'];

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', rupee: '₹' };
const decode = s => String(s || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(/x/i.test(e[1]) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m);
const htmlToText = html => decode(String(html || '').replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<[^>]+>/g, ''))
  .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

async function get(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'india-residential-import/1.0' } });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return { data: await res.json(), total: +(res.headers.get('X-WP-TotalPages') || 1) };
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise(r => setTimeout(r, 1500 * i));
    }
  }
}

async function all(url, max = Infinity) {
  const sep = url.includes('?') ? '&' : '?';
  const first = await get(`${url}${sep}per_page=100&page=1`);
  const out = [...first.data];
  const pages = Math.min(first.total, Math.ceil(max / 100));
  for (let p = 2; p <= pages; p += 4) {
    const got = await Promise.all([p, p + 1, p + 2, p + 3].filter(n => n <= pages).map(n => get(`${url}${sep}per_page=100&page=${n}`)));
    for (const g of got) out.push(...g.data);
    process.stdout.write(`  ${out.length} read\r`);
  }
  return out.slice(0, max);
}

function typeOf(cats, title) {
  const c = cats.join('|').toLowerCase();
  if (/plot|land/.test(c)) return 'Plot';
  if (/apartment|flat/.test(c)) return 'Apartment';
  if (/independent|house/.test(c)) return 'Independent House';
  if (/villa/.test(c)) return 'Villa';
  const t = title.toLowerCase();
  if (/\bplots?\b|\bland\b|\bacres?\b|\bcents?\b|layout/.test(t)) return 'Plot';
  if (/villa/.test(t)) return 'Villa';
  if (/apartment|\bflats?\b/.test(t)) return 'Apartment';
  if (/house|home/.test(t)) return 'Independent House';
  return 'Apartment';
}

/** "2, 3 & 4 BHK" gives 2: the smallest home on offer. */
const bhkIn = s => +(s.match(/(\d)(?:\s*[,&/-]\s*\d)*\s*-?\s*bhk/i)?.[1] ?? 0);
/** The first size that could be one home (or one plot); bigger figures are usually the whole project. */
function sqftIn(s, plot) {
  for (const m of s.matchAll(/([\d,]{3,7})\s*(?:sq\.?\s*ft|sqft|sft|square\s*feet)/gi)) {
    const v = +m[1].replace(/,/g, '');
    if (v >= 200 && v <= (plot ? 100000 : 10000)) return v;
  }
  return 0;
}
/** The lowest total price written as "₹45 Lakhs", "₹72L", "Rs. 1.2 Cr" or "65 lacs". */
function priceIn(s) {
  let best = 0;
  for (const m of s.matchAll(/(₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(lakhs?|lacs?|lakh|crores?|cr|l)\b/gi)) {
    if (/^l$/i.test(m[3]) && !m[1]) continue; // a bare "L" only counts after ₹ or Rs
    const n = parseFloat(m[2]);
    const v = Math.round(/^c/i.test(m[3]) ? n * 1e7 : n * 1e5);
    if (v >= 3e5 && v <= 1e10 && (!best || v < best)) best = v;
  }
  return best;
}
/** A rate written as "₹4,500 per sq.ft" or "Rs 4500/sqft". */
function rateIn(s) {
  const m = s.match(/(?:₹|rs\.?|inr)\s*([\d,]{3,6})\s*(?:\/|per)\s*(?:sq\.?\s*ft|sqft|sft)/i);
  const v = m ? +m[1].replace(/,/g, '') : 0;
  return v >= 500 && v <= 100000 ? v : 0;
}

(async () => {
  console.log(`Reading listings from ${SITE} ...`);
  const terms = {};
  for (const t of TAXES) {
    const list = await all(`${WP}/${t}?_fields=id,name&hide_empty=true`).catch(() => []);
    terms[t] = Object.fromEntries(list.map(x => [x.id, decode(x.name).trim()]));
  }
  const fields = ['id', 'date', 'title', 'link', 'content', 'featured_media', ...TAXES].join(',');
  const posts = await all(`${WP}/estate_property?_fields=${fields}&orderby=date&order=desc`, LIMIT);
  console.log(`\n${posts.length} listings. Reading photos ...`);

  // Featured photos, then every photo attached to each listing for the gallery.
  const src = {};
  const gallery = {};
  for (let i = 0; i < posts.length; i += 100) {
    const batch = posts.slice(i, i + 100);
    const ids = batch.map(p => p.featured_media).filter(Boolean);
    if (ids.length) {
      const m = await get(`${WP}/media?include=${ids.join(',')}&per_page=100&_fields=id,source_url`).catch(() => ({ data: [] }));
      for (const x of m.data) src[x.id] = x.source_url;
    }
    const att = await all(`${WP}/media?parent=${batch.map(p => p.id).join(',')}&_fields=id,post,source_url,media_details.sizes.large.source_url&orderby=id&order=asc`).catch(() => []);
    for (const a of att) (gallery[a.post] ||= []).push({ id: a.id, url: a.media_details?.sizes?.large?.source_url || a.source_url });
    process.stdout.write(`  ${Math.min(i + 100, posts.length)} of ${posts.length}\r`);
  }

  console.log('\nSaving ...');
  let added = 0, updated = 0;
  for (const p of posts) {
    const names = t => (p[t] || []).map(id => terms[t][id]).filter(Boolean);
    const title = decode(p.title?.rendered).trim() || `Listing ${p.id}`;
    const desc = htmlToText(p.content?.rendered);
    const text = `${title}\n${desc}`;
    const type = typeOf(names('property_category'), title);
    const sqft = sqftIn(title, type === 'Plot') || sqftIn(desc, type === 'Plot');
    const rate = rateIn(text);
    const price = priceIn(title) || priceIn(desc) || (rate && sqft ? rate * sqft : 0);
    const stat = names('property_status').filter(s => !/^(active|available|sale)$/i.test(s));
    const cover = src[p.featured_media];
    const imgs = [...(cover ? [cover] : []), ...(gallery[p.id] || []).filter(g => g.id !== p.featured_media).map(g => g.url)].slice(0, 12);
    const row = {
      wp_id: p.id, title, type, listing_type: names('property_action_category').some(a => /resale/i.test(a)) ? 'Resale' : 'New Booking',
      featured: stat.some(s => /hot/i.test(s)), tag: stat[0] || '', possession: /ready to (move|occupy)/i.test(text) ? 'Ready' : '',
      city: names('property_city')[0] || names('property_area')[0] || '', area: names('property_area')[0] || '', state: names('property_county_state')[0] || '',
      price, rate, bhk: type === 'Plot' ? 0 : bhkIn(names('property_category').join(' ')) || bhkIn(title) || bhkIn(desc), sqft,
      amenities: names('property_features'), images: imgs, description: desc.slice(0, 10000), link: p.link, created_at: p.date,
    };
    const cols = Object.keys(row);
    const r = await query(
      `INSERT INTO listings (id, ${cols.join(', ')}, status) VALUES ($1, ${cols.map((_, i) => `$${i + 2}`).join(', ')}, 'published')
       ON CONFLICT (wp_id) DO UPDATE SET title = EXCLUDED.title, city = EXCLUDED.city, area = EXCLUDED.area, state = EXCLUDED.state,
         images = EXCLUDED.images, description = EXCLUDED.description, link = EXCLUDED.link,
         price = CASE WHEN listings.price = 0 THEN EXCLUDED.price ELSE listings.price END,
         sqft = CASE WHEN listings.sqft = 0 THEN EXCLUDED.sqft ELSE listings.sqft END,
         bhk = CASE WHEN listings.bhk = 0 THEN EXCLUDED.bhk ELSE listings.bhk END,
         updated_at = NOW()
       RETURNING (xmax = 0) AS inserted`,
      [p.id, ...Object.values(row)],
    );
    r.rows[0].inserted ? added++ : updated++;
  }
  // New listings get ids well above the website's, so the two never clash.
  await query(`SELECT setval(pg_get_serial_sequence('listings', 'id'), GREATEST(1000000, (SELECT MAX(id) FROM listings)))`);
  const { rows } = await query(`SELECT COUNT(*)::int AS n, COUNT(*) FILTER (WHERE price > 0)::int AS priced, COUNT(*) FILTER (WHERE sqft > 0)::int AS sized FROM listings WHERE wp_id IS NOT NULL`);
  console.log(`Done: ${added} added, ${updated} updated. ${rows[0].n} website listings; ${rows[0].priced} with a price, ${rows[0].sized} with a size.`);
  await pool.end();
})().catch(e => { console.error('Import failed:', e.message); process.exit(1); });
