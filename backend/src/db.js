const { Pool } = require('pg');
require('dotenv').config({ quiet: true });

const config = {
  host: process.env.DB_HOST || 'localhost',
  port: +(process.env.DB_PORT || 5432),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'india_residential',
};
// Hosted databases (Neon, Render, Supabase...) give one connection string instead.
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
  : new Pool(config);

pool.on('error', err => console.error('PostgreSQL error:', err.message));

module.exports = { pool, config, query: (text, params) => pool.query(text, params) };
