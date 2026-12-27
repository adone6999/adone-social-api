package profile

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/adone/adone-social-api/internal/auth"
)

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository { return &Repository{pool: pool} }

const profileCols = `user_id, display_name, company_name, bio, city, state, country, website, avatar_url, avatar_key,
	content_categories, languages, collaboration_types, rate_min, rate_max, industry, is_listed, updated_at`

func scanProfile(row pgx.Row) (*Profile, error) {
	var p Profile
	err := row.Scan(&p.UserID, &p.DisplayName, &p.CompanyName, &p.Bio, &p.City, &p.State, &p.Country,
		&p.Website, &p.AvatarURL, &p.AvatarKey, &p.ContentCategories, &p.Languages, &p.CollaborationTypes,
		&p.RateMin, &p.RateMax, &p.Industry, &p.IsListed, &p.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &p, nil
}

var ErrNotFound = errors.New("profile: not found")

func (r *Repository) Ensure(ctx context.Context, userID int64, displayName string) error {
	_, err := r.pool.Exec(ctx, `INSERT INTO social_profiles (user_id, display_name) VALUES ($1, $2)
		ON CONFLICT (user_id) DO NOTHING`, userID, displayName)
	if err != nil {
		return fmt.Errorf("profile: ensure: %w", err)
	}
	return nil
}

func (r *Repository) GetByUserID(ctx context.Context, userID int64) (*Profile, error) {
	return scanProfile(r.pool.QueryRow(ctx, `SELECT `+profileCols+` FROM social_profiles WHERE user_id=$1`, userID))
}

func (r *Repository) Update(ctx context.Context, p *Profile) (*Profile, error) {
	row := r.pool.QueryRow(ctx, `UPDATE social_profiles SET
		display_name=$2, company_name=$3, bio=$4, city=$5, state=$6, country=$7,
		website=$8, avatar_url=$9, avatar_key=$10, content_categories=$11, languages=$12,
		collaboration_types=$13, rate_min=$14, rate_max=$15, industry=$16,
		is_listed=$17, updated_at=now()
		WHERE user_id=$1
		RETURNING `+profileCols,
		p.UserID, p.DisplayName, p.CompanyName, p.Bio, p.City, p.State, p.Country,
		p.Website, p.AvatarURL, p.AvatarKey, p.ContentCategories, p.Languages,
		p.CollaborationTypes, p.RateMin, p.RateMax, p.Industry, p.IsListed)
	return scanProfile(row)
}

func (r *Repository) UpdateUserIdentity(ctx context.Context, userID int64, fullName, phone string) error {
	_, err := r.pool.Exec(ctx, `UPDATE social_users SET full_name=$2, phone=$3, updated_at=now() WHERE id=$1`, userID, fullName, phone)
	if err != nil {
		return fmt.Errorf("profile: update user: %w", err)
	}
	return nil
}

func (r *Repository) UserByID(ctx context.Context, userID int64) (*auth.User, error) {
	var u auth.User
	err := r.pool.QueryRow(ctx, `SELECT id, uuid::text, COALESCE(username, ''), COALESCE(email, ''), COALESCE(phone, ''), role, full_name, status, password_hash, email_verified_at, created_at
		FROM social_users WHERE id=$1`, userID).Scan(
		&u.ID, &u.UUID, &u.Username, &u.Email, &u.Phone, &u.Role, &u.FullName, &u.Status,
		&u.PasswordHash, &u.EmailVerifiedAt, &u.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &u, nil
}
