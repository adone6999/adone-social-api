// Package admin serves the admin dashboard and management API. It is guarded
// by RequireAuth + RequireRole("admin") at the router. Tokens and ciphertext
// are never selected: only a has_access_token boolean and expiry metadata leave
// the service, because an admin dashboard has no reason to see OAuth secrets.
package admin

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"

	"github.com/adone/adone-social-api/internal/auth"
	"github.com/adone/adone-social-api/internal/billboard"
	"github.com/adone/adone-social-api/internal/catalog"
	"github.com/adone/adone-social-api/internal/media"
	"github.com/adone/adone-social-api/pkg/response"
)

type Service struct {
	pool      *pgxpool.Pool
	billboard *billboard.Service
	signer    *media.Signer
	log       *slog.Logger
}

func NewService(pool *pgxpool.Pool, bb *billboard.Service, signer *media.Signer, log *slog.Logger) *Service {
	return &Service{pool: pool, billboard: bb, signer: signer, log: log}
}

// AppError carries an HTTP status, message and optional field errors.
type AppError struct {
	Status  int
	Message string
	Fields  map[string]string
}

func (e *AppError) Error() string { return e.Message }

type Overview struct {
	UsersTotal              int            `json:"users_total"`
	UsersByRole             map[string]int `json:"users_by_role"`
	UsersActive             int            `json:"users_active"`
	UsersSuspended          int            `json:"users_suspended"`
	ProfilesTotal           int            `json:"profiles_total"`
	BillboardsTotal         int            `json:"billboards_total"`
	BillboardsActive        int            `json:"billboards_active"`
	SocialAccountsTotal     int            `json:"social_accounts_total"`
	SocialAccountsConnected int            `json:"social_accounts_connected"`
	MetricSnapshotsTotal    int            `json:"metric_snapshots_total"`
}

type Profile struct {
	DisplayName        string    `json:"display_name"`
	CompanyName        string    `json:"company_name"`
	Bio                string    `json:"bio"`
	City               string    `json:"city"`
	State              string    `json:"state"`
	Country            string    `json:"country"`
	Website            string    `json:"website"`
	AvatarURL          string    `json:"avatar_url"`
	AvatarKey          string    `json:"avatar_key,omitempty"`
	ContentCategories  []string  `json:"content_categories"`
	Languages          []string  `json:"languages"`
	CollaborationTypes []string  `json:"collaboration_types"`
	RateMin            *int64    `json:"rate_min"`
	RateMax            *int64    `json:"rate_max"`
	Industry           string    `json:"industry"`
	IsListed           bool      `json:"is_listed"`
	CreatedAt          time.Time `json:"created_at"`
	UpdatedAt          time.Time `json:"updated_at"`
}

type SocialAccount struct {
	UserUUID             string          `json:"user_uuid,omitempty"`
	UserFullName         string          `json:"user_full_name,omitempty"`
	UserUsername         string          `json:"user_username,omitempty"`
	UserEmail            string          `json:"user_email,omitempty"`
	UserRole             string          `json:"user_role,omitempty"`
	UUID                 string          `json:"uuid"`
	Platform             string          `json:"platform"`
	PlatformUserID       string          `json:"platform_user_id"`
	Username             string          `json:"username"`
	DisplayName          string          `json:"display_name"`
	ProfileImageURL      string          `json:"profile_image_url"`
	Scopes               []string        `json:"scopes"`
	Status               string          `json:"status"`
	Followers            *int64          `json:"followers"`
	MediaCount           *int64          `json:"media_count"`
	Profile              json.RawMessage `json:"profile"`
	Analytics            json.RawMessage `json:"analytics"`
	Media                json.RawMessage `json:"media"`
	ConnectedAt          time.Time       `json:"connected_at"`
	LastSyncedAt         *time.Time      `json:"last_synced_at"`
	LastError            string          `json:"last_error"`
	HasAccessToken       bool            `json:"has_access_token"`
	AccessTokenExpiresAt *time.Time      `json:"access_token_expires_at"`
	UpdatedAt            time.Time       `json:"updated_at"`
	Snapshots            []Snapshot      `json:"snapshots,omitempty"`
}

type Snapshot struct {
	ID          int64           `json:"id"`
	CapturedAt  time.Time       `json:"captured_at"`
	Provenance  string          `json:"provenance"`
	Followers   *int64          `json:"followers"`
	Subscribers *int64          `json:"subscribers"`
	MediaCount  *int64          `json:"media_count"`
	Metrics     json.RawMessage `json:"metrics"`
	Error       string          `json:"error"`
}

type User struct {
	UUID           string          `json:"uuid"`
	Username       string          `json:"username"`
	Email          string          `json:"email"`
	Phone          string          `json:"phone"`
	Role           string          `json:"role"`
	FullName       string          `json:"full_name"`
	Status         string          `json:"status"`
	HasPassword    bool            `json:"has_password"`
	EmailVerified  bool            `json:"email_verified"`
	CreatedAt      time.Time       `json:"created_at"`
	UpdatedAt      time.Time       `json:"updated_at"`
	Profile        *Profile        `json:"profile"`
	BillboardCount int             `json:"billboard_count"`
	Billboards     []billboard.DTO `json:"billboards,omitempty"`
	SocialAccounts []SocialAccount `json:"social_accounts"`
}

type UserPage struct {
	Items      []User `json:"items"`
	Page       int    `json:"page"`
	PerPage    int    `json:"per_page"`
	Total      int    `json:"total"`
	TotalPages int    `json:"total_pages"`
}

type UserFilter struct {
	Q       string
	Role    string
	Status  string
	Page    int
	PerPage int
}

func (s *Service) Overview(ctx context.Context) (*Overview, error) {
	o := &Overview{UsersByRole: map[string]int{}}
	rows, err := s.pool.Query(ctx, `SELECT role, count(*) FROM social_users GROUP BY role`)
	if err != nil {
		return nil, err
	}
	for rows.Next() {
		var role string
		var n int
		if err := rows.Scan(&role, &n); err != nil {
			rows.Close()
			return nil, err
		}
		o.UsersByRole[role] = n
		o.UsersTotal += n
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return nil, err
	}
	rows.Close()
	if err := s.pool.QueryRow(ctx, `SELECT
		(SELECT count(*) FROM social_users WHERE status='active'),
		(SELECT count(*) FROM social_users WHERE status='suspended'),
		(SELECT count(*) FROM social_profiles),
		(SELECT count(*) FROM social_billboards),
		(SELECT count(*) FROM social_billboards WHERE is_active=TRUE),
		(SELECT count(*) FROM social_connected_accounts),
		(SELECT count(*) FROM social_connected_accounts WHERE status='connected'),
		(SELECT count(*) FROM social_metric_snapshots)`).Scan(
		&o.UsersActive, &o.UsersSuspended, &o.ProfilesTotal,
		&o.BillboardsTotal, &o.BillboardsActive,
		&o.SocialAccountsTotal, &o.SocialAccountsConnected, &o.MetricSnapshotsTotal,
	); err != nil {
		return nil, err
	}
	return o, nil
}

const userCols = `id, uuid::text, COALESCE(username, ''), COALESCE(email, ''), COALESCE(phone, ''),
	role, full_name, status, (password_hash IS NOT NULL AND password_hash <> ''),
	(email_verified_at IS NOT NULL), created_at, updated_at`

const userColsU = `u.id, u.uuid::text, COALESCE(u.username, ''), COALESCE(u.email, ''), COALESCE(u.phone, ''),
	u.role, u.full_name, u.status, (u.password_hash IS NOT NULL AND u.password_hash <> ''),
	(u.email_verified_at IS NOT NULL), u.created_at, u.updated_at`

func scanUser(row pgx.Row) (*User, int64, error) {
	var u User
	var id int64
	err := row.Scan(&id, &u.UUID, &u.Username, &u.Email, &u.Phone, &u.Role, &u.FullName,
		&u.Status, &u.HasPassword, &u.EmailVerified, &u.CreatedAt, &u.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, 0, pgx.ErrNoRows
	}
	if err != nil {
		return nil, 0, err
	}
	return &u, id, nil
}

func (s *Service) ListUsers(ctx context.Context, f UserFilter) (*UserPage, error) {
	if f.Page < 1 {
		f.Page = 1
	}
	if f.PerPage < 1 || f.PerPage > 100 {
		f.PerPage = 50
	}
	where := []string{"1=1"}
	args := []any{}
	if q := strings.TrimSpace(f.Q); q != "" {
		args = append(args, "%"+escapeLike(q)+"%")
		n := len(args)
		where = append(where, fmt.Sprintf(`(u.username ILIKE $%d ESCAPE '\' OR u.email ILIKE $%d ESCAPE '\' OR u.full_name ILIKE $%d ESCAPE '\' OR u.phone ILIKE $%d ESCAPE '\')`, n, n, n, n))
	}
	if r := strings.TrimSpace(f.Role); r != "" {
		args = append(args, r)
		where = append(where, fmt.Sprintf("u.role = $%d", len(args)))
	}
	if st := strings.TrimSpace(f.Status); st != "" {
		args = append(args, st)
		where = append(where, fmt.Sprintf("u.status = $%d", len(args)))
	}
	whereSQL := strings.Join(where, " AND ")

	var total int
	if err := s.pool.QueryRow(ctx, `SELECT count(*) FROM social_users u WHERE `+whereSQL, args...).Scan(&total); err != nil {
		return nil, err
	}
	args = append(args, f.PerPage, (f.Page-1)*f.PerPage)
	limitPos := len(args) - 1
	offsetPos := len(args)
	rows, err := s.pool.Query(ctx, `SELECT `+userColsU+` FROM social_users u WHERE `+whereSQL+`
		ORDER BY u.created_at DESC LIMIT $`+fmt.Sprint(limitPos)+` OFFSET $`+fmt.Sprint(offsetPos), args...)
	if err != nil {
		return nil, err
	}
	type rec struct {
		id int64
		u  User
	}
	var recs []rec
	var ids []int64
	for rows.Next() {
		u, id, err := scanUser(rows)
		if err != nil {
			rows.Close()
			return nil, err
		}
		recs = append(recs, rec{id: id, u: *u})
		ids = append(ids, id)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return nil, err
	}
	rows.Close()

	profiles, err := s.profilesByUserIDs(ctx, ids)
	if err != nil {
		return nil, err
	}
	socials, err := s.socialsByUserIDs(ctx, ids, false)
	if err != nil {
		return nil, err
	}
	counts, err := s.billboardCounts(ctx, ids)
	if err != nil {
		return nil, err
	}
	items := make([]User, 0, len(recs))
	for _, r := range recs {
		u := r.u
		u.Profile = profiles[r.id]
		u.SocialAccounts = socials[r.id]
		if u.SocialAccounts == nil {
			u.SocialAccounts = []SocialAccount{}
		}
		u.BillboardCount = counts[r.id]
		items = append(items, u)
	}
	totalPages := 0
	if total > 0 {
		totalPages = (total + f.PerPage - 1) / f.PerPage
	}
	return &UserPage{Items: items, Page: f.Page, PerPage: f.PerPage, Total: total, TotalPages: totalPages}, nil
}

func (s *Service) GetUser(ctx context.Context, uuid string) (*User, error) {
	u, id, err := scanUser(s.pool.QueryRow(ctx, `SELECT `+userCols+` FROM social_users WHERE uuid=$1`, uuid))
	if err != nil {
		return nil, err
	}
	profiles, err := s.profilesByUserIDs(ctx, []int64{id})
	if err != nil {
		return nil, err
	}
	u.Profile = profiles[id]
	socials, err := s.socialsByUserIDs(ctx, []int64{id}, true)
	if err != nil {
		return nil, err
	}
	if socials[id] == nil {
		u.SocialAccounts = []SocialAccount{}
	} else {
		u.SocialAccounts = socials[id]
	}
	bbs, err := s.billboard.ListAllByOwner(ctx, id)
	if err != nil {
		return nil, err
	}
	u.Billboards = bbs
	u.BillboardCount = len(bbs)
	return u, nil
}

func (s *Service) ListBillboards(ctx context.Context, q string, active *bool, page, perPage int) (*billboard.Page, error) {
	return s.billboard.ListAll(ctx, q, active, page, perPage)
}

func (s *Service) ListSocialAccounts(ctx context.Context) ([]SocialAccount, error) {
	rows, err := s.pool.Query(ctx, `SELECT u.uuid::text, u.full_name, COALESCE(u.username, ''), COALESCE(u.email, ''), u.role,
		a.uuid::text, a.platform, a.platform_user_id, a.username, a.display_name,
		a.profile_image_url, a.scopes, a.status, a.followers, a.media_count, a.profile, a.analytics, a.media,
		a.connected_at, a.last_synced_at, COALESCE(a.last_error, ''), (a.access_token_ciphertext IS NOT NULL),
		a.access_token_expires_at, a.updated_at
		FROM social_connected_accounts a JOIN social_users u ON u.id=a.user_id ORDER BY a.updated_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []SocialAccount{}
	for rows.Next() {
		var a SocialAccount
		if err := rows.Scan(&a.UserUUID, &a.UserFullName, &a.UserUsername, &a.UserEmail, &a.UserRole,
			&a.UUID, &a.Platform, &a.PlatformUserID, &a.Username, &a.DisplayName,
			&a.ProfileImageURL, &a.Scopes, &a.Status, &a.Followers, &a.MediaCount, &a.Profile, &a.Analytics,
			&a.Media, &a.ConnectedAt, &a.LastSyncedAt, &a.LastError, &a.HasAccessToken,
			&a.AccessTokenExpiresAt, &a.UpdatedAt); err != nil {
			return nil, err
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

func (s *Service) profilesByUserIDs(ctx context.Context, ids []int64) (map[int64]*Profile, error) {
	out := map[int64]*Profile{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := s.pool.Query(ctx, `SELECT user_id, display_name, company_name, bio, city, state, country,
		website, avatar_url, avatar_key, content_categories, languages, collaboration_types, rate_min, rate_max,
		industry, is_listed, created_at, updated_at
		FROM social_profiles WHERE user_id = ANY($1)`, ids)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var uid int64
		var p Profile
		if err := rows.Scan(&uid, &p.DisplayName, &p.CompanyName, &p.Bio, &p.City, &p.State, &p.Country,
			&p.Website, &p.AvatarURL, &p.AvatarKey, &p.ContentCategories, &p.Languages, &p.CollaborationTypes,
			&p.RateMin, &p.RateMax, &p.Industry, &p.IsListed, &p.CreatedAt, &p.UpdatedAt); err != nil {
			return nil, err
		}
		if p.AvatarKey != "" {
			if signed := s.signer.Sign(p.AvatarKey); signed != "" {
				p.AvatarURL = signed
			}
		}
		if p.ContentCategories == nil {
			p.ContentCategories = []string{}
		}
		if p.Languages == nil {
			p.Languages = []string{}
		}
		if p.CollaborationTypes == nil {
			p.CollaborationTypes = []string{}
		}
		out[uid] = &p
	}
	return out, rows.Err()
}

func (s *Service) socialsByUserIDs(ctx context.Context, ids []int64, withSnapshots bool) (map[int64][]SocialAccount, error) {
	out := map[int64][]SocialAccount{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := s.pool.Query(ctx, `SELECT user_id, id, uuid::text, platform, platform_user_id, username, display_name,
		profile_image_url, scopes, status, followers, media_count, profile, analytics, media,
		connected_at, last_synced_at, COALESCE(last_error, ''), (access_token_ciphertext IS NOT NULL),
		access_token_expires_at, updated_at
		FROM social_connected_accounts WHERE user_id = ANY($1) ORDER BY platform`, ids)
	if err != nil {
		return nil, err
	}
	type accountRow struct {
		userID    int64
		accountID int64
		acc       SocialAccount
	}
	var recs []accountRow
	for rows.Next() {
		var a SocialAccount
		var uid, aid int64
		if err := rows.Scan(&uid, &aid, &a.UUID, &a.Platform, &a.PlatformUserID, &a.Username, &a.DisplayName,
			&a.ProfileImageURL, &a.Scopes, &a.Status, &a.Followers, &a.MediaCount, &a.Profile, &a.Analytics,
			&a.Media, &a.ConnectedAt, &a.LastSyncedAt, &a.LastError, &a.HasAccessToken,
			&a.AccessTokenExpiresAt, &a.UpdatedAt); err != nil {
			rows.Close()
			return nil, err
		}
		recs = append(recs, accountRow{userID: uid, accountID: aid, acc: a})
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return nil, err
	}
	rows.Close()
	for _, r := range recs {
		if withSnapshots {
			snaps, err := s.snapshotsForAccount(ctx, r.accountID)
			if err != nil {
				return nil, err
			}
			r.acc.Snapshots = snaps
		}
		out[r.userID] = append(out[r.userID], r.acc)
	}
	return out, nil
}

func (s *Service) snapshotsForAccount(ctx context.Context, accountID int64) ([]Snapshot, error) {
	rows, err := s.pool.Query(ctx, `SELECT id, captured_at, provenance, followers, subscribers, media_count, metrics, COALESCE(error, '')
		FROM social_metric_snapshots WHERE social_account_id=$1 ORDER BY captured_at DESC LIMIT 50`, accountID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Snapshot{}
	for rows.Next() {
		var sn Snapshot
		if err := rows.Scan(&sn.ID, &sn.CapturedAt, &sn.Provenance, &sn.Followers, &sn.Subscribers,
			&sn.MediaCount, &sn.Metrics, &sn.Error); err != nil {
			return nil, err
		}
		out = append(out, sn)
	}
	return out, rows.Err()
}

func (s *Service) billboardCounts(ctx context.Context, ids []int64) (map[int64]int, error) {
	out := map[int64]int{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := s.pool.Query(ctx, `SELECT owner_id, count(*) FROM social_billboards WHERE owner_id = ANY($1) GROUP BY owner_id`, ids)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var id int64
		var n int
		if err := rows.Scan(&id, &n); err != nil {
			return nil, err
		}
		out[id] = n
	}
	return out, rows.Err()
}

func escapeLike(s string) string {
	r := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	return r.Replace(s)
}

var (
	adminUsernamePattern = regexp.MustCompile(`^[a-z0-9][a-z0-9_.-]{2,29}$`)
	adminEmailPattern    = regexp.MustCompile(`^[a-z0-9.!#$%&'*+/=?^_` + "`" + `{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$`)
)

func isHTTPURL(raw string) bool {
	if raw == "" {
		return true
	}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "http" && u.Scheme != "https" {
		return false
	}
	return u.Host != ""
}

func normalizePhone(s string) (string, bool) {
	s = strings.TrimSpace(s)
	var b strings.Builder
	plus := strings.HasPrefix(s, "+")
	for _, r := range s {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}
	digits := b.String()
	if len(digits) < 10 || len(digits) > 15 {
		return "", false
	}
	if plus {
		return "+" + digits, true
	}
	return digits, true
}

func stringPtr(v string) *string { return &v }

type UpdateUserRequest struct {
	FullName *string `json:"full_name"`
	Username *string `json:"username"`
	Email    *string `json:"email"`
	Phone    *string `json:"phone"`
	Role     *string `json:"role"`
	Status   *string `json:"status"`
	Password *string `json:"password"`
}

// UpdateUser edits any account's identity, role, status or password. It
// refuses to suspend the caller, remove the caller's own admin role, or leave
// the platform with no active admin.
func (s *Service) UpdateUser(ctx context.Context, actorUUID, targetUUID string, req UpdateUserRequest) (*User, error) {
	var id int64
	var username, email, phone, role, fullName, status string
	err := s.pool.QueryRow(ctx, `SELECT id, COALESCE(username,''), COALESCE(email,''), COALESCE(phone,''),
		role, full_name, status FROM social_users WHERE uuid=$1`, targetUUID).
		Scan(&id, &username, &email, &phone, &role, &fullName, &status)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, &AppError{Status: http.StatusNotFound, Message: "User not found."}
	}
	if err != nil {
		return nil, err
	}
	fields := map[string]string{}
	newUsername, newEmail, newPhone, newRole, newStatus, newFullName := username, email, phone, role, status, fullName
	newPasswordHash := ""

	if req.FullName != nil {
		v := strings.TrimSpace(*req.FullName)
		if l := utf8.RuneCountInString(v); l < 2 || l > 120 {
			fields["full_name"] = "Enter a full name (2–120 characters)."
		} else {
			newFullName = v
		}
	}
	if req.Role != nil {
		v := strings.ToLower(strings.TrimSpace(*req.Role))
		switch v {
		case "advertiser", "owner", "influencer", "admin":
			newRole = v
		default:
			fields["role"] = "Choose advertiser, owner, influencer or admin."
		}
	}
	if req.Status != nil {
		v := strings.ToLower(strings.TrimSpace(*req.Status))
		if v != "active" && v != "suspended" {
			fields["status"] = "Choose active or suspended."
		} else {
			newStatus = v
		}
	}
	if req.Username != nil {
		v := strings.ToLower(strings.TrimSpace(*req.Username))
		if v == "" {
			newUsername = ""
		} else if !adminUsernamePattern.MatchString(v) {
			fields["username"] = "Use 3–30 characters: letters, numbers, dot, dash or underscore."
		} else if v == "admin" && !strings.EqualFold(username, "admin") {
			fields["username"] = "That username is reserved. Choose another."
		} else {
			newUsername = v
		}
	}
	if req.Email != nil {
		v := strings.ToLower(strings.TrimSpace(*req.Email))
		if v != "" && (len(v) > 320 || !adminEmailPattern.MatchString(v)) {
			fields["email"] = "Enter a valid email address."
		} else {
			newEmail = v
		}
	}
	if req.Phone != nil {
		v := strings.TrimSpace(*req.Phone)
		if v == "" {
			newPhone = ""
		} else if norm, ok := normalizePhone(v); !ok {
			fields["phone"] = "Enter a valid phone number."
		} else {
			newPhone = norm
		}
	}
	if newRole == "advertiser" && newEmail == "" {
		fields["email"] = "Advertiser accounts need an email address for sign-in codes."
	}
	if newRole != "advertiser" && newUsername == "" {
		fields["username"] = "Owner, influencer and admin accounts need a username."
	}
	if req.Password != nil && *req.Password != "" {
		pw := *req.Password
		if len(pw) < 8 {
			fields["password"] = "Password must be at least 8 characters."
		} else if len(pw) > 72 {
			fields["password"] = "Password must be 72 characters or fewer."
		} else {
			h, err := bcrypt.GenerateFromPassword([]byte(pw), bcrypt.DefaultCost)
			if err != nil {
				return nil, err
			}
			newPasswordHash = string(h)
		}
	}
	if len(fields) > 0 {
		return nil, &AppError{Status: http.StatusUnprocessableEntity, Message: "Please fix the highlighted fields.", Fields: fields}
	}

	if targetUUID == actorUUID {
		if newStatus != "active" {
			return nil, &AppError{Status: http.StatusForbidden, Message: "You cannot suspend your own account."}
		}
		if newRole != "admin" {
			return nil, &AppError{Status: http.StatusForbidden, Message: "You cannot remove your own admin role."}
		}
	}
	if role == "admin" && (newRole != "admin" || newStatus != "active") {
		var otherActive int
		if err := s.pool.QueryRow(ctx, `SELECT count(*) FROM social_users
			WHERE role='admin' AND status='active' AND id<>$1`, id).Scan(&otherActive); err != nil {
			return nil, err
		}
		if otherActive == 0 {
			return nil, &AppError{Status: http.StatusConflict, Message: "At least one active admin account must remain."}
		}
	}

	var usernameArg, emailArg any
	if newUsername != "" {
		usernameArg = newUsername
	}
	if newEmail != "" {
		emailArg = newEmail
	}
	_, err = s.pool.Exec(ctx, `UPDATE social_users SET username=$2, email=$3, phone=$4,
		role=$5, full_name=$6, status=$7, updated_at=now() WHERE id=$1`,
		id, usernameArg, emailArg, newPhone, newRole, newFullName, newStatus)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			fields := map[string]string{}
			if strings.Contains(pgErr.ConstraintName, "email") {
				fields["email"] = "This email is already registered."
			} else {
				fields["username"] = "This username is already taken."
			}
			return nil, &AppError{Status: http.StatusConflict, Message: "That username or email is already in use.", Fields: fields}
		}
		return nil, err
	}
	if newPasswordHash != "" {
		if _, err := s.pool.Exec(ctx, `UPDATE social_users SET password_hash=$2, updated_at=now() WHERE id=$1`, id, newPasswordHash); err != nil {
			return nil, err
		}
		_, _ = s.pool.Exec(ctx, `UPDATE social_sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL`, id)
	}
	if newStatus == "suspended" && status != "suspended" {
		_, _ = s.pool.Exec(ctx, `UPDATE social_sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL`, id)
	}
	return s.GetUser(ctx, targetUUID)
}

// DeleteUser removes an account and cascades its profile, billboards, social
// accounts, sessions and consents, then removes attached B2 objects.
func (s *Service) DeleteUser(ctx context.Context, actorUUID, targetUUID string) error {
	if targetUUID == actorUUID {
		return &AppError{Status: http.StatusForbidden, Message: "You cannot delete your own account."}
	}
	var id int64
	var role string
	err := s.pool.QueryRow(ctx, `SELECT id, role FROM social_users WHERE uuid=$1`, targetUUID).Scan(&id, &role)
	if errors.Is(err, pgx.ErrNoRows) {
		return &AppError{Status: http.StatusNotFound, Message: "User not found."}
	}
	if err != nil {
		return err
	}
	if role == "admin" {
		var otherActive int
		if err := s.pool.QueryRow(ctx, `SELECT count(*) FROM social_users
			WHERE role='admin' AND status='active' AND id<>$1`, id).Scan(&otherActive); err != nil {
			return err
		}
		if otherActive == 0 {
			return &AppError{Status: http.StatusConflict, Message: "At least one active admin account must remain."}
		}
	}
	rows, err := s.pool.Query(ctx, `SELECT k FROM (
		SELECT unnest(b.photo_keys) AS k FROM social_billboards b WHERE b.owner_id=$1
		UNION ALL
		SELECT avatar_key AS k FROM social_profiles WHERE user_id=$1 AND avatar_key <> ''
	) x WHERE k <> ''`, id)
	if err != nil {
		return err
	}
	var keys []string
	for rows.Next() {
		var k string
		if err := rows.Scan(&k); err != nil {
			rows.Close()
			return err
		}
		keys = append(keys, k)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return err
	}
	rows.Close()
	if _, err := s.pool.Exec(ctx, `DELETE FROM social_users WHERE id=$1`, id); err != nil {
		return err
	}
	if len(keys) > 0 {
		s.signer.DeleteMany(ctx, keys)
	}
	return nil
}

type ProfileUpdateRequest struct {
	DisplayName        *string   `json:"display_name"`
	CompanyName        *string   `json:"company_name"`
	Bio                *string   `json:"bio"`
	City               *string   `json:"city"`
	State              *string   `json:"state"`
	Country            *string   `json:"country"`
	Website            *string   `json:"website"`
	AvatarURL          *string   `json:"avatar_url"`
	AvatarKey          *string   `json:"avatar_key"`
	ContentCategories  *[]string `json:"content_categories"`
	Languages          *[]string `json:"languages"`
	CollaborationTypes *[]string `json:"collaboration_types"`
	RateMin            *int64    `json:"rate_min"`
	RateMax            *int64    `json:"rate_max"`
	Industry           *string   `json:"industry"`
	IsListed           *bool     `json:"is_listed"`
}

func (s *Service) targetUserID(ctx context.Context, uuid string) (int64, error) {
	var id int64
	err := s.pool.QueryRow(ctx, `SELECT id FROM social_users WHERE uuid=$1`, uuid).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, &AppError{Status: http.StatusNotFound, Message: "User not found."}
	}
	return id, err
}

// UpdateProfile lets an admin edit any user's profile. It mirrors the
// self-service validation and cleans up a replaced avatar object.
func (s *Service) UpdateProfile(ctx context.Context, userUUID string, req ProfileUpdateRequest) (*Profile, error) {
	id, err := s.targetUserID(ctx, userUUID)
	if err != nil {
		return nil, err
	}
	var fullName string
	if err := s.pool.QueryRow(ctx, `SELECT full_name FROM social_users WHERE id=$1`, id).Scan(&fullName); err != nil {
		return nil, err
	}
	if _, err := s.pool.Exec(ctx, `INSERT INTO social_profiles (user_id, display_name) VALUES ($1, $2)
		ON CONFLICT (user_id) DO NOTHING`, id, fullName); err != nil {
		return nil, err
	}
	profiles, err := s.profilesByUserIDs(ctx, []int64{id})
	if err != nil {
		return nil, err
	}
	cur := profiles[id]
	if cur == nil {
		return nil, errors.New("admin: profile row missing")
	}
	fields := map[string]string{}
	oldAvatarKey := cur.AvatarKey
	setStr := func(dst *string, src *string, key, label string, max int) {
		if src == nil {
			return
		}
		v := strings.TrimSpace(*src)
		if utf8.RuneCountInString(v) > max {
			fields[key] = label + " is too long."
			return
		}
		*dst = v
	}
	setStr(&cur.DisplayName, req.DisplayName, "display_name", "Display name", 140)
	setStr(&cur.CompanyName, req.CompanyName, "company_name", "Company name", 160)
	setStr(&cur.Bio, req.Bio, "bio", "Bio", 2000)
	setStr(&cur.City, req.City, "city", "City", 100)
	setStr(&cur.State, req.State, "state", "State", 100)
	setStr(&cur.Country, req.Country, "country", "Country", 100)
	setStr(&cur.Industry, req.Industry, "industry", "Industry", 100)
	if req.Website != nil {
		v := strings.TrimSpace(*req.Website)
		if len(v) > 300 {
			fields["website"] = "Website URL is too long."
		} else if !isHTTPURL(v) {
			fields["website"] = "Enter a full URL starting with http:// or https://."
		} else {
			cur.Website = v
		}
	}
	if req.AvatarURL != nil {
		v := strings.TrimSpace(*req.AvatarURL)
		if len(v) > 600 {
			fields["avatar_url"] = "Avatar URL is too long."
		} else if !isHTTPURL(v) {
			fields["avatar_url"] = "Enter a full URL starting with http:// or https://."
		} else {
			cur.AvatarURL = v
		}
	}
	if req.AvatarKey != nil {
		v := strings.TrimSpace(*req.AvatarKey)
		if v == "" {
			cur.AvatarKey = ""
		} else if len(v) > 600 || !s.signer.IsUploadKey(userUUID, v) {
			fields["avatar_key"] = "This uploaded image cannot be used. Upload it again."
		} else {
			cur.AvatarKey = v
		}
	}
	if req.ContentCategories != nil {
		vals := catalog.FilterOptions(catalog.InfluencerCategories, *req.ContentCategories)
		if len(vals) > 8 {
			fields["content_categories"] = "Choose up to 8 categories."
		} else {
			cur.ContentCategories = vals
		}
	}
	if req.Languages != nil {
		vals := catalog.FilterOptions(catalog.Languages, *req.Languages)
		if len(vals) > 10 {
			fields["languages"] = "Choose up to 10 languages."
		} else {
			cur.Languages = vals
		}
	}
	if req.CollaborationTypes != nil {
		vals := catalog.FilterOptions(catalog.CollaborationTypes, *req.CollaborationTypes)
		if len(vals) > 8 {
			fields["collaboration_types"] = "Choose up to 8 collaboration types."
		} else {
			cur.CollaborationTypes = vals
		}
	}
	if req.RateMin != nil {
		if *req.RateMin <= 0 {
			cur.RateMin = nil
		} else {
			v := *req.RateMin
			cur.RateMin = &v
		}
	}
	if req.RateMax != nil {
		if *req.RateMax <= 0 {
			cur.RateMax = nil
		} else {
			v := *req.RateMax
			cur.RateMax = &v
		}
	}
	if cur.RateMin != nil && cur.RateMax != nil && *cur.RateMin > *cur.RateMax {
		fields["rate_min"] = "Minimum rate cannot be greater than the maximum."
	}
	if req.IsListed != nil {
		cur.IsListed = *req.IsListed
	}
	if len(fields) > 0 {
		return nil, &AppError{Status: http.StatusUnprocessableEntity, Message: "Please fix the highlighted fields.", Fields: fields}
	}
	if _, err := s.pool.Exec(ctx, `UPDATE social_profiles SET
		display_name=$2, company_name=$3, bio=$4, city=$5, state=$6, country=$7,
		website=$8, avatar_url=$9, avatar_key=$10, content_categories=$11, languages=$12,
		collaboration_types=$13, rate_min=$14, rate_max=$15, industry=$16, is_listed=$17,
		updated_at=now() WHERE user_id=$1`,
		id, cur.DisplayName, cur.CompanyName, cur.Bio, cur.City, cur.State, cur.Country,
		cur.Website, cur.AvatarURL, cur.AvatarKey, cur.ContentCategories, cur.Languages,
		cur.CollaborationTypes, cur.RateMin, cur.RateMax, cur.Industry, cur.IsListed); err != nil {
		return nil, err
	}
	if oldAvatarKey != "" && oldAvatarKey != cur.AvatarKey {
		s.signer.Delete(ctx, oldAvatarKey)
	}
	updated, err := s.profilesByUserIDs(ctx, []int64{id})
	if err != nil {
		return nil, err
	}
	return updated[id], nil
}

// DeleteProfile removes one user's profile row and its uploaded avatar.
func (s *Service) DeleteProfile(ctx context.Context, userUUID string) error {
	id, err := s.targetUserID(ctx, userUUID)
	if err != nil {
		return err
	}
	var avatarKey string
	err = s.pool.QueryRow(ctx, `DELETE FROM social_profiles WHERE user_id=$1 RETURNING COALESCE(avatar_key,'')`, id).Scan(&avatarKey)
	if errors.Is(err, pgx.ErrNoRows) {
		return &AppError{Status: http.StatusNotFound, Message: "Profile not found."}
	}
	if err != nil {
		return err
	}
	if avatarKey != "" {
		s.signer.Delete(ctx, avatarKey)
	}
	return nil
}

type Handler struct {
	svc *Service
	log *slog.Logger
}

func NewHandler(svc *Service, log *slog.Logger) *Handler {
	return &Handler{svc: svc, log: log}
}

func (h *Handler) fail(c *gin.Context, err error) {
	var ae *AppError
	if errors.As(err, &ae) {
		if len(ae.Fields) > 0 {
			response.ValidationError(c, ae.Message, ae.Fields)
			return
		}
		response.Error(c, ae.Status, ae.Message)
		return
	}
	var be *billboard.AppError
	if errors.As(err, &be) {
		if len(be.Fields) > 0 {
			response.ValidationError(c, be.Message, be.Fields)
			return
		}
		response.Error(c, be.Status, be.Message)
		return
	}
	if errors.Is(err, pgx.ErrNoRows) {
		response.NotFound(c, "User not found.")
		return
	}
	h.log.Error("admin request failed", "err", err)
	response.InternalError(c, "Something went wrong. Please try again.")
}

func (h *Handler) Overview(c *gin.Context) {
	out, err := h.svc.Overview(c.Request.Context())
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "ok", out)
}

func (h *Handler) ListUsers(c *gin.Context) {
	f := UserFilter{
		Q: c.Query("q"), Role: c.Query("role"), Status: c.Query("status"),
		Page: atoi(c.Query("page")), PerPage: atoi(c.Query("per_page")),
	}
	out, err := h.svc.ListUsers(c.Request.Context(), f)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OKWithMeta(c, "ok", out.Items, response.Meta{
		Page: out.Page, PerPage: out.PerPage, Total: out.Total, TotalPages: out.TotalPages,
	})
}

func (h *Handler) GetUser(c *gin.Context) {
	out, err := h.svc.GetUser(c.Request.Context(), c.Param("uuid"))
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "ok", out)
}

func (h *Handler) ListBillboards(c *gin.Context) {
	var active *bool
	switch c.Query("active") {
	case "true":
		v := true
		active = &v
	case "false":
		v := false
		active = &v
	}
	out, err := h.svc.ListBillboards(c.Request.Context(), c.Query("q"), active, atoi(c.Query("page")), atoi(c.Query("per_page")))
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OKWithMeta(c, "ok", out.Items, response.Meta{
		Page: out.Page, PerPage: out.PerPage, Total: out.Total, TotalPages: out.TotalPages,
	})
}

func (h *Handler) ListSocialAccounts(c *gin.Context) {
	out, err := h.svc.ListSocialAccounts(c.Request.Context())
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "ok", out)
}

func (h *Handler) UpdateUser(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	var req UpdateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	out, err := h.svc.UpdateUser(c.Request.Context(), claims.UUID, c.Param("uuid"), req)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "User updated.", out)
}

func (h *Handler) DeleteUser(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	if err := h.svc.DeleteUser(c.Request.Context(), claims.UUID, c.Param("uuid")); err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "User deleted.", nil)
}

func (h *Handler) UpdateProfile(c *gin.Context) {
	var req ProfileUpdateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	out, err := h.svc.UpdateProfile(c.Request.Context(), c.Param("uuid"), req)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "Profile updated.", out)
}

func (h *Handler) DeleteProfile(c *gin.Context) {
	if err := h.svc.DeleteProfile(c.Request.Context(), c.Param("uuid")); err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "Profile deleted.", nil)
}

func (h *Handler) UpdateBillboard(c *gin.Context) {
	var req billboard.UpsertRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	out, err := h.svc.billboard.UpdateAsAdmin(c.Request.Context(), c.Param("uuid"), req)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "Billboard listing updated.", out)
}

func (h *Handler) DeleteBillboard(c *gin.Context) {
	if err := h.svc.billboard.DeleteAsAdmin(c.Request.Context(), c.Param("uuid")); err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "Billboard listing deleted.", nil)
}

func atoi(s string) int {
	n := 0
	for _, r := range strings.TrimSpace(s) {
		if r < '0' || r > '9' {
			return 0
		}
		n = n*10 + int(r-'0')
		if n > 1_000_000 {
			return 0
		}
	}
	return n
}
