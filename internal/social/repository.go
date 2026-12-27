package social

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type State struct {
	UserID        int64
	Platform      string
	RedirectAfter string
}

type Account struct {
	ID              int64
	UUID            string
	UserID          int64
	Platform        string
	PlatformUserID  string
	Username        string
	DisplayName     string
	ProfileImageURL string
	Scopes          []string
	AccessCipher    []byte
	RefreshCipher   []byte
	AccessExpiresAt *time.Time
	Status          string
	Followers       *int64
	MediaCount      *int64
	Profile         json.RawMessage
	Analytics       json.RawMessage
	Media           json.RawMessage
	ConnectedAt     time.Time
	LastSyncedAt    *time.Time
	LastError       string
}

type UpsertAccount struct {
	UserID          int64
	Platform        string
	PlatformUserID  string
	Username        string
	DisplayName     string
	ProfileImageURL string
	Scopes          []string
	AccessCipher    []byte
	RefreshCipher   []byte
	AccessExpiresAt *time.Time
	Status          string
	Followers       *int64
	MediaCount      *int64
	Profile         json.RawMessage
	Analytics       json.RawMessage
	Media           json.RawMessage
	LastError       string
}

type SnapshotInsert struct {
	AccountID   int64
	Followers   *int64
	Subscribers *int64
	MediaCount  *int64
	Metrics     json.RawMessage
	Error       string
}

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository { return &Repository{pool: pool} }

var (
	ErrNotFound   = errors.New("social: not found")
	ErrAccountUse = errors.New("social: social account already linked to another user")
)

const accountCols = `id, uuid::text, user_id, platform, platform_user_id, username, display_name,
	profile_image_url, scopes, access_token_ciphertext, refresh_token_ciphertext,
	access_token_expires_at, status, followers, media_count, profile, analytics, media,
	connected_at, last_synced_at, COALESCE(last_error, '')`

func scanAccount(row pgx.Row) (*Account, error) {
	var a Account
	err := row.Scan(&a.ID, &a.UUID, &a.UserID, &a.Platform, &a.PlatformUserID, &a.Username,
		&a.DisplayName, &a.ProfileImageURL, &a.Scopes, &a.AccessCipher, &a.RefreshCipher,
		&a.AccessExpiresAt, &a.Status, &a.Followers, &a.MediaCount, &a.Profile, &a.Analytics,
		&a.Media, &a.ConnectedAt, &a.LastSyncedAt, &a.LastError)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &a, nil
}

func (r *Repository) CreateState(ctx context.Context, userID int64, platform, stateHash, redirectAfter string, expiresAt time.Time) error {
	_, err := r.pool.Exec(ctx, `INSERT INTO social_oauth_states (state_hash, user_id, platform, redirect_after, expires_at)
		VALUES ($1, $2, $3, $4, $5)`, stateHash, userID, platform, redirectAfter, expiresAt)
	if err != nil {
		return fmt.Errorf("social: create state: %w", err)
	}
	return nil
}

// ConsumeState checks and consumes in one statement: a replayed callback
// matches nothing.
func (r *Repository) ConsumeState(ctx context.Context, stateHash, platform string) (*State, error) {
	var s State
	err := r.pool.QueryRow(ctx, `UPDATE social_oauth_states SET consumed_at = now()
		WHERE state_hash = $1 AND platform = $2 AND consumed_at IS NULL AND expires_at > now()
		RETURNING user_id, platform, redirect_after`, stateHash, platform).Scan(&s.UserID, &s.Platform, &s.RedirectAfter)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("social: consume state: %w", err)
	}
	return &s, nil
}

func (r *Repository) UpsertAccount(ctx context.Context, in UpsertAccount) (*Account, error) {
	row := r.pool.QueryRow(ctx, `INSERT INTO social_connected_accounts
		(user_id, platform, platform_user_id, username, display_name, profile_image_url, scopes,
		 access_token_ciphertext, refresh_token_ciphertext, access_token_expires_at, status,
		 followers, media_count, profile, analytics, media, last_synced_at, last_error, updated_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,now(),$17,now())
		ON CONFLICT (user_id, platform) DO UPDATE SET
		 platform_user_id=EXCLUDED.platform_user_id, username=EXCLUDED.username,
		 display_name=EXCLUDED.display_name, profile_image_url=EXCLUDED.profile_image_url,
		 scopes=EXCLUDED.scopes, access_token_ciphertext=EXCLUDED.access_token_ciphertext,
		 refresh_token_ciphertext=COALESCE(EXCLUDED.refresh_token_ciphertext, social_connected_accounts.refresh_token_ciphertext),
		 access_token_expires_at=EXCLUDED.access_token_expires_at, status=EXCLUDED.status,
		 followers=EXCLUDED.followers, media_count=EXCLUDED.media_count,
		 profile=EXCLUDED.profile, analytics=EXCLUDED.analytics, media=EXCLUDED.media,
		 last_synced_at=now(), last_error=EXCLUDED.last_error, updated_at=now()
		RETURNING `+accountCols,
		in.UserID, in.Platform, in.PlatformUserID, in.Username, in.DisplayName, in.ProfileImageURL, in.Scopes,
		in.AccessCipher, in.RefreshCipher, in.AccessExpiresAt, in.Status,
		in.Followers, in.MediaCount, string(in.Profile), string(in.Analytics), string(in.Media), in.LastError)
	a, err := scanAccount(row)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return nil, ErrAccountUse
		}
		return nil, fmt.Errorf("social: upsert account: %w", err)
	}
	return a, nil
}

func (r *Repository) GetForUser(ctx context.Context, userID int64, platform string) (*Account, error) {
	return scanAccount(r.pool.QueryRow(ctx, `SELECT `+accountCols+` FROM social_connected_accounts
		WHERE user_id=$1 AND platform=$2`, userID, platform))
}

func (r *Repository) ListForUser(ctx context.Context, userID int64) ([]*Account, error) {
	rows, err := r.pool.Query(ctx, `SELECT `+accountCols+` FROM social_connected_accounts
		WHERE user_id=$1 ORDER BY platform`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []*Account
	for rows.Next() {
		a, err := scanAccount(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

func (r *Repository) UpdateTokens(ctx context.Context, accountID int64, accessCipher, refreshCipher []byte, expiresAt *time.Time, status, lastErr string) error {
	_, err := r.pool.Exec(ctx, `UPDATE social_connected_accounts SET
		access_token_ciphertext=$2,
		refresh_token_ciphertext=COALESCE($3, refresh_token_ciphertext),
		access_token_expires_at=$4, status=$5, last_error=$6, updated_at=now()
		WHERE id=$1`, accountID, accessCipher, refreshCipher, expiresAt, status, lastErr)
	return err
}

func (r *Repository) UpdateData(ctx context.Context, in UpsertAccount, accountID int64) error {
	_, err := r.pool.Exec(ctx, `UPDATE social_connected_accounts SET
		platform_user_id=$2, username=$3, display_name=$4, profile_image_url=$5, scopes=$6,
		status=$7, followers=$8, media_count=$9, profile=$10, analytics=$11, media=$12,
		last_error=$13, last_synced_at=now(), updated_at=now()
		WHERE id=$1`,
		accountID, in.PlatformUserID, in.Username, in.DisplayName, in.ProfileImageURL, in.Scopes,
		in.Status, in.Followers, in.MediaCount, string(in.Profile), string(in.Analytics), string(in.Media), in.LastError)
	return err
}

func (r *Repository) SetStatus(ctx context.Context, accountID int64, status, lastErr string) error {
	_, err := r.pool.Exec(ctx, `UPDATE social_connected_accounts SET status=$2, last_error=$3, updated_at=now() WHERE id=$1`, accountID, status, lastErr)
	return err
}

func (r *Repository) InsertSnapshot(ctx context.Context, in SnapshotInsert) error {
	_, err := r.pool.Exec(ctx, `INSERT INTO social_metric_snapshots
		(social_account_id, provenance, followers, subscribers, media_count, metrics, error)
		VALUES ($1, 'oauth', $2, $3, $4, $5, $6)`,
		in.AccountID, in.Followers, in.Subscribers, in.MediaCount, string(in.Metrics), in.Error)
	return err
}

func (r *Repository) DeleteAccount(ctx context.Context, userID int64, platform string) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM social_connected_accounts WHERE user_id=$1 AND platform=$2`, userID, platform)
	return err
}

// HasConsent reports whether the user has an explicit consent row for this
// platform and policy version.
func (r *Repository) HasConsent(ctx context.Context, userID int64, platform, version string) (bool, error) {
	var ok bool
	err := r.pool.QueryRow(ctx, `SELECT EXISTS(
		SELECT 1 FROM social_oauth_consents WHERE user_id=$1 AND platform=$2 AND policy_version=$3
	)`, userID, platform, version).Scan(&ok)
	return ok, err
}

// RecordConsent stores or refreshes the user's explicit consent audit row.
func (r *Repository) RecordConsent(ctx context.Context, userID int64, platform, version, ip, userAgent string) error {
	_, err := r.pool.Exec(ctx, `INSERT INTO social_oauth_consents (user_id, platform, policy_version, ip, user_agent)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (user_id, platform, policy_version) DO UPDATE SET
			consented_at = now(), ip = EXCLUDED.ip, user_agent = EXCLUDED.user_agent`,
		userID, platform, version, ip, userAgent)
	if err != nil {
		return fmt.Errorf("social: record consent: %w", err)
	}
	return nil
}
