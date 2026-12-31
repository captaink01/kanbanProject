const express = require('express');
const { randomUUID } = require('node:crypto');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const { handleError, HttpError } = require('./middleware/input');
module.exports = function createApp(pool, env) {
  const app = express();
  const production = env.NODE_ENV === 'production' || env.RENDER === 'true';
  if (
    !env.ACCESS_TOKEN_SECRET ||
    !env.REFRESH_TOKEN_SECRET ||
    env.ACCESS_TOKEN_SECRET === env.REFRESH_TOKEN_SECRET
  )
    throw Error('Provide distinct access and refresh secrets');
  app.locals.auth = {
    access: env.ACCESS_TOKEN_SECRET,
    refresh: env.REFRESH_TOKEN_SECRET,
    production,
  };
  const origins = (
    env.CLIENT_URL ||
    (production ? 'https://kanban-project-rho-three.vercel.app' : 'http://localhost:5173')
  )
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''));
  app.set('trust proxy', Number(env.TRUST_PROXY_HOPS ?? (production ? 1 : 0)));
  app.use(helmet(), cors({ origin: origins, credentials: true }));
  app.use((req, res, next) => {
    req.id = randomUUID();
    req.db = pool;
    res.set({ 'Cache-Control': 'no-store', 'X-Request-Id': req.id });
    const origin = req.get('origin');
    if (origin && !origins.includes(origin) && !['GET', 'HEAD', 'OPTIONS'].includes(req.method))
      throw new HttpError(403, 'Unrecognized origin');
    next();
  });
  app.use(express.json({ limit: '32kb' }), cookieParser());
  const limit = (n) =>
    rateLimit({
      windowMs: 60000,
      limit: n,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Too many requests. Try again in a minute.' },
    });
  app.post(['/api/login', '/api/signup'], limit(20));
  app.post('/api/refresh-token', limit(90));
  app.use('/api', require('./routes/auth'));
  app.use('/api/projects', require('./routes/projects'));
  app.use('/api/projects/:projectId/lists', require('./routes/lists'));
  app.use('/api/lists/:listId/tasks', require('./routes/tasks'));
  app.get('/', (req, res) => res.json({ message: 'Kanban API is running' }));
  app.get('/api/health', async (req, res) => {
    try {
      await pool.query('SELECT 1 FROM kanban_migrations LIMIT 1');
      res.json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'unavailable' });
    }
  });
  app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
  app.use(handleError);
  return app;
};
