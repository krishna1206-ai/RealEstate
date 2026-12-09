-- India Residential API schema. Safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL DEFAULT '',
  mobile        TEXT NOT NULL DEFAULT '',
  role          TEXT NOT NULL DEFAULT 'Buyer' CHECK (role IN ('Buyer', 'Owner', 'Agent', 'Builder')),
  is_staff      BOOLEAN NOT NULL DEFAULT FALSE,
  is_admin      BOOLEAN NOT NULL DEFAULT FALSE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS listings (
  id           SERIAL PRIMARY KEY,
  wp_id        INTEGER UNIQUE,                      -- post id on indiaresidential.com, for imported listings
  title        TEXT NOT NULL,
  type         TEXT NOT NULL CHECK (type IN ('Apartment', 'Independent House', 'Villa', 'Plot')),
  listing_type TEXT NOT NULL DEFAULT 'New Booking' CHECK (listing_type IN ('New Booking', 'Resale')),
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'rejected')),
  featured     BOOLEAN NOT NULL DEFAULT FALSE,
  tag          TEXT NOT NULL DEFAULT '',             -- e.g. Hot offer, Sold
  possession   TEXT NOT NULL DEFAULT '',             -- '' unknown, Ready, or a year
  city         TEXT NOT NULL DEFAULT '',
  area         TEXT NOT NULL DEFAULT '',
  state        TEXT NOT NULL DEFAULT '',
  pin          TEXT NOT NULL DEFAULT '',
  address      TEXT NOT NULL DEFAULT '',
  price        BIGINT NOT NULL DEFAULT 0,            -- rupees; 0 = price on request
  rate         INTEGER NOT NULL DEFAULT 0,           -- rupees per sq ft when priced that way
  price_note   TEXT NOT NULL DEFAULT '',
  bhk          INTEGER NOT NULL DEFAULT 0,
  baths        INTEGER NOT NULL DEFAULT 0,
  sqft         INTEGER NOT NULL DEFAULT 0,
  amenities    TEXT[] NOT NULL DEFAULT '{}',
  images       TEXT[] NOT NULL DEFAULT '{}',         -- full URLs, or /uploads/... for photos uploaded to this API
  description  TEXT NOT NULL DEFAULT '',
  builder      TEXT NOT NULL DEFAULT '',
  link         TEXT NOT NULL DEFAULT '',             -- page on indiaresidential.com
  owner_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS listings_status_idx ON listings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS listings_owner_idx ON listings (owner_id);

CREATE TABLE IF NOT EXISTS requirements (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name       TEXT NOT NULL,
  phone      TEXT NOT NULL,
  email      TEXT NOT NULL DEFAULT '',
  city       TEXT NOT NULL,
  areas      TEXT[] NOT NULL DEFAULT '{}',
  min_lakh   NUMERIC NOT NULL DEFAULT 0,
  max_lakh   NUMERIC NOT NULL DEFAULT 0,
  bhk        TEXT NOT NULL DEFAULT '',
  type       TEXT NOT NULL DEFAULT 'Any',
  listing    TEXT NOT NULL DEFAULT 'Any',
  sqft       INTEGER NOT NULL DEFAULT 0,
  poss       TEXT NOT NULL DEFAULT 'Any',
  amenities  TEXT[] NOT NULL DEFAULT '{}',          -- amenity codes used by the app
  matches    INTEGER[] NOT NULL DEFAULT '{}',       -- best listings when it was posted
  status     TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Called', 'Site visit booked', 'Closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS enquiries (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  kind       TEXT NOT NULL DEFAULT 'Enquiry' CHECK (kind IN ('Enquiry', 'Site visit', 'Contact')),
  name       TEXT NOT NULL,
  phone      TEXT NOT NULL,
  email      TEXT NOT NULL DEFAULT '',
  listing_id INTEGER REFERENCES listings(id) ON DELETE SET NULL,
  day        TEXT NOT NULL DEFAULT '',
  time       TEXT NOT NULL DEFAULT '',
  msg        TEXT NOT NULL DEFAULT '',
  status     TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Called', 'Site visit booked', 'Closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- In-app notifications (src/notify.js also creates this table on first use).
CREATE TABLE IF NOT EXISTS notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL DEFAULT '',
  link       TEXT NOT NULL DEFAULT '',
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, id DESC);

-- Uploaded photos (src/media.js), kept here because hosts such as Render wipe the server's disk on restart.
CREATE TABLE IF NOT EXISTS media (
  file       TEXT PRIMARY KEY,
  mime       TEXT NOT NULL,
  data       BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Forgot-password codes (src/routes/auth.js), one at a time per account.
CREATE TABLE IF NOT EXISTS password_resets (
  user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code_hash  TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  tries      INTEGER NOT NULL DEFAULT 0
);

-- Website sync bookkeeping (src/sync.js): last run, what came in, last error.
CREATE TABLE IF NOT EXISTS sync_state (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
