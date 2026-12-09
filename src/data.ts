export type Cat = 'Apartment' | 'Independent House' | 'Plot' | 'Villa';
export type ListingType = 'New Booking' | 'Resale';
export type Role = 'Buyer' | 'Owner' | 'Agent' | 'Builder';

export interface Config { bhk: number; sqft: number; price: number } // price in rupees, 0 = on request; sqft 0 = not listed; bhk 0 = plot or not listed

export interface Property {
  id: number; // the WordPress post id on indiaresidential.com
  name: string;
  builder: string; // agent or builder name, '' when the site does not say
  city: string;
  area: string;
  state: string;
  pin: string;
  type: Cat;
  listing: ListingType;
  featured: boolean;
  tag: string; // status label from the site, e.g. 'Hot offer', 'Sold'
  status: string; // '' unknown, 'Ready', or possession year
  configs: Config[];
  rate: number; // ₹ per ft² when the site prices it that way, else 0
  priceNote: string; // label shown before the price, e.g. 'Starting from'
  amen: string[]; // feature names as listed on the site
  img: string; // card image
  imgAlt: string; // image to fall back to when img does not load
  photos: string[]; // gallery, filled in when the detail page loads
  desc?: string;
  address?: string;
  added: string; // yyyy-mm-dd
  link: string; // the listing's page on indiaresidential.com
  // From our API only:
  review?: Review; // publishing state
  ownerId?: number | null; // account that added it
  owner?: string; // its username (admin lists)
  baths?: number;
}

export type Review = 'pending' | 'published' | 'rejected';

export interface Requirement {
  id: string;
  name: string;
  phone: string;
  city: string;
  areas: string[];
  min: number; // ₹ lakh
  max: number; // ₹ lakh
  bhk: string; // '' any, '4' = 4+
  type: 'Any' | Cat;
  listing: 'Any' | ListingType;
  sqft: number;
  poss: string; // 'Any' | 'Ready' | '2027' | '2028'
  amen: string[]; // codes from AM
  at: string;
  mine: boolean;
  status?: string; // follow-up status, on leads from the server
}

export interface Enquiry {
  id?: string;
  kind: 'Enquiry' | 'Site visit' | 'Contact';
  name: string;
  phone: string;
  email?: string;
  pid: number | null;
  day?: string;
  time?: string;
  msg?: string;
  at: string;
  status?: string; // follow-up status, on leads from the server
}

export interface User { id: number; username: string; name: string; email: string; mobile: string; role: Role; staff: boolean; admin?: boolean }
/** weak: signed in with a password anyone could guess; the app asks to change it. */
export interface Session { token: string; user: User; weak?: boolean }

export const CATS: { slug: string; type: Cat | null; label: string; photo: number }[] = [
  { slug: 'residential', type: null, label: 'Residential', photo: 10 },
  { slug: 'apartments', type: 'Apartment', label: 'Apartments', photo: 14 },
  { slug: 'independent-house', type: 'Independent House', label: 'Independent House', photo: 18 },
  { slug: 'plots-for-sale', type: 'Plot', label: 'Land / Plots', photo: 15 },
  { slug: 'villas', type: 'Villa', label: 'Villas', photo: 3 },
];
export const catBySlug = (slug?: string) => CATS.find(c => c.slug === slug) ?? CATS[0];
export const catOfType = (t: Cat) => CATS.find(c => c.type === t)!;
/** Category names used on the website, for listings submitted from the app. */
export const SITE_CAT: Record<Cat, string> = { Apartment: 'Apartments', 'Independent House': 'Independent House', Villa: 'Villas', Plot: 'Land/ Plots' };

/** Amenities a buyer can ask for. kw finds them among the feature names listings use on the site. */
export const AM: Record<string, { label: string; icon: string; kw: RegExp }> = {
  G: { label: 'Gym', icon: 'barbell-outline', kw: /gym|fitness/i },
  P: { label: 'Swimming pool', icon: 'water-outline', kw: /pool/i },
  C: { label: 'Clubhouse', icon: 'people-outline', kw: /club/i },
  K: { label: 'Car parking', icon: 'car-outline', kw: /parking|garage|car park/i },
  S: { label: '24×7 security', icon: 'shield-checkmark-outline', kw: /secur|cctv|guard|surveillance/i },
  D: { label: 'Park or garden', icon: 'leaf-outline', kw: /garden|landscap|\bpark\b|green/i },
  Y: { label: 'Kids play area', icon: 'happy-outline', kw: /kid|child|play/i },
  L: { label: 'Lift', icon: 'swap-vertical-outline', kw: /lift|elevator/i },
  B: { label: 'Power backup', icon: 'flash-outline', kw: /backup|generator|electric|power/i },
  W: { label: 'Water supply', icon: 'rainy-outline', kw: /water/i },
  R: { label: 'Gated community', icon: 'lock-closed-outline', kw: /gated|compound|\bgate\b/i },
  A: { label: 'Approach road', icon: 'trail-sign-outline', kw: /road|street|black ?top|tar/i },
};
/** Ionicon for a feature name from the site. */
export const amenIcon = (name: string) => Object.values(AM).find(a => a.kw.test(name))?.icon ?? 'checkmark-circle-outline';
/** AM code for an amenity label (leads from the server store labels). */
export const amenCode = (label: string) => Object.entries(AM).find(([, a]) => a.label === label)?.[0];
export const hasAmen = (p: Property, code: string) => p.amen.some(n => AM[code].kw.test(n));

/** Budget bands in ₹ lakh, "min-max" with 0 meaning open-ended. */
export const BUDGETS = [
  { v: '', label: 'Any budget' },
  { v: '0-50', label: 'Under ₹50 L' },
  { v: '50-100', label: '₹50 L to ₹1 Cr' },
  { v: '100-200', label: '₹1 Cr to ₹2 Cr' },
  { v: '200-0', label: 'Above ₹2 Cr' },
];

// Free stock photos (Unsplash) for page banners and listings without a photo. 15 = land.
export const PHOTO_IDS = [
  '1560448204-e02f11c3d0e2', '1512917774080-9991f1c4c750', '1570129477492-45c003edd2be', '1600596542815-ffad4c1539a9',
  '1600585154340-be6161a56a0c', '1545324418-cc1a3fa10c00', '1502672260266-1c1ef2d93688', '1493809842364-78817add7ffb',
  '1522708323590-d24dbb6b0267', '1580587771525-78b9dba3b914', '1613490493576-7fde63acd811', '1564013799919-ab600027ffc6',
  '1486406146926-c627a92ad1ab', '1460317442991-0ec209397118', '1574362848149-11496d93a7c7', '1500382017468-9049fed747ef',
  '1600607687939-ce8a6c25118c', '1600566753190-17f0baa2a6c3', '1605276374104-dee2a0ed3cd6', '1616594039964-ae9021a400a0',
  '1567496898669-ee935f5f647a', '1484154218962-a197022b5858', '1554995207-c18c203602cb', '1416331108676-a22ccb276e35',
  '1501183638710-841dd1904471', '1449844908441-8829872d2607',
];
export const photoUri = (x: number | string, w = 800) =>
  typeof x === 'string' ? x : `https://images.unsplash.com/photo-${PHOTO_IDS[x]}?w=${w}&q=70&auto=format&fit=crop`;
/** Stock photo for a listing that has none. */
export const stockPhoto = (t: Cat) => photoUri(catOfType(t).photo, 700);

export interface Outbox { path: 'requirements' | 'enquiries'; body: Record<string, unknown>; at: string }

export interface State {
  reqs: Requirement[]; // saved on this device
  enq: Enquiry[]; // sent from this device
  favs: number[];
  compare: number[];
  session: Session | null;
  outbox: Outbox[]; // submissions waiting for the server
  mine: LocalListing[]; // demo mode only
  leadStatus: Record<string, string>; // demo mode only: follow-up status by lead id
}

/** A listing added in demo mode, kept on this device only. */
export interface LocalListing { p: Property; review: 'pending' | 'live' | 'rejected'; by: string; at: string }

export const EMPTY: State = { reqs: [], enq: [], favs: [], compare: [], session: null, outbox: [], mine: [], leadStatus: {} };

export const START_REQ: Requirement = {
  id: 'draft', name: '', phone: '', city: 'Chennai', areas: [], min: 0, max: 0, bhk: '',
  type: 'Any', listing: 'Any', sqft: 0, poss: 'Any', amen: [], at: '', mine: true,
};

// Company details as published on https://indiaresidential.com (footer and contact page).
export const COMPANY = {
  name: 'India Residential',
  website: 'https://indiaresidential.com',
  site: 'https://realestate-inky-delta.vercel.app', // this app's web build, used in share links
  tagline: 'Your one-stop shop for buying, selling and managing your Indian property',
  phone: '+91 88256 86571',
  whatsapp: '916384553139',
  email: 'admin@indiaresidential.com',
  offices: [
    { city: 'Chennai', address: 'No 62, First Floor, New Karikalan Street, Adambakkam, Chennai 600088' },
    { city: 'Coimbatore', address: '1/1, Sathy Main Road, VRV Complex, Vazhiyampalayam Pirivu (near SNS College), Saravanampatty, Coimbatore 641035' },
  ],
};

export const SOCIAL = [
  { label: 'Facebook', icon: 'logo-facebook', url: 'https://www.facebook.com/Indiaresidential/' },
  { label: 'Instagram', icon: 'logo-instagram', url: 'https://www.instagram.com/indiaresidentialonline/' },
  { label: 'YouTube', icon: 'logo-youtube', url: 'https://www.youtube.com/@indiaresidential' },
] as const;

export const LINKS = [
  { label: 'TNRERA', url: 'https://rera.tn.gov.in/' },
  { label: 'DTCP Tamil Nadu', url: 'https://tcp.tn.gov.in/' },
];
