const EmbeddedPostgres = require('embedded-postgres').default;
const { Pool } = require('pg');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { randomBytes } = require('node:crypto');
const migrate = require('../db/migrate');
const createApp = require('../app');
async function database(port, legacySetup) {
  const password = randomBytes(24).toString('hex');
  const pg = new EmbeddedPostgres({
    databaseDir: mkdtempSync(join(tmpdir(), 'daymark-')),
    port,
    user: 'postgres',
    password,
    persistent: false,
    onLog: () => {},
    autoRehydrateSymlinks: true,
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1'],
  });
  await pg.initialise();
  await pg.start();
  const pool = new Pool({
    user: 'postgres',
    host: '127.0.0.1',
    port,
    database: 'postgres',
    password,
  });
  const close = async () => {
    await pool.end();
    await pg.stop();
  };
  try {
    if (legacySetup) await legacySetup(pool);
    await migrate(pool);
    const app = createApp(pool, {
      CLIENT_URL: 'http://127.0.0.1:4173,http://localhost:5173',
      ACCESS_TOKEN_SECRET: randomBytes(32).toString('hex'),
      REFRESH_TOKEN_SECRET: randomBytes(32).toString('hex'),
    });
    return { pool, app, close };
  } catch (error) {
    await close();
    throw error;
  }
}
module.exports = database;
