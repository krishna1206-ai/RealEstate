import { AM, Config, hasAmen, Property, Requirement } from './data';

export type Reason = ['y' | 'm' | 'n', string]; // yes, partial, no
export interface Match { s: number; w: Reason[]; cfg: Config }

const trim = (n: number) => String(+n.toFixed(2));

export const inr = (n: number) => {
  const s = Math.round(n).toString();
  if (s.length <= 3) return s;
  return s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + s.slice(-3);
};

export const money = (v: number) => (!v ? 'Price on request' : v >= 1e7 ? `₹${trim(v / 1e7)} Cr` : v >= 1e5 ? `₹${trim(v / 1e5)} L` : `₹${inr(v)}`);

const span = (a: number[], f: (n: number) => string, sep = ' – ') => {
  const lo = Math.min(...a), hi = Math.max(...a);
  return lo === hi ? f(lo) : `${f(lo)}${sep}${f(hi)}`;
};
const known = (a: number[]) => a.filter(Boolean);

/** Price as the site shows it: a total, a rate per ft², or "on request". */
export const priceRange = (p: Property) => {
  const prices = known(p.configs.map(c => c.price));
  if (prices.length) return span(prices, money);
  if (p.rate) return `₹${inr(p.rate)} / ft²`;
  return 'Price on request';
};
/** Lowest known price, or 0. */
export const fromPrice = (p: Property) => {
  const k = known(p.configs.map(c => c.price));
  return k.length ? Math.min(...k) : 0;
};
export const sizeRange = (p: Property) => {
  const s = known(p.configs.map(c => c.sqft));
  return s.length ? span(s, n => inr(n)) + ' ft²' : '';
};
export const baths = (bhk: number) => (bhk <= 1 ? 1 : bhk);
export const bhkTxt = (c: Config) => (c.bhk ? `${c.bhk} BHK` : 'Plot');
export const bedsRange = (p: Property) => {
  const b = p.type === 'Plot' ? [] : known(p.configs.map(c => c.bhk));
  return b.length ? span(b, String, '–') : '';
};
export const bathsRange = (p: Property) => {
  const b = p.type === 'Plot' ? [] : known(p.configs.map(c => c.bhk));
  return b.length ? span(b.map(baths), String, '–') : '';
};
const typeTxt: Record<string, string> = { Apartment: 'apartment', 'Independent House': 'independent house', Villa: 'villa', Plot: 'plot' };
export const configTxt = (p: Property) => {
  if (p.type === 'Plot') return sizeRange(p) ? `Plots, ${sizeRange(p)}` : 'Residential plots';
  const b = bedsRange(p);
  return b ? `${b} BHK ${typeTxt[p.type]}` : p.type;
};
export const statusTxt = (p: Property) => (p.status === 'Ready' ? 'Ready to move' : p.status ? `Possession ${p.status}` : p.tag || 'Contact us');
export const placeTxt = (p: Property) => [p.area, p.city].filter(Boolean).join(', ') || p.state || 'Location on request';
export const propRef = (p: Property) => `IR${p.id}`;

export const budgetTxt = (r: Requirement) =>
  !r.min && !r.max ? 'Any budget' : `${r.min ? money(r.min * 1e5) : 'Any'} to ${r.max ? money(r.max * 1e5) : 'any'}`;

export const needTxt = (r: Requirement) =>
  [
    r.bhk ? `${r.bhk === '4' ? '4+' : r.bhk} BHK` : '',
    r.type !== 'Any' ? (r.type === 'Plot' ? 'plot' : r.type.toLowerCase()) : 'home',
    'in',
    r.areas.length ? r.areas.join(', ') : r.city,
  ].filter(Boolean).join(' ');

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const nice = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : s;
};
/** The next n days as labels such as "Mon 8 Dec". */
export const nextDays = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  });

/** Words to look for a place in: many listings name their locality only in the title. */
const hay = (p: Property) => `${p.name} ${p.area} ${p.city}`.toLowerCase();
export const inCity = (p: Property, city: string) => !!city && (p.city === city || hay(p).includes(city.toLowerCase()));
export const inArea = (p: Property, area: string) => p.area === area || hay(p).includes(area.toLowerCase());

function scoreCfg(r: Requirement, p: Property, c: Config): { s: number; w: Reason[] } {
  const lo = (r.min || 0) * 1e5;
  const hi = r.max ? r.max * 1e5 : Infinity;
  let s = 0;
  const w: Reason[] = [];
  const place = p.area || p.city;

  // Location: 30
  if (!r.areas.length) s += 30;
  else if (r.areas.some(a => inArea(p, a))) { s += 30; w.push(['y', `In ${r.areas.find(a => inArea(p, a))}`]); }
  else { s += 8; w.push(['n', `${place || 'Area'} is not on your list`]); }

  // Budget: 25
  if (!r.min && !r.max) s += 25;
  else if (!c.price) { s += 12; w.push(['m', 'Price on request']); }
  else if (c.price >= lo && c.price <= hi) { s += 25; w.push(['y', `${money(c.price)} is within budget`]); }
  else if (c.price > hi && c.price <= hi * 1.1) { s += 14; w.push(['m', `${Math.round((c.price / hi - 1) * 100)}% over budget`]); }
  else if (c.price < lo) { s += 18; w.push(['m', 'Below your budget']); }
  else w.push(['n', `${Math.round((c.price / hi - 1) * 100)}% over budget`]);

  // Configuration: 15
  const want = +r.bhk;
  if (!want || p.type === 'Plot') s += 15;
  else if (!c.bhk) { s += 7; w.push(['m', 'Bedrooms not listed']); }
  else if (c.bhk === want || (want === 4 && c.bhk >= 4)) { s += 15; w.push(['y', bhkTxt(c)]); }
  else if (Math.abs(c.bhk - want) === 1) { s += 7; w.push(['m', `${bhkTxt(c)} instead of ${want} BHK`]); }
  else w.push(['n', bhkTxt(c)]);

  // Category and listing type: 10
  if (r.type === 'Any' || r.type === p.type) s += 6;
  else w.push(['n', `${p.type}, not ${r.type.toLowerCase()}`]);
  if (r.listing === 'Any' || r.listing === p.listing) s += 4;
  else w.push(['m', p.listing]);

  // Size: 10
  const a = r.sqft || 0;
  if (!a) s += 10;
  else if (!c.sqft) { s += 5; w.push(['m', 'Size not listed']); }
  else if (c.sqft >= a) { s += 10; w.push(['y', `${inr(c.sqft)} ft²`]); }
  else if (c.sqft >= a * 0.9) { s += 5; w.push(['m', `${inr(c.sqft)} ft², slightly small`]); }
  else w.push(['n', `Only ${inr(c.sqft)} ft²`]);

  // Possession: 5
  if (r.poss === 'Any' || p.status === 'Ready' || (p.status && r.poss !== 'Ready' && +p.status <= +r.poss)) {
    s += 5; if (r.poss !== 'Any') w.push(['y', statusTxt(p)]);
  } else if (!p.status) { s += 3; w.push(['m', 'Ask about possession']); }
  else w.push(['n', statusTxt(p)]);

  // Amenities: 5
  if (!r.amen.length) s += 5;
  else {
    const has = r.amen.filter(k => hasAmen(p, k));
    const miss = r.amen.filter(k => !hasAmen(p, k));
    s += (5 * has.length) / r.amen.length;
    if (has.length) w.push(['y', has.map(k => AM[k].label).join(', ')]);
    if (miss.length) w.push(['m', `${miss.map(k => AM[k].label).join(', ')} not listed`]);
  }
  return { s: Math.round(s), w };
}

/** Scores a listing out of 100 against a requirement, using its best-fitting configuration. Null when it is in another city. */
export function match(r: Requirement, p: Property): Match | null {
  if (!inCity(p, r.city)) return null;
  let best: Match | null = null;
  for (const c of p.configs) {
    const m = scoreCfg(r, p, c);
    if (!best || m.s > best.s) best = { ...m, cfg: c };
  }
  best?.w.sort((x, y) => 'ymn'.indexOf(x[0]) - 'ymn'.indexOf(y[0]));
  return best;
}

export interface Scored { p: Property; m: Match }

export const scoreAll = (r: Requirement, props: Property[], min = 40): Scored[] =>
  props
    .filter(p => p.tag !== 'Sold')
    .map(p => ({ p, m: match(r, p) }))
    .filter((x): x is Scored => !!x.m && x.m.s >= min)
    .sort((a, b) => b.m.s - a.m.s || b.p.added.localeCompare(a.p.added));

/** Homes that fit a requirement well enough to call the customer (60%+). */
export const fits = (r: Requirement, props: Property[]) => scoreAll(r, props, 60);

/** Monthly EMI for a loan. */
export const emi = (principal: number, ratePct: number, years: number) => {
  const r = ratePct / 1200, n = years * 12;
  if (!principal || !n) return 0;
  if (!r) return principal / n;
  const f = Math.pow(1 + r, n);
  return (principal * r * f) / (f - 1);
};
