const fs = require('node:fs');
const path = require('node:path');
const transaction = require('./transaction');
async function migrate(pool) {
  await transaction(pool, async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(457632)');
    await db.query(
      'CREATE TABLE IF NOT EXISTS kanban_migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())',
    );
    const { rows } = await db.query("SELECT to_regclass('projects') AS installed");
    if (!rows[0].installed)
      await db.query(fs.readFileSync(path.join(__dirname, '../db.sql'), 'utf8'));
    const dir = path.join(__dirname, 'migrations');
    for (const file of fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.sql'))
      .sort()) {
      const applied = await db.query('SELECT 1 FROM kanban_migrations WHERE name=$1', [file]);
      if (applied.rowCount) continue;
      await db.query(fs.readFileSync(path.join(dir, file), 'utf8'));
      await db.query('INSERT INTO kanban_migrations (name) VALUES ($1)', [file]);
    }
  });
}
module.exports = migrate;
if (require.main === module) {
  require('dotenv').config({ quiet: true });
  const pool = require('./pool');
  migrate(pool)
    .catch((e) => {
      console.error('Migration failed', e.code);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
