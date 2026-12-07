# Backend: India Residential App API (WordPress plugin)

The app's backend is the existing WordPress site, indiaresidential.com. This plugin adds the endpoints the app needs. It creates no new database tables and does not change existing listings or pages.

Until it is installed, the app still shows the listings, photos and descriptions from the website, but without prices or sizes, and accounts, Add Listing and the agent desk do not work. Requirements and enquiries are kept on the customer's phone and sent once the plugin is live.

## Requirements

- WordPress 6.0 or later, PHP 7.4 or later
- The WP Residence theme (the site's current theme), which provides the `estate_property` listings
- Working email from WordPress (an SMTP plugin, if the site uses one, is enough) so lead emails arrive

## Install

1. Take a backup of the site.
2. In WP admin, go to **Plugins › Add New › Upload Plugin**.
3. Upload `backend/india-residential-app.zip` and click **Install Now**, then **Activate**.
4. Check it works: open https://indiaresidential.com/wp-json/ir-app/v1/ping. It should show `{"ok":true,"version":"1.0.0","listings":true}`.
5. Open https://indiaresidential.com/wp-json/ir-app/v1/listings and check a few listings show a `price` and `size`. If they are all 0, tell the developer: the theme stores them under different field names on this site.

No change to the app is needed. It detects the plugin the next time it loads listings (at most 30 minutes later).

## Settings

- **Where lead emails go:** Settings › General › **App leads email**. If empty, the site's administration email is used.
- **Admin panel in the app:** sign in to the app with a WordPress administrator account (Add Listing › Log in, or Account › Log in) and it opens the admin panel: leads with their follow-up status, listings waiting for review (Publish or Reject), and users. It shows every customer's phone number, so only staff can open it. Administrators and editors have access automatically. An administrator can give anyone else access from the panel's Users tab, or in WP admin by ticking **App staff** on their profile.

## What the team sees in WP admin

- **App requirements**: each requirement posted in the app, with the customer's name, mobile, budget, areas and the best-matching listings at the time. Set the follow-up status (New, Called, Site visit booked, Closed) in the box on the right.
- **App enquiries**: messages, site-visit requests and contact-form messages, with the same status box.
- **Properties › Pending**: listings submitted from the app. Review the details and photos, then click **Publish**. Nothing submitted from the app goes live without this step.
- Customers who register in the app are normal WordPress users (Subscriber role). Their mobile number and user type are on their profile.

## Endpoints

All under `https://indiaresidential.com/wp-json/ir-app/v1`.

| Method and path | Who | What |
|---|---|---|
| `GET /ping` | anyone | Health check |
| `GET /listings` | anyone | All published listings in a compact feed (cached for 15 minutes, cleared when a listing is saved) |
| `GET /listings/{id}` | anyone | One listing with description, address, features and gallery |
| `POST /requirements` | anyone | Save a customer requirement and email the team |
| `POST /enquiries` | anyone | Save an enquiry, site-visit request or contact message and email the team |
| `POST /auth/register`, `POST /auth/login` | anyone | Create an account or sign in; returns a token |
| `POST /auth/logout`, `GET /me` | signed in | Sign out; current user |
| `POST /media` | signed in | Upload a listing photo (JPEG, PNG or WebP, up to 8 MB) |
| `POST /listings` | signed in | Submit a listing; saved as Pending for review |
| `GET /leads` | staff | Latest 300 requirements and 300 enquiries |
| `POST /leads/{id}` | staff | Set a lead's status: New, Called, Site visit booked or Closed |
| `GET /pending` | staff | Listings submitted from the app, waiting for review |
| `POST /pending/{id}` | staff | `publish` a pending listing, or `reject` it (moves it to the Trash) |
| `GET /users` | staff | Latest 300 users |
| `POST /users/{id}` | administrator | Give or remove staff access |

## Security notes

- App sign-in tokens are random, stored only as SHA-256 hashes, and each user can have up to 5 active devices. Signing out removes the token.
- Public forms have a hidden spam trap and per-IP limits (10 requirements, 20 enquiries, 5 registrations and 20 sign-in attempts per hour).
- Uploaded photos are checked by file content, not just the name. A listing can only use photos its own user uploaded.
- The app endpoints accept requests from any website (CORS), which the web version of the app needs. Sign-in uses a token the app sends itself, not browser cookies, so another website cannot act as a signed-in user.

## Updating the plugin

Replace the folder `wp-content/plugins/india-residential-app` with the new version (or deactivate, delete and upload the new zip; data is kept). To rebuild the zip after changing the code, compress the `wordpress/india-residential-app` folder so the zip contains that folder at its top level.

## Testing locally

`backend/test` runs the plugin in WordPress Playground with a stand-in for the theme's listing types and three sample listings (Node.js needed):

```bash
cd backend/test
npx @wp-playground/cli@latest server --port=9400 --mount-dir ../wordpress/india-residential-app /wordpress/wp-content/plugins/india-residential-app --mount-dir ./mu /wordpress/wp-content/mu-plugins --mount-dir ./seed /wordpress/irseed --blueprint=./blueprint.json
```

On Windows, give the `--mount-dir` source folders as full paths. Sign in to http://127.0.0.1:9400/wp-admin as admin / password. Then build the app against it with `EXPO_PUBLIC_API_URL=http://127.0.0.1:9400/wp-json`.
