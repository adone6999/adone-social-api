-- Private B2 media keys and OAuth consent audit.
--
-- Additive only: existing external photo/avatar URLs keep working. New
-- uploads store object keys here and are served as short-lived signed URLs.

ALTER TABLE social_billboards ADD COLUMN IF NOT EXISTS photo_keys TEXT[] NOT NULL DEFAULT '{}';

ALTER TABLE social_profiles ADD COLUMN IF NOT EXISTS avatar_key VARCHAR(600) NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS social_oauth_consents (
    id             BIGSERIAL PRIMARY KEY,
    user_id        BIGINT NOT NULL REFERENCES social_users(id) ON DELETE CASCADE,
    platform       VARCHAR(20) NOT NULL,
    policy_version VARCHAR(20) NOT NULL DEFAULT 'v1',
    consented_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    ip             VARCHAR(64) NOT NULL DEFAULT '',
    user_agent     VARCHAR(300) NOT NULL DEFAULT '',
    CONSTRAINT social_oauth_consents_platform_check CHECK (platform IN ('instagram', 'youtube')),
    CONSTRAINT social_oauth_consents_user_platform_key UNIQUE (user_id, platform, policy_version)
);

CREATE INDEX IF NOT EXISTS social_oauth_consents_user_idx
    ON social_oauth_consents (user_id, platform, consented_at DESC);
