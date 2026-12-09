import { Platform } from 'react-native';
import { Cat, ListingType, Property, Requirement, Enquiry, Review, Role, Session, stockPhoto, User } from './data';

/**
 * Where the app's data comes from.
 * - Our API (backend/, Node + PostgreSQL) when EXPO_PUBLIC_API_URL is set, e.g. http://192.168.1.68:4000/api.
 *   It holds the listings, accounts, requirements and enquiries, and the admin side.
 * - Otherwise, or while our API cannot be reached, listings are read from indiaresidential.com's public WordPress API
 *   (read-only, no prices), and the admin side runs in demo mode on the device.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
const WP = `${(process.env.EXPO_PUBLIC_WP_URL || 'https://indiaresidential.com/wp-json').replace(/\/$/, '')}/wp/v2`;

export type Mode = 'api' | 'wp';

export class ApiError extends Error {
  constructor(message: string, public status: number, public code = '') {
    super(message);
  }
  /** The app has no API set up, so there is nowhere to save. */
  get noServer() { return this.code === 'no_api'; }
  /** No answer at all: offline, DNS, CORS or a timeout. */
  get offline() { return this.status === 0; }
}

const noApi = () => new ApiError('Saving to our server is not switched on in this version of the app. Please call us.', 0, 'no_api');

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
    // While testing on a local network, say which address failed: the phone must be on the same Wi-Fi as that computer.
    const local = __DEV__ && API_URL && url.startsWith(API_URL) ? API_URL.replace(/^https?:\/\//, '').replace(/\/api$/, '') : '';
    throw new ApiError(local
      ? `Could not reach the server at ${local}. Check this phone is on the same Wi-Fi as the computer running it.`
      : 'Could not reach the server. Check your internet connection.', 0);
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

/** A request to our API. */
function api<T>(path: string, method = 'GET', body?: unknown, token?: string | null): Promise<T> {
  if (!API_URL) return Promise.reject(noApi());
  return call<T>(`${API_URL}${path}`, body === undefined ? { method } : { method, body: JSON.stringify(body) }, token ?? undefined).then(r => r.data);
}

/* ---------------------------------------------------------------- text helpers */

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', rupee: '₹' };
export const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
    e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m);
export const htmlToText = (html: string) =>
  decode(html.replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<[^>]+>/g, ''))
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const first = (s: string) => decode(s).split(',')[0].trim();

/* ---------------------------------------------------------------- listings from our API */

/** Our API already uses the app's shape; this fills in photos for listings that have none. */
const fromApi = (p: Property): Property => ({
  ...p,
  img: p.img || stockPhoto(p.type),
  imgAlt: p.imgAlt || stockPhoto(p.type),
  photos: p.photos?.length ? p.photos : [p.img || stockPhoto(p.type)],
  desc: p.desc || undefined,
  address: p.address || undefined,
});

/* ---------------------------------------------------------------- listings from WordPress (fallback) */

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

const bhkIn = (s: string) => +(s.match(/(\d)(?:\s*[,&/-]\s*\d)*\s*-?\s*bhk/i)?.[1] ?? 0);
const sqftIn = (s: string) => +(s.match(/([\d,]{3,7})\s*(?:sq\.?\s*ft|sqft|sft|square feet)/i)?.[1].replace(/,/g, '') ?? 0);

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

/** WordPress makes fixed-size crops of every upload: 1110×385 suits the cards, 300×300 is the fallback. */
const crop = (src: string, size: string) => src.replace(/-scaled(\.\w+)$/i, '$1').replace(/(\.\w+)$/, `-${size}$1`);

function fromWp(l: WpListing, tm: Terms, img: string): Property {
  const names = (t: Tax) => ((l[t] as number[] | undefined) ?? []).map(id => tm[t][id]).filter(Boolean);
  const name = decode(l.title.rendered).trim() || `Listing ${l.id}`;
  const cats = names('property_category');
  const type = typeOf(cats, name);
  const tags = names('property_status').filter(s => !/^(active|available|sale)$/i.test(s));
  return {
    id: l.id, name, builder: '', city: first(names('property_city').join(', ')), area: first(names('property_area').join(', ')),
    state: first(names('property_county_state').join(', ')), pin: '', type,
    listing: (names('property_action_category').some(a => /resale/i.test(a)) ? 'Resale' : 'New Booking') as ListingType,
    featured: tags.some(s => /hot/i.test(s)), tag: tags[0] ?? '', status: /ready to (move|occupy)/i.test(name) ? 'Ready' : '',
    configs: [{ bhk: type === 'Plot' ? 0 : bhkIn(cats.join(' ')) || bhkIn(name), sqft: sqftIn(name), price: 0 }], rate: 0, priceNote: '',
    amen: names('property_features'), img: img ? crop(img, '1110x385') : stockPhoto(type), imgAlt: img ? crop(img, '300x300') : stockPhoto(type),
    photos: [], added: l.date.slice(0, 10), link: l.link,
  };
}

async function listingsFromWp(onProgress: (items: Property[], mode: Mode) => void): Promise<Property[]> {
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
  return out;
}

async function detailFromWp(id: number): Promise<Property> {
  const fields = ['id', 'date', 'title', 'link', 'featured_media', 'content', ...TAXES].join(',');
  type Media = { id: number; source_url: string; media_details?: { sizes?: Record<string, { source_url: string }> } };
  const [l, tm, media] = await Promise.all([
    get<WpListing & { content: { rendered: string } }>(`${WP}/estate_property/${id}?_fields=${fields}`),
    terms(),
    get<Media[]>(`${WP}/media?parent=${id}&per_page=30&orderby=id&order=asc&_fields=id,source_url,media_details`).catch(() => [] as Media[]),
  ]);
  const cover = l.featured_media
    ? media.find(m => m.id === l.featured_media) ?? (await get<Media>(`${WP}/media/${l.featured_media}?_fields=id,source_url`).catch(() => null))
    : null;
  const p = fromWp(l, tm, cover?.source_url ?? '');
  const big = (m: Media) => m.media_details?.sizes?.large?.source_url ?? m.source_url;
  const gallery = [...(cover ? [cover] : []), ...media.filter(m => m.id !== cover?.id)].map(big);
  return { ...p, desc: htmlToText(l.content.rendered), photos: gallery.length ? gallery : [p.img] };
}

/* ---------------------------------------------------------------- listings */

/** Every published listing, newest first. Uses our API, or the website while our API cannot be reached. */
export async function fetchListings(onProgress: (items: Property[], mode: Mode) => void): Promise<{ mode: Mode; items: Property[] }> {
  if (API_URL) {
    try {
      const feed = await api<{ items: Property[] }>('/listings');
      return { mode: 'api', items: feed.items.map(fromApi) };
    } catch (e) {
      if (!(e instanceof ApiError) || !(e.offline || e.status >= 500)) throw e;
      // our server is down: show the website's listings meanwhile
    }
  }
  return { mode: 'wp', items: await listingsFromWp(onProgress) };
}

/** Description, address and gallery for one listing. */
export async function fetchDetail(id: number, mode: Mode | null, token?: string | null): Promise<Property> {
  if (mode !== 'wp' && API_URL) return fromApi(await api<Property>(`/listings/${id}`, 'GET', undefined, token));
  return detailFromWp(id);
}

/** A photo picked for a listing. On phones base64 holds the image as text, which is how it is sent. */
export interface Photo { uri: string; name?: string | null; type?: string | null; base64?: string | null }

/** Uploads one photo; returns the address to save on the listing. Photos already on a server are kept as they are. */
async function upload(p: Photo, token: string): Promise<string> {
  if (/^https?:\/\//.test(p.uri)) return p.uri;
  if (!API_URL) throw noApi();
  if (p.base64) {
    // Phones: JSON works on every device, where form uploads can fail on Android.
    const { data } = await call<{ url: string }>(`${API_URL}/media`, { method: 'POST', body: JSON.stringify({ data: p.base64, type: p.type }) }, token, 180000);
    return data.url;
  }
  const fd = new FormData();
  const type = p.type || 'image/jpeg';
  const name = p.name || `photo.${type.split('/')[1] || 'jpg'}`;
  if (Platform.OS === 'web') fd.append('file', await (await fetch(p.uri)).blob(), name);
  else fd.append('file', { uri: p.uri, name, type } as unknown as Blob);
  const { data } = await call<{ url: string; src: string }>(`${API_URL}/media`, { method: 'POST', body: fd }, token, 120000);
  return data.url;
}

export interface ListingInput {
  title: string; builder: string; description: string; type: Cat; listing: ListingType; possession: string;
  city: string; area: string; pin: string; address: string; price: number; sqft: number; bhk: number; baths: number; amenities: string[];
}

/** Adds a listing (id omitted) or saves changes to one. Staff listings go live at once; others wait for review. */
export async function saveListing(l: ListingInput, photos: Photo[], token: string, id?: number, onStep?: (s: string) => void) {
  const images: string[] = [];
  for (let i = 0; i < photos.length; i++) {
    if (!/^https?:\/\//.test(photos[i].uri)) onStep?.(`Uploading photo ${i + 1} of ${photos.length}…`);
    images.push(await upload(photos[i], token));
  }
  onStep?.('Saving…');
  const p = await api<Property>(id ? `/listings/${id}` : '/listings', id ? 'PUT' : 'POST', { ...l, images }, token);
  return fromApi(p);
}

/** Sends an error the app showed to the server log, so problems on phones can be traced (best effort). */
export const reportError = (where: string, message: string, token?: string | null) => {
  if (API_URL) api('/client-log', 'POST', { where, message, platform: Platform.OS }, token).catch(() => {});
};

/** Enquiries and site visits on the signed-in user's own listings. */
export type OwnerLead = Enquiry & { id: string; status: string; listing: string };
export const apiMyLeads = (token: string) => api<OwnerLead[]>('/listings/mine/leads', 'GET', undefined, token);
export const apiMyLeadStatus = (token: string, id: string, status: string) =>
  api<{ id: number; status: string }>(`/listings/mine/leads/${id}`, 'PATCH', { status }, token);

/** A notification for the signed-in person: an enquiry on their listing, a listing approved, a new lead... */
export interface Notice { id: number; kind: string; title: string; body: string; link: string; read: boolean; at: string }
export const apiNotices = (token: string, after = 0) =>
  api<{ unread: number; items: Notice[] }>(`/notifications${after ? `?after=${after}` : ''}`, 'GET', undefined, token);
/** Marks these read, or all of them when ids is left out. */
export const apiReadNotices = (token: string, ids?: number[]) => api<{ ok: true }>('/notifications/read', 'POST', ids ? { ids } : {}, token);
export const apiClearNotices = (token: string) => api<{ ok: true }>('/notifications', 'DELETE', undefined, token);

export const apiMyListings =(token: string) => api<Property[]>('/listings/mine', 'GET', undefined, token).then(xs => xs.map(fromApi));
export const apiDeleteListing = (token: string, id: number) => api<{ id: number }>(`/listings/${id}`, 'DELETE', undefined, token);

/* ---------------------------------------------------------------- forms, accounts */

export const sendLead = (path: 'requirements' | 'enquiries', body: Record<string, unknown>, token?: string) =>
  api<{ id: number; ok: boolean }>(`/${path}`, 'POST', body, token);

export const apiLogin = (login: string, password: string) => api<Session>('/auth/login', 'POST', { login, password });
/** Forgot password: emails a 6-digit code, then the code and a new password sign you in. */
export const apiForgot = (login: string) => api<{ ok: true; minutes: number }>('/auth/forgot', 'POST', { login });
export const apiReset = (login: string, code: string, password: string) => api<Session>('/auth/reset', 'POST', { login, code, password });
export const apiRegister = (u: { username: string; email: string; mobile: string; role: Role; password: string; name?: string }) =>
  api<Session>('/auth/register', 'POST', u);
export const apiLogout = (token: string) => api('/auth/logout', 'POST', {}, token).catch(() => null);
export const apiMe = (token: string) => api<User>('/auth/me', 'GET', undefined, token);
export const apiUpdateMe = (token: string, u: { name?: string; email?: string; mobile?: string; password?: string; newPassword?: string }) =>
  api<User>('/auth/me', 'PUT', u, token);
/** Deletes your account, your listings and the leads tied to them. Needs your password. */
export const apiDeleteMe = (token: string, password: string) => api<{ ok: true }>('/auth/me', 'DELETE', { password }, token);

/* ---------------------------------------------------------------- admin side (staff accounts) */

export const LEAD_STATUSES = ['New', 'Called', 'Site visit booked', 'Closed'] as const;

export type ServerRequirement = Omit<Requirement, 'amen'> & { email: string; amen: string[]; matches: number[]; status: string };
export type ServerEnquiry = Enquiry & { id: string; status: string };
export interface Stats { published: number; pending: number; rejected: number; requirements: number; enquiries: number; new_leads: number; users: number }
export interface AppUser extends User { registered: string }

export const apiStats = (token: string) => api<Stats>('/admin/stats', 'GET', undefined, token);
export const apiLeads = (token: string) => api<{ requirements: ServerRequirement[]; enquiries: ServerEnquiry[] }>('/admin/leads', 'GET', undefined, token);
export const apiLeadStatus = (token: string, kind: 'requirements' | 'enquiries', id: string, status: string) =>
  api<{ id: number; status: string }>(`/admin/${kind}/${id}`, 'PATCH', { status }, token);
export const apiDeleteLead = (token: string, kind: 'requirements' | 'enquiries', id: string) =>
  api<{ id: number }>(`/admin/${kind}/${id}`, 'DELETE', undefined, token);

/** One page of listings in any status, newest first (waiting for review on top), with the total that match. */
export const apiAdminListings = (token: string, opts: { status?: Review | '' | 'missing'; q?: string; offset?: number; limit?: number } = {}) => {
  const qs = new URLSearchParams();
  if (opts.status) qs.set('status', opts.status);
  if (opts.q) qs.set('q', opts.q);
  qs.set('offset', String(opts.offset ?? 0));
  qs.set('limit', String(opts.limit ?? 60));
  return api<{ total: number; items: Property[] }>(`/admin/listings?${qs}`, 'GET', undefined, token)
    .then(r => ({ total: r.total, items: r.items.map(fromApi) }));
};
export const apiSetListing = (token: string, id: number, patch: { status?: Review; featured?: boolean; tag?: string }) =>
  api<Property>(`/admin/listings/${id}`, 'PATCH', patch, token).then(fromApi);

/** Listings added on indiaresidential.com are copied in by the server every few minutes; this shows when, and runs it now. */
export interface SyncInfo {
  at?: string; lastOk?: string; error?: string; running: boolean; everyMinutes: number;
  added?: number; updated?: number; removed?: number; restored?: number; newTitles?: string[];
}
export const apiSyncStatus = (token: string) => api<SyncInfo>('/admin/sync', 'GET', undefined, token);
export const apiSyncNow = (token: string) => api<SyncInfo>('/admin/sync', 'POST', {}, token);

export const apiUsers = (token: string) => api<AppUser[]>('/admin/users', 'GET', undefined, token);
export const apiSetUser = (token: string, id: number, patch: { staff?: boolean; admin?: boolean; role?: Role; name?: string; mobile?: string }) =>
  api<AppUser>(`/admin/users/${id}`, 'PATCH', patch, token);
export const apiDeleteUser = (token: string, id: number) => api<{ id: number }>(`/admin/users/${id}`, 'DELETE', undefined, token);
