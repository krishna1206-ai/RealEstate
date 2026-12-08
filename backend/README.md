# India Residential API

The server for the India Residential app: Node.js (Express 5) and PostgreSQL. It stores listings, accounts, requirements, enquiries and photos, and runs the admin side.

## Set up

Needs Node.js 20 or later and PostgreSQL 14 or later.

```bash
cd backend
npm install
cp .env.example .env      # then fill in the database password and a long random JWT_SECRET
npm run setup             # creates the database and tables, and the first admin account
npm run import            # copies the published listings from indiaresidential.com (about 2 minutes)
npm start                 # http://localhost:4000/api   (npm run dev restarts on code changes; only while editing code)
```

`npm run setup` and `npm run import` are safe to run again. The import matches listings on their website id and updates them, keeping prices, sizes and BHK that staff have filled in.

### Keeping up with the website

While it runs, the server checks indiaresidential.com every `SYNC_MINUTES` (default 15) and copies in what changed, so a property the client adds on the website shows in the app and the admin panel without anyone doing anything. Staff can also press **Check website now** on the admin overview.

- New listings on the website are added and go live.
- Changed listings get their title, place, photos, description and link refreshed. Prices, sizes and BHK that staff filled in, and a status staff set, are kept.
- Listings taken off the website are hidden (Not approved, tagged "Removed from website") and come back if they are republished.

The code is in `src/sync.js`.

On a hosted database (Neon, Render, Supabase), set `DATABASE_URL` instead of the `DB_*` values. Set `CORS_ORIGIN` to the app's web address (comma-separated for several) to accept browser requests from those sites only.

### About imported listings

The website's public data has no price or size fields, so the import reads them from each title and description where they are written plainly ("₹45 Lakhs", "1,200 sq.ft", "3 BHK"). On the first import 453 of 1,187 listings got a price and 611 a size. The rest show "Price on request" until someone fills them in. Imported listings keep their website id, so app links and saved favourites still work. Listings added later get ids from 1,000,001 up.

## API

All paths start with `/api`. Send JSON; errors come back as `{ "message": "..." }` with a 4xx or 5xx status. Signed-in requests send `Authorization: Bearer <token>`. Tokens last 30 days.

| | Who | |
|---|---|---|
| `GET /health` | anyone | Server and database check |
| `POST /auth/register` | anyone | `{ username, email, mobile, role, password, name? }` → `{ token, user }` |
| `POST /auth/login` | anyone | `{ login, password }` (username or email) → `{ token, user }` |
| `GET /auth/me`, `PUT /auth/me` | signed in | Read or change your name, email, mobile; a new password needs `password` and `newPassword` |
| `GET /listings` | anyone | Every published listing (card fields) |
| `GET /listings/:id` | anyone | One listing with description and gallery; pending ones only for their owner and staff |
| `GET /listings/mine` | signed in | Your listings in any status |
| `GET /listings/mine/leads` | signed in | Enquiries and site visits buyers sent for your listings |
| `PATCH /listings/mine/leads/:id` | listing owner | `{ status }` for one of those |
| `POST /listings` | signed in | Add. Staff listings go live at once; others wait for review |
| `PUT /listings/:id` | owner or staff | Edit. An owner's edit goes back for review |
| `DELETE /listings/:id` | owner or staff | Delete |
| `POST /media` | signed in | Upload one photo: a form with field `file`, or JSON `{ data: base64 }` (what phones send). JPEG, PNG or WebP, up to 8 MB → `{ url, src }`. Put `url` in the listing's `images` |
| `POST /client-log` | anyone | `{ where, message }`: the app reports errors it showed, written to the server log |
| `POST /requirements`, `POST /enquiries` | anyone | The app's forms |
| `GET /admin/stats` | staff | Counts for the overview |
| `GET /admin/leads` | staff | Requirements and enquiries |
| `PATCH`, `DELETE /admin/requirements/:id`, `/admin/enquiries/:id` | staff | `{ status }`: New, Called, Site visit booked, Closed |
| `GET /admin/listings?status=&q=` | staff | Listings in any status, with their owner |
| `PATCH /admin/listings/:id` | staff | `{ status?, featured?, tag? }` |
| `GET /admin/sync`, `POST /admin/sync` | staff | When the website was last checked and what came in; POST checks now |
| `GET /admin/users`, `PATCH`, `DELETE /admin/users/:id` | admin | Accounts: `{ role?, staff?, admin?, name?, mobile? }` |

Sign-in, registration, forms and uploads are rate-limited per IP address.

## Files

- `src/server.js`: app setup, `/uploads` photos, errors
- `src/routes/`: `auth`, `listings`, `media`, `leads` (public forms), `admin`
- `src/sync.js`: copies new and changed listings from the website
- `src/auth.js`: tokens and access levels; `src/util.js`: input checks and the shapes the app reads
- `src/schema.sql`: tables
- `scripts/setup.js`, `scripts/import-website.js`
- `uploads/`: uploaded photos (not committed)
