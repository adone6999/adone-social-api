-- AdOne Social API — standalone schema.
--
-- Every table is prefixed `social_` so this service can live in its own
-- Supabase project (recommended) or alongside other tables without colliding
-- with the existing AdOne backends. Nothing from the main AdOne database is
-- read or modified here.

CREATE TABLE IF NOT EXISTS social_users (
    id               BIGSERIAL PRIMARY KEY,
    uuid             UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    email            VARCHAR(320) NOT NULL UNIQUE,
    phone            VARCHAR(24)  NOT NULL,
    password_hash    TEXT,
    role             VARCHAR(20)  NOT NULL,
    full_name        VARCHAR(120) NOT NULL,
    status           VARCHAR(20)  NOT NULL DEFAULT 'active',
    email_verified_at TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT social_users_role_check CHECK (role IN ('advertiser', 'owner', 'influencer')),
    CONSTRAINT social_users_status_check CHECK (status IN ('active', 'suspended'))
);

CREATE INDEX IF NOT EXISTS social_users_role_idx ON social_users (role);

-- One row per user. Shared profile fields plus the optional role-specific ones;
-- unused columns for another role stay NULL/empty. Public reads never select
-- email, phone, password_hash or OAuth tokens.
CREATE TABLE IF NOT EXISTS social_profiles (
    user_id             BIGINT PRIMARY KEY REFERENCES social_users(id) ON DELETE CASCADE,
    display_name        VARCHAR(140) NOT NULL DEFAULT '',
    company_name        VARCHAR(160) NOT NULL DEFAULT '',
    bio                 TEXT NOT NULL DEFAULT '',
    city                VARCHAR(100) NOT NULL DEFAULT '',
    state               VARCHAR(100) NOT NULL DEFAULT '',
    country             VARCHAR(100) NOT NULL DEFAULT 'India',
    website             VARCHAR(300) NOT NULL DEFAULT '',
    avatar_url          VARCHAR(600) NOT NULL DEFAULT '',
    -- Influencer fields.
    content_categories  TEXT[] NOT NULL DEFAULT '{}',
    languages           TEXT[] NOT NULL DEFAULT '{}',
    collaboration_types TEXT[] NOT NULL DEFAULT '{}',
    rate_min            BIGINT,
    rate_max            BIGINT,
    -- Advertiser fields.
    industry            VARCHAR(100) NOT NULL DEFAULT '',
    is_listed           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT social_profiles_rate_check CHECK (
        (rate_min IS NULL OR rate_min >= 0) AND
        (rate_max IS NULL OR rate_max >= 0) AND
        (rate_min IS NULL OR rate_max IS NULL OR rate_min <= rate_max)
    )
);

-- Short-lived, single-use email codes. The code is stored as an HMAC digest,
-- never plaintext. Signup details are validated at request time and carried in
-- `payload` until the code is verified, so the account is not created for an
-- email the person does not control.
CREATE TABLE IF NOT EXISTS social_otp_codes (
    id           BIGSERIAL PRIMARY KEY,
    email        VARCHAR(320) NOT NULL,
    purpose      VARCHAR(20)  NOT NULL,
    code_hash    CHAR(64)     NOT NULL,
    payload      JSONB        NOT NULL DEFAULT '{}'::jsonb,
    attempts     INT          NOT NULL DEFAULT 0,
    max_attempts INT          NOT NULL DEFAULT 5,
    expires_at   TIMESTAMPTZ  NOT NULL,
    consumed_at  TIMESTAMPTZ,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT social_otp_purpose_check CHECK (purpose IN ('signup', 'login'))
);

CREATE INDEX IF NOT EXISTS social_otp_email_idx
    ON social_otp_codes (email, purpose, created_at DESC);

-- Refresh tokens are opaque random values stored as sha256 hex. Rotation
-- revokes the old row and inserts a new one; reuse of a revoked token fails.
CREATE TABLE IF NOT EXISTS social_sessions (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT NOT NULL REFERENCES social_users(id) ON DELETE CASCADE,
    refresh_hash  CHAR(64) NOT NULL UNIQUE,
    expires_at    TIMESTAMPTZ NOT NULL,
    revoked_at    TIMESTAMPTZ,
    user_agent    VARCHAR(300) NOT NULL DEFAULT '',
    ip            VARCHAR(64) NOT NULL DEFAULT '',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS social_sessions_user_idx ON social_sessions (user_id);

-- OOH static billboard listings owned by an owner account.
CREATE TABLE IF NOT EXISTS social_billboards (
    id             BIGSERIAL PRIMARY KEY,
    uuid           UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    owner_id       BIGINT NOT NULL REFERENCES social_users(id) ON DELETE CASCADE,
    title          VARCHAR(180) NOT NULL,
    category       VARCHAR(40)  NOT NULL,
    description    TEXT NOT NULL DEFAULT '',
    address        VARCHAR(300) NOT NULL DEFAULT '',
    city           VARCHAR(100) NOT NULL,
    state          VARCHAR(100) NOT NULL,
    pincode        VARCHAR(12)  NOT NULL DEFAULT '',
    latitude       DOUBLE PRECISION,
    longitude      DOUBLE PRECISION,
    width_ft       NUMERIC(8, 2),
    height_ft      NUMERIC(8, 2),
    illuminated    BOOLEAN NOT NULL DEFAULT FALSE,
    availability   VARCHAR(20) NOT NULL DEFAULT 'available',
    available_from DATE,
    price_type     VARCHAR(12) NOT NULL DEFAULT 'none',
    price_min      BIGINT,
    price_max      BIGINT,
    price_unit     VARCHAR(40) NOT NULL DEFAULT 'per month',
    currency       VARCHAR(3)  NOT NULL DEFAULT 'INR',
    photo_urls     TEXT[] NOT NULL DEFAULT '{}',
    is_active      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT social_billboards_category_check CHECK (category IN (
        'hoarding', 'billboard', 'unipole', 'wall_wrap', 'gantry',
        'bus_shelter', 'bridge_panel', 'other'
    )),
    CONSTRAINT social_billboards_availability_check CHECK (availability IN ('available', 'booked', 'coming_soon')),
    CONSTRAINT social_billboards_price_check CHECK (
        (price_type = 'none' AND price_min IS NULL AND price_max IS NULL) OR
        (price_type = 'fixed' AND price_min IS NOT NULL AND price_max IS NULL AND price_min >= 0) OR
        (price_type = 'range' AND price_min IS NOT NULL AND price_max IS NOT NULL AND price_min >= 0 AND price_min <= price_max)
    ),
    CONSTRAINT social_billboards_coords_check CHECK (
        (latitude IS NULL AND longitude IS NULL) OR
        (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
    )
);

CREATE INDEX IF NOT EXISTS social_billboards_owner_idx ON social_billboards (owner_id);
CREATE INDEX IF NOT EXISTS social_billboards_public_idx ON social_billboards (city, category) WHERE is_active = TRUE;

-- Connected Instagram / YouTube accounts, one per (user, platform).
CREATE TABLE IF NOT EXISTS social_connected_accounts (
    id                        BIGSERIAL PRIMARY KEY,
    uuid                      UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    user_id                   BIGINT NOT NULL REFERENCES social_users(id) ON DELETE CASCADE,
    platform                  VARCHAR(20) NOT NULL,
    platform_user_id          VARCHAR(160) NOT NULL,
    username                  VARCHAR(200) NOT NULL DEFAULT '',
    display_name              VARCHAR(200) NOT NULL DEFAULT '',
    profile_image_url         VARCHAR(800) NOT NULL DEFAULT '',
    scopes                    TEXT[] NOT NULL DEFAULT '{}',
    access_token_ciphertext   BYTEA,
    refresh_token_ciphertext  BYTEA,
    access_token_expires_at   TIMESTAMPTZ,
    status                    VARCHAR(20) NOT NULL DEFAULT 'connected',
    -- Verified headline metric (Instagram followers / YouTube subscribers).
    -- NULL when the provider omitted it (e.g. hidden subscriber count), never 0.
    followers                 BIGINT,
    media_count               BIGINT,
    profile                   JSONB NOT NULL DEFAULT '{}'::jsonb,
    analytics                 JSONB NOT NULL DEFAULT '{}'::jsonb,
    media                     JSONB NOT NULL DEFAULT '[]'::jsonb,
    connected_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_synced_at            TIMESTAMPTZ,
    last_error                TEXT,
    created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT social_connected_platform_check CHECK (platform IN ('instagram', 'youtube')),
    CONSTRAINT social_connected_status_check CHECK (status IN ('connected', 'expired', 'revoked', 'error')),
    CONSTRAINT social_connected_user_platform_key UNIQUE (user_id, platform),
    CONSTRAINT social_connected_platform_user_key UNIQUE (platform, platform_user_id)
);

-- Append-only history of verified metrics. A hidden subscriber count is NULL,
-- never 0.
CREATE TABLE IF NOT EXISTS social_metric_snapshots (
    id                BIGSERIAL PRIMARY KEY,
    social_account_id BIGINT NOT NULL REFERENCES social_connected_accounts(id) ON DELETE CASCADE,
    captured_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    provenance        VARCHAR(20) NOT NULL DEFAULT 'oauth',
    followers         BIGINT,
    subscribers       BIGINT,
    media_count       BIGINT,
    metrics           JSONB NOT NULL DEFAULT '{}'::jsonb,
    error             TEXT,
    CONSTRAINT social_metric_provenance_check CHECK (provenance IN ('oauth', 'screenshot', 'manual')),
    CONSTRAINT social_metric_numbers_check CHECK (
        (followers IS NULL OR followers >= 0) AND
        (subscribers IS NULL OR subscribers >= 0) AND
        (media_count IS NULL OR media_count >= 0)
    )
);

CREATE INDEX IF NOT EXISTS social_metric_snapshots_account_idx
    ON social_metric_snapshots (social_account_id, captured_at DESC);

-- Single-use, hashed OAuth state rows. Prevents a forged callback binding an
-- attacker's social account to a user's profile.
CREATE TABLE IF NOT EXISTS social_oauth_states (
    id             BIGSERIAL PRIMARY KEY,
    state_hash     CHAR(64) NOT NULL UNIQUE,
    user_id        BIGINT NOT NULL REFERENCES social_users(id) ON DELETE CASCADE,
    platform       VARCHAR(20) NOT NULL,
    redirect_after VARCHAR(300) NOT NULL DEFAULT '/dashboard',
    expires_at     TIMESTAMPTZ NOT NULL,
    consumed_at    TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT social_oauth_states_platform_check CHECK (platform IN ('instagram', 'youtube'))
);

CREATE INDEX IF NOT EXISTS social_oauth_states_expiry_idx
    ON social_oauth_states (expires_at) WHERE consumed_at IS NULL;
