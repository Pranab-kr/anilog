# AniLog

A relaxing space to keep track of your anime and manga — with two-way AniList sync, a discovery home, and an explore hub for what's airing now and next.

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Drizzle ORM on Neon Postgres, and Inngest for background work.

## Features

- **Library tracking** — anime and manga entries with status (watching, rewatching, completed, paused, dropped, plan), progress, rating, rewatch count, and notes.
- **AniList sync** — link your AniList account and changes flow back to it in the background. Import an existing list (yours or any public one) in one go.
- **Discovery home** — rails for what you're in the middle of, airing soon, trending, this season, and next season.
- **Explore hub** — airing calendar, seasonal and yearly browsing, top charts, and search across the AniList catalog.
- **Notifications** — AniList's notification feed (new episodes, related media, data changes) in the app header.
- **Export** — download your library, or your AniList collection, as JSON, CSV, or XML.
- **10 themes** — light, dark, Catppuccin, Tokyo Night, Dracula, Nord, Kanagawa, Rosé Pine, Everforest, Gruvbox.
- **Keyboard-driven** — `⌘/Ctrl+K` to add media, `/` to search, `?` for the full shortcut list, `G`+key to navigate.

## Getting Started

### Prerequisites

- Node.js 24 (recommended for the test suite)
- [Bun](https://bun.sh) (preferred — `bun.lock` is committed) or npm
- A PostgreSQL database — [Neon](https://neon.tech) works out of the box

### Setup

```bash
git clone https://github.com/Pranab-kr/anilog.git
cd anilog
bun install
cp .env.example .env
```

Fill in `.env` (see [Environment variables](#environment-variables)). Leave optional credentials commented out until you have real values.

**Upgrading a database still on migration 0001?** Check for existing rows in `media` before migrating. Migration 0002 requires an owner for every row. If rows exist, back up the database and verify the owner of each entry. On a staging copy, export those entries, migrate with an empty media table, then restore each entry with its verified `user_id`. Check counts and ownership before repeating on the live database.

For a new database, migrate and start the dev server with

```bash
bunx drizzle-kit migrate
bun run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Background jobs

AniList sync, deletions, and imports run through [Inngest](https://www.inngest.com). For those to fire locally, run the Inngest dev server alongside `bun run dev`:

```bash
bunx inngest-cli@latest dev
```

It listens on port 8288 and discovers the app at `/api/inngest`. Local tracking works without the worker. Active imports block clearing the library, disconnecting AniList and switching linked accounts. If a job stops responding for 30 minutes, the next attempt to perform one of those actions marks the job failed and releases the lock. A pending first sync needs to finish before the entry can be deleted remotely.

Before deploying the new workers, let any queued AniList writes and deletes finish when possible. Older events lack an account identifier. The new worker skips those writes to prevent syncing to the wrong account. Save the affected entry again to retry a skipped sync. Check AniList directly for skipped deletions.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string (Neon serverless driver) |
| `BETTER_AUTH_SECRET` | yes | Session signing secret |
| `BETTER_AUTH_URL` | yes | App base URL, e.g. `http://localhost:3000` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no | Enables Google sign-in |
| `ANILIST_CLIENT_ID` / `ANILIST_CLIENT_SECRET` | no | Enables AniList account linking |
| `ANILIST_REDIRECT_URI` | no | Defaults to `${BETTER_AUTH_URL}/api/anilist/callback` |
| `INNGEST_DEV` | no | Set to `1` for local Inngest development |
| `INNGEST_EVENT_KEY` / `INNGEST_SIGNING_KEY` | prod | Inngest credentials for deployed environments |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | no | Shared cache for public AniList reads |

### AniList app registration

Register an app at [anilist.co/settings/developer](https://anilist.co/settings/developer) and set the redirect URI to `${BETTER_AUTH_URL}/api/anilist/callback`.

AniList only issues a long-lived access token — no refresh token and no profile or email — so it's a *linked account*, not a sign-in method. You still sign in with email/password or Google.

### Caching

Upstash Redis is optional and layered in front of the Next.js data cache. Both variables must be set for it to activate; with either missing, every cache call no-ops and the app falls back to Next's per-instance data cache. A Redis outage degrades to a cache miss, never an error. Only public, unauthenticated AniList reads are cached — authenticated reads, mutations, and search always go straight through.

## Scripts

```bash
bun run dev         # dev server
bun run build       # production build
bun run start       # production server
bun run lint        # eslint
bunx tsc --noEmit   # typecheck

bunx drizzle-kit generate  # generate a migration from schema changes
bunx drizzle-kit migrate   # apply migrations
bunx drizzle-kit studio    # browse the database
```

## Project layout

```
app/         App Router pages — library, /home, /explore, /settings, (auth), api routes
actions/     Server Actions — media CRUD, AniList, explore, notifications, export
components/  UI — ui/ (shadcn), auth/, explore/, home/, shell, modals, providers
lib/         anilist/, inngest/, cache/, export/, db, auth
hooks/       SWR read hooks + mobile breakpoint
schema/      Drizzle schemas (auth + media)
store/       Zustand library state
drizzle/     Generated SQL migrations
```

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript 5 |
| Database | Neon Postgres + Drizzle ORM |
| Auth | Better Auth (email/password, Google OAuth) |
| Background jobs | Inngest |
| Cache | Upstash Redis (optional) |
| UI | shadcn/ui (base-mira) + Base UI + Tailwind CSS v4 + Motion |
| Forms | React Hook Form + Zod |
| State | Zustand + SWR |
| Theming | next-themes |

## Deploying

Use Node.js 24 to run the standard `next build` / `next start`. On [Vercel](https://vercel.com/new), set the environment variables above, point Inngest at `https://<your-domain>/api/inngest`, and update the AniList redirect URI to match the deployed `BETTER_AUTH_URL`.
