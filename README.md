<!-- readmd:start -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme-header-dark.svg">
  <img src="assets/readme-header-light.svg" alt="planner: A self-hostable planning app with a simple UI." width="100%">
</picture>

<p>
  <a href="https://github.com/Las-Vejas/planner/commits"><img src="https://flat.badgen.net/github/last-commit/Las-Vejas/planner?labelColor=0E2A1E&#38;color=177A48" alt="last commit"></a>
</p>
<!-- readmd:end -->

A self-hosted personal planner for exam revision, gym, piano and reading. Built for one person and designed for phones first.

- Next.js (App Router, server actions), TypeScript, Tailwind CSS and shadcn/ui
- PostgreSQL with Drizzle ORM and drizzle-kit migrations
- All dates are local to **Europe/Luxembourg**
- No login code: Orchard's access protection sits in front of the app

## Features (built so far)

**Phase 1: day planner**

- A scrollable strip of dates. Tap one to open that day.
- Each day is Study, Light or Rest, and holds a list of time blocks (start, activity, minutes, done, note).
- Add, edit, delete and reorder blocks. Undo goes back one change at a time.
- **Generate** fills a date range from the day templates and rotates subjects so each gets about the same time.
  - Dec 24, 25, 26, 31 and Jan 1 default to Rest. The 2 days before the first exam default to Light.
  - You can change each day's type in the preview. Days that already have blocks are kept unless you choose to replace them.
- **Settings**: subjects (colour, exam dates), the Study/Light/Rest templates, and a JSON export of all data.

**Phase 2: gym**

- Preset Push, Pull and Legs workouts. The Gym page suggests the next one in the rotation.
- Change a weight on the page itself; **Edit** changes exercises, sets and reps.
- **Mark done** logs the workout with those numbers and ticks off that day's gym block. **Log with changes** is for days that went differently.
- With `ANTHROPIC_API_KEY` set, **Import screenshots** reads a finished workout from Bevel screenshots with Claude. You check it before it is saved.

**Habits**

- Add any habit in Settings and choose the weekdays it is due. Today lists them with a tick and the current streak.
- A streak counts the times in a row you did it. Days it isn't due never break it, and today only counts against it once the day is over.
- Tap a habit on Today to see the best streak and correct the last 7 days.
- A habit can be linked to an activity, such as piano. Finishing one of those blocks ticks it, and Rest days don't break its streak.

**Study and Recall**

- Today shows the next exam from Study and the cards due in Recall, when they are connected (see the variables below).
- **Start timer** on a study block starts Study's timer on the subject with the same name, and opens it. Study keeps the time. If Study can't be reached or has no such subject, Planner's own timer starts instead.
- Planner asks both apps after the page is up, so it works the same when one of them is down.

**Reading**

- Books you're reading stand on a shelf with their covers. Tap one to update your page or mark it finished.
- Finished books stand spine out below, and longer books are thicker.
- **Add book** looks a book up on [Open Library](https://openlibrary.org) for its author, page count and cover. What you type is sent there. You can also fill in a book by hand, and it gets a drawn cover.

**Drinks**

- Today has a button for Monster and one for Red Bull. One tap logs a can at the current time, and the message after it can undo that.
- The Drinks page counts the year: cans a month, how many of each, and the average a week. Tap a can in the list to correct or delete it.

The Piano tab is a placeholder until its phase is built.

## Environment variables

| Variable        | Required | Description                                                                                 |
| --------------- | -------- | ------------------------------------------------------------------------------------------- |
| `DATABASE_URL`  | yes      | Postgres connection string, e.g. `postgres://planner:secret@db:5432/planner`                |
| `ANTHROPIC_API_KEY` | no | Claude API key, only for importing workout screenshots. The screenshots are sent to Anthropic. Set it as a **secret**. |
| `STUDY_URL`, `STUDY_TOKEN` | no | Address of Study, and a token from its Settings, Connections with the scopes Read and Write. Set the token as a **secret**. |
| `RECALL_URL`, `RECALL_TOKEN` | no | Address of Recall, and an API token from its account settings. Set the token as a **secret**. |

The app has no login of its own. Access is controlled in front of it (Orchard's access protection, see below).

## Local development

Requirements: Node 22 and Docker (for Postgres).

`@las-vejas/field` is a private package. Save a GitHub classic token with only `read:packages` in `~/.npmrc` first:

```
//npm.pkg.github.com/:_authToken=<token>
```

```bash
cp .env.example .env.local     # DATABASE_URL points at the compose database
docker compose up -d db        # Postgres on localhost:5432
npm install
npm run db:migrate             # apply migrations
npm run db:seed                # subjects, Push/Pull/Legs, plan templates
npm run dev                    # http://localhost:3000
```

To run the production container locally instead: `docker compose up --build` (app on port 3000). It reads the same token from the variable `NODE_AUTH_TOKEN`.

### Scripts

| Script                | What it does                                              |
| --------------------- | --------------------------------------------------------- |
| `npm run dev`         | Dev server                                                |
| `npm run build`       | Production build (standalone output)                      |
| `npm run db:generate` | Create a new migration in `drizzle/` after schema changes |
| `npm run db:migrate`  | Apply migrations                                          |
| `npm run db:seed`     | Seed data. Each part only runs when its table is empty.   |
| `npm run db:studio`   | Drizzle Studio                                            |
| `npm test`            | Quick tests of the logic, no database needed              |
| `npm run test:e2e`    | Builds the app and tests it in a browser                  |

The schema lives in `src/db/schema.ts`. After changing it, run `npm run db:generate` and commit the new files in `drizzle/`.

### Tests

The quick tests also run while the Docker image is built, so a version that fails them never goes live. The browser tests start their own throwaway database, so they can't touch real data. They need a browser once: `npx playwright install chromium`. GitHub runs both on every push to `main`.

## Docker

The `Dockerfile` is a multi-stage build on `node:22-alpine`. The final image runs as a non-root user (`nextjs`, uid 1001), listens on port **3000** and has a `HEALTHCHECK` on `/api/health`.

On every start, `docker-entrypoint.sh`:

1. applies any pending migrations,
2. seeds the database if it is empty (existing data is never touched),
3. starts the Next.js server.

## Prebuilt image (GitHub Actions)

Every push to `main` builds the image on GitHub and pushes it to `ghcr.io/las-vejas/planner` (workflow `.github/workflows/docker.yml`). Two tags are pushed: `latest`, and `sha-<full commit sha>` for pinning or rolling back. You can also start a build by hand from the Actions tab ("Docker image" → Run workflow).

Use this when the server can't spare the memory to build the image itself: point the deployment at `ghcr.io/las-vejas/planner:latest` instead of building from the repository. The package must be public, or the server needs a registry login.

## Deploying on Orchard

1. **Database.** In the Orchard project, create a Postgres database.
2. **App.** Create a deployment from the image `ghcr.io/las-vejas/planner:latest` (built by GitHub Actions, see above), port `3000`.
   - Environment variables: `DATABASE_URL`, set as a **secret**, with the database's in-cluster connection string. Do not set `NODE_ENV`; the image already runs in production mode.
   - Health check: path `/api/health`, port `3000`.
3. **Access.** Set the domain's access protection to Orchard login. The app has no login of its own, so the domain must never be left unprotected.
4. **Deploy.** Migrations and seeding run automatically when the container starts. Check the logs for `Migrations applied`.

After a push to `main`, wait for the "Docker image" workflow, then restart the deployment so it pulls the new `latest` image.

A deployment connected to this repository instead builds and deploys every push to `main` by itself. It also needs the variable `NODE_AUTH_TOKEN`, set as a **secret**: a GitHub classic token with only `read:packages`, so the build can install `@las-vejas/field`.

## Data export

Settings → **Export all data (JSON)** downloads every table as a single JSON file (`/api/export`).
