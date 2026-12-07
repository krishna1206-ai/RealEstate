import { AM, Config, Property, Requirement } from './data';

export type Reason = ['y' | 'm' | 'n', string]; // yes, partial, no
export interface Match { s: number; w: Reason[]; cfg: Config }

const trim = (n: number) => String(+n.toFixed(2));

export const inr = (n: number) => {
  const s = Math.round(n).toString();
  if (s.length <= 3) return s;
  return s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + s.slice(-3);
};

export const money = (v: number) => (v >= 1e7 ? `₹${trim(v / 1e7)} Cr` : `₹${trim(v / 1e5)} L`);

const span = (a: number[], f: (n: number) => string, sep = ' – ') => {
  const lo = Math.min(...a), hi = Math.max(...a);
  return lo === hi ? f(lo) : `${f(lo)}${sep}${f(hi)}`;
};

export const priceRange = (p: Property) => span(p.configs.map(c => c.price), money);
export const fromPrice = (p: Property) => Math.min(...p.configs.map(c => c.price));
export const sizeRange = (p: Property) => span(p.configs.map(c => c.sqft), n => inr(n)) + ' ft²';
export const baths = (bhk: number) => (bhk <= 1 ? 1 : bhk);
export const bhkTxt = (c: Config) => (c.bhk ? `${c.bhk} BHK` : 'Plot');
export const bedsRange = (p: Property) => (p.type === 'Plot' ? '' : span(p.configs.map(c => c.bhk), String, '–'));
export const bathsRange = (p: Property) => (p.type === 'Plot' ? '' : span(p.configs.map(c => baths(c.bhk)), String, '–'));
export const configTxt = (p: Property) =>
  p.type === 'Plot' ? `Plots ${sizeRange(p)}` : `${[...new Set(p.configs.map(c => c.bhk))].join(', ')} BHK ${p.type.toLowerCase()}`;
export const statusTxt = (p: Property) => (p.status === 'Ready' ? 'Ready to move' : `Possession ${p.status}`);
export const propRef = (p: Property) => `NM${String(p.id).padStart(5, '0')}`;

export const budgetTxt = (r: Requirement) =>
  `${r.min ? money(r.min * 1e5) : 'Any'} to ${r.max ? money(r.max * 1e5) : 'any'}`;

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
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
/** The next n days as labels such as "Mon 8 Dec". */
export const nextDays = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  });

function scoreCfg(r: Requirement, p: Property, c: Config): { s: number; w: Reason[] } {
  const lo = (r.min || 0) * 1e5;
  const hi = r.max ? r.max * 1e5 : Infinity;
  let s = 0;
  const w: Reason[] = [];

  // Location: 30
  if (!r.areas.length || r.areas.includes(p.area)) { s += 30; w.push(['y', `In ${p.area}`]); }
  else { s += 8; w.push(['n', `${p.area} is not on your list`]); }

  // Budget: 25
  if (c.price >= lo && c.price <= hi) { s += 25; w.push(['y', `${money(c.price)} is within budget`]); }
  else if (c.price > hi && c.price <= hi * 1.1) { s += 14; w.push(['m', `${Math.round((c.price / hi - 1) * 100)}% over budget`]); }
  else if (c.price < lo) { s += 18; w.push(['m', 'Below your budget']); }
  else w.push(['n', `${Math.round((c.price / hi - 1) * 100)}% over budget`]);

  // Configuration: 15
  const want = +r.bhk;
  if (!want || c.bhk === want || (want === 4 && c.bhk >= 4)) { s += 15; if (want) w.push(['y', bhkTxt(c)]); }
  else if (c.bhk && Math.abs(c.bhk - want) === 1) { s += 7; w.push(['m', `${bhkTxt(c)} instead of ${want} BHK`]); }
  else w.push(['n', bhkTxt(c)]);

  // Category and listing type: 10
  if (r.type === 'Any' || r.type === p.type) s += 6;
  else w.push(['n', `${p.type}, not ${r.type.toLowerCase()}`]);
  if (r.listing === 'Any' || r.listing === p.listing) s += 4;
  else w.push(['m', p.listing]);

  // Size: 10
  const a = r.sqft || 0;
  if (!a || c.sqft >= a) { s += 10; if (a) w.push(['y', `${inr(c.sqft)} ft²`]); }
  else if (c.sqft >= a * 0.9) { s += 5; w.push(['m', `${inr(c.sqft)} ft², slightly small`]); }
  else w.push(['n', `Only ${inr(c.sqft)} ft²`]);

  // Possession: 5
  if (r.poss === 'Any' || p.status === 'Ready' || (r.poss !== 'Ready' && +p.status <= +r.poss)) {
    s += 5; if (r.poss !== 'Any') w.push(['y', statusTxt(p)]);
  } else w.push(['n', statusTxt(p)]);

  // Amenities: 5
  if (!r.amen.length) s += 5;
  else {
    const has = r.amen.filter(k => p.amen.includes(k));
    const miss = r.amen.filter(k => !p.amen.includes(k));
    s += (5 * has.length) / r.amen.length;
    if (has.length) w.push(['y', has.map(k => AM[k].label).join(', ')]);
    if (miss.length) w.push(['m', `No ${miss.map(k => AM[k].label.toLowerCase()).join(', ')}`]);
  }
  return { s: Math.round(s), w };
}

/** Scores a listing out of 100 against a requirement, using its best-fitting configuration. Null when the city differs. */
export function match(r: Requirement, p: Property): Match | null {
  if (p.city !== r.city) return null;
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
    .map(p => ({ p, m: match(r, p) }))
    .filter((x): x is Scored => !!x.m && x.m.s >= min)
    .sort((a, b) => b.m.s - a.m.s);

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
