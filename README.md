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
| `/property-submit-front` | Add Listing (signed-in users; photo upload) |
| `/compare` | Compare up to 3 listings |
| `/enquiry/:id` | Contact the agent |
| `/blog`, `/blog/:slug` | Buyer guides |
| `/about-us`, `/contact-us` | Company pages |
| `/login`, `/register` | Sign in and create account (Buyer, Owner, Agent, Builder) |
| `/admin` | Admin panel (staff accounts): leads with follow-up status, review of submitted listings, users and staff access. `/agent-desk` redirects here |

## Code layout

- `app/`: screens, one file per route
- `src/api.ts`: talks to the website (listings, details, requirements, enquiries, accounts, uploads, leads)
- `src/data.ts`: types, categories, amenities, company details
- `src/match.ts`: scoring (location 30, budget 25, bedrooms 15, category and listing type 10, size 10, possession 5, amenities 5) and formatting
- `src/store.tsx`: app state; caches listings for 30 minutes, keeps favourites and saved requirements on the device, and queues forms that could not be sent
- `src/components/`: header and footer, property card, gallery, EMI calculator, form controls
- `src/theme.ts`: colours and fonts

## Backend

The backend is the client's own WordPress site. The app reads and writes through a small plugin, `backend/wordpress/india-residential-app`; see [backend/README.md](backend/README.md) to install it.

| | Without the plugin (today) | With the plugin |
|---|---|---|
| Listings, photos, descriptions | Yes, from the public WordPress API | Yes |
| Prices, sizes, bedrooms | No: shown as "Price on request" | Yes |
| Requirements, enquiries, site visits | Kept on the phone and sent once the plugin is live; WhatsApp offered meanwhile | Saved in WP admin and emailed to the team |
| Accounts, Add Listing | Not available | Yes |
| Admin panel | Demo login `admin` / `password`, showing only data entered on that device | Real leads, listing review and users; sign in with a WordPress admin or staff account. The demo login switches off |

To point the app at another site (for example a staging copy), set `EXPO_PUBLIC_API_URL`, e.g. `EXPO_PUBLIC_API_URL=https://staging.example.com/wp-json`.

## Before launch

- Install the plugin on indiaresidential.com (see backend/README.md).
- Banner and category photos are free Unsplash images loaded from the internet.
- Store builds: `npx eas build -p android` and `npx eas build -p ios` (Expo account required; iOS also needs an Apple Developer account).
