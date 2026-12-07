export type Cat = 'Apartment' | 'Independent House' | 'Plot' | 'Villa';
export type ListingType = 'New Booking' | 'Resale';
export type Role = 'Buyer' | 'Owner' | 'Agent' | 'Builder';

export interface Config { bhk: number; sqft: number; price: number } // price in rupees; bhk 0 = plot

export interface Property {
  id: number;
  name: string;
  builder: string;
  city: string;
  area: string;
  pin: string;
  type: Cat;
  listing: ListingType;
  featured: boolean;
  status: string; // 'Ready' or possession year
  configs: Config[];
  amen: string; // amenity codes, see AM
  photos: (number | string)[]; // index into PHOTO_IDS, or an image uri for agent uploads
  desc?: string;
  added: string; // yyyy-mm-dd
  owner?: string; // username of the agent who listed it
}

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
  amen: string[];
  at: string;
  mine: boolean;
}

export interface Enquiry {
  kind: 'Enquiry' | 'Site visit' | 'Contact';
  name: string;
  phone: string;
  email?: string;
  pid: number | null;
  day?: string;
  time?: string;
  msg?: string;
  at: string;
}

export interface User { username: string; email: string; mobile: string; role: Role; hash: string }

export const CATS: { slug: string; type: Cat | null; label: string; photo: number }[] = [
  { slug: 'residential', type: null, label: 'Residential', photo: 10 },
  { slug: 'apartments', type: 'Apartment', label: 'Apartments', photo: 14 },
  { slug: 'independent-house', type: 'Independent House', label: 'Independent House', photo: 18 },
  { slug: 'plots-for-sale', type: 'Plot', label: 'Land / Plots', photo: 15 },
  { slug: 'villas', type: 'Villa', label: 'Villas', photo: 3 },
];
export const catBySlug = (slug?: string) => CATS.find(c => c.slug === slug) ?? CATS[0];
export const catOfType = (t: Cat) => CATS.find(c => c.type === t)!;

export const AM: Record<string, { label: string; icon: string }> = {
  G: { label: 'Gym', icon: 'barbell-outline' },
  P: { label: 'Swimming pool', icon: 'water-outline' },
  C: { label: 'Clubhouse', icon: 'people-outline' },
  K: { label: 'Car parking', icon: 'car-outline' },
  S: { label: '24×7 security', icon: 'shield-checkmark-outline' },
  D: { label: 'Landscaped garden', icon: 'leaf-outline' },
  Y: { label: 'Kids play area', icon: 'happy-outline' },
  L: { label: 'Lift', icon: 'swap-vertical-outline' },
  B: { label: 'Power backup', icon: 'flash-outline' },
  W: { label: 'Rainwater harvesting', icon: 'rainy-outline' },
  R: { label: 'Gated community', icon: 'lock-closed-outline' },
  A: { label: 'Approach road', icon: 'trail-sign-outline' },
};

export const CITIES: Record<string, { pin: string; areas: Record<string, string> }> = {
  Chennai: {
    pin: '600',
    areas: {
      Porur: '600116', Tambaram: '600045', Kelambakkam: '603103', Siruseri: '603103', Poonamallee: '600056',
      Chengalpattu: '603001', Potheri: '603203', Adambakkam: '600088',
    },
  },
  Coimbatore: {
    pin: '641',
    areas: { Saravanampatty: '641035', Vadavalli: '641041', Kalapatti: '641048', Thudiyalur: '641034' },
  },
};
/** Budget bands in ₹ lakh, "min-max" with 0 meaning open-ended. */
export const BUDGETS = [
  { v: '', label: 'Any budget' },
  { v: '0-50', label: 'Under ₹50 L' },
  { v: '50-100', label: '₹50 L to ₹1 Cr' },
  { v: '100-200', label: '₹1 Cr to ₹2 Cr' },
  { v: '200-0', label: 'Above ₹2 Cr' },
];

export const areasOf =(city: string) => Object.keys(CITIES[city]?.areas ?? {});

// Free stock photos (Unsplash). 15 = land; 0,6,7,8,16,19,21,22,24 = interiors.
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

const L = 1e5;
type Row = [number, string, string, string, string, Cat, ListingType, boolean, string, [number, number, number][], string, number[], string];

// Sample listings for demonstration: names, builders and prices are invented.
const RAW: Row[] = [
  [1, 'Aster Grove', 'Kaveri Builders', 'Chennai', 'Porur', 'Apartment', 'New Booking', true, '2028', [[2, 1050, 78], [3, 1420, 106]], 'GPCKSLBY', [14, 0, 21, 19], '2026-11-28'],
  [2, 'Bayleaf Residency', 'Meridian Realty', 'Chennai', 'Tambaram', 'Apartment', 'Resale', false, 'Ready', [[2, 980, 58]], 'KSLBW', [13, 7, 8], '2026-11-02'],
  [3, 'Coral Heights', 'Arcadia Developers', 'Chennai', 'Siruseri', 'Apartment', 'New Booking', true, '2027', [[1, 620, 39], [2, 1010, 62], [3, 1340, 84]], 'GPCKSDYLB', [5, 16, 21, 6], '2026-12-04'],
  [4, 'Meadow Plots', 'Coastline Estates', 'Chennai', 'Chengalpattu', 'Plot', 'New Booking', true, 'Ready', [[0, 1200, 24], [0, 2400, 46]], 'RAWS', [15], '2026-12-01'],
  [5, 'Sunvale Villas', 'Banyan Homes', 'Chennai', 'Kelambakkam', 'Villa', 'New Booking', true, '2027', [[3, 1850, 125], [4, 2400, 162]], 'PCKSDRBW', [10, 16, 19, 22], '2026-11-20'],
  [6, 'Palmyra House', 'Owner listing', 'Chennai', 'Poonamallee', 'Independent House', 'Resale', false, 'Ready', [[3, 1600, 92]], 'KDW', [18, 22, 24], '2026-10-18'],
  [7, 'Lotus Enclave', 'Kaveri Builders', 'Chennai', 'Adambakkam', 'Apartment', 'New Booking', false, '2028', [[2, 1100, 105], [3, 1450, 138]], 'GCKSLBY', [13, 8, 21], '2026-11-25'],
  [8, 'Greenfield Plots', 'Coastline Estates', 'Chennai', 'Potheri', 'Plot', 'New Booking', false, 'Ready', [[0, 1000, 32], [0, 1500, 46]], 'RASW', [15], '2026-11-12'],
  [9, 'Banyan Courtyard', 'Banyan Homes', 'Chennai', 'Porur', 'Villa', 'Resale', false, 'Ready', [[4, 2800, 240]], 'PKSDRB', [3, 0, 19, 21], '2026-09-30'],
  [10, 'Riverbend Homes', 'Arcadia Developers', 'Chennai', 'Tambaram', 'Independent House', 'New Booking', true, '2027', [[2, 1150, 68], [3, 1450, 86]], 'KSDRW', [20, 7, 21], '2026-12-05'],
  [11, 'Silverline Apartments', 'Meridian Realty', 'Chennai', 'Kelambakkam', 'Apartment', 'Resale', false, 'Ready', [[3, 1380, 72]], 'GKSLB', [5, 22, 8], '2026-10-27'],
  [12, 'Orchid Gardens', 'Kaveri Builders', 'Coimbatore', 'Saravanampatty', 'Apartment', 'New Booking', true, '2027', [[2, 1080, 54], [3, 1450, 74]], 'GPCKSDYLB', [13, 6, 8, 21], '2026-11-30'],
  [13, 'Hilltop Villas', 'Banyan Homes', 'Coimbatore', 'Vadavalli', 'Villa', 'New Booking', false, '2028', [[3, 2000, 110]], 'CKSDRBW', [9, 16, 24], '2026-11-16'],
  [14, 'Kovai Green Plots', 'Coastline Estates', 'Coimbatore', 'Kalapatti', 'Plot', 'Resale', false, 'Ready', [[0, 1800, 27]], 'RA', [15], '2026-10-09'],
  [15, 'Maple Street Home', 'Owner listing', 'Coimbatore', 'Thudiyalur', 'Independent House', 'Resale', false, 'Ready', [[3, 1500, 62]], 'KDW', [25, 22, 0], '2026-11-08'],
  [16, 'Seabreeze Towers', 'Arcadia Developers', 'Chennai', 'Siruseri', 'Apartment', 'Resale', false, 'Ready', [[2, 1050, 55]], 'GPKSLB', [14, 7, 21], '2026-11-22'],
  [17, 'Casa Verde Villas', 'Meridian Realty', 'Chennai', 'Chengalpattu', 'Villa', 'New Booking', false, '2027', [[3, 1700, 82]], 'CKSDRW', [11, 0, 21], '2026-12-02'],
  [18, 'Elm Row Houses', 'Kaveri Builders', 'Coimbatore', 'Saravanampatty', 'Independent House', 'New Booking', false, '2028', [[3, 1600, 78], [4, 2100, 98]], 'KSDRYW', [17, 6, 19], '2026-11-27'],
];

export const LISTINGS: Property[] = RAW.map(a => ({
  id: a[0], name: a[1], builder: a[2], city: a[3], area: a[4], pin: CITIES[a[3]].areas[a[4]], type: a[5], listing: a[6],
  featured: a[7], status: a[8], configs: a[9].map(([bhk, sqft, lakh]) => ({ bhk, sqft, price: lakh * L })),
  amen: a[10], photos: a[11], added: a[12],
}));

export interface State {
  reqs: Requirement[];
  enq: Enquiry[];
  extra: Property[];
  favs: number[];
  compare: number[];
  users: User[];
  session: string | null;
}

// Sample customers so the agent desk opens with data.
export const SEED: State = {
  reqs: [
    { id: 'r1', name: 'Priya Raman', phone: '98400 55501', city: 'Chennai', areas: ['Porur', 'Adambakkam'], min: 90, max: 150, bhk: '3', type: 'Apartment', listing: 'Any', sqft: 1300, poss: 'Any', amen: ['G', 'K'], at: '2026-12-03', mine: false },
    { id: 'r2', name: 'Karthik Subramanian', phone: '98410 55502', city: 'Chennai', areas: ['Chengalpattu', 'Potheri'], min: 20, max: 40, bhk: '', type: 'Plot', listing: 'Any', sqft: 1000, poss: 'Any', amen: [], at: '2026-12-05', mine: false },
    { id: 'r3', name: 'Divya Krishnan', phone: '99620 55503', city: 'Coimbatore', areas: [], min: 50, max: 80, bhk: '3', type: 'Any', listing: 'New Booking', sqft: 1300, poss: '2028', amen: ['K'], at: '2026-12-06', mine: false },
  ],
  enq: [
    { kind: 'Site visit', name: 'Arun Prakash', phone: '98840 55504', pid: 5, day: 'Sat 12 Dec', time: '11:00 AM', at: '2026-12-06' },
    { kind: 'Enquiry', name: 'Meena Iyer', phone: '99400 55505', pid: 3, msg: 'Is a 2 BHK on a higher floor available?', at: '2026-12-07' },
  ],
  extra: [],
  favs: [1, 5],
  compare: [],
  users: [],
  session: null,
};

export const START_REQ: Requirement = {
  id: 'draft', name: '', phone: '', city: 'Chennai', areas: ['Porur', 'Siruseri', 'Kelambakkam'], min: 50, max: 100, bhk: '2',
  type: 'Apartment', listing: 'Any', sqft: 900, poss: 'Any', amen: ['K', 'G'], at: '', mine: true,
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
