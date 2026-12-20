# Planner

A self-hosted personal planner for exam revision, gym, piano and reading. Built for one person and designed for phones first.

- Next.js (App Router, server actions), TypeScript, Tailwind CSS and shadcn/ui
- PostgreSQL with Drizzle ORM and drizzle-kit migrations
- All dates are local to **Europe/Luxembourg**
- No login code: Cloudflare Access sits in front of the app

## Features (built so far)

**Phase 1: day planner**

- A scrollable strip of dates. Tap one to open that day.
- Each day is Study, Light or Rest, and holds a list of time blocks (start, activity, minutes, done, note).
- Add, edit, delete and reorder blocks. Undo goes back one change at a time.
- **Generate** fills a date range from the day templates and rotates subjects so each gets about the same time.
  - Dec 24, 25, 26, 31 and Jan 1 default to Rest. The 2 days before the first exam default to Light.
  - You can change each day's type in the preview. Days that already have blocks are kept unless you choose to replace them.
- **Settings**: subjects (colour, exam dates), the Study/Light/Rest templates, and a JSON export of all data.

The Gym, Piano and Reading tabs are placeholders until their phases are built.

## Environment variables

| Variable        | Required | Description                                                                                 |
| --------------- | -------- | ------------------------------------------------------------------------------------------- |
| `DATABASE_URL`  | yes      | Postgres connection string, e.g. `postgres://planner:secret@db:5432/planner`                |
| `ALLOWED_EMAIL` | yes      | The only email allowed in. Compared with Cloudflare's `Cf-Access-Authenticated-User-Email`. |

When `NODE_ENV=development` (`npm run dev`), the email check is skipped. In production, a missing or different email gets `403`. `/api/health` is always open.

## Local development

Requirements: Node 22 and Docker (for Postgres).

```bash
cp .env.example .env.local     # DATABASE_URL points at the compose database
docker compose up -d db        # Postgres on localhost:5432
npm install
npm run db:migrate             # apply migrations
npm run db:seed                # subjects, Push/Pull/Legs, plan templates
npm run dev                    # http://localhost:3000
```

To run the production container locally instead: `docker compose up --build` (app on port 3000). Without a Cloudflare header every page returns 403. To test it, send the header yourself, for example `curl -H "Cf-Access-Authenticated-User-Email: you@example.com" localhost:3000`.

### Scripts

| Script                | What it does                                              |
| --------------------- | --------------------------------------------------------- |
| `npm run dev`         | Dev server                                                |
| `npm run build`       | Production build (standalone output)                      |
| `npm run db:generate` | Create a new migration in `drizzle/` after schema changes |
| `npm run db:migrate`  | Apply migrations                                          |
| `npm run db:seed`     | Seed data. Each part only runs when its table is empty.   |
| `npm run db:studio`   | Drizzle Studio                                            |

The schema lives in `src/db/schema.ts`. After changing it, run `npm run db:generate` and commit the new files in `drizzle/`.

## Docker

The `Dockerfile` is a multi-stage build on `node:22-alpine`. The final image runs as a non-root user (`nextjs`, uid 1001), listens on port **3000** and has a `HEALTHCHECK` on `/api/health`.

On every start, `docker-entrypoint.sh`:

1. applies any pending migrations,
2. seeds the database if it is empty (existing data is never touched),
3. starts the Next.js server.

## Prebuilt image (GitHub Actions)

Every push to `main` builds the image on GitHub and pushes it to `ghcr.io/las-vejas/planner` (workflow `.github/workflows/docker.yml`). Two tags are pushed: `latest`, and `sha-<full commit sha>` for pinning or rolling back. You can also start a build by hand from the Actions tab ("Docker image" → Run workflow).

Use this when the server can't spare the memory to build the image itself: point the deployment at `ghcr.io/las-vejas/planner:latest` instead of building from the repository. The package must be public, or the server needs a registry login.

## Deploying with Coolify

1. **Database.** In Coolify, add a PostgreSQL resource (New Resource → Database → PostgreSQL). Copy its internal connection URL.
2. **App.** Add a new resource from this Git repository and choose the **Dockerfile** build pack.
   - Port: `3000`
   - Environment variables: `DATABASE_URL` (the internal URL from step 1) and `ALLOWED_EMAIL` (your email).
   - Health check: path `/api/health`, port `3000`.
   - Put the app on the same network as the database. This is the default when both are in the same project and environment.
3. **Deploy.** Migrations and seeding run automatically when the container starts. Check the logs for `Migrations applied`.
4. **Cloudflare Tunnel.** In Cloudflare Zero Trust → Networks → Tunnels, add a public hostname (e.g. `planner.example.com`) that points at the app container, e.g. `http://<coolify-app-host>:3000`. Alternatively, use Coolify's proxy and point the tunnel at it.
5. **Cloudflare Access.** In Zero Trust → Access → Applications, add a self-hosted application for the same hostname. Add a policy that allows only your email. Cloudflare then adds `Cf-Access-Authenticated-User-Email` to every request, and the app checks it against `ALLOWED_EMAIL`.

The email header can only be trusted if requests reach the app **only through the tunnel**. Do not publish port 3000 on your LAN or the internet: anyone who can reach the container directly could send a fake header.

## Data export

Settings → **Export all data (JSON)** downloads every table as a single JSON file (`/api/export`).
