# AdOne Social — Meta & Google OAuth App Review Guide

AdOne Social lets an influencer connect their Instagram professional account
and/or YouTube channel so advertisers can see verified audience statistics on
the influencer's AdOne profile. Access is **read-only**, **consent-gated**, and
this document collects everything needed to submit the Meta and Google apps for
review.

## 1. Product summary (copy for review forms)

- **App name:** AdOne Social
- **Website:** https://adoneads.in/social (main site: https://adoneads.in)
- **API / OAuth callback host:** https://social-api.adoneads.in
- **Company:** AdOne (India)
- **Purpose:** A B2B out-of-home advertising marketplace. Creators connect
  Instagram/YouTube to display verified followers, subscribers, media and
  analytics totals to signed-in advertisers. AdOne never posts, edits, messages
  or changes anything on the connected account.
- **Data stored:** platform account id, username/display name, profile picture
  URL, follower/subscriber count, media count, recent media metadata, aggregate
  analytics totals, OAuth tokens (encrypted at rest with AES-256-GCM).
- **Data sharing:** statistics are shown only to signed-in AdOne users on the
  creator's profile page; tokens are never returned to any client.
- **Deletion / disconnect:** the influencer can click **Disconnect** in the
  dashboard at any time, which deletes the stored tokens and account data.
  Account deletion (Settings → Account) removes the profile, media and tokens.

## 2. Consent flow (already implemented)

1. Influencer signs in at https://adoneads.in/social and opens
   Dashboard → Social accounts.
2. Before connecting, the UI lists exactly what will be read for that platform
   and requires an explicit checkbox:
   > I consent to AdOne reading my Instagram/YouTube data for display on AdOne.
   > I understand I can disconnect at any time … this consent is recorded in
   > AdOne's audit log (policy v1).
3. Clicking **Agree and connect** calls
   `POST /api/v1/social/{platform}/consent`. The backend is the enforcement
   point: `GET /api/v1/social/connect/{platform}` returns **403
   `consent_required`** until a consent row exists in `social_oauth_consents`
   for the signed-in influencer, platform and current policy version.
4. Only then does the backend create a single-use, hashed OAuth `state` and
   return the provider authorize URL. The user completes approval on the
   provider's own consent screen.
5. The provider redirects to:
   - Instagram: `https://social-api.adoneads.in/api/v1/social/instagram/callback`
   - YouTube: `https://social-api.adoneads.in/api/v1/social/youtube/callback`
6. Callback validates the state, exchanges the code server-side, encrypts and
   stores the tokens, and redirects back to the dashboard.

Consent rows are recorded in `social_oauth_consents` (user, platform, policy
version, timestamp, IP, user agent) and the connect attempt is also written to
the audit log.

## 3. Instagram — Meta "Instagram API with Unified Login"

### 3.1 Meta for Developers setup

1. Create/select the Meta app at https://developers.facebook.com/apps.
2. Add the **Instagram** product → **API setup with Instagram login** →
   **Business login configuration**.
3. Request scopes (read-only):
   - `instagram_business_basic`
   - `instagram_business_manage_insights`
4. Add the OAuth redirect URI **exactly**:
   `https://social-api.adoneads.in/api/v1/social/instagram/callback`
5. Copy into Render environment variables:
   - `META_APP_ID`
   - `META_APP_SECRET`
   - `META_CONFIG_ID`
   - optional `INSTAGRAM_REDIRECT_URI` (defaults to the path above)

### 3.2 App Review answers / screencast script

- **Use case:** Display verified creator metrics to advertisers on a B2B
  marketplace; read-only, no posting or management.
- **Screencast steps (30–60 s):**
  1. Open https://adoneads.in/social, sign in as an influencer.
  2. Open Dashboard → Social accounts. Show the consent checkbox and the list
     of data read.
  3. Tick consent, click **Agree and connect Instagram**, approve on the Meta
     screen.
  4. Return to the dashboard showing the connected account and synced
     followers/media/insights.
  5. Show the public creator profile (signed-in view) displaying verified
     statistics, then click **Disconnect** to show token deletion.
- **Data-use statements:** metrics are shown to signed-in users only; tokens are
  encrypted at rest; no data is sold or used for advertising; deletion is
  available in-app immediately.

### 3.3 Test account

Create a Meta test user / Instagram professional test account and provide
credentials in the review form. Do not commit credentials to this repository.

## 4. YouTube — Google OAuth 2.0

### 4.1 Google Cloud setup

1. Open https://console.cloud.google.com → APIs & Services:
   - Enable **YouTube Data API v3**
   - Enable **YouTube Analytics API**
   - Configure the **OAuth consent screen** (External) and publish the app.
2. Add scopes:
   - `https://www.googleapis.com/auth/youtube.readonly`
   - `https://www.googleapis.com/auth/yt-analytics.readonly`
   - `openid`
   - `profile`
   - `email`
   (AdOne identifies the channel with the YouTube Data API `channels` endpoint
   and verifies the Google account with OpenID userinfo.)
3. Create an OAuth client ID (Web application) with redirect URI **exactly**:
   `https://social-api.adoneads.in/api/v1/social/youtube/callback`
4. Copy into Render environment variables:
   - `YOUTUBE_CLIENT_ID`
   - `YOUTUBE_CLIENT_SECRET`
   - optional `YOUTUBE_REDIRECT_URI`

### 4.2 Verification answers / demo script

- Same consent + connect flow as Instagram, choosing **YouTube**.
- Show the YouTube consent screen requesting only read scopes.
- Show the dashboard with channel name, subscriber count, total views and
  YouTube Analytics totals, gathered server-side after the callback.
- Show disconnect removing the stored refresh/access tokens.

## 5. Security & privacy summary for reviewers

- Tokens are encrypted with AES-256-GCM (`TOKEN_ENC_KEY`); only the backend can
  decrypt them and they are never sent to the browser.
- OAuth `state` values are random, single-use and stored hashed with a short
  expiry.
- Callback URLs are fixed under `PUBLIC_BASE_URL` and are `https` only.
- The bucket holding profile images is private; the API returns 15-minute
  signed URLs to signed-in users.
- All platform data endpoints require a valid session; suspended users are
  rejected on every request by re-checking DB status/role.
- CORS allows only the configured frontend origin (`CORS_ALLOWED_ORIGINS`).

## 6. Timeline checklist

1. [ ] Meta app: add Instant/Instagram business login config + redirect URI.
2. [ ] Meta app: record demo video with the script in §3.2 and submit review
   for both scopes.
3. [ ] Google Cloud: enable Data API v3 + Analytics API and configure consent
   screen.
4. [ ] Google Cloud: create OAuth web client with redirect URI and submit
   verification for the two read scopes (Analytics readonly may require further
   justification — attach §4.2).
5. [ ] Set all four provider secrets in Render and redeploy.
6. [ ] End-to-end test with real accounts from the dashboard.
7. [ ] Until approval: providers may show the "unverified app" warning; the
   backend/UI flow is already live and functional.
