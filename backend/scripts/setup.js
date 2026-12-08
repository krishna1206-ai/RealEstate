// Creates the database (if missing), the tables, and the first admin account from .env.
// Usage: npm run setup
const { Client } = require('pg');
const bcrypt = require('bcrypt');
const fs = require('fs');
const path = require('path');
const { config } = require('../src/db');

(async () => {
  if (!process.env.DATABASE_URL) {
    const admin = new Client({ ...config, database: 'postgres' });
    await admin.connect();
    const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [config.database]);
    if (!rowCount) {
      await admin.query(`CREATE DATABASE "${config.database.replace(/"/g, '')}"`);
      console.log(`Created database ${config.database}`);
    }
    await admin.end();
  }
  const { pool } = require('../src/db');
  await pool.query(fs.readFileSync(path.join(__dirname, '../src/schema.sql'), 'utf8'));
  console.log('Tables ready');

  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error('Set ADMIN_PASSWORD in .env');
  const exists = await pool.query('SELECT id FROM users WHERE username = $1', [username]);
  if (exists.rowCount) {
    console.log(`Admin "${username}" already exists (password unchanged)`);
  } else {
    await pool.query(
      `INSERT INTO users (username, email, name, role, is_staff, is_admin, password_hash) VALUES ($1, $2, 'Administrator', 'Agent', TRUE, TRUE, $3)`,
      [username, process.env.ADMIN_EMAIL || 'admin@example.com', await bcrypt.hash(password, 10)],
    );
    console.log(`Created admin "${username}"`);
  }
  await pool.end();
})().catch(e => { console.error('Setup failed:', e.message); process.exit(1); });
