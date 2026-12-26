package auth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type User struct {
	ID              int64
	UUID            string
	Username        string
	Email           string
	Phone           string
	Role            string
	FullName        string
	Status          string
	PasswordHash    *string
	EmailVerifiedAt *time.Time
	CreatedAt       time.Time
}

func (u *User) DTO() UserDTO {
	return UserDTO{
		UUID:          u.UUID,
		Username:      u.Username,
		Email:         u.Email,
		Phone:         u.Phone,
		Role:          u.Role,
		FullName:      u.FullName,
		Status:        u.Status,
		HasPassword:   u.PasswordHash != nil && *u.PasswordHash != "",
		EmailVerified: u.EmailVerifiedAt != nil,
		CreatedAt:     u.CreatedAt,
	}
}

type OTPRecord struct {
	ID          int64
	Email       string
	Purpose     string
	CodeHash    string
	Payload     json.RawMessage
	Attempts    int
	MaxAttempts int
	ExpiresAt   time.Time
}

type SignupPayload struct {
	FullName     string `json:"full_name"`
	Phone        string `json:"phone"`
	Role         string `json:"role"`
	PasswordHash string `json:"password_hash,omitempty"`
	City         string `json:"city"`
	State        string `json:"state"`
}

// PasswordSignupPayload creates a username/password account with no email
// verification step. Email and username are both optional at the SQL level
// (email is stored as NULL when absent, username is unique when present).
type PasswordSignupPayload struct {
	Username     string
	Email        string
	Phone        string
	Role         string
	FullName     string
	PasswordHash string
	City         string
	State        string
}

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository { return &Repository{pool: pool} }

const userCols = `id, uuid::text, COALESCE(username, ''), COALESCE(email, ''), COALESCE(phone, ''), role, full_name, status, password_hash, email_verified_at, created_at`

func scanUser(row pgx.Row) (*User, error) {
	var u User
	err := row.Scan(
		&u.ID, &u.UUID, &u.Username, &u.Email, &u.Phone, &u.Role, &u.FullName, &u.Status,
		&u.PasswordHash, &u.EmailVerifiedAt, &u.CreatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("auth: load user: %w", err)
	}
	return &u, nil
}

func (r *Repository) ByEmail(ctx context.Context, email string) (*User, error) {
	return scanUser(r.pool.QueryRow(ctx, `SELECT `+userCols+` FROM social_users WHERE email = $1`, email))
}

func (r *Repository) ByUsername(ctx context.Context, username string) (*User, error) {
	return scanUser(r.pool.QueryRow(ctx, `SELECT `+userCols+` FROM social_users WHERE LOWER(username) = LOWER($1)`, username))
}

func (r *Repository) ByID(ctx context.Context, id int64) (*User, error) {
	return scanUser(r.pool.QueryRow(ctx, `SELECT `+userCols+` FROM social_users WHERE id = $1`, id))
}

func (r *Repository) ByUUID(ctx context.Context, uuid string) (*User, error) {
	return scanUser(r.pool.QueryRow(ctx, `SELECT `+userCols+` FROM social_users WHERE uuid = $1`, uuid))
}

// LatestOTP returns the newest unconsumed code for an email+purpose. A missing
// row is ErrOTPNotFound, not a system error.
func (r *Repository) LatestOTP(ctx context.Context, email, purpose string) (*OTPRecord, error) {
	var rec OTPRecord
	err := r.pool.QueryRow(ctx, `SELECT id, email, purpose, code_hash, payload, attempts, max_attempts, expires_at
		FROM social_otp_codes
		WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL
		ORDER BY created_at DESC LIMIT 1`, email, purpose).Scan(
		&rec.ID, &rec.Email, &rec.Purpose, &rec.CodeHash, &rec.Payload, &rec.Attempts, &rec.MaxAttempts, &rec.ExpiresAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrOTPNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("auth: load otp: %w", err)
	}
	return &rec, nil
}

// RecentOTPState returns how long ago the latest code was issued and how many
// codes were issued in the last hour, used to enforce resend limits in the DB.
func (r *Repository) RecentOTPState(ctx context.Context, email, purpose string) (lastAt *time.Time, lastHour int, err error) {
	err = r.pool.QueryRow(ctx, `SELECT
		(SELECT max(created_at) FROM social_otp_codes WHERE email=$1 AND purpose=$2),
		(SELECT count(*) FROM social_otp_codes WHERE email=$1 AND purpose=$2 AND created_at > now() - interval '1 hour')`,
		email, purpose).Scan(&lastAt, &lastHour)
	if err != nil {
		return nil, 0, fmt.Errorf("auth: otp state: %w", err)
	}
	return lastAt, lastHour, nil
}

func (r *Repository) InvalidateOTPs(ctx context.Context, email, purpose string) error {
	_, err := r.pool.Exec(ctx, `UPDATE social_otp_codes SET consumed_at = now()
		WHERE email=$1 AND purpose=$2 AND consumed_at IS NULL`, email, purpose)
	if err != nil {
		return fmt.Errorf("auth: invalidate otp: %w", err)
	}
	return nil
}

func (r *Repository) InsertOTP(ctx context.Context, email, purpose, codeHash string, payload any, expiresAt time.Time) (int64, error) {
	raw, err := json.Marshal(payload)
	if err != nil {
		return 0, fmt.Errorf("auth: marshal otp payload: %w", err)
	}
	var id int64
	err = r.pool.QueryRow(ctx, `INSERT INTO social_otp_codes (email, purpose, code_hash, payload, expires_at)
		VALUES ($1, $2, $3, $4::jsonb, $5) RETURNING id`, email, purpose, codeHash, string(raw), expiresAt).Scan(&id)
	if err != nil {
		return 0, fmt.Errorf("auth: insert otp: %w", err)
	}
	return id, nil
}

func (r *Repository) DeleteOTP(ctx context.Context, id int64) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM social_otp_codes WHERE id = $1`, id)
	return err
}

func (r *Repository) IncrementOTPAttempts(ctx context.Context, id int64) error {
	_, err := r.pool.Exec(ctx, `UPDATE social_otp_codes SET attempts = attempts + 1 WHERE id = $1`, id)
	return err
}

// ConsumeOTP marks a code used in the same statement that checks it is still
// unused, so two concurrent verify calls cannot both create an account.
func (r *Repository) ConsumeOTP(ctx context.Context, id int64) (json.RawMessage, error) {
	var payload json.RawMessage
	err := r.pool.QueryRow(ctx, `UPDATE social_otp_codes SET consumed_at = now()
		WHERE id = $1 AND consumed_at IS NULL RETURNING payload`, id).Scan(&payload)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrOTPNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("auth: consume otp: %w", err)
	}
	return payload, nil
}

// CreateUser inserts the account and its empty profile in one transaction.
func (r *Repository) CreateUser(ctx context.Context, email string, p SignupPayload) (*User, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("auth: begin signup: %w", err)
	}
	defer tx.Rollback(ctx)

	var passwordHash *string
	if p.PasswordHash != "" {
		h := p.PasswordHash
		passwordHash = &h
	}

	var u User
	err = tx.QueryRow(ctx, `INSERT INTO social_users (email, phone, password_hash, role, full_name, email_verified_at)
		VALUES ($1, $2, $3, $4, $5, now())
		RETURNING `+userCols,
		email, p.Phone, passwordHash, p.Role, p.FullName).Scan(
		&u.ID, &u.UUID, &u.Username, &u.Email, &u.Phone, &u.Role, &u.FullName, &u.Status,
		&u.PasswordHash, &u.EmailVerifiedAt, &u.CreatedAt,
	)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return nil, ErrEmailExists
		}
		return nil, fmt.Errorf("auth: create user: %w", err)
	}
	if _, err := tx.Exec(ctx, `INSERT INTO social_profiles (user_id, display_name, city, state)
		VALUES ($1, $2, $3, $4)`, u.ID, p.FullName, p.City, p.State); err != nil {
		return nil, fmt.Errorf("auth: create profile: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("auth: commit signup: %w", err)
	}
	return &u, nil
}

// CreatePasswordUser inserts a username/password account and its empty profile
// in one transaction. Email is stored as NULL when empty; username is required.
func (r *Repository) CreatePasswordUser(ctx context.Context, p PasswordSignupPayload) (*User, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("auth: begin signup: %w", err)
	}
	defer tx.Rollback(ctx)

	var email any
	if p.Email != "" {
		email = p.Email
	}
	var passwordHash *string
	if p.PasswordHash != "" {
		h := p.PasswordHash
		passwordHash = &h
	}

	var u User
	err = tx.QueryRow(ctx, `INSERT INTO social_users (username, email, phone, password_hash, role, full_name)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING `+userCols,
		p.Username, email, p.Phone, passwordHash, p.Role, p.FullName).Scan(
		&u.ID, &u.UUID, &u.Username, &u.Email, &u.Phone, &u.Role, &u.FullName, &u.Status,
		&u.PasswordHash, &u.EmailVerifiedAt, &u.CreatedAt,
	)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			if strings.Contains(pgErr.ConstraintName, "username") {
				return nil, ErrUsernameExists
			}
			return nil, ErrEmailExists
		}
		return nil, fmt.Errorf("auth: create user: %w", err)
	}
	if _, err := tx.Exec(ctx, `INSERT INTO social_profiles (user_id, display_name, city, state)
		VALUES ($1, $2, $3, $4)`, u.ID, p.FullName, p.City, p.State); err != nil {
		return nil, fmt.Errorf("auth: create profile: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("auth: commit signup: %w", err)
	}
	return &u, nil
}

// EnsureAdmin creates the bootstrap admin account only when no admin exists.
// Re-running with a different password does not silently overwrite a password
// an admin has already changed in the UI.
func (r *Repository) EnsureAdmin(ctx context.Context, username, passwordHash, fullName string) (bool, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return false, fmt.Errorf("auth: begin admin bootstrap: %w", err)
	}
	defer tx.Rollback(ctx)

	var count int
	if err := tx.QueryRow(ctx, `SELECT count(*) FROM social_users WHERE role = 'admin'`).Scan(&count); err != nil {
		return false, fmt.Errorf("auth: count admins: %w", err)
	}
	if count > 0 {
		return false, nil
	}
	var u struct {
		id int64
	}
	err = tx.QueryRow(ctx, `INSERT INTO social_users (username, phone, password_hash, role, full_name)
		VALUES ($1, '', $2, 'admin', $3)
		RETURNING id`, username, passwordHash, fullName).Scan(&u.id)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return false, fmt.Errorf("auth: ADMIN_USERNAME %q is already used by another account; choose a different admin username", username)
		}
		return false, fmt.Errorf("auth: create admin: %w", err)
	}
	if _, err := tx.Exec(ctx, `INSERT INTO social_profiles (user_id, display_name) VALUES ($1, $2)
		ON CONFLICT (user_id) DO NOTHING`, u.id, fullName); err != nil {
		return false, fmt.Errorf("auth: create admin profile: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return false, fmt.Errorf("auth: commit admin bootstrap: %w", err)
	}
	return true, nil
}

func (r *Repository) CreateSession(ctx context.Context, userID int64, refreshHash string, expiresAt time.Time, ua, ip string) error {
	if len(ua) > 300 {
		ua = ua[:300]
	}
	_, err := r.pool.Exec(ctx, `INSERT INTO social_sessions (user_id, refresh_hash, expires_at, user_agent, ip)
		VALUES ($1, $2, $3, $4, $5)`, userID, refreshHash, expiresAt, ua, ip)
	if err != nil {
		return fmt.Errorf("auth: create session: %w", err)
	}
	return nil
}

// RotateSession revokes the presented refresh token and creates a replacement
// in one transaction, returning the owning user. Reusing an already-revoked
// token fails because the UPDATE ... WHERE revoked_at IS NULL matches nothing.
func (r *Repository) RotateSession(ctx context.Context, oldHash, newHash string, newExpiry time.Time, ua, ip string) (*User, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("auth: begin refresh: %w", err)
	}
	defer tx.Rollback(ctx)

	var userID int64
	err = tx.QueryRow(ctx, `UPDATE social_sessions SET revoked_at = now()
		WHERE refresh_hash = $1 AND revoked_at IS NULL AND expires_at > now()
		RETURNING user_id`, oldHash).Scan(&userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrInvalidSession
	}
	if err != nil {
		return nil, fmt.Errorf("auth: rotate session: %w", err)
	}
	if len(ua) > 300 {
		ua = ua[:300]
	}
	if _, err := tx.Exec(ctx, `INSERT INTO social_sessions (user_id, refresh_hash, expires_at, user_agent, ip)
		VALUES ($1, $2, $3, $4, $5)`, userID, newHash, newExpiry, ua, ip); err != nil {
		return nil, fmt.Errorf("auth: insert rotated session: %w", err)
	}
	var u User
	err = tx.QueryRow(ctx, `SELECT `+userCols+` FROM social_users WHERE id = $1`, userID).Scan(
		&u.ID, &u.UUID, &u.Username, &u.Email, &u.Phone, &u.Role, &u.FullName, &u.Status,
		&u.PasswordHash, &u.EmailVerifiedAt, &u.CreatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("auth: load refresh user: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, fmt.Errorf("auth: commit refresh: %w", err)
	}
	return &u, nil
}

func (r *Repository) RevokeSession(ctx context.Context, refreshHash string) error {
	_, err := r.pool.Exec(ctx, `UPDATE social_sessions SET revoked_at = now()
		WHERE refresh_hash = $1 AND revoked_at IS NULL`, refreshHash)
	return err
}

func (r *Repository) RevokeAllSessions(ctx context.Context, userID int64) error {
	_, err := r.pool.Exec(ctx, `UPDATE social_sessions SET revoked_at = now()
		WHERE user_id = $1 AND revoked_at IS NULL`, userID)
	return err
}

func (r *Repository) UpdatePassword(ctx context.Context, userID int64, hash string) error {
	_, err := r.pool.Exec(ctx, `UPDATE social_users SET password_hash = $1, updated_at = now() WHERE id = $2`, hash, userID)
	if err != nil {
		return fmt.Errorf("auth: update password: %w", err)
	}
	return nil
}

func (r *Repository) ProfileExists(ctx context.Context, userID int64) (bool, error) {
	var ok bool
	err := r.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM social_profiles WHERE user_id = $1)`, userID).Scan(&ok)
	return ok, err
}
