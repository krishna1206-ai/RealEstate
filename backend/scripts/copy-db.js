// Copies everything from this computer's database to a hosted one (Neon, Render, Supabase...):
// accounts, listings, requirements, enquiries, notifications, photos and the website sync state.
//
// Usage (from the backend folder):
//   1. Put the hosted database's connection string in .env as TARGET_DATABASE_URL=postgresql://...
//   2. npm run copy-db
// It creates the tables there first. It stops if the hosted database already has accounts,
// so it never mixes or overwrites data; add --force only to copy into one you mean to fill again.
require('dotenv').config({ path: require('path').join(__dirname, '../.env'), quiet: true });
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const { config } = require('../src/db');

const TARGET = process.env.TARGET_DATABASE_URL;
const FORCE = process.argv.includes('--force');
// Parents before children, so references hold.
const TABLES = ['users', 'listings', 'requirements', 'enquiries', 'notifications', 'sync_state', 'media'];
const SERIAL = ['users', 'listings', 'requirements', 'enquiries', 'notifications'];

(async () => {
  if (!TARGET) throw new Error('Put the hosted database connection string in backend/.env as TARGET_DATABASE_URL=postgresql://...');
  const from = new Pool(config);
  const to = new Pool({ connectionString: TARGET, ssl: { rejectUnauthorized: false } });
  console.log(`From: ${config.database} on ${config.host}`);
  console.log(`To:   ${new URL(TARGET).host}`);

  await to.query(fs.readFileSync(path.join(__dirname, '../src/schema.sql'), 'utf8'));
  console.log('Tables ready on the hosted database');

  const { rows: [{ n }] } = await to.query('SELECT COUNT(*)::int AS n FROM users');
  if (n && !FORCE) throw new Error(`The hosted database already has ${n} account(s). Nothing was copied. Use --force only if you mean to replace its data.`);

  const c = await to.connect();
  try {
    await c.query('BEGIN');
    if (FORCE) await c.query(`TRUNCATE ${[...TABLES].reverse().join(', ')}, password_resets CASCADE`);
    for (const t of TABLES) {
      const exists = await from.query('SELECT to_regclass($1) AS t', [t]);
      if (!exists.rows[0].t) { console.log(`  ${t}: not on this computer, skipped`); continue; }
      const { rows } = await from.query(`SELECT * FROM ${t}`);
      if (t === 'media') {
        // Photos are binary, so one row at a time with parameters.
        for (const m of rows) await c.query('INSERT INTO media (file, mime, data, created_at) VALUES ($1, $2, $3, $4)', [m.file, m.mime, m.data, m.created_at]);
      } else {
        for (let i = 0; i < rows.length; i += 300) {
          await c.query(`INSERT INTO ${t} SELECT * FROM json_populate_recordset(NULL::${t}, $1)`, [JSON.stringify(rows.slice(i, i + 300))]);
        }
      }
      console.log(`  ${t}: ${rows.length}`);
    }
    // Numbering carries on after the copied rows; app listings keep starting above 1,000,000.
    for (const t of SERIAL) {
      const min = t === 'listings' ? 1000000 : 1;
      await c.query(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), GREATEST(${min}, COALESCE((SELECT MAX(id) FROM ${t}), 0)))`);
    }
    await c.query('COMMIT');
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }

  // Photos still on this computer's disk from before they were kept in the database.
  const dir = path.join(__dirname, '../uploads');
  let disk = 0;
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    const type = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }[path.extname(f).toLowerCase()];
    if (!type) continue;
    const r = await to.query('INSERT INTO media (file, mime, data) VALUES ($1, $2, $3) ON CONFLICT (file) DO NOTHING', [f, type, fs.readFileSync(path.join(dir, f))]);
    disk += r.rowCount;
  }
  if (disk) console.log(`  photos from the uploads folder: ${disk}`);

  const check = await to.query(`SELECT (SELECT COUNT(*) FROM users)::int AS accounts, (SELECT COUNT(*) FROM listings)::int AS listings,
    (SELECT COUNT(*) FROM listings WHERE status = 'published')::int AS live, (SELECT COUNT(*) FROM media)::int AS photos`);
  console.log('Done. On the hosted database now:', check.rows[0]);
  await from.end();
  await to.end();
})().catch(e => { console.error('Copy failed:', e.message); process.exit(1); });
