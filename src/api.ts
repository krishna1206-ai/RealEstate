import { Platform } from 'react-native';
import { Cat, ListingType, Property, Session, stockPhoto, User } from './data';

/**
 * The app reads and writes through the client's WordPress site.
 * - ir-app/v1 is our plugin (backend/wordpress). It serves prices and sizes and accepts requirements, enquiries, accounts and listings.
 * - wp/v2 is WordPress's public API. Until the plugin is installed, listings are read from it (no prices or sizes there).
 * Set EXPO_PUBLIC_API_URL to point the app at another site, e.g. a staging copy.
 */
export const API_ROOT = (process.env.EXPO_PUBLIC_API_URL || 'https://indiaresidential.com/wp-json').replace(/\/$/, '');
const IR = `${API_ROOT}/ir-app/v1`;
const WP = `${API_ROOT}/wp/v2`;

export type Mode = 'plugin' | 'wp';

export class ApiError extends Error {
  constructor(message: string, public status: number, public code = '') {
    super(message);
  }
  /** The site answered but our plugin is not installed on it. */
  get noPlugin() { return this.status === 404 && this.code === 'rest_no_route'; }
  /** No answer at all: offline, DNS, CORS or a timeout. */
  get offline() { return this.status === 0; }
}

async function call<T>(url: string, init: RequestInit = {}, token?: string, timeout = 30000): Promise<{ data: T; res: Response }> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  const headers: Record<string, string> = { Accept: 'application/json', ...(init.headers as Record<string, string>) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init.body && typeof init.body === 'string') headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers, signal: ctl.signal });
  } catch {
    throw new ApiError('Could not reach the server. Check your internet connection.', 0);
  } finally {
    clearTimeout(timer);
  }
  let data: unknown = null;
  try { data = await res.json(); } catch { /* empty or HTML body */ }
  if (!res.ok) {
    const d = (data ?? {}) as { message?: string; code?: string };
    throw new ApiError(d.message || `Server error ${res.status}`, res.status, d.code);
  }
  return { data: data as T, res };
}

const get = <T>(url: string, token?: string) => call<T>(url, {}, token).then(r => r.data);
const post = <T>(path: string, body: unknown, token?: string) =>
  call<T>(`${IR}${path}`, { method: 'POST', body: JSON.stringify(body ?? {}) }, token).then(r => r.data);

/* ---------------------------------------------------------------- text helpers */

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', rupee: '₹' };
export const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
    e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m);
export const htmlToText = (html: string) =>
  decode(html.replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<[^>]+>/g, ''))
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const first = (s: string) => decode(s).split(',')[0].trim();

/* ---------------------------------------------------------------- listing model */

/** One listing as both sources can describe it. */
interface Raw {
  id: number; t: string; cat: string[]; act: string[]; city: string; area: string; state: string; stat: string[]; f: string[];
  zip: string; price: number; pl: string; plb: string; size: number; lot: number; beds: number; feat: boolean; by: string;
  img: string; imgAlt: string; date: string; link: string;
}

function typeOf(cats: string[], title: string): Cat {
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

const bhkIn = (s: string) => +(s.match(/(\d)\s*-?\s*bhk/i)?.[1] ?? 0);
const sqftIn = (s: string) => +(s.match(/([\d,]{3,7})\s*(?:sq\.?\s*ft|sqft|sft|square feet)/i)?.[1].replace(/,/g, '') ?? 0);

export function toProperty(r: Raw): Property {
  const name = decode(r.t).trim() || `Listing ${r.id}`;
  const type = typeOf(r.cat, name);
  const listing: ListingType = r.act.some(a => /resale/i.test(a)) ? 'Resale' : 'New Booking';
  const sqft = r.size || (type === 'Plot' ? r.lot : 0) || sqftIn(name);
  // The site sometimes gives a rate per ft² ("2499" with a "/sq.ft" label) instead of a total.
  const perSqft = /sq|ft|sft/i.test(r.pl) || (r.price > 0 && r.price < 50000);
  const rate = perSqft ? r.price : 0;
  const price = perSqft ? (sqft ? rate * sqft : 0) : r.price;
  const bhk = type === 'Plot' ? 0 : r.beds || bhkIn(r.cat.join(' ')) || bhkIn(name);
  const tags = r.stat.filter(s => !/^(active|available|sale)$/i.test(s));
  return {
    id: r.id, name, builder: decode(r.by || '').trim(), city: first(r.city), area: first(r.area), state: first(r.state), pin: r.zip || '',
    type, listing, featured: r.feat || tags.some(s => /hot/i.test(s)), tag: tags[0] ?? '', status: /ready to (move|occupy)/i.test(name) ? 'Ready' : '',
    configs: [{ bhk, sqft, price }], rate, priceNote: decode(r.plb || '').trim(),
    amen: r.f.map(decode), img: r.img || stockPhoto(type), imgAlt: r.imgAlt || stockPhoto(type), photos: [],
    added: r.date.slice(0, 10), link: r.link,
  };
}

/* ---------------------------------------------------------------- listings: plugin feed */

interface Feed {
  count: number;
  features: Record<string, string>;
  items: (Omit<Raw, 'f' | 'imgAlt' | 'link'> & { f: number[] })[];
}

async function listingsFromPlugin(): Promise<Property[]> {
  const feed = await get<Feed>(`${IR}/listings`);
  return feed.items.map(i => toProperty({ ...i, f: i.f.map(id => feed.features[id]).filter(Boolean), imgAlt: '', link: '' }));
}

/* ---------------------------------------------------------------- listings: public WordPress API */

const TAXES = ['property_category', 'property_action_category', 'property_city', 'property_area', 'property_county_state', 'property_status', 'property_features'] as const;
type Tax = (typeof TAXES)[number];
type Terms = Record<Tax, Record<number, string>>;
interface WpListing { id: number; date: string; title: { rendered: string }; link: string; featured_media: number; [tax: string]: unknown }

async function pages<T>(url: string, onPage?: (items: T[]) => void): Promise<T[]> {
  const sep = url.includes('?') ? '&' : '?';
  const firstPage = await call<T[]>(`${url}${sep}per_page=100&page=1`);
  onPage?.(firstPage.data);
  const total = +(firstPage.res.headers.get('X-WP-TotalPages') ?? 1);
  const out = [...firstPage.data];
  const rest = Array.from({ length: Math.max(0, total - 1) }, (_, i) => i + 2);
  for (let i = 0; i < rest.length; i += 6) { // six pages at a time
    const got = await Promise.all(rest.slice(i, i + 6).map(n => get<T[]>(`${url}${sep}per_page=100&page=${n}`)));
    for (const g of got) { out.push(...g); onPage?.(g); }
  }
  return out;
}

let termCache: Terms | null = null;
async function terms(): Promise<Terms> {
  if (termCache) return termCache;
  const lists = await Promise.all(TAXES.map(t => pages<{ id: number; name: string }>(`${WP}/${t}?_fields=id,name&hide_empty=true`).catch(() => [])));
  termCache = Object.fromEntries(TAXES.map((t, i) => [t, Object.fromEntries(lists[i].map(x => [x.id, decode(x.name)]))])) as Terms;
  return termCache;
}

/**
 * Card photos are worked out from the original's file name. WordPress makes fixed-size crops of every upload:
 * the theme's 1110×385 banner crop suits the cards, and 300×300 exists on nearly every photo as the fallback.
 */
const crop = (src: string, size: string) => src.replace(/-scaled(\.\w+)$/i, '$1').replace(/(\.\w+)$/, `-${size}$1`);

function fromWp(l: WpListing, tm: Terms, img: string): Property {
  const names = (t: Tax) => ((l[t] as number[] | undefined) ?? []).map(id => tm[t][id]).filter(Boolean);
  return toProperty({
    id: l.id, t: l.title.rendered, cat: names('property_category'), act: names('property_action_category'),
    city: names('property_city').join(', '), area: names('property_area').join(', '), state: names('property_county_state').join(', '),
    stat: names('property_status'), f: names('property_features'), zip: '', price: 0, pl: '', plb: '', size: 0, lot: 0, beds: 0,
    feat: false, by: '', img: img ? crop(img, '1110x385') : '', imgAlt: img ? crop(img, '300x300') : '', date: l.date, link: l.link,
  });
}

/** Downloads every published listing. onProgress gets the list so far while pages arrive. */
export async function fetchListings(onProgress: (items: Property[], mode: Mode) => void): Promise<{ mode: Mode; items: Property[] }> {
  try {
    const items = await listingsFromPlugin();
    return { mode: 'plugin', items };
  } catch (e) {
    if (!(e instanceof ApiError) || !e.noPlugin) throw e;
  }
  const tm = await terms();
  const fields = ['id', 'date', 'title', 'link', 'featured_media', ...TAXES].join(',');
  const out: Property[] = [];
  const pending: Promise<void>[] = [];
  await pages<WpListing>(`${WP}/estate_property?_fields=${fields}`, batch => {
    pending.push((async () => {
      const ids = batch.map(l => l.featured_media).filter(Boolean);
      const media = ids.length
        ? await get<{ id: number; source_url: string }[]>(`${WP}/media?include=${ids.join(',')}&per_page=100&_fields=id,source_url`).catch(() => [])
        : [];
      const src = Object.fromEntries(media.map(m => [m.id, m.source_url]));
      out.push(...batch.map(l => fromWp(l, tm, src[l.featured_media] ?? '')));
      out.sort((a, b) => b.added.localeCompare(a.added) || b.id - a.id);
      onProgress([...out], 'wp');
    })());
  });
  await Promise.all(pending);
  return { mode: 'wp', items: out };
}

/** Description, address and gallery for one listing, plus the listing itself (for links opened before the list loads). */
export async function fetchDetail(id: number, mode: Mode | null): Promise<Property> {
  if (mode !== 'wp') {
    try {
      const d = await get<Feed['items'][0] & { features: string[]; desc: string; address: string; gallery: string[]; link: string }>(`${IR}/listings/${id}`);
      const p = toProperty({ ...d, f: d.features, imgAlt: '' });
      return { ...p, desc: d.desc, address: d.address, photos: d.gallery.length ? d.gallery : [p.img] };
    } catch (e) {
      if (!(e instanceof ApiError) || !e.noPlugin) throw e;
    }
  }
  const fields = ['id', 'date', 'title', 'link', 'featured_media', 'content', ...TAXES].join(',');
  const [l, tm, media] = await Promise.all([
    get<WpListing & { content: { rendered: string } }>(`${WP}/estate_property/${id}?_fields=${fields}`),
    terms(),
    get<{ id: number; source_url: string; media_details?: { sizes?: Record<string, { source_url: string }> } }[]>(
      `${WP}/media?parent=${id}&per_page=30&orderby=id&order=asc&_fields=id,source_url,media_details`).catch(() => []),
  ]);
  const cover = l.featured_media ? media.find(m => m.id === l.featured_media) ?? (await get<{ id: number; source_url: string }>(`${WP}/media/${l.featured_media}?_fields=id,source_url`).catch(() => null)) : null;
  const p = fromWp(l, tm, cover?.source_url ?? '');
  const big = (m: { source_url: string; media_details?: { sizes?: Record<string, { source_url: string }> } }) =>
    m.media_details?.sizes?.large?.source_url ?? m.source_url;
  const gallery = [...(cover ? [cover] : []), ...media.filter(m => m.id !== cover?.id)].map(big);
  return { ...p, desc: htmlToText(l.content.rendered), photos: gallery.length ? gallery : [p.img] };
}

/* ---------------------------------------------------------------- submissions, accounts and leads (plugin only) */

export const sendLead = (path: 'requirements' | 'enquiries', body: Record<string, unknown>, token?: string) =>
  post<{ id: number; ok: boolean }>(`/${path}`, body, token);

export const apiLogin = (login: string, password: string) => post<Session>('/auth/login', { login, password });
export const apiRegister = (u: { username: string; email: string; mobile: string; role: string; password: string }) => post<Session>('/auth/register', u);
export const apiLogout = (token: string) => post('/auth/logout', {}, token).catch(() => null);
export const apiMe = (token: string) => get<User>(`${IR}/me`, token);

export interface LeadRow extends Record<string, unknown> { id: number; at: string; status: string }
export const apiLeads = (token: string) => get<{ requirements: LeadRow[]; enquiries: LeadRow[] }>(`${IR}/leads`, token);

export interface Photo { uri: string; name?: string | null; type?: string | null }

async function upload(p: Photo, token: string): Promise<number> {
  const fd = new FormData();
  const type = p.type || 'image/jpeg';
  const name = p.name || `photo.${type.split('/')[1] || 'jpg'}`;
  if (Platform.OS === 'web') fd.append('file', await (await fetch(p.uri)).blob(), name);
  else fd.append('file', { uri: p.uri, name, type } as unknown as Blob);
  const { data } = await call<{ id: number }>(`${IR}/media`, { method: 'POST', body: fd }, token, 120000);
  return data.id;
}

export interface NewListing {
  title: string; builder: string; description: string; category: string; listing: string; status: string;
  city: string; area: string; zip: string; address: string; price: number; size: number; beds: number; baths: number; features: string[];
}

/** Uploads the photos, then submits the listing. It waits in WP admin for the client to review and publish. */
export async function submitListing(l: NewListing, photos: Photo[], token: string, onStep?: (s: string) => void) {
  const ids: number[] = [];
  for (let i = 0; i < photos.length; i++) {
    onStep?.(`Uploading photo ${i + 1} of ${photos.length}…`);
    ids.push(await upload(photos[i], token));
  }
  onStep?.('Sending listing…');
  return post<{ id: number; status: string }>('/listings', { ...l, photos: ids }, token);
}

/* ---------------------------------------------------------------- admin side (staff accounts) */

export const LEAD_STATUSES = ['New', 'Called', 'Site visit booked', 'Closed'] as const;
export const apiLeadStatus = (token: string, id: number, status: string) => post<{ id: number; status: string }>(`/leads/${id}`, { status }, token);

export interface Submitter { username: string; mobile: string; email: string; builder: string; status: string }
export interface Pending { p: Property; sub: Submitter }
export const apiPending = (token: string) =>
  get<(Feed['items'][0] & { desc: string; address: string; gallery: string[]; sub: Submitter })[]>(`${IR}/pending`, token).then(rows =>
    rows.map(r => {
      const p = toProperty({ ...r, f: [], imgAlt: '', link: '' });
      return { p: { ...p, desc: r.desc, address: r.address, photos: r.gallery }, sub: r.sub };
    }));
export const apiReview = (token: string, id: number, action: 'publish' | 'reject') => post<{ id: number; status: string }>(`/pending/${id}`, { action }, token);

export interface AppUser extends User { registered: string }
export const apiUsers = (token: string) => get<AppUser[]>(`${IR}/users`, token);
export const apiSetStaff = (token: string, id: number, staff: boolean) => post<AppUser>(`/users/${id}`, { staff }, token);
