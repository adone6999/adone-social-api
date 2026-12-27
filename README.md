# adone-social-api

A standalone Go + Postgres + React service for **AdOne Social** — the
private, sign-in-only marketplace directory that connects three audiences:

| Role | What they do |
|---|---|
| **Advertiser** | Sign in with email OTP, discover static billboards and creators, compare options side by side |
| **Space owner** | List static OOH billboards (category, exact map location, size, price, availability, B2 photos) |
| **Influencer / creator** | Build a creator profile and connect Instagram + YouTube to show verified metrics |

Only the marketing home page (`/`), login and signup are public. Every catalog,
billboard, influencer, profile, map and stats endpoint requires a signed-in
session; direct links to data pages redirect to `/login`.

It is deliberately **separate** from the existing AdOne backends
(`adone-fielders-api`, `adone-center-api`, `adone-hub-api`) and the existing
apps. It shares no tables with them: every table lives under the `social_*`
prefix, created by an embedded migration on boot.

- **Backend:** Go 1.23, Gin, pgx/v5, port `8104`
- **Database:** Supabase Postgres (or any Postgres 14+) — schema `social_*`
- **Frontend:** React 18 + Vite 6 + TypeScript + Tailwind CSS 4; shipped in the
  binary at `/` and as a static build on GitHub Pages (`social.adoneads.in`)
- **Media:** Backblaze B2 private bucket, short-lived signed URLs only
- **Maps/geocoding:** Leaflet + OpenStreetMap tiles (build-time
  `VITE_MAP_TILE_URL`) and an authenticated backend Nominatim proxy
- **Deploy:** one container on Render (`Dockerfile`), health check `GET /health`

---

## What it does

### Accounts and authentication

- One role per account: `advertiser`, `owner`, `influencer`, `admin`.
- **Owners and influencers** sign up and log in with a **username + password**.
  Email and phone are optional profile details for these roles.
- **Advertisers** sign up and log in with **email OTP only** (6-digit codes, 10
  minute expiry, hashed with HMAC using `OTP_PEPPER`). Password auth is refused
  for advertiser accounts.
- **Admin** has no public signup and no email login. One admin account is
  bootstrapped from `ADMIN_USERNAME` + `ADMIN_PASSWORD` on boot when no admin
  exists, and signs in with username + password. The admin dashboard (`/admin`)
  manages all users (edit identity/role/status/password, suspend, cascade
  delete), profiles and billboards, and shows all connected social accounts and
  metric snapshots. Self-delete and removing/suspending the last active admin
  are blocked server-side.
- Passwords use bcrypt (8–72 characters). Owner, influencer and admin login
  uses username (or email) + password.
- JWT access tokens (1 hour, claims `uid`, `uuid`, `role`, `email`) + rotating
  opaque refresh tokens stored hashed in `social_sessions` (30 days). Refresh
  tokens are single-use.
- In development without a mail provider the OTP is returned as `dev_code` so
  local testing works; `APP_ENV=production` forces this off and requires SMTP or
  Resend for advertiser email login.

### Static billboards (owners)

- Full CRUD from the owner dashboard.
- Fields: title, category, description, address/locality, exact latitude/longitude
  picked on an OpenStreetMap map (click, drag marker, or address search visible
  to signed-in advertisers), city, state, pincode, width/height in feet,
  illuminated flag, availability (`available` / `booked` / `coming_soon`),
  available-from date, price (`none` / `fixed` / `range` with unit), up to 8
  uploaded photos, active flag.
- Photos upload to private B2 storage (JPEG/PNG/WebP, max 8 MB); the API returns
  fresh 15-minute signed URLs, never public URLs.
- Signed-in discovery filters: search text, category, city, state, availability,
  price type, min/max price, sort (`newest`, `oldest`, `price_asc`,
  `price_desc`) with pagination.

### Creators and social verification

- Signed-in creator directory filtered by search, category, city, state, language,
  platform connected, min/max followers; sorted by audience (`default`),
  newest, name or lowest rate.
- Profile page `/profile/:uuid` shows profile details, connected platforms,
  media and analytics overview and rate range.
- Only `influencer` accounts can connect social platforms.
- Before any OAuth redirect, the influencer must explicitly consent in the UI.
  The backend records the consent (policy version, IP, user agent) and returns
  `403 consent_required` from the connect endpoint until it exists. See
  [docs/OAUTH_APP_REVIEW.md](docs/OAUTH_APP_REVIEW.md).

**Instagram — Meta "Instagram API with Unified Login"**

- Owner (logged-in influencer) hits `GET /api/v1/social/connect/instagram`,
  which creates a single-use hashed state and returns the Meta consent URL.
- Uses `META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID` and redirect URI
  `${PUBLIC_BASE_URL}/api/v1/social/instagram/callback`.
- Exchanges the code, reads the assigned professional Instagram account,
  profile fields (`followers_count`, `follows_count`, `media_count`, bio,
  website, profile picture), recent media and account insights.
- Missing fields stay `null` — never `0`.

**YouTube — Google OAuth 2.0**

- Scopes: `youtube.readonly`, `yt-analytics.readonly`, `openid profile email`.
- Redirect URI `${PUBLIC_BASE_URL}/api/v1/social/youtube/callback`.
- Reads the channel profile, recent uploads with public statistics, and a
  YouTube Analytics report (views, watch time, subscribers gained/lost) for the
  last 28 days.
- If a channel hides its subscriber count, the value is stored as `NULL` and
  the UI shows "Hidden" instead of zero.
- Refreshes expired Google access tokens automatically using the stored
  encrypted refresh token.

**Token safety**

- OAuth access/refresh tokens are encrypted at rest with AES-256-GCM
  (`TOKEN_ENC_KEY`), are **never** returned by any API response, and OAuth
  callback query strings are never logged.
- Disconnecting deletes the stored tokens and best-effort revokes Google tokens;
  the public profile stops showing that platform.

### Privacy and session security

- The home page, login and signup are public; every data API returns `401`
  without a session and the SPA redirects other pages to `/login`.
- APIs never return email addresses or phone numbers to other users.
- Account status and role are re-read from Postgres on every authenticated
  request, so suspension or deletion takes effect immediately.
- Advertisers, owners and creators do not contact each other directly on the
  platform.
- Profiles have an `is_listed` switch; owners and creators can stay hidden from
  the directory while still using the dashboard.
- Media lives in a private B2 bucket and is only served through short-lived
  signed URLs (15 minutes) to signed-in users.

---

## Run locally

Requirements: Go 1.23+, Node 20+ (22 recommended), a Postgres 14+ database.

```sh
# from the repository root
cp .env.example .env
# edit .env: set DATABASE_URL, JWT_SECRET, TOKEN_ENC_KEY
#   JWT_SECRET:    openssl rand -hex 32
#   TOKEN_ENC_KEY: openssl rand -base64 32

go run ./cmd/server
# API + built SPA: http://localhost:8104
```

To develop the frontend with hot reload:

```sh
# terminal 1
go run ./cmd/server          # :8104

# terminal 2
cd web
npm install
npm run dev                  # :5173, proxies /api and /health to :8104
```

Build the SPA so the Go server serves it:

```sh
cd web && npm install && npm run build   # writes web/dist
```

Useful checks:

```sh
go build ./...
go vet ./...
go test ./...
cd web && npm run lint && npm run build
```

> Local Postgres example: `postgres://adone:adone@localhost:5432/adone_social?sslmode=disable`.
> For Supabase use the **Session pooler** connection string with
> `sslmode=require`. The service uses pgx simple protocol for pooler
> compatibility.

---

## Supabase setup

1. Create a Supabase project (free tier is fine).
2. Project Settings → Database → Connection string → **Session pooler** (or
   Transaction pooler) and copy the URI. Add `?sslmode=require` if not present.
3. Put it in `DATABASE_URL` (Render env var in production).
4. Start the service. With `AUTO_MIGRATE=true` (default) it applies the
   embedded `internal/database/sql/*.sql` migrations in order (currently
   `0001_init.sql` and `0002_username_admin.sql`) inside transactions guarded
   by a Postgres advisory lock, and records each filename in
   `social_schema_migrations`.
5. Verify the tables exist: `social_users`, `social_profiles`,
   `social_sessions`, `social_otp_codes`, `social_billboards`,
   `social_connected_accounts`, `social_metric_snapshots`,
   `social_oauth_states`, and the migration ledger `social_schema_migrations`.
   `0002_username_admin.sql` makes `email` nullable, adds unique
   case-insensitive `username`, and allows the `admin` role.

Nothing outside the `social_*` tables is read or written. If you use a
dedicated Supabase project for this service, the schema is still namespaced for
clarity.

### Schema overview

| Table | Purpose |
|---|---|
| `social_users` | Account identity: nullable email, unique username, phone, role (`advertiser`/`owner`/`influencer`/`admin`), bcrypt password hash, status |
| `social_profiles` | Public profile fields per role: display/company name, bio, location, website, categories, languages, collaboration types, rates, `is_listed` |
| `social_sessions` | Hashed refresh tokens, rotating, revocable |
| `social_otp_codes` | Hashed one-time codes with pending signup payload |
| `social_billboards` | Owner static billboard listings |
| `social_connected_accounts` | One row per user+platform; encrypted tokens, profile/analytics/media snapshots in JSONB, followers/media_count columns, sync status |
| `social_metric_snapshots` | Append-only history of follower/media counts per sync |
| `social_oauth_states` | Single-use hashed OAuth state rows |

---

## Email (OTP) setup

In production at least one provider is required, otherwise the service refuses
to boot:

- **Resend (recommended on Render):** set `RESEND_API_KEY` and
  `SMTP_FROM_EMAIL` (from a domain verified in Resend).
- **SMTP:** set `SMTP_HOST`, `SMTP_PORT` (587), `SMTP_USER`, `SMTP_PASSWORD`,
  `SMTP_USE_TLS=true`, `SMTP_FROM_EMAIL`. Any provider works (Brevo, SendGrid,
  Mailgun, Gmail app password for testing).

---

## OAuth console setup

Both providers redirect back to this service's callback, which finishes the
exchange and then redirects the browser to `${APP_BASE_URL}/dashboard?tab=social&social=connected...`
(`APP_BASE_URL` defaults to `PUBLIC_BASE_URL`).

### Instagram (Meta)

1. Create/choose an app at <https://developers.facebook.com/apps/>.
2. Add the **Instagram** product and set up **API setup with Instagram login**
   (Business login configuration).
3. Request read-only permissions:
   - `instagram_business_basic`
   - `instagram_business_manage_insights`
4. Add redirect URI **exactly**:
   ```
   https://social-api.adoneads.in/api/v1/social/instagram/callback
   ```
5. Copy the App ID, App Secret and the business login **Configuration ID**
   into `META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID`.

Notes:
- The user signing in needs an **Instagram professional/creator account**
  linked to a Facebook Page they manage, and must share that account in the
  consent dialog.
- Meta requires an app review and a screencast before these permissions work
  for the general public. Until approved, only app testers/developers can
  connect. Use the legal pages at `https://adoneads.in/privacy-policy`,
  `https://adoneads.in/terms-of-service`, `https://adoneads.in/data-deletion`
  and `https://adoneads.in/legal` in the review form.

### YouTube (Google)

1. In <https://console.cloud.google.com/> create/select a project.
2. Enable **YouTube Data API v3** and **YouTube Analytics API**.
3. OAuth consent screen: external, add your domain, publish to production.
4. Scopes:
   - `https://www.googleapis.com/auth/youtube.readonly`
   - `https://www.googleapis.com/auth/yt-analytics.readonly`
   - `openid`, `profile`, `email`
5. Create an OAuth 2.0 Client ID (Web application) and add redirect URI
   **exactly**:
   ```
   https://social-api.adoneads.in/api/v1/social/youtube/callback
   ```
6. Set `YOUTUBE_CLIENT_ID` and `YOUTUBE_CLIENT_SECRET`.

Google requires app verification for these restricted scopes before general
availability; testers listed on the consent screen can connect immediately.

---

## Deploy: GitHub Pages frontend + Render API + Supabase DB

This repository root is the service (backend + `web/` frontend). The split
deployment for production is:

| Piece | Where it runs | URL example |
|---|---|---|
| React web app | GitHub Pages (static) | `https://social.adoneads.in` |
| Go API | Render (Docker) | `https://social-api.adoneads.in` |
| Postgres | Supabase | connection string in `DATABASE_URL` |

The Docker image can still serve the SPA from the backend (local/dev or a
single-service deploy), but for GitHub Pages the SPA is built as a static site
and calls the API cross-origin.

### 1. Build the static web app for GitHub Pages

The Vite build is configurable with two build-time variables:

```sh
cd web
npm ci
VITE_API_BASE_URL=https://social-api.adoneads.in \
VITE_BASE_PATH=/ \
npm run build
```

- `VITE_API_BASE_URL` — the Render API origin, no trailing slash. Leave empty
  when the backend serves the SPA same-origin.
- `VITE_BASE_PATH` — `/` for a custom domain / user site, or `/<repo-name>/`
  for a GitHub Pages project site such as
  `https://<user>.github.io/<repo-name>/`. It must match the URL path the site
  is served from, and it controls asset paths, router basename and the
  `404.html` SPA fallback.
- The build writes `web/dist/`, including `404.html` (copy of `index.html`) so
  deep links like `/discover` and `/profile/:uuid` work on refresh.
- A copy of `web/.env.example` documents the same variables for
  `.env.production`.

Publish `web/dist/` to a **public** GitHub repo (GitHub Pages on a private repo
needs a paid GitHub plan):

- Repo `Settings → Pages → Deploy from a branch` (e.g. `main` / root, or
  `gh-pages` branch), or use a GitHub Actions Pages workflow.
- For a custom subdomain, add a `CNAME` file containing the hostname (e.g.
  `social.adoneads.in`) and create a DNS `CNAME` record pointing `social` to
  `<user>.github.io` (for an apex/root domain use the GitHub Pages A records
  instead).
- Do not upload `node_modules/`, source, or `.env` files — only the built
  `dist/` contents.

### 2. Deploy the API to Render

The `Dockerfile` is multi-stage: Node builds the SPA, Go compiles a static
binary, and the distroless image listens on `$PORT`. The API does not need the
SPA at all when GitHub Pages hosts it.

1. Render → **New → Web Service** → connect the GitHub repo.
2. Settings:
   - **Root directory:** `.` (this repository root is the service; if used
     from the Ads_v3 monorepo, use `backends/adone-social-api`)
   - **Runtime:** Docker
   - **Dockerfile path:** `./Dockerfile`
   - **Health check path:** `/health`
3. Add environment variables (see `.env.example`). Minimum for production:
   ```sh
   APP_ENV=production
   PUBLIC_BASE_URL=https://social-api.adoneads.in
   APP_BASE_URL=https://social.adoneads.in
   CORS_ALLOWED_ORIGINS=https://social.adoneads.in
   DATABASE_URL=postgresql://...          # Supabase Session/Transaction pooler, sslmode=require
   JWT_SECRET=<openssl rand -hex 32>
   OTP_PEPPER=<openssl rand -hex 32>
   TOKEN_ENC_KEY=<openssl rand -base64 32>
   ADMIN_USERNAME=admin                   # set both to bootstrap the admin account
   ADMIN_PASSWORD=<strong-password>
   RESEND_API_KEY=...                     # and SMTP_FROM_EMAIL; or use SMTP_* instead
   SMTP_FROM_EMAIL=noreply@adoneads.in
   META_APP_ID=...
   META_APP_SECRET=...
   META_CONFIG_ID=...
   YOUTUBE_CLIENT_ID=...
   YOUTUBE_CLIENT_SECRET=...
   ```
   `ADMIN_USERNAME`/`ADMIN_PASSWORD` are paired: setting one without the other
   fails config validation. The admin is created once (username `admin` is
   reserved); later env changes do not overwrite its password. Change it via
   the account password endpoint if needed. Leave both unset to skip bootstrap.
   `CORS_ALLOWED_ORIGINS` must be the exact browser origin of the GitHub Pages
   site (scheme + host, no trailing slash, no path), otherwise the browser
   blocks API calls. `APP_BASE_URL` is where OAuth callbacks redirect the
   browser after connecting/disconnecting; it is the frontend origin.
4. Deploy. Render terminates HTTPS and forwards to the container on `$PORT`.
5. Add a custom domain `social-api.adoneads.in` in Render → Settings → Custom
   Domains, then create the DNS record Render shows (CNAME to the
   `<service>.onrender.com` hostname). Verify:
   ```sh
   curl -fsS https://social-api.adoneads.in/health
   ```

`render.yaml` in this folder mirrors these settings for Blueprint use (Render
expects the blueprint file at the repo root; copy it there or follow the manual
steps above).

### Post-deploy checks

```sh
curl -fsS https://social-api.adoneads.in/health
# {"ok":true,"db":true,"env":"production","instagram":true,"youtube":true}
```

Open the site, sign up with a real email address (OTP arrives by email), add a
billboard as an owner, or connect Instagram/YouTube as an influencer.

---

## API reference

All responses use the standard AdOne envelope:

```json
{ "success": true, "message": "...", "data": {}, "meta": {} }
{ "success": false, "message": "...", "errors": { "field": "message" } }
```

Authenticated routes use `Authorization: Bearer <access_token>`.

### Authenticated (session required)

`GET /health` and the auth endpoints below are the only unauthenticated HTTP
surfaces (plus the OAuth callback redirect). All data endpoints live in the
authenticated group and return `401` without a valid bearer token.

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Liveness + DB ping + which OAuth providers and B2 are configured |
| `GET` | `/api/v1/catalog` | Roles, categories, collaboration types, languages, availability, price types, Indian states |
| `GET` | `/api/v1/stats` | Counts of active billboards and listed influencers |
| `GET` | `/api/v1/billboards` | Paginated billboard search/filter |
| `GET` | `/api/v1/billboards/:uuid` | Billboard detail with exact map location, address, coordinates and owner summary |
| `GET` | `/api/v1/influencers` | Paginated influencer search/filter |
| `GET` | `/api/v1/profiles/:uuid` | Profile (owner: billboards; influencer: socials + analytics) |
| `GET` | `/api/v1/geo/search` | OpenStreetMap address search (authenticated backend proxy) |
| `GET` | `/api/v1/geo/reverse` | Reverse geocode lat/lon (authenticated backend proxy) |
| `POST` | `/api/v1/social/:platform/consent` | Record explicit OAuth consent (influencer only) |
| `GET` | `/api/v1/social/:platform/callback` | OAuth callback (public redirect, state-bound) |

### Auth

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/v1/auth/signup/password` | Username + password signup (owner/influencer only) |
| `POST` | `/api/v1/auth/signup/request-otp` | Start advertiser email signup; validates and emails a 6-digit code |
| `POST` | `/api/v1/auth/signup/verify` | Verify code, create account, return tokens |
| `POST` | `/api/v1/auth/login/request-otp` | Email a login code (advertisers) |
| `POST` | `/api/v1/auth/login/verify` | Verify code, return tokens |
| `POST` | `/api/v1/auth/login/password` | Username/email + password sign in |
| `POST` | `/api/v1/auth/refresh` | Rotate refresh token, return new token pair |
| `POST` | `/api/v1/auth/logout` | Revoke a refresh token |
| `PATCH` | `/api/v1/auth/change-password` | Set/change password (authenticated) |
| `GET` | `/api/v1/auth/me` | Current user |

### Authenticated

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/v1/profile/me` | User + profile |
| `PATCH` | `/api/v1/profile/me` | Partial profile update |
| `POST` | `/api/v1/profile/me/avatar` | Upload avatar image to private B2 (multipart `file`, max 8 MB) |
| `GET` | `/api/v1/me/billboards` | Owner's listings (including hidden) |
| `POST` | `/api/v1/me/billboards` | Create listing (owner only) |
| `POST` | `/api/v1/me/billboards/photos` | Upload billboard photo to private B2 (owner only) |
| `GET` | `/api/v1/me/billboards/:uuid` | Owner's listing detail |
| `PUT` | `/api/v1/me/billboards/:uuid` | Update listing (owner only) |
| `DELETE` | `/api/v1/me/billboards/:uuid` | Delete listing (owner only) |
| `GET` | `/api/v1/social/status` | Configured providers, consent state + connected accounts (no tokens) |
| `GET` | `/api/v1/social/connect/:platform` | Create single-use state, return provider URL (influencer + recorded consent) |
| `POST` | `/api/v1/social/:platform/sync` | Refresh profile/media/analytics |
| `DELETE` | `/api/v1/social/:platform` | Disconnect and delete stored tokens |

### Admin (role `admin` only)

All admin routes require a bearer token whose role is `admin`. They never return
password hashes or OAuth access/refresh tokens — only `has_password` /
`has_access_token` booleans.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/v1/admin/overview` | Counts of users, profiles, billboards, social accounts, snapshots |
| `GET` | `/api/v1/admin/users` | Paginated all users with roles, profiles, billboard counts and connected accounts |
| `GET` | `/api/v1/admin/users/:uuid` | Full user detail: profile, billboards, social accounts and metric snapshots |
| `PATCH` | `/api/v1/admin/users/:uuid` | Edit full name, username, email, phone, role, status and set/reset password |
| `DELETE` | `/api/v1/admin/users/:uuid` | Cascade-delete a user and their profile, billboards, socials and B2 files |
| `PUT` | `/api/v1/admin/users/:uuid/profile` | Edit any user's profile |
| `DELETE` | `/api/v1/admin/users/:uuid/profile` | Delete a profile row and its avatar |
| `GET` | `/api/v1/admin/billboards` | All billboards including inactive, with owner info and search/filter/pagination |
| `PATCH` | `/api/v1/admin/billboards/:uuid` | Edit any billboard listing |
| `DELETE` | `/api/v1/admin/billboards/:uuid` | Delete any billboard and its B2 photos |
| `GET` | `/api/v1/admin/social-accounts` | All connected social accounts with owner info (no tokens) |

---

## Project layout

```
adone-social-api/
├── cmd/server/main.go          # wiring, middleware, SPA fallback, graceful shutdown
├── internal/
│   ├── admin/                  # full admin management API (users, profiles, billboards, socials)
│   ├── auth/                   # username/password + OTP auth, sessions, JWT, role middleware
│   ├── catalog/                # controlled vocabularies (role, categories, languages...)
│   ├── config/                 # env loading + production validation
│   ├── database/               # pgx pool, embedded migrations (0001-0003)
│   ├── discover/               # influencer search, profiles, catalog, stats
│   ├── geo/                    # authenticated OpenStreetMap Nominatim proxy (cache + limits)
│   ├── media/                  # nil-safe B2 signer / cleanup wrapper
│   ├── storage/                # stdlib-only B2 S3-compatible upload + presigned GET
│   ├── upload/                 # authenticated B2 image uploads (sniffed, 8 MB cap)
│   ├── billboard/              # owner billboard CRUD + signed photo URLs
│   ├── profile/                # profile read/update + private avatar
│   └── social/                 # consent-gated OAuth connect/callback, tokens, sync, status
├── pkg/
│   ├── cryptobox/              # AES-256-GCM sealing for OAuth tokens
│   ├── instagram/              # Meta Unified Login read client
│   ├── youtube/                # Google OAuth + YouTube Data/Analytics client
│   ├── mail/                   # SMTP + Resend + dev logger
│   ├── otp/                    # OTP generate + HMAC hash
│   ├── ratelimit/              # per-IP token bucket
│   ├── response/               # AdOne JSON envelope
│   └── token/                  # secure random + hashing helpers
├── web/                        # React + Vite + TypeScript SPA
├── Dockerfile                  # multi-stage Node -> Go -> distroless
├── render.yaml                 # Render settings reference
└── .env.example
```

## Operational notes

- **Rate limits:** per-IP in-memory buckets on OTP and auth routes, plus a broad
  API limiter, per-user upload limits and per-user geocoding limits; swept every
  10 minutes. Rate limits reset on restart, which is acceptable for a single
  Render instance; move to a shared store before scaling to multiple instances.
- **Migrations:** `internal/database/sql/*.sql` are embedded and applied in
  order, recorded in `social_schema_migrations`. Auto-migrate can be disabled
  with `AUTO_MIGRATE=false` and run once with `AUTO_MIGRATE=true` on deploy.
- **SPA routing:** any non-`/api` GET that is not a static file returns
  `web/dist/index.html`, so deep links like `/discover`, `/billboard/:uuid` and
  `/profile/:uuid` work on refresh.
- **CSP:** the Go server sets a strict Content-Security-Policy for the SPA and
  `web/index.html` carries the same policy as a meta tag for GitHub Pages
  (`img-src` allows `https:` for signed B2 URLs, OSM tiles and platform avatars;
  scripts are self-only). If you add third-party scripts or embeds, update both
  `securityHeaders()` in `cmd/server/main.go` and the meta tag.
- **Maps:** `web` reads `VITE_MAP_TILE_URL` at build time; app code has no public
  tile fallback. Build/deploy scripts set it (OpenStreetMap tiles with an
  identifying User-Agent) for production Pages builds. Without it the map shows
  exact coordinates and address on a marker-only canvas.
- **Health check semantics:** `/health` returns 503 if the database ping fails,
  so Render will not route traffic to an instance that cannot read Postgres.
- **Admin bootstrap:** `ADMIN_USERNAME`/`ADMIN_PASSWORD` create the single
  admin account on first boot if none exists. Admin logs in with username +
  password at the normal login screen and lands on `/admin`.
- **Legal pages:** linked to the main AdOne site at `https://adoneads.in/`
  (`/privacy-policy`, `/terms-of-service`, `/data-deletion`).
