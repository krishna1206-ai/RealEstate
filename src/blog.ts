export interface Post { slug: string; title: string; date: string; mins: number; photo: number; intro: string; body: string[] }

// Lines starting with "## " render as headings.
export const POSTS: Post[] = [
  {
    slug: 'carpet-built-up-super-built-up-area',
    title: 'Carpet, built-up and super built-up area explained',
    date: '2026-11-24', mins: 4, photo: 16,
    intro: 'The same flat can be advertised at three different sizes. Here is what each figure means and which one to compare.',
    body: [
      '## Carpet area',
      'Under RERA, carpet area is the net usable floor area of the flat: the space inside the walls, including internal partition walls, but excluding external walls, service shafts, exclusive balconies and open terraces. Since 2017, developers registered under RERA must state the carpet area when selling.',
      '## Built-up area',
      'Built-up area adds the thickness of the walls, and often the balcony, to the carpet area. It is usually around 10 to 15% more than the carpet area.',
      '## Super built-up area',
      'Super built-up area adds your share of common spaces such as lobbies, staircases, lift wells and sometimes the clubhouse. The difference from carpet area, called loading, is often 25 to 35%.',
      '## What to compare',
      'Compare projects on price per square foot of carpet area. A lower rate on super built-up area can hide a high loading, so always ask for the carpet area in writing.',
    ],
  },
  {
    slug: 'rera-registration-what-buyers-should-check',
    title: 'RERA registration: what a buyer in Tamil Nadu should check',
    date: '2026-11-10', mins: 5, photo: 13,
    intro: 'The Real Estate (Regulation and Development) Act, 2016 protects buyers of under-construction homes. A few checks take ten minutes and are worth doing before you book.',
    body: [
      '## Which projects must register',
      'Projects on more than 500 square metres of land, or with more than eight units, must register with the state authority before they are advertised. In Tamil Nadu that is TNRERA.',
      '## What to look up',
      'Search the project on the TNRERA website and check that the registration number in the brochure matches. Look at the approved plan, the promised completion date and the quarterly progress updates the developer files.',
      '## Money and timelines',
      'The developer must keep 70% of the money collected from buyers in a separate account for that project. If possession is delayed beyond the registered date, buyers can claim interest or a refund through the authority.',
      '## Before you sign',
      'Make sure the sale agreement states the carpet area, the possession date and the payment schedule, and matches what is registered.',
    ],
  },
  {
    slug: 'dtcp-cmda-approved-plots',
    title: 'DTCP or CMDA approval: buying a plot near Chennai',
    date: '2026-10-28', mins: 4, photo: 15,
    intro: 'Plots are the most popular listings around Chennai, and the approval on the layout decides whether you can get a loan and a building permit later.',
    body: [
      '## Who approves what',
      'Layouts inside the Chennai Metropolitan Area are approved by CMDA. Layouts elsewhere in Tamil Nadu, such as much of Chengalpattu and beyond, are approved by DTCP.',
      '## Why it matters',
      'An approved layout has roads, open space and drainage set aside, and banks lend more readily against approved plots. Unapproved plots can be hard to resell and may not get building permission.',
      '## What to ask for',
      'Ask for the approval letter and layout plan number, the parent title documents for at least the last 30 years, an encumbrance certificate, and the patta in the seller\'s name.',
    ],
  },
  {
    slug: 'site-visit-checklist',
    title: 'A checklist for your next site visit',
    date: '2026-10-12', mins: 3, photo: 21,
    intro: 'A site visit is where brochures meet reality. Take this list with you.',
    body: [
      '## Around the site',
      'Visit at peak hour to judge the commute. Check the approach road width, street lighting, nearby schools and hospitals, and whether the area floods in the monsoon.',
      '## In the home',
      'Note which way the main rooms face, ventilation and natural light, the floor you are offered, and the view. For ready homes, test taps, switches and doors.',
      '## Paperwork to request',
      'Ask for the approved plan, the RERA or DTCP number, a sample sale agreement, the cost sheet with every charge listed, and the expected maintenance fee.',
    ],
  },
];
export const postBySlug = (slug?: string) => POSTS.find(p => p.slug === slug);
