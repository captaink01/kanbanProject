# Daymark · Kanban project boards

[Open the live board](https://kanban-project-rho-three.vercel.app/) · [Engineering walkthrough](docs/engineering.md) · [Deployment](docs/deployment.md) · [CI results](https://github.com/captaink01/kanbanProject/actions/workflows/checks.yml)

Daymark is a personal project planner built with React, Express and PostgreSQL. Try the sample website redesign or sign in to manage private projects across devices.

![Daymark showing tasks grouped by status and priority](docs/desktop-light.png)

[Desktop in dark mode](docs/desktop-dark.png) · [Phone in light mode](docs/mobile-light.png) · [Phone in dark mode](docs/mobile-dark.png)

## Try it in a minute

1. Open the demo and select **Design the landing page**. Edit its description, priority or due date.
2. Drag the card into **Done**. Watch the completion count change. On a phone, use the two arrows on the card to pick a destination and position.
3. Search the description, filter by priority, then clear the filters. Switch themes with the moon or sun and reload.
4. Open the sidebar for **Take a tour**, **All projects** or **Reset demo**.

Each browser has its own sample data. Reset replaces local demo projects. Signing in opens a separate workspace backed by PostgreSQL. The hosted API can take a minute to wake up. The demo runs independently.

## Run locally in WSL or Linux

Use Node.js 24 and npm as a regular user. If you have nvm, run `nvm install` in the repository root to select the version in [.nvmrc](.nvmrc).

```bash
git clone https://github.com/captaink01/kanbanProject.git
cd kanbanProject
npm ci
npm ci --prefix frontend
npm run sandbox
```

In a second terminal at the repository root, run `npm run dev --prefix frontend` and visit [localhost:5173](http://localhost:5173). Vite forwards requests under `/api` to port 5000. The sandbox uses temporary PostgreSQL on port 55433. Account data goes away when it stops. For a persistent database, follow the [configuration guide](docs/deployment.md).

## How it works

```mermaid
flowchart LR
  UI[React and Vite] -->|Demo| Local[Browser storage]
  UI -->|Account via /api| Proxy[Vite or Vercel]
  Proxy --> API[Express on Node.js]
  API -->|Parameterized SQL| DB[(PostgreSQL)]
```

- [Board state](frontend/src/board.js) drives instant UI updates and the local demo. [Board.jsx](frontend/src/pages/Board.jsx) reloads the saved account board after each write.
- [Board service](services/board.js) loads a project in a single query. Project locks and [database constraints](db/migrations/001_board.sql) maintain card order during simultaneous edits.
- [Session handling](controllers/authController.js) pairs short-lived access tokens with rotating HttpOnly refresh cookies. Each account owns its projects. [Input validation](middleware/input.js) runs at the API boundary.
- [Theme controls](frontend/src/components/Controls.jsx) use system preference on first visit and remember manual choices. To move a card or column by keyboard, focus its drag handle, press Space, use the arrow keys, then press Space to drop or Escape to cancel.

## Verify changes

Run from the repository root after installing both dependency sets.

```bash
npm test
npm run lint --prefix frontend
npm test --prefix frontend
npm run build --prefix frontend
(cd frontend && npx playwright install --with-deps chromium)
npm run e2e --prefix frontend
```

The API suite starts isolated PostgreSQL on port 55432. Stop the sandbox before the browser suite, which needs ports 55433, 5017 and 4173. Browser tests use the latest production build. Set `CHROMIUM_PATH` to use a local Chromium executable. [GitHub Actions](.github/workflows/checks.yml) runs the checks on pull requests and pushes to main.

## Scope

The app supports personal boards. It does not include team invitations, live co-editing, email verification or password recovery. Changes made in another tab appear on reload. Filters run in the browser over the current board. For very large projects, measure payload size and render time before adding pagination or virtualization.
