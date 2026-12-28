# AdOne Social — Meta & Google OAuth publication guide

This is the working checklist for making the **Instagram (Meta)** and
**YouTube (Google)** connections work for the general public, instead of only
for app testers. The product and backend are already live; what remains is
provider-console setup, Meta App Review, and Google OAuth verification.

- **App name (website):** AdOne · AdOne Social
- **Public site:** https://adoneads.in
- **AdOne Social entry:** https://adoneads.in/social
- **OAuth / API host:** https://social-api.adoneads.in
- **Support / privacy contact:** info@adoneads.in
- **Privacy Policy:** https://adoneads.in/privacy-policy
- **Terms of Service:** https://adoneads.in/terms-of-service
- **Data Deletion / Instructions:** https://adoneads.in/data-deletion
- **Legal index:** https://adoneads.in/legal

> **Only the account owner can complete the provider consoles.** The app
> credentials, business portfolio and Google Cloud project belong to AdOne's
> accounts. Everything that can be prepared in the repository is done here;
> the console steps below are written as copy-paste actions.

---

## 1. What is already implemented and live

### Product behaviour

- An influencer signs up and opens **Dashboard → Social accounts**.
- For each platform the UI lists exactly what will be read and requires an
  explicit consent checkbox before the backend will issue an OAuth URL.
- Consent is stored in `social_oauth_consents` (user, platform, policy version,
  IP, user agent). Without a consent row, `GET /api/v1/social/connect/:platform`
  returns **403 `consent_required`**.
- OAuth `state` is random, single-use, stored hashed and expires in 15 minutes.
- The callback exchanges the code **server-side**, encrypts tokens with
  AES-256-GCM, stores a snapshot and redirects to
  `https://adoneads.in/dashboard?tab=social&social=connected`.
- Access is **read-only**. AdOne never posts, edits, messages, uploads or
  deletes anything on Instagram or YouTube.
- Data stored: platform account/channel id, username/display name, profile
  image URL, follower/subscriber count, media/post count, recent media
  metadata, aggregate analytics/insights, and encrypted OAuth tokens. Missing
  provider fields are stored as `NULL`, never fabricated as `0`.
- Disconnecting deletes the stored tokens/account data and revokes Google
  tokens (refresh token, or access token when no refresh token exists).
- Signed-in AdOne users see verified statistics on the creator's profile;
  tokens are never returned to any client. Admin views show scope names and
  whether an access token exists — never the token itself.

### Instagram — Meta "Instagram API with Unified Login"

- Auth URL: `https://www.facebook.com/dialog/oauth` with `client_id`,
  `config_id`, `redirect_uri`, `response_type=code`, `display=popup`,
  `prompt=login`, `state`. **No `scope` parameter** — the saved Login for
  Business configuration is the authority on permissions.
- Scopes requested by the configuration must be exactly:
  - `instagram_basic`
  - `instagram_manage_insights`
- Redirect URI: `https://social-api.adoneads.in/api/v1/social/instagram/callback`
- Code exchange: `GET https://graph.facebook.com/v27.0/oauth/access_token`
- Reads: `/me` (`id,client_business_id`), `/me/assigned_instagram_accounts`,
  profile fields on the shared professional account, recent media, account
  insights (`reach` daily + `profile_views` with `metric_type=total_value`).
- Granted permissions are read from `/me/permissions`, with a `/debug_token`
  fallback for Business Integration System User Access Tokens (SUAT). The
  client business id and `config_id` are stored in the account profile
  metadata alongside the token.
- Render variables:
  `META_APP_ID=1746402780462514`,
  `META_APP_SECRET=<secret>`,
  `META_CONFIG_ID=30071936469078711`.
  `INSTAGRAM_REDIRECT_URI` may be left unset (defaults to
  `${PUBLIC_BASE_URL}/api/v1/social/instagram/callback`).

### YouTube — Google OAuth 2.0

- Auth URL: `https://accounts.google.com/o/oauth2/v2/auth` with
  `access_type=offline`, `include_granted_scopes=true`, `prompt=consent`.
- Scopes requested:
  - `https://www.googleapis.com/auth/youtube.readonly`
  - `https://www.googleapis.com/auth/yt-analytics.readonly`
  - `openid profile email`
- Redirect URI: `https://social-api.adoneads.in/api/v1/social/youtube/callback`
- Reads: Google userinfo, YouTube Data API `channels` (own channel),
  `playlistItems` (uploads), `videos` (public stats), YouTube Analytics
  `reports` (views, estimated minutes watched, subscribers gained/lost over the
  last 28 days), and refreshes expired access tokens with the encrypted refresh
  token.
- Render variables: `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`.
  `YOUTUBE_REDIRECT_URI` may be left unset.

### Health check

```sh
curl -fsS https://social-api.adoneads.in/health
# {"ok":true,"db":true,"env":"production","instagram":true,"youtube":true,"b2":true}
```

### Review assets already prepared

- `docs/review-assets/meta-app-icon-1024.png` — 1024×1024 Meta app icon
  (AdOne mark on white).
- `docs/review-assets/google-oauth-logo-120.png` — 120×120 Google OAuth
  consent-screen logo (transparent PNG).

---

## 2. Before submitting: fix the legal entity name

`web/src/website/config/site.ts` currently has a placeholder:

```ts
legalEntity: 'AdOne (operated by your registered company name)',
```

Google brand verification and Meta App Review both expect the privacy policy to
name the real legal entity. Replace it with the registered company name
(and confirm the registered address) before submitting, then rebuild/redeploy.
Do this **before** recording the review videos so the legal pages match.

---

## 3. Instagram / Meta publication checklist

Meta app name currently: **AdOne Creators** (App ID `1746402780462514`).
Keep the name consistent everywhere; if you rename it to **AdOne** or
**AdOne Social**, do that before recording/submitting and keep the site copy in
sync. The consent screen name must match what the reviewer sees on the site.

### 3.1 Business portfolio and app ownership

- [ ] Meta app belongs to AdOne's **Business portfolio** (Business settings →
  Accounts → Apps), not a personal developer account.
- [ ] Complete **Business Verification** in Meta Business settings if prompted
  (legal name, address, website, business documents). App Review for public
  Instagram permissions normally requires a verified business.
- [ ] Add the app's admin/developer accounts as needed.

### 3.2 App Settings → Basic

- [ ] **App icon:** upload `docs/review-assets/meta-app-icon-1024.png` (1024×1024).
- [ ] **App display name:** `AdOne Creators` (or rename to `AdOne` / `AdOne Social`
  and keep it consistent on the website).
- [ ] **App contact email:** `info@adoneads.in` (verified).
- [ ] **Privacy Policy URL:** `https://adoneads.in/privacy-policy`
- [ ] **Terms of Service URL:** `https://adoneads.in/terms-of-service`
- [ ] **User Data Deletion → Instructions URL:** `https://adoneads.in/data-deletion`
  (this page explains in-app disconnect and email deletion; no signed-request
  callback is required when an instructions URL is supplied).
- [ ] **App domains:** `adoneads.in` and `social-api.adoneads.in`.
- [ ] **App category:** choose the closest listed option for a business /
  advertising marketplace (Business / Advertising / Marketing).
- [ ] **Permitted usage / business use:** business/creator marketplace, not
  consumer social networking.

### 3.3 Login for Business / Instagram API with Unified Login

Open **Facebook Login for Business → Configurations** and select the
configuration whose ID is `30071936469078711` (`META_CONFIG_ID`). Confirm:

- [ ] It is the configuration used for **Instagram API with Unified Login**
  (Business Integration System User Access Token).
- [ ] Permissions are **only**:
  - `instagram_basic`
  - `instagram_manage_insights`
  If any default permissions for messaging, comments, publishing or ads are
  present, remove them. Reviewing a narrow read-only request is faster and the
  app never uses write/ads permissions.
- [ ] **Redirect URI** matches exactly:
  `https://social-api.adoneads.in/api/v1/social/instagram/callback`
- [ ] Allowed/valid OAuth redirect host is `social-api.adoneads.in`.
- [ ] Login URL variant points at the Graph API version compatible with the
  backend (`v27.0`).
- [ ] The generated login URL contains `client_id`, `config_id`, `redirect_uri`,
  `response_type=code`, `display=popup`, `prompt=login` and **no `scope`**
  (this matches what the backend sends).
- [ ] `META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID` in Render match this
  app and configuration (already set; re-check after any rotation).

### 3.4 App Review → Permissions and features

Open **App Review → Permissions and features** and request **Advanced Access**
for both permissions:

- [ ] `instagram_basic` — currently Standard Access (works only for app
  roles/testers until approved).
- [ ] `instagram_manage_insights` — currently Standard Access.

For each permission, paste this justification:

**`instagram_basic`**

> AdOne is a B2B out-of-home advertising marketplace. Creators (influencers)
> connect their own Instagram professional account to display verified audience
> statistics on their AdOne creator profile, which signed-in advertisers use to
> evaluate sponsorships. `instagram_basic` is used only to read the
> authorizing creator's own Instagram professional profile (username, name,
> biography, website, profile picture, follower/following/media counts) and
> their recent media metadata (caption, media type, permalink, thumbnail,
> timestamp, like/comment counts, and account media). AdOne never posts, edits,
> messages, comments, uploads, or accesses any other user's account. Data is
> never sold or used for advertising, tokens are encrypted at rest, and the
> creator can disconnect at any time to delete the stored tokens and data.

**`instagram_manage_insights`**

> `instagram_manage_insights` is used to read aggregate account-level insights
> for the authorizing creator's own Instagram professional account — reach and
> profile views — and display those totals back to that creator and to signed-in
> advertisers evaluating the creator's profile on AdOne. AdOne does not access
> insights for any account the user does not authorize, does not read messages
> or individual viewer identities, and performs no write actions. The numbers
> are stored with the creator's connected account so the profile can show
> verified statistics; disconnecting deletes the stored insights and tokens.

### 3.5 Test Instagram account for the reviewer

Meta test users do **not** work for Instagram API with Unified Login. Use a
real Instagram professional account you control:

- [ ] Create or use a dedicated **Instagram Business or Creator** account.
  Add a few posts and let it collect some reach/profile-view data (insights
  require enough account activity; fresh accounts can return empty data).
- [ ] In the Meta app, invite that Instagram account as an **Instagram Tester**
  (App roles → Roles → Instagram Tester, or the Instagram product's tester
  list).
- [ ] Accept the tester invite from that Instagram account:
  Instagram → Settings → Apps and websites → Tester invites → Accept.
- [ ] Enter the test account's username and password (or the login steps) in
  the **App Review → Test instructions** field. Do **not** commit credentials
  to this repository.

Suggested reviewer test instructions (copy-paste):

> Test account: Instagram professional account `<username>` / password
> `<password>` (provided in the review form only).
> 1. Open https://adoneads.in/social and sign in with the AdOne test
>    influencer account below (or create one at /signup as an influencer).
> 2. Open Dashboard → Social accounts. Read the data-sharing panel and tick
>    the consent checkbox for Instagram.
> 3. Click "Agree and connect Instagram". On the Meta dialog, sign in with the
>    test Instagram account and share the professional account when prompted.
> 4. After the redirect, the dashboard shows the connected account with
>    verified followers, posts and insights. Open the creator's public profile
>    (or Discover → the creator) to see the verified stats shown to signed-in
>    advertisers.
> 5. Click "Disconnect" to show that the stored tokens and metrics are removed.
> AdOne only reads data; it never posts or modifies the account.

### 3.6 App Review screencast (script)

Record one continuous screen capture (60–90 seconds, English audio or on-screen
captions, unlisted YouTube link is fine). Show a **successful API read** by
showing the connected data on screen — do not expose access tokens or app
secrets.

1. **0:00–0:10** Open `https://adoneads.in` and `https://adoneads.in/social`.
   Say: "AdOne is an out-of-home advertising marketplace. Creators connect
   their Instagram and YouTube accounts to show verified audience statistics
   to signed-in advertisers."
2. **0:10–0:25** Sign in as an influencer and open **Dashboard → Social
   accounts**. Show the Instagram consent panel listing what is read and the
   explicit consent checkbox; tick it and click **Agree and connect
   Instagram**.
3. **0:25–0:45** On the Meta dialog, sign in as the Instagram professional
   test account and share that account. Show the consent screen naming the
   requested permissions, then approve.
4. **0:45–1:05** After redirect, show the connected Instagram account and the
   verified follower/following/post counts, recent posts, and insights on the
   dashboard. Open the creator's public profile as a signed-in advertiser to
   show the same verified stats.
5. **1:05–1:20** Return to Dashboard → Social accounts and click
   **Disconnect**. Show that the connection is removed. Say: "Disconnecting
   deletes the stored tokens and data, and Google tokens are revoked."

Record a separate segment or clearly labelled timestamps for
`instagram_basic` and `instagram_manage_insights` so each permission's
screencast requirement is satisfied.

### 3.7 Submit and go Live

- [ ] Submit **App Review** for both permissions with the screencast and test
  instructions above.
- [ ] Watch for Meta follow-up messages; reply promptly with any extra detail.
- [ ] Once approved, confirm **App Mode** is **Live** (App Dashboard → App
  Mode toggle is Live, not Development).
- [ ] Test with a non-tester Instagram professional account: connect, verify
  data, Sync now, Disconnect.

---

## 4. YouTube / Google OAuth verification checklist

Project: the Google Cloud project that owns the `YOUTUBE_CLIENT_ID` in Render.

### 4.1 APIs, branding and audience

In **Google Cloud Console → APIs & Services**:

- [ ] Enable **YouTube Data API v3**.
- [ ] Enable **YouTube Analytics API**.

In **Google Auth Platform → Branding** (or APIs & Services → OAuth consent
screen):

- [ ] **App name:** `AdOne` (must match the homepage/title; avoid generic
  names alone).
- [ ] **User support email:** `info@adoneads.in`
- [ ] **App logo:** upload `docs/review-assets/google-oauth-logo-120.png`
  (120×120 PNG, transparent).
- [ ] **Application home page:** `https://adoneads.in`
- [ ] **Application privacy policy link:** `https://adoneads.in/privacy-policy`
- [ ] **Application Terms of Service link:** `https://adoneads.in/terms-of-service`
- [ ] **Authorized domains:** `adoneads.in` (this authorizes
  `social-api.adoneads.in` redirects as a subdomain).
- [ ] **Developer contact information:** `info@adoneads.in` (and any other
  project owners).

In **Google Auth Platform → Audience**:

- [ ] User type: **External**.
- [ ] While testing in **Testing** status, add the Google test account under
  **Test users**.
- [ ] After testing, click **Publish app** to move to **In production**.
  This is what removes the "Google hasn't verified this app" block for the
  general public once verification is complete.

### 4.2 Data access / scopes

In **Google Auth Platform → Data Access** add exactly:

- [ ] `https://www.googleapis.com/auth/youtube.readonly` — sensitive
- [ ] `https://www.googleapis.com/auth/yt-analytics.readonly` — sensitive
- [ ] `openid`, `email`, `profile` — non-sensitive (standard sign-in)

Do **not** add upload/manage/modify YouTube scopes. The backend requests only
read-only access.

### 4.3 OAuth client and Render variables

In **APIs & Services → Credentials → OAuth 2.0 Client IDs**:

- [ ] Client type: **Web application**.
- [ ] **Authorized redirect URI** exactly:
  `https://social-api.adoneads.in/api/v1/social/youtube/callback`
- [ ] `YOUTUBE_CLIENT_ID` and `YOUTUBE_CLIENT_SECRET` in Render are this
  client's credentials (already set; re-check after any rotation).
- [ ] No client secret is committed to the repository.

### 4.4 Verify domain ownership in Google Search Console

Google brand verification requires the Cloud project owner to be an owner of
`adoneads.in` in Google Search Console:

- [ ] Add a **Domain** property for `adoneads.in` in
  https://search.google.com/search-console and verify it with the DNS TXT
  record at the registrar (Hostinger). (A URL-prefix property verified by the
  HTML file/meta tag also works; Domain + DNS is the most reliable.)
- [ ] Confirm `https://adoneads.in` is indexed/has no crawl-blocking robots
  rule that hides the homepage.

### 4.5 Scope justifications (copy-paste into verification form)

**`https://www.googleapis.com/auth/youtube.readonly`**

> AdOne is a B2B out-of-home advertising marketplace. Creators connect their
> own YouTube channel so signed-in advertisers can see verified audience
> statistics on the creator's AdOne profile. `youtube.readonly` is used only
> to read the authorizing user's own YouTube channel profile (title,
> description, thumbnail, subscriber/video counts, uploads playlist) and
> recent uploads with their public video statistics (views, likes, comments,
> duration). AdOne never uploads, edits, deletes, comments, or changes
> visibility on any video. Tokens are encrypted at rest and never returned to
> clients; the creator can disconnect at any time, which revokes the Google
> grant and deletes the stored data.

**`https://www.googleapis.com/auth/yt-analytics.readonly`**

> `yt-analytics.readonly` is used to fetch aggregate YouTube Analytics reports
> for the authorizing creator's own channel only: views, estimated minutes
> watched, subscribers gained and subscribers lost over the last 28 days.
> These totals are displayed on the creator's AdOne profile so signed-in
> advertisers can evaluate the channel's audience. The app does not access
> individual viewer data, demographics, or any channel the user does not
> authorize. Disconnecting revokes the grant and deletes stored analytics and
> tokens.

**`openid`, `email`, `profile`**

> Standard Google Sign-In scopes used to identify the signed-in Google account
> (OpenID subject, name, profile picture, email) so the backend can attach
> the YouTube channel to the correct AdOne creator account. No email is shown
> to other users.

### 4.6 Demo video (verification requirement)

Record an unlisted YouTube video (or Drive link) showing the **end-to-end**
flow with the Google account's real OAuth consent screen. Google reviewers
must see the consent screen with the English UI and the exact scopes.

1. **0:00–0:15** Open `https://adoneads.in` and `https://adoneads.in/social`.
   Show the homepage purpose and the links to Privacy Policy and Terms of
   Service in the footer.
2. **0:15–0:30** Sign in to AdOne as an influencer and open **Dashboard →
   Social accounts**. Show the YouTube consent panel and tick consent.
3. **0:30–0:55** Click **Agree and connect YouTube**. Show the Google account
   chooser and the consent screen: app name **AdOne**, the two YouTube scopes
   (`youtube.readonly` and `yt-analytics.readonly`), and read-only
   description. Grant access.
4. **0:55–1:20** Show the redirect back to the AdOne dashboard with the
   connected YouTube channel: channel name, subscribers, total views, recent
   videos, and the YouTube Analytics totals (views, watch time, subscribers
   gained/lost).
5. **1:20–1:35** Open the creator's public profile as a signed-in advertiser
   and show the verified YouTube stats. Return to Dashboard → Social accounts
   and click **Disconnect**; show the connection is removed. Mention that
   disconnect revokes the Google grant.
6. Optionally show `https://adoneads.in/privacy-policy` and
   `https://adoneads.in/data-deletion` briefly to confirm the disclosed data
   use and deletion path.

### 4.7 YouTube API Services compliance checks

Before submitting, confirm:

- [ ] The homepage links to the Privacy Policy (done).
- [ ] The Privacy Policy discloses YouTube API Services use, links YouTube
  Terms of Service and the Google Privacy Policy, and includes the Google API
  Services User Data Policy **Limited Use** statement (done — verify after any
  policy edit).
- [ ] The Privacy Policy explains what YouTube data is stored, why, how long it
  is kept, and how to delete it.
- [ ] The data-deletion page explains disconnecting YouTube and emailing
  `info@adoneads.in` (done).
- [ ] The app never stores or exposes YouTube data for advertising, resale, or
  to unauthenticated users; tokens are encrypted and revoked on disconnect.
- [ ] The YouTube channel data shown on public AdOne profiles is limited to
  the creator's own verified metrics; no video content is downloaded or
  re-hosted.
- [ ] The app honours YouTube API quota limits and does not scrape; all reads
  go through official Data API v3 / Analytics API endpoints.
- [ ] `docs/review-assets/google-oauth-logo-120.png` is used as the consent
  logo (not a third-party YouTube logo).

### 4.8 Submit for verification and publish

- [ ] Click **Submit for verification** in Google Auth Platform → Verification
  (or the prompt after publishing). Fill branding + data-access justifications
  above and attach the demo video link.
- [ ] Respond to any Google verification emails promptly (they often ask for
  a walkthrough or clarification of the scopes).
- [ ] Confirm the app is **In production** once approved.
- [ ] Test with a non-test-user Google account: connect, view data, Sync now,
  Disconnect; then check Google Account → Security → Third-party apps shows
  AdOne removed after disconnect.

---

## 5. Security & privacy summary for reviewers

- OAuth tokens are encrypted with AES-256-GCM (`TOKEN_ENC_KEY`); only the
  backend decrypts them, and they are never sent to the browser or admin
  views.
- OAuth `state` values are random, single-use, stored hashed, expire in 15
  minutes and are bound to the signed-in user and platform.
- Callback URLs are fixed under `PUBLIC_BASE_URL` and HTTPS-only in production.
- All social data endpoints require a valid session; suspended users are
  rejected on every request by re-checking DB status/role.
- Media lives in a private B2 bucket and is returned only through 15-minute
  signed URLs to signed-in users.
- CORS allows only the configured site origins
  (`CORS_ALLOWED_ORIGINS=https://adoneads.in,https://www.adoneads.in,https://social.adoneads.in`).

---

## 6. What the account owner must do vs. what is already done

### Already done in the repository / deployed service

- [x] Live HTTPS site, legal pages, privacy disclosures and data-deletion page.
- [x] Consent-gated, read-only OAuth implementation for Instagram and YouTube.
- [x] Correct Instagram Unified Login scope names (`instagram_basic`,
  `instagram_manage_insights`) in code-facing docs and configuration guidance.
- [x] Robust permission capture (`/me/permissions` + `/debug_token` fallback),
  stored `client_business_id`/`config_id` metadata, and combined insights
  fallback (`metric_type=total_value`).
- [x] Review icons in `docs/review-assets/`.
- [x] `GET /health` reports both providers configured.

### Only the account owner can do (provider consoles)

1. Replace the legal-entity placeholder in `site.ts` and redeploy before
   recording videos.
2. Meta: business portfolio + business verification, App Settings (icon,
   privacy/terms/deletion URLs, domains), confirm Login for Business config
   `30071936469078711` requests only the two read permissions and the exact
   callback; invite and accept the Instagram Tester; record the screencast;
   submit App Review for both permissions; set app Live after approval.
3. Google: enable both YouTube APIs, fill Branding (name, support email, logo,
   homepage, privacy policy, ToS, authorized domain, contact), add Data Access
   scopes, verify the Web OAuth client redirect URI, verify `adoneads.in` in
   Search Console, publish the app, record the demo video and submit for
   verification.
4. End-to-end test with real non-tester accounts after approval and monitor
   the first connections.
