# Running Daymark with persistent data

## Local setup

Install both dependency sets as in the [README](../README.md). Create an empty PostgreSQL database on a maintained version (tests use 17). Use a dedicated role with schema privileges. Copy [.env.example](../.env.example) to `.env` in the root. Fill in the connection URI. Generate each signing secret independently with `openssl rand -hex 32`. Keep them out of Git, logs and frontend settings.

| Variable | Purpose |
| --- | --- |
| DATABASE_URL | PostgreSQL connection string. Production enforces TLS with certificate verification. |
| ACCESS_TOKEN_SECRET | Signs access tokens. |
| REFRESH_TOKEN_SECRET | Keys the digest stored for each rotating session. Use a different secret. |
| CLIENT_URL | Comma-separated list of exact frontend origins. Use `http://localhost:5173` locally. |
| NODE_ENV | Set to `production` when hosted. Render is detected automatically. |
| PORT | Defaults to 5000. Honor the hosting provider's value. |
| TRUST_PROXY_HOPS | Defaults to 0 locally and 1 in production. Verify the forwarding chain before adjusting rate limit identity. |

Run `npm run migrate` and `npm start` at the root, then `npm run dev --prefix frontend` in a second terminal. Set `API_PROXY_TARGET` in `frontend/.env.local` if the local API uses another port. No database credentials belong in the frontend.

## Hosted setup and upgrades

1. **PostgreSQL** · Create a snapshot or recovery branch before upgrading an existing database. Test on a copy first. Use a quiet period because position repair takes table locks. [Startup](../index.js) runs [migrations](../db/migrate.js) before listening. A transaction-scoped advisory lock serializes startup across processes. Empty databases receive [the base schema](../db.sql). Existing projects receive pending numbered SQL files. Keep applied files immutable.
2. **Render** · Root directory is the repository root. Use Node 24, build with `npm ci --omit=dev`, start with `npm start`, configure the server variables above and set the health path to `/api/health`. Use a database URI from the provider. Production connections require a trusted certificate.
3. **Vercel** · Root directory is `frontend`. Install with `npm ci`, build with `npm run build` and serve `dist`. Keep system environment variables enabled for preview detection. [Vercel rewrites](../frontend/vercel.json) proxy `/api` before the SPA fallback. Change the upstream for a fork and update CLIENT_URL accordingly. Preview builds hide account controls. Use a separate staging API and database for authenticated preview testing.
4. **Sessions** · Users of the previous release should sign in again. Refresh cookies are now issued on the frontend host and rotated on use. The guest workspace uses no shared credentials. Treat the previously documented demo login as public if it still exists. Retire it through the database owner after confirming what data should be retained.

## Smoke checks

```bash
curl -fsS https://kanbanproject-ycti.onrender.com/api/health
curl -fsS https://kanban-project-rho-three.vercel.app/api/health
```

Both should return JSON with `status` equal to `ready`. Refresh a board deep link and check both themes. On staging, create a disposable account, add a project, move a task, reload and sign out. A protected request without a session should return 401. If only the proxy fails, check the frontend root and rewrites. If the backend fails, inspect Render startup logs and database connectivity. Match request IDs with sanitized server error logs.

## Recovery and limits

A failed migration rolls back. For a failure after commit, pause writes, preserve a snapshot, then deploy a compatible fix. Older ordering code may violate the new uniqueness constraints. Test any rollback with the corresponding database version in isolation and reconcile later writes before restoring. Never rerun the base schema over an existing installation.

Before handling client data, establish restore drills, alerting, account recovery and retention policies. The per-process rate limiter needs shared storage when scaling across instances. A cold API may exceed a hosting proxy's timeout even when the browser is still waiting.
