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
- **Frontend:** the merged AdOne website + AdOne Social app (React 19 + react-router 7 + Vite 8 + TypeScript + Tailwind CSS 4), pre-rendered and served same-origin by this Go service at `https://adoneads.in` (and `https://social.adoneads.in` for AdOne Social)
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
  `${PUBLIC_BASE_URL}/api/v1/social/instagram/callback`. The configuration
  requests read-only `instagram_basic` + `instagram_manage_insights`; the auth
  URL itself carries `config_id` and no `scope` parameter.
- Exchanges the code, reads the assigned professional Instagram account,
  profile fields (`followers_count`, `follows_count`, `media_count`, bio,
  website, profile picture), recent media and account insights.
- Granted permissions come from `/me/permissions` with a `/debug_token`
  fallback for Business Integration System User Access Tokens. The client
  business id and `config_id` are stored in the account profile metadata.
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
npm run dev                  # :5174, proxies /api and /health to :8104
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

### Instagram (Meta) — Unified Login

Full submission pack, permission justifications, reviewer test steps, demo
script and review assets: **[docs/OAUTH_APP_REVIEW.md](docs/OAUTH_APP_REVIEW.md)**.

1. Create/choose an app at <https://developers.facebook.com/apps/> inside
   AdOne's **Business portfolio**.
2. Add **Facebook Login for Business** / the Instagram API with Unified Login
   configuration. Configure a Login for Business configuration (`config_id`)
   with read-only permissions:
   - `instagram_basic`
   - `instagram_manage_insights`
3. Add redirect URI **exactly**:
   ```
   https://social-api.adoneads.in/api/v1/social/instagram/callback
   ```
4. Copy the App ID, App Secret and the configuration ID into
   `META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID`.
5. Complete App Settings → Basic: 1024×1024 icon
   (`docs/review-assets/meta-app-icon-1024.png`), app domains
   `adoneads.in` and `social-api.adoneads.in`, privacy policy
   `https://adoneads.in/privacy-policy`, terms
   `https://adoneads.in/terms-of-service`, and data-deletion instructions
   `https://adoneads.in/data-deletion`.
6. Submit **App Review** for Advanced Access to both permissions, then switch
   the app to **Live** mode.

Notes:
- The user signing in needs an **Instagram professional account** (Business or
  Creator) and must share that account in the consent dialog. The auth URL
  carries `config_id`, not `scope` — the saved configuration is the authority
  on requested permissions.
- Until App Review approves both permissions, only app roles/testers can
  connect. Test accounts are Instagram professional accounts invited as an
  **Instagram Tester** and accepted from the Instagram app (Meta test users are
  not supported for this flow).
- Use the legal pages at `https://adoneads.in/privacy-policy`,
  `https://adoneads.in/terms-of-service`, `https://adoneads.in/data-deletion`
  and `https://adoneads.in/legal` in the review form.

### YouTube (Google)

Full verification pack, scope justifications, demo script and review assets:
**[docs/OAUTH_APP_REVIEW.md](docs/OAUTH_APP_REVIEW.md)**.

1. In <https://console.cloud.google.com/> create/select a project.
2. Enable **YouTube Data API v3** and **YouTube Analytics API**.
3. Google Auth Platform → Branding: app name `AdOne`, support email
   `info@adoneads.in`, 120×120 logo
   (`docs/review-assets/google-oauth-logo-120.png`), homepage
   `https://adoneads.in`, privacy policy
   `https://adoneads.in/privacy-policy`, terms
   `https://adoneads.in/terms-of-service`, authorized domain `adoneads.in`.
4. Data Access scopes:
   - `https://www.googleapis.com/auth/youtube.readonly`
   - `https://www.googleapis.com/auth/yt-analytics.readonly`
   - `openid`, `profile`, `email`
5. Create an OAuth 2.0 Client ID (Web application) and add redirect URI
   **exactly**:
   ```
   https://social-api.adoneads.in/api/v1/social/youtube/callback
   ```
6. Set `YOUTUBE_CLIENT_ID` and `YOUTUBE_CLIENT_SECRET`.
7. Verify `adoneads.in` in Google Search Console, publish the app
   (**External → In production**), record the demo video and submit for
   **OAuth verification**.

Google requires verification for the two sensitive scopes before general
availability; testers listed on the consent screen can connect immediately.

---

## Deploy: one Render service for the merged frontend + API

The whole product runs as **one Render Web Service** (Docker) plus Postgres:

| Piece | Where it runs | URL |
|---|---|---|
| Marketing website + AdOne Social frontend + Go API | Render (Docker, one service) | `https://adoneads.in` |
| AdOne Social entry on the same service | Render custom domain | `https://social.adoneads.in` (opens `/social`) |
| API alias | Render custom domain | `https://social-api.adoneads.in` |
| `www` redirect to apex | Render custom domain | `https://www.adoneads.in` → `https://adoneads.in` |
| Postgres | Supabase (or any Postgres 14+) | `DATABASE_URL` |

The `Dockerfile` is multi-stage: Node builds the merged React app
(`tsc`, Vite client build, SSR build, prerender of every marketing page), Go
compiles a static binary, and the distroless image listens on `$PORT`. The Go
server serves the pre-rendered pages, the SPA routes, and `/api/v1` from the
same origin, so there is no separate static host and no GitHub Pages step.

### 1. Custom domains and DNS

Attach all of these to the single Render service (`adoneads.in`,
`www.adoneads.in`, `social.adoneads.in`, and the existing
`social-api.adoneads.in` API alias):

- Render → Service → **Settings → Custom Domains → Add Custom Domain**.
  Render issues and renews the TLS certificate for each (Let's Encrypt) and
  serves every hostname over HTTPS.
- Render shows the exact DNS target for each hostname. In this deployment's
  Hostinger DNS (nameservers `orbit.dns-parking.com` /
  `horizon.dns-parking.com`), the records for service
  `adone-social-api.onrender.com` are:
  - `adoneads.in` (`A`, host `@`) → `216.24.57.1`. Remove the old GitHub Pages
    `A` records (`185.199.108–111.153`) and all `AAAA` records for the apex
    (`64:ff9b::...` translated GitHub addresses) — Render uses IPv4 only.
  - `www` (`CNAME`) → `adone-social-api.onrender.com` (replaces
    `adone6999.github.io`). Render registers it as a redirect to the apex.
  - `social` (`CNAME`) → `adone-social-api.onrender.com` (replaces
    `adone6999.github.io`).
  - `social-api` (`CNAME`) → `adone-social-api.onrender.com` (already set).
  - Remove any other GitHub Pages records, and leave no `AAAA` records.
- Do **not** leave GitHub Pages DNS records in place: they would compete with
  Render and can keep `http://adoneads.in` serving GitHub's 200 instead of
  redirecting to HTTPS. Once Render shows the domains as **verified**, remove
  GitHub Pages from both repositories (`Settings → Pages → None`, delete the
  `CNAME` file / `gh-pages` branch if present).
- **Render custom-domain allowance:** the Hobby workspace includes 2 custom
  domains; a third non-redirect domain (`social.adoneads.in` alongside
  `adoneads.in` and `social-api.adoneads.in`) needs a payment method on the
  Render account (Render charges $0.25/month for each extra domain) or one of
  the other two hostnames must be retired. Certificates and HTTP→HTTPS
  redirects are automatic once a domain is verified.

The service itself adds defense in depth at the edge: `www.adoneads.in`
301-redirects to the apex, `social.adoneads.in/` redirects to `/social`, and
production responses carry HSTS plus the app's strict CSP.

### 2. Deploy the service to Render

1. Render → **New → Web Service** → connect the GitHub repo
   (`adone6999/adone-social-api`, or use `render.yaml` as a Blueprint).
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
   APP_BASE_URL=https://adoneads.in
   CORS_ALLOWED_ORIGINS=https://adoneads.in,https://www.adoneads.in,https://social.adoneads.in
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
   B2_KEY_ID=...
   B2_APP_KEY=...
   B2_BUCKET=adone-test
   B2_ENDPOINT=https://s3.us-east-005.backblazeb2.com
   B2_REGION=us-east-005
   B2_KEY_PREFIX=dev
   ```
   `ADMIN_USERNAME`/`ADMIN_PASSWORD` are paired: setting one without the other
   fails config validation. The admin is created once (username `admin` is
   reserved); later env changes do not overwrite its password. Change it via
   the account password endpoint if needed. Leave both unset to skip bootstrap.
   `APP_BASE_URL` is where OAuth callbacks redirect the browser after
   connecting/disconnecting (`https://adoneads.in` — the merged frontend);
   `CORS_ALLOWED_ORIGINS` keeps direct API access from each public hostname
   working. The production B2 bucket/key note in the repo root CLAUDE.md still
   applies: this service is currently configured with bucket `adone-test` and
   prefix `dev`.
4. Deploy. Render terminates HTTPS and forwards to the container on `$PORT`.
5. Verify:
   ```sh
   curl -fsS https://social-api.adoneads.in/health
   curl -fsSI http://adoneads.in | head -n 5        # 301/308 to https://adoneads.in/
   curl -fsSI https://www.adoneads.in | head -n 5   # 301 to https://adoneads.in/
   curl -fsSI https://adoneads.in | head -n 12      # HSTS + CSP headers
   ```

`render.yaml` in this folder mirrors these settings for Blueprint use (Render
expects the blueprint file at the repo root; copy it there or follow the manual
steps above).

### Post-deploy checks

```sh
curl -fsS https://social-api.adoneads.in/health
# {"ok":true,"db":true,"env":"production","instagram":true,"youtube":true,"b2":true}
```

Check that every legacy URL still renders: `/`, `/advertisers`, `/site-owners`,
`/about`, `/contact`, `/legal`, `/privacy-policy`, `/privacy-policy.html`,
`/terms-of-service.html`, `/data-deletion.html`, `/account/delete`,
`/account/delete.html`, and `/social`. Open the site, sign up as an advertiser
with a real email address (OTP arrives by email), sign in as an owner to add a
billboard, or connect Instagram/YouTube as an influencer.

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
- **SPA routing:** pre-rendered marketing pages are served from their static
  `dist/<path>/index.html` / `<path>.html` files. Any other non-`/api` GET
  returns `web/dist/app.html` (a clean client-rendered shell with no
  pre-rendered homepage and no canonical URL), so SPA deep links like
  `/discover`, `/login`, `/billboard/:uuid`, `/profile/:uuid`, `/dashboard`
  and `/admin` work on refresh without flashing the marketing home page.
  Legacy `.html` URLs and `/account/delete` keep rendering the same page.
- **CSP:** the Go server sets a strict Content-Security-Policy for the merged
  site (`img-src` allows `https:` for signed B2 URLs, OSM tiles and platform
  avatars; scripts are self-only; `connect-src` lists the API origins for the
  account-deletion flow). There is no meta-tag copy anymore because the Go
  server is the only host. If you add third-party scripts or embeds, update
  `securityHeaders()` in `cmd/server/main.go`.
- **Maps:** `web` reads `VITE_MAP_TILE_URL` at build time; app code has no public
  tile fallback. The Dockerfile build supplies OpenStreetMap tiles with an
  identifying attribution; Leaflet is lazy-loaded in the browser so it never
  runs during pre-rendering. Without a tile URL the map shows exact coordinates
  and address on a marker-only canvas.
- **Health check semantics:** `/health` returns 503 if the database ping fails,
  so Render will not route traffic to an instance that cannot read Postgres.
- **Admin bootstrap:** `ADMIN_USERNAME`/`ADMIN_PASSWORD` create the single
  admin account on first boot if none exists. Admin logs in with username +
  password at the normal login screen and lands on `/admin`.
- **Legal pages:** the merged frontend serves `/privacy-policy`,
  `/terms-of-service`, `/data-deletion`, `/cookie-policy` and `/legal` on the
  same origin, so AdOne Social links use internal routes.
