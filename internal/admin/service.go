// Package admin serves the read-only admin dashboard API. It is guarded by
// RequireAuth + RequireRole("admin") at the router. Tokens and ciphertext are
// never selected: only a has_access_token boolean and expiry metadata leave the
// service, because an admin dashboard has no reason to see OAuth secrets.
package admin

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/adone/adone-social-api/internal/billboard"
	"github.com/adone/adone-social-api/pkg/response"
)

type Service struct {
	pool      *pgxpool.Pool
	billboard *billboard.Service
	log       *slog.Logger
}

func NewService(pool *pgxpool.Pool, bb *billboard.Service, log *slog.Logger) *Service {
	return &Service{pool: pool, billboard: bb, log: log}
}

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
		website, avatar_url, content_categories, languages, collaboration_types, rate_min, rate_max,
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
			&p.Website, &p.AvatarURL, &p.ContentCategories, &p.Languages, &p.CollaborationTypes,
			&p.RateMin, &p.RateMax, &p.Industry, &p.IsListed, &p.CreatedAt, &p.UpdatedAt); err != nil {
			return nil, err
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

type Handler struct {
	svc *Service
	log *slog.Logger
}

func NewHandler(svc *Service, log *slog.Logger) *Handler {
	return &Handler{svc: svc, log: log}
}

func (h *Handler) fail(c *gin.Context, err error) {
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
