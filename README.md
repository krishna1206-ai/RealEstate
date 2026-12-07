# India Residential: real estate app (Android, iOS and web)

A residential property app where customers post their requirement (city, areas, budget, BHK, size, possession, amenities) and every listing is scored against it. Built with React Native, Expo and Expo Router, so one codebase runs on Android, iOS and the web.

## Run it

```bash
npm install
npx expo start          # scan the QR code with Expo Go (Android) or the Camera app (iPhone)
npx expo start --web    # open http://localhost:8081 in a browser
```

Expo Go must support the project's Expo SDK version (see `package.json`).

## Pages and routes

Routes follow website-style paths, and work as deep links (`indiaresidential://properties/5`; live web version: https://realestate-inky-delta.vercel.app).

| Route | Page |
|---|---|
| `/` | Home: hero search (category, city, area, budget), categories, featured, latest launches, plots, builder partners, how matching works, popular locations |
| `/listings/residential` | All listings (also the Residential tab) |
| `/listings/apartments`, `/listings/independent-house`, `/listings/plots-for-sale`, `/listings/villas` | Listings by category, with type, city, area, budget filters, sort and load more |
| `/properties/:id` | Property: gallery, details, price list, overview, amenities, map, EMI calculator, requirement match, site-visit booking, contact form, similar listings |
| `/post-requirement` | Requirement form with live match scores |
| `/favourites` | Favourites and saved requirements |
| `/account` | Account and menu |
| `/property-submit-front` | Add Listing (signed-in users; photo upload) |
| `/compare` | Compare up to 3 listings |
| `/enquiry/:id` | Contact the agent |
| `/blog`, `/blog/:slug` | Buyer guides |
| `/about-us`, `/contact-us` | Company pages |
| `/login`, `/register` | Sign in and create account (Buyer, Owner, Agent, Builder) |
| `/agent-desk` | Leads sorted by fit, enquiries and site visits (Agent and Builder accounts) |

## Code layout

- `app/`: screens, one file per route
- `src/data.ts`: listings, categories, cities and areas, amenities, sample customers, company details
- `src/match.ts`: scoring (location 30, budget 25, bedrooms 15, category and listing type 10, size 10, possession 5, amenities 5) and formatting
- `src/store.tsx`: app state saved on the device with AsyncStorage
- `src/components/`: header and footer, property card, gallery, EMI calculator, form controls
- `src/theme.ts`: colours and fonts

## Before launch

- Listings, builders, customers, prices and company contact details are sample data. Replace them in `src/data.ts`.
- Photos are free Unsplash images loaded from the internet.
- Accounts, requirements, enquiries and listings are stored on each device only. Connect a backend (API and database) so they reach the agents, add real authentication and password reset, and verify listings before publishing.
- Store builds: `npx eas build -p android` and `npx eas build -p ios` (Expo account required; iOS also needs an Apple Developer account).
