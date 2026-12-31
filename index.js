require('dotenv').config({ quiet: true });
const pool = require('./db/pool');
const migrate = require('./db/migrate');
const app = require('./app')(pool, process.env);
async function start() {
  await migrate(pool);
  const server = app.listen(process.env.PORT || 5000, () => console.log('Kanban API ready'));
  function stop() {
    server.close(() => pool.end());
    setTimeout(() => process.exit(1), 20000).unref();
  }
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
start().catch((err) => {
  console.error('Startup failed. Check database connectivity and migrations.', err.code);
  process.exit(1);
});
