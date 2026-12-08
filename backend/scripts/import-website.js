/**
 * Full copy of the published listings from indiaresidential.com into the database. Safe to run again.
 * The server also does this on its own every SYNC_MINUTES (see src/sync.js); this is for the first setup.
 *
 *   npm run import
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env'), quiet: true });
const { pool, query } = require('../src/db');
const { syncWebsite } = require('../src/sync');

syncWebsite({ full: true, log: console.log })
  .then(async () => {
    const { rows } = await query(`SELECT COUNT(*)::int AS n, COUNT(*) FILTER (WHERE price > 0)::int AS priced, COUNT(*) FILTER (WHERE sqft > 0)::int AS sized
      FROM listings WHERE wp_id IS NOT NULL AND status = 'published'`);
    console.log(`${rows[0].n} website listings live; ${rows[0].priced} with a price, ${rows[0].sized} with a size.`);
  })
  .catch(e => { console.error('Import failed:', e.message); process.exitCode = 1; })
  .finally(() => pool.end());
