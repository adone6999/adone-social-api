// Package discover exposes the public directory: billboards, influencer
// profiles and a single public profile view. Nothing here can return a user's
// email, phone, password hash or OAuth token.
package discover

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/adone/adone-social-api/internal/billboard"
	"github.com/adone/adone-social-api/internal/catalog"
	"github.com/adone/adone-social-api/internal/media"
	"github.com/adone/adone-social-api/pkg/response"
)

type Service struct {
	pool      *pgxpool.Pool
	billboard *billboard.Service
	signer    *media.Signer
}

func NewService(pool *pgxpool.Pool, bb *billboard.Service, signer *media.Signer) *Service {
	return &Service{pool: pool, billboard: bb, signer: signer}
}

func (s *Service) avatarURL(legacy, key string) string {
	if key != "" {
		if signed := s.signer.Sign(key); signed != "" {
			return signed
		}
	}
	return legacy
}

type SocialPublic struct {
	Platform     string          `json:"platform"`
	Username     string          `json:"username"`
	DisplayName  string          `json:"display_name"`
	ProfileImage string          `json:"profile_image_url"`
	Status       string          `json:"status"`
	Followers    *int64          `json:"followers"`
	MediaCount   *int64          `json:"media_count"`
	Profile      json.RawMessage `json:"profile"`
	Analytics    json.RawMessage `json:"analytics"`
	Media        json.RawMessage `json:"media"`
	ConnectedAt  time.Time       `json:"connected_at"`
	LastSyncedAt *time.Time      `json:"last_synced_at"`
}

type InfluencerCard struct {
	UUID               string         `json:"uuid"`
	DisplayName        string         `json:"display_name"`
	FullName           string         `json:"full_name"`
	Bio                string         `json:"bio"`
	City               string         `json:"city"`
	State              string         `json:"state"`
	AvatarURL          string         `json:"avatar_url"`
	ContentCategories  []string       `json:"content_categories"`
	Languages          []string       `json:"languages"`
	CollaborationTypes []string       `json:"collaboration_types"`
	RateMin            *int64         `json:"rate_min"`
	RateMax            *int64         `json:"rate_max"`
	Socials            []SocialPublic `json:"socials"`
	InstagramFollowers *int64         `json:"instagram_followers"`
	YouTubeSubscribers *int64         `json:"youtube_subscribers"`
	CreatedAt          time.Time      `json:"created_at"`
}

type InfluencerFilter struct {
	Q            string
	Category     string
	City         string
	State        string
	Language     string
	Platform     string
	MinFollowers *int64
	MaxFollowers *int64
	Page         int
	PerPage      int
	Sort         string
}

type InfluencerPage struct {
	Items      []InfluencerCard `json:"items"`
	Page       int              `json:"page"`
	PerPage    int              `json:"per_page"`
	Total      int              `json:"total"`
	TotalPages int              `json:"total_pages"`
}

func (s *Service) socialsByUser(ctx context.Context, userIDs []int64) (map[int64][]SocialPublic, error) {
	out := map[int64][]SocialPublic{}
	if len(userIDs) == 0 {
		return out, nil
	}
	rows, err := s.pool.Query(ctx, `SELECT user_id, platform, username, display_name, profile_image_url,
		status, followers, media_count, profile, analytics, media, connected_at, last_synced_at
		FROM social_connected_accounts WHERE user_id = ANY($1) ORDER BY platform`, userIDs)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var uid int64
		var sp SocialPublic
		if err := rows.Scan(&uid, &sp.Platform, &sp.Username, &sp.DisplayName, &sp.ProfileImage,
			&sp.Status, &sp.Followers, &sp.MediaCount, &sp.Profile, &sp.Analytics, &sp.Media,
			&sp.ConnectedAt, &sp.LastSyncedAt); err != nil {
			return nil, err
		}
		out[uid] = append(out[uid], sp)
	}
	return out, rows.Err()
}

func (s *Service) ListInfluencers(ctx context.Context, f InfluencerFilter) (*InfluencerPage, error) {
	if f.Page < 1 {
		f.Page = 1
	}
	if f.PerPage < 1 || f.PerPage > 50 {
		f.PerPage = 24
	}
	where := []string{"u.role = 'influencer'", "u.status = 'active'", "p.is_listed = TRUE"}
	args := []any{}
	add := func(cond string, val any) {
		args = append(args, val)
		where = append(where, fmt.Sprintf(cond, len(args)))
	}
	if q := strings.TrimSpace(f.Q); q != "" {
		args = append(args, "%"+escapeLike(q)+"%")
		n := len(args)
		where = append(where, fmt.Sprintf(
			`(u.full_name ILIKE $%d ESCAPE '\' OR p.display_name ILIKE $%d ESCAPE '\' OR p.bio ILIKE $%d ESCAPE '\' OR p.city ILIKE $%d ESCAPE '\' OR p.company_name ILIKE $%d ESCAPE '\')`,
			n, n, n, n, n))
	}
	if f.Category != "" {
		add(`p.content_categories @> ARRAY[$%d]::text[]`, f.Category)
	}
	if f.City != "" {
		add(`LOWER(p.city) = LOWER($%d)`, strings.TrimSpace(f.City))
	}
	if f.State != "" {
		add(`LOWER(p.state) = LOWER($%d)`, strings.TrimSpace(f.State))
	}
	if f.Language != "" {
		add(`p.languages @> ARRAY[$%d]::text[]`, f.Language)
	}
	if f.Platform != "" {
		add(`EXISTS (SELECT 1 FROM social_connected_accounts a WHERE a.user_id=u.id AND a.platform=$%d AND a.status='connected')`, f.Platform)
	}
	if f.MinFollowers != nil && *f.MinFollowers > 0 {
		n := len(args) + 1
		args = append(args, *f.MinFollowers)
		where = append(where, fmt.Sprintf(`EXISTS (SELECT 1 FROM social_connected_accounts a WHERE a.user_id=u.id AND a.status='connected' AND a.followers >= $%d)`, n))
	}
	if f.MaxFollowers != nil && *f.MaxFollowers > 0 {
		n := len(args) + 1
		args = append(args, *f.MaxFollowers)
		where = append(where, fmt.Sprintf(`EXISTS (SELECT 1 FROM social_connected_accounts a WHERE a.user_id=u.id AND a.status='connected' AND a.followers <= $%d)`, n))
	}
	whereSQL := strings.Join(where, " AND ")

	var total int
	if err := s.pool.QueryRow(ctx, `SELECT count(*) FROM social_users u
		JOIN social_profiles p ON p.user_id=u.id WHERE `+whereSQL, args...).Scan(&total); err != nil {
		return nil, err
	}

	order := "COALESCE((SELECT max(a.followers) FROM social_connected_accounts a WHERE a.user_id=u.id AND a.status='connected'), -1) DESC, p.updated_at DESC"
	switch f.Sort {
	case "newest":
		order = "u.created_at DESC"
	case "name":
		order = "LOWER(COALESCE(NULLIF(p.display_name,''), u.full_name)) ASC"
	case "rate_asc":
		order = "p.rate_min ASC NULLS LAST, u.created_at DESC"
	}
	args = append(args, f.PerPage, (f.Page-1)*f.PerPage)
	limitPos := len(args) - 1
	offsetPos := len(args)
	rows, err := s.pool.Query(ctx, `SELECT u.id, u.uuid::text, u.full_name, p.display_name, p.bio, p.city, p.state,
		p.avatar_url, p.avatar_key, p.content_categories, p.languages, p.collaboration_types, p.rate_min, p.rate_max, u.created_at
		FROM social_users u JOIN social_profiles p ON p.user_id=u.id
		WHERE `+whereSQL+` ORDER BY `+order+` LIMIT $`+fmt.Sprint(limitPos)+` OFFSET $`+fmt.Sprint(offsetPos), args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	type rowRec struct {
		id   int64
		card InfluencerCard
	}
	var recs []rowRec
	var ids []int64
	for rows.Next() {
		var r rowRec
		var avatar, avatarKey string
		if err := rows.Scan(&r.id, &r.card.UUID, &r.card.FullName, &r.card.DisplayName, &r.card.Bio,
			&r.card.City, &r.card.State, &avatar, &avatarKey, &r.card.ContentCategories, &r.card.Languages,
			&r.card.CollaborationTypes, &r.card.RateMin, &r.card.RateMax, &r.card.CreatedAt); err != nil {
			return nil, err
		}
		r.card.AvatarURL = s.avatarURL(avatar, avatarKey)
		if r.card.DisplayName == "" {
			r.card.DisplayName = r.card.FullName
		}
		recs = append(recs, r)
		ids = append(ids, r.id)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	socials, err := s.socialsByUser(ctx, ids)
	if err != nil {
		return nil, err
	}
	items := []InfluencerCard{}
	for _, r := range recs {
		card := r.card
		card.Socials = socials[r.id]
		if card.Socials == nil {
			card.Socials = []SocialPublic{}
		}
		for _, sp := range card.Socials {
			if sp.Status != "connected" {
				continue
			}
			if sp.Platform == "instagram" {
				card.InstagramFollowers = sp.Followers
			}
			if sp.Platform == "youtube" {
				card.YouTubeSubscribers = sp.Followers
			}
		}
		if card.ContentCategories == nil {
			card.ContentCategories = []string{}
		}
		if card.Languages == nil {
			card.Languages = []string{}
		}
		if card.CollaborationTypes == nil {
			card.CollaborationTypes = []string{}
		}
		items = append(items, card)
	}
	totalPages := int(math.Ceil(float64(total) / float64(f.PerPage)))
	return &InfluencerPage{Items: items, Page: f.Page, PerPage: f.PerPage, Total: total, TotalPages: totalPages}, nil
}

func escapeLike(s string) string {
	s = strings.ReplaceAll(s, `\`, `\\`)
	s = strings.ReplaceAll(s, "%", `\%`)
	s = strings.ReplaceAll(s, "_", `\_`)
	return s
}

type PublicProfile struct {
	UUID               string          `json:"uuid"`
	Role               string          `json:"role"`
	FullName           string          `json:"full_name"`
	DisplayName        string          `json:"display_name"`
	CompanyName        string          `json:"company_name"`
	Bio                string          `json:"bio"`
	City               string          `json:"city"`
	State              string          `json:"state"`
	Country            string          `json:"country"`
	Website            string          `json:"website"`
	AvatarURL          string          `json:"avatar_url"`
	ContentCategories  []string        `json:"content_categories"`
	Languages          []string        `json:"languages"`
	CollaborationTypes []string        `json:"collaboration_types"`
	RateMin            *int64          `json:"rate_min"`
	RateMax            *int64          `json:"rate_max"`
	Industry           string          `json:"industry"`
	IsListed           bool            `json:"is_listed"`
	CreatedAt          time.Time       `json:"created_at"`
	Socials            []SocialPublic  `json:"socials"`
	InstagramFollowers *int64          `json:"instagram_followers"`
	YouTubeSubscribers *int64          `json:"youtube_subscribers"`
	Billboards         []billboard.DTO `json:"billboards"`
}

var ErrNotFound = errors.New("discover: not found")

func (s *Service) PublicProfile(ctx context.Context, uuid string) (*PublicProfile, error) {
	var p PublicProfile
	var userID int64
	var avatarKey string
	err := s.pool.QueryRow(ctx, `SELECT u.id, u.uuid::text, u.role, u.full_name, p.display_name, p.company_name,
		p.bio, p.city, p.state, p.country, p.website, p.avatar_url, p.avatar_key, p.content_categories, p.languages,
		p.collaboration_types, p.rate_min, p.rate_max, p.industry, p.is_listed, u.created_at
		FROM social_users u JOIN social_profiles p ON p.user_id=u.id
		WHERE u.uuid=$1 AND u.status='active'`, uuid).Scan(
		&userID, &p.UUID, &p.Role, &p.FullName, &p.DisplayName, &p.CompanyName,
		&p.Bio, &p.City, &p.State, &p.Country, &p.Website, &p.AvatarURL, &avatarKey, &p.ContentCategories,
		&p.Languages, &p.CollaborationTypes, &p.RateMin, &p.RateMax, &p.Industry, &p.IsListed, &p.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	p.AvatarURL = s.avatarURL(p.AvatarURL, avatarKey)
	if p.DisplayName == "" {
		p.DisplayName = p.FullName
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
	socialsByUser, err := s.socialsByUser(ctx, []int64{userID})
	if err != nil {
		return nil, err
	}
	p.Socials = socialsByUser[userID]
	if p.Socials == nil {
		p.Socials = []SocialPublic{}
	}
	for _, sp := range p.Socials {
		if sp.Status != "connected" {
			continue
		}
		if sp.Platform == "instagram" {
			p.InstagramFollowers = sp.Followers
		}
		if sp.Platform == "youtube" {
			p.YouTubeSubscribers = sp.Followers
		}
	}
	p.Billboards = []billboard.DTO{}
	if p.Role == "owner" {
		bbs, err := s.billboard.ListByOwner(ctx, uuid)
		if err != nil {
			return nil, err
		}
		p.Billboards = bbs
	}
	return &p, nil
}

type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler { return &Handler{svc: svc} }

func parseI64(v string) *int64 {
	v = strings.TrimSpace(v)
	if v == "" {
		return nil
	}
	var n int64
	if _, err := fmt.Sscan(v, &n); err != nil || n < 0 {
		return nil
	}
	return &n
}

func parseI(v string) int {
	var n int
	_, _ = fmt.Sscan(strings.TrimSpace(v), &n)
	return n
}

func (h *Handler) ListInfluencers(c *gin.Context) {
	f := InfluencerFilter{
		Q: c.Query("q"), Category: strings.ToLower(strings.TrimSpace(c.Query("category"))),
		City: c.Query("city"), State: c.Query("state"),
		Language:     strings.ToLower(strings.TrimSpace(c.Query("language"))),
		Platform:     strings.ToLower(strings.TrimSpace(c.Query("platform"))),
		MinFollowers: parseI64(c.Query("min_followers")),
		MaxFollowers: parseI64(c.Query("max_followers")),
		Page:         parseI(c.DefaultQuery("page", "1")),
		PerPage:      parseI(c.DefaultQuery("per_page", "24")),
		Sort:         c.Query("sort"),
	}
	if f.Category != "" && !catalog.HasOption(catalog.InfluencerCategories, f.Category) {
		response.OKWithMeta(c, "ok", []InfluencerCard{}, response.Meta{Page: 1, PerPage: f.PerPage, Total: 0})
		return
	}
	page, err := h.svc.ListInfluencers(c.Request.Context(), f)
	if err != nil {
		response.InternalError(c, "Could not load influencers.")
		return
	}
	response.OKWithMeta(c, "ok", page.Items, response.Meta{Page: page.Page, PerPage: page.PerPage, Total: page.Total, TotalPages: page.TotalPages})
}

func (h *Handler) PublicProfile(c *gin.Context) {
	p, err := h.svc.PublicProfile(c.Request.Context(), c.Param("uuid"))
	if errors.Is(err, ErrNotFound) {
		response.NotFound(c, "Profile not found.")
		return
	}
	if err != nil {
		response.InternalError(c, "Could not load profile.")
		return
	}
	response.OK(c, "ok", p)
}

func (h *Handler) Meta(c *gin.Context) {
	response.OK(c, "ok", gin.H{
		"roles":                 catalog.Roles,
		"billboard_categories":  catalog.BillboardCategories,
		"influencer_categories": catalog.InfluencerCategories,
		"collaboration_types":   catalog.CollaborationTypes,
		"languages":             catalog.Languages,
		"availability":          catalog.Availability,
		"price_types":           catalog.PriceTypes,
		"states":                catalog.IndianStates,
	})
}

// ActiveInfluencersCount and ActiveBillboardsCount are small landing stats.
func (s *Service) Stats(ctx context.Context) (billboards int, influencers int, err error) {
	if err = s.pool.QueryRow(ctx, `SELECT count(*) FROM social_billboards b
		JOIN social_users u ON u.id=b.owner_id WHERE b.is_active=TRUE AND u.status='active'`).Scan(&billboards); err != nil {
		return
	}
	err = s.pool.QueryRow(ctx, `SELECT count(*) FROM social_users u JOIN social_profiles p ON p.user_id=u.id
		WHERE u.role='influencer' AND u.status='active' AND p.is_listed=TRUE`).Scan(&influencers)
	return
}

func (h *Handler) Stats(c *gin.Context) {
	b, i, err := h.svc.Stats(c.Request.Context())
	if err != nil {
		response.Error(c, http.StatusInternalServerError, "Could not load stats.")
		return
	}
	response.OK(c, "ok", gin.H{"billboards": b, "influencers": i})
}
