# India Residential: real estate app (Android, iOS and web)

A residential property app for indiaresidential.com. It shows the listings published on the website, and customers post their requirement (city, areas, budget, BHK, size, possession, amenities) to see every listing scored against it. Built with React Native, Expo and Expo Router, so one codebase runs on Android, iOS and the web.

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
| `/property-submit-front` | Add Listing (signed-in users; photo upload). With `?id=` it edits a listing |
| `/my-listings` | Your listings with their review status (edit, delete), and the enquiries and site visits buyers sent for them |
| `/compare` | Compare up to 3 listings |
| `/enquiry/:id` | Contact the agent |
| `/blog`, `/blog/:slug` | Buyer guides |
| `/about-us`, `/contact-us` | Company pages |
| `/login`, `/register` | Sign in and create account (Buyer, Owner, Agent, Builder) |
| `/admin` | Admin panel (staff accounts): leads with follow-up status, listing review and management, accounts. `/agent-desk` redirects here |

## Code layout

- `app/`: screens, one file per route
- `src/api.ts`: talks to our API (listings, accounts, uploads, leads, admin), or reads the website's public data when there is no server
- `src/data.ts`: types, categories, amenities, company details
- `src/match.ts`: scoring (location 30, budget 25, bedrooms 15, category and listing type 10, size 10, possession 5, amenities 5) and formatting
- `src/store.tsx`: app state; caches listings for 30 minutes, keeps favourites and saved requirements on the device, and queues forms that could not be sent
- `src/components/`: header and footer, property card, gallery, EMI calculator, form controls
- `src/theme.ts`: colours and fonts

## Backend

`backend/` is the app's own server: Node.js (Express) with a PostgreSQL database. It holds the listings, accounts, requirements, enquiries and site visits, uploaded photos, and everything the admin panel does. See [backend/README.md](backend/README.md) to set it up.

Run both together:

```bash
cd backend && npm install && npm run setup && npm run import && npm start    # API on http://localhost:4000/api
npx expo start --web                                                         # the app, in another terminal
```

The app finds the server through `EXPO_PUBLIC_API_URL` in `.env.local` (not committed), e.g. `EXPO_PUBLIC_API_URL=http://192.168.1.68:4000/api`. Use the computer's network address, not `localhost`, so phones on the same Wi-Fi can reach it. Restart Expo after changing it.

| | Server connected | No server set (or it is down) |
|---|---|---|
| Listings, prices, photos, descriptions | From the database: everything on indiaresidential.com (new ones copied in every 15 minutes) plus listings added in the app | Read-only from the website's public API, without prices |
| Requirements, enquiries, site visits | Saved in the database; the admin panel shows them | Kept on the phone and sent when the server is back |
| Accounts, Add Listing, My listings (edit, delete) | Yes | No |
| Admin panel | Leads (status, delete), listings (publish, reject, feature, edit, delete), accounts (role, staff, admin, delete) | Demo login `admin` / `password`, with data from that device only |

The first admin account is `admin` / `password` (set in `backend/.env` before `npm run setup`). Change it before going live.

## Before launch

- Host the API and database (for example Render or Railway for the API and Neon for PostgreSQL), run `npm run setup` and `npm run import` there, and set `EXPO_PUBLIC_API_URL` to its address in Vercel and in the store builds.
- Uploaded photos are kept in `backend/uploads`. On hosts without a lasting disk, attach one or move uploads to object storage.
- Banner and category photos are free Unsplash images loaded from the internet.
- Store builds: `npx eas build -p android` and `npx eas build -p ios` (Expo account required; iOS also needs an Apple Developer account).
