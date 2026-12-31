const { Pool } = require('pg');
if (!process.env.DATABASE_URL) throw Error('Missing DATABASE_URL');
const url = new URL(process.env.DATABASE_URL);
if (
  process.env.NODE_ENV === 'production' ||
  process.env.RENDER === 'true' ||
  url.searchParams.get('sslmode') === 'require'
) {
  url.searchParams.set('sslmode', 'verify-full');
}
const pool = new Pool({
  connectionString: url.href,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 20000,
  max: 10,
});
pool.on('error', (err) => console.error('Database connection failed', err.code));
module.exports = pool;
