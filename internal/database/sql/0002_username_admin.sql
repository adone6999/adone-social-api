-- Username/password accounts and the admin role.
--
-- Additive only: existing email/password and advertiser OTP rows keep working.
-- `email` becomes nullable so owner/influencer/admin accounts can be created
-- with just a username and password; advertisers still sign up and sign in by
-- email.

ALTER TABLE social_users ADD COLUMN IF NOT EXISTS username VARCHAR(40);

ALTER TABLE social_users ALTER COLUMN email DROP NOT NULL;

ALTER TABLE social_users DROP CONSTRAINT IF EXISTS social_users_role_check;
ALTER TABLE social_users ADD CONSTRAINT social_users_role_check
    CHECK (role IN ('advertiser', 'owner', 'influencer', 'admin'));

-- Usernames are case-insensitive and unique when present. Existing rows stay
-- NULL until they set one.
CREATE UNIQUE INDEX IF NOT EXISTS social_users_username_lower_key
    ON social_users (LOWER(username))
    WHERE username IS NOT NULL;
