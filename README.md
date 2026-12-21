# Kanban-style  Project Management Tool

A Kanban-style project management tool. Users create projects, add task lists (like "To Do", "In Progress" and "Done"), and move tasks between lists with drag-and-drop.

**Live demo:**https://kanban-project-rho-three.vercel.app/
**API:** https://kanbanproject-ycti.onrender.com

> **Note:** The backend runs on a free hosting tier, so the first load can take up to a minute while the server wakes up. After that it's fast.

Demo account:
- Email: `demo@example.com` / Password: `password123`
- Or sign up with your own account.

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React + Vite |
| Backend | Node.js + Express |
| Database | PostgreSQL |
| Deployment | Vercel (frontend) + Render (backend) + Neon (PostgreSQL) |

## Architecture

```
┌──────────────┐       HTTPS        ┌──────────────────┐       ┌────────────┐
│  React SPA   │ ─────────────────▶ │   Express API    │ ────▶ │ PostgreSQL │
│   (Vercel)   │ ◀───────────────── │    (Render)      │ ◀──── │   (Neon)   │
└──────────────┘        JSON        └──────────────────┘       └────────────┘
```

The frontend and backend are separate deployments. The frontend is a static bundle. The backend is a Node process connected to a managed PostgreSQL database.

## What it does

- **Projects:** create and manage multiple projects, each with its own board.
- **Lists:** add task lists to a project (e.g. To Do, In Progress, Done).
- **Tasks:** create, edit and delete tasks inside any list.
- **Drag-and-drop:** move tasks between lists, and the new position is saved to the database.
- **Accounts:** sign up and log in, and each user sees only their own projects.

## Database

The schema lives in `db.sql`. Run it once against an empty PostgreSQL database to create all the tables.

## Known limitations (future work)

- No real-time sync: changes made in another tab or by another user appear after a refresh.
- No task assignees, due dates or comments.
- No team sharing of projects.

## Local development

Requires Node 20+ and PostgreSQL.

```bash
# Database
createdb kanban
psql kanban -f db.sql

# Terminal 1 — backend
cd server
npm install
cp .env.example .env     # fill in DATABASE_URL and the other variables
npm run dev

# Terminal 2 — frontend
cd client
npm install
npm run dev
```