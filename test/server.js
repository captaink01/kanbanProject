const database = require('./database');
async function start() {
  const { app, close } = await database(55433);
  const server = app.listen(Number(process.env.DEMO_PORT || 5000), '127.0.0.1', () =>
    console.log('Disposable PostgreSQL API ready'),
  );
  const stop = () => server.close(close);
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
start();
