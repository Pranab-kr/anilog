# AGENTS.md - Project Context

## Project Overview
**anilog** - Next.js 16 (App Router) anime/manga tracking app with TypeScript, React 19, Tailwind CSS v4, AniList two-way sync, and Inngest background jobs.

## Tech Stack
- **Framework**: Next.js 16.1.1 (App Router), React 19.2.3, TypeScript 5
- **Database**: PostgreSQL (Neon serverless) via Drizzle ORM
- **Auth**: Better Auth v1 (email/password + Google OAuth)
- **Background Jobs**: Inngest (AniList sync, deletions and imports. Server actions create local media synchronously)
- **Cache**: Upstash Redis (optional) layered in front of the Next.js data cache
- **UI**: Shadcn UI (base-mira style) + Base UI + Tailwind CSS v4 + Motion (Framer Motion)
- **Forms**: React Hook Form + Zod
- **State**: Zustand + SWR
- **Theming**: next-themes with 10 themes (light, dark, catppuccin, tokyo-night, dracula, nord, kanagawa, rose-pine, everforest, gruvbox)

## Key Commands
```bash
# Package manager: bun (preferred, bun.lock exists) or npm
bun run dev         # dev server (next dev)
bun run build       # production build (next build)
bun run start       # production server (next start)
bun run lint        # lint (eslint)
bun run typecheck   # typecheck (tsc --noEmit)
bun run test        # unit tests (vitest run)

# Drizzle Kit
bunx drizzle-kit generate  # generate migrations
bunx drizzle-kit migrate   # run migrations
bunx drizzle-kit studio    # open Drizzle Studio

# Inngest local dev server (port 8288)
bunx inngest-cli@latest dev
```

## Environment Variables (see .env.example)
```
DATABASE_URL=postgresql://...
BETTER_AUTH_SECRET=...
BETTER_AUTH_URL=http://localhost:3000
GOOGLE_CLIENT_ID=... (optional)
GOOGLE_CLIENT_SECRET=... (optional)

# AniList Integration (optional)
ANILIST_CLIENT_ID=...
ANILIST_CLIENT_SECRET=...
ANILIST_REDIRECT_URI=... (defaults to ${BETTER_AUTH_URL}/api/anilist/callback)
ANILIST_TOKEN_ENCRYPTION_KEY=... (optional; encrypts AniList access tokens at rest, defaults to BETTER_AUTH_SECRET)

# Inngest
INNGEST_DEV=1
INNGEST_EVENT_KEY=...
INNGEST_SIGNING_KEY=...

# Upstash Redis (optional; both vars required to activate)
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

## AniList Integration
- **Purpose**: Connect a user's AniList account to sync list changes, import entries, browse the catalog, and read notifications.
- **Auth flow**: OAuth2 Authorization Code Grant with CSRF `state` cookie verification. AniList returns only a long-lived access token (no refresh token, no profile/email), so AniList is a *linked account*, not a login method. Identity is fetched via the `Viewer` GraphQL query.
- **Register an app**: https://anilist.co/settings/developer
  - Set redirect URI to `${BETTER_AUTH_URL}/api/anilist/callback`
- **Server lib**: `lib/anilist/`
  - `client.ts`: GraphQL fetcher with rate-limit retry, React `cache()` request deduplication, and the Redis/Next cache boundary.
  - `oauth.ts`: Auth URL generator (with CSRF state) and token exchange.
  - `token-crypto.ts`: AES-256-GCM encryption/decryption for stored access tokens (backwards-compatible with legacy plaintext rows).
  - `mapping.ts`: Status/type transforms between local DB and AniList (`pickTitle`, `pickTotal`, etc.).
  - `importer.ts`: Core logic for importing public lists or connected account entries.
  - `notifications.ts`: Notification feed (union query with inline fragments; `resetNotificationCount` is how unread is cleared — there is no mutation).
  - `types.ts`: Typings for AniList API responses.
- **Actions**:
  - `actions/anilist.ts`: Connection status, OAuth URL builder, token callback exchange, disconnection.
  - `actions/anilist-import.ts`: Triggers public/private imports via Inngest and queries job status.
  - `actions/anilist-search.ts`: Media search against AniList.
  - `actions/explore.ts`: AniList proxy queries for Explore and the home rails (seasonal, top, airing, upcoming, trending, movies, publishing manga, schedules, search).
  - `actions/notifications.ts`: Notification feed fetch + unread count.
  - `actions/export.ts`: Export the local library or the connected AniList collection.
- **Schema**:
  - `anilist_account`: Encrypted access tokens and AniList user details (one row per user).
  - `media`: `anilistMediaId`, `anilistListEntryId`, and sync fields (`anilistSyncStatus`, `anilistSyncError`, `anilistSyncedAt`, `anilistUpdatedAt`).
  - `anilist_import_job`: Status and logs of background imports.
- **Rate limits**: AniList allows 90 req/min normally (can degrade). The client retries with backoff on 429; bulk imports throttle between requests.

## Caching (`lib/cache/`)
- Upstash Redis sits **in front of** the Next.js `revalidate` tier — Redis is shared across instances and survives redeploys; the Next data cache is per-instance and cleared on deploy.
- **Optional by design**: the client is constructed only when both env vars are present. Without them `cacheGet` returns null and `cacheSet` no-ops, so dev/preview/CI need zero Redis config.
- Never fails a request: a Redis outage degrades to a cache miss, never a 500.
- Only **public, unauthenticated** reads are cached. Authenticated reads, mutations, and search bypass Redis (`cacheable = revalidate !== undefined && !accessToken` in `lib/anilist/client.ts`).
- TTL tiers in `actions/explore.ts`: `CATALOG_TTL` (catalog lists), `SCHEDULE_TTL` (airing schedules), `SEARCH_TTL` (search).

## Background Jobs (Inngest)
- **Endpoint**: `/api/inngest` (`app/api/inngest/route.ts`).
- **Client & Dispatcher**: `lib/inngest/client.ts` exports `inngest` and `sendInngestEvent`.
- **Functions** (`lib/inngest/functions.ts`):
  - `syncMediaToAniList` (`sync-media-to-anilist`): Debounced (2s) and throttled sync of created/updated entries to AniList.
  - `deleteMediaFromAniList` (`delete-media-from-anilist`): Throttled deletion of entries on AniList.
  - `runAniListImport` (`run-anilist-import`): Async processing of public or connected list imports.

## Project Structure
```
app/                    # Next.js App Router pages
├── (auth)/             # Auth route group (login, signup)
├── api/
│   ├── anilist/        # OAuth callback handler
│   ├── auth/           # Better Auth [...all] handler
│   └── inngest/        # Inngest integration endpoint
├── explore/            # Explore hub (seasonal, upcoming, charts, search)
├── home/               # Discovery home (rails: continue, airing, trending, seasonal)
├── settings/           # AniList connection, import, export, danger zone, account
├── globals.css         # Tailwind v4 styling + all theme CSS variable blocks
├── layout.tsx          # Root layout (theme/motion/SWR providers, Toaster)
└── page.tsx            # Authenticated library page (SSR-prefetched) or landing page
actions/                # Server Actions ("use server")
├── media.ts            # Library CRUD, paging, progress, airing info, statuses
├── anilist*.ts         # Connection, import, search
├── explore.ts          # AniList catalog proxies
├── notifications.ts    # AniList notification feed
└── export.ts           # Library export (json/csv/xml)
components/
├── ui/                 # Shadcn UI (base-mira style)
├── auth/               # Auth shell + login/signup forms
├── explore/            # Calendar, browsers, search, grids, sort drawer, year strip
├── home/               # Continue rail, media rail, rail definitions
├── app-shell.tsx       # Centered max-w-[80rem] column wrapping whole routes
├── app-header.tsx      # Sticky header (nav, notifications, user)
├── page-frame.tsx      # Inner padding + CSS page-enter fade
├── mobile-nav.tsx      # Fixed bottom nav bar (mobile)
├── media-*.tsx         # Card, list, tabs
├── *-modal.tsx         # Add (code-split via LazyAddMediaModal), edit, rate-completion
├── *-provider.tsx      # Theme, motion, SWR providers
└── skeletons.tsx       # Loading skeletons (incl. MediaRailSkeleton)
lib/
├── anilist/            # AniList client modules
├── inngest/            # Inngest client + functions
├── cache/              # Upstash Redis boundary (optional)
├── export/             # Export serializers (json/csv/xml)
├── db.ts               # Drizzle client (Neon)
├── auth.ts             # Better Auth server config
├── auth-client.ts      # Better Auth client config
└── utils.ts            # cn class merger
hooks/                  # use-anilist, use-anilist-notifications,
                        # use-media-airing-info, use-user-media-statuses, use-mobile
schema/                 # Drizzle schemas
├── index.ts            # Schema exports
├── auth-schema.ts      # user, session, account, verification
└── media-schema.ts     # media, anilist_account, anilist_import_job + enums
store/media-store.ts    # Zustand library state (paging, filter, sort, mutations)
validation/auth/        # Zod login & signup schemas
drizzle/                # Generated SQL migrations (0000–0009)
components.json         # Shadcn UI configuration
```

## Path Aliases
- `@/*` → project root
- `@/components` → components
- `@/lib` → lib
- `@/hooks` → hooks
- `@/components/ui` → UI components

## Key Conventions
- **App Router** with route groups: `(auth)` for auth pages
- **RSC** enabled (RSC: true in components.json)
- **Server Actions** live in `/actions` (not colocated), each guarded by a `getSession` check
- **Server-only modules** (`lib/cache`, `lib/anilist/notifications`) import `"server-only"`
- **CSS Variables** for theming (cssVariables: true); every theme is a class block in `app/globals.css` and must be registered in both `ThemeProvider.themes` (app/layout.tsx) and the `@custom-variant dark` selector list
- **Drizzle schemas** in `/schema` (not `/db` or `/lib/schema`)
- **Background Jobs** enqueued with `sendInngestEvent` rather than running heavy work inside Server Actions
- **Streaming**: home rails are wrapped in `Suspense` with skeleton fallbacks so slow AniList calls don't block the page
- **Reduced motion** respected via `useReducedMotion` in animated components
- **Mobile**: root `viewport` export sets `width=device-width`; pinch-zoom is deliberately left enabled

## Auth (Better Auth)
- Email/password enabled
- Google OAuth optional (requires GOOGLE_CLIENT_ID/SECRET)
- Server config: `lib/auth.ts`; client config: `lib/auth-client.ts`
- Session via cookies (default)

## Database (Drizzle + Neon)
- Schema: `/schema/index.ts` (exports all)
- Migrations: `/drizzle/` (0000–0009)
- Config: `drizzle.config.ts` (PostgreSQL, Neon HTTP driver)
- Run migrations: `bunx drizzle-kit migrate`
- Enums: `media_type` (anime, manga — `manhwa` was merged into `manga` in migration 0003), `media_status`, `sync_status`, `import_job_status`, `import_job_source`

## Export
- `lib/export/serializers.ts`: normalizes local DB rows and AniList collections into one `ExportEntry` shape, then emits `json`, `csv`, or `xml`.
- `actions/export.ts`: `exportLocalLibrary` and the AniList-sourced variant; AniList fuzzy dates are flattened to ISO strings.

## Keyboard Shortcuts
Defined in `components/keyboard-shortcuts-dialog.tsx`:
- `Ctrl/⌘+K` search and add media, `/` focus page search, `?` show shortcuts
- `G`+`H` home, `G`+`A` anime, `G`+`M` manga, `G`+`E` explore, `G`+`S` settings

## Lint/Typecheck
- `bun run lint` (ESLint with Next.js config)
- `bunx tsc --noEmit`
- ESLint config: `eslint.config.mjs` (extends Next.js core-web-vitals + TypeScript)

## Common Patterns
- **Forms**: React Hook Form + Zod resolvers (`@hookform/resolvers/zod`)
- **UI**: Shadcn components in `components/ui/`, custom in `components/`
- **State**: Zustand store in `store/media-store.ts`; SWR for read hooks in `hooks/`
- **Icons**: Lucide React
- **Date**: date-fns
- **Toasts**: Sonner
- **Rails**: Horizontal scroll rails (`components/home/rail-scroller.tsx`)

## CI/CD Notes
- GitHub Actions CI in `.github/workflows/ci.yml` (runs `typecheck`, `lint`, `test`)
- Build command: `bun run build`
- Runs on Node 20+ (Next.js 16 requirement)
- `next.config.ts` restricts remote images to HTTPS on known anime/manga CDNs (`**.anilist.co`, `cdn.myanimelist.net`, `media.kitsu.app`, `media.kitsu.io`)

## Common Tasks
- Add shadcn component: `bunx shadcn@latest add <component>`
- Add Drizzle migration: edit schema → `bunx drizzle-kit generate` → `bunx drizzle-kit migrate`
- Add auth provider: edit `lib/auth.ts` + add env vars
- Add a theme: add a class block in `app/globals.css`, then register it in `ThemeProvider.themes` and the `@custom-variant dark` list
- Add a home rail: define it in `components/home/rails.tsx` + wire a `Suspense` section in `app/home/page.tsx`
- Run Inngest dev server: `bunx inngest-cli@latest dev`
