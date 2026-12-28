// Package social connects an influencer's Instagram and YouTube accounts and
// stores verified profile, media and analytics data.
//
// Tokens are sealed with AES-GCM before hitting the database and are never
// serialized into a response. OAuth state is single-use and stored hashed.
package social

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/adone/adone-social-api/internal/auth"
	"github.com/adone/adone-social-api/internal/config"
	"github.com/adone/adone-social-api/pkg/cryptobox"
	"github.com/adone/adone-social-api/pkg/instagram"
	"github.com/adone/adone-social-api/pkg/response"
	"github.com/adone/adone-social-api/pkg/token"
	"github.com/adone/adone-social-api/pkg/youtube"
)

const stateTTL = 15 * time.Minute

// ConsentPolicyVersion identifies the consent text the user agreed to. Bump
// it when the disclosure changes so everyone is asked again.
const ConsentPolicyVersion = "v1"

type Service struct {
	repo *Repository
	box  *cryptobox.Box
	cfg  *config.Config
	ig   *instagram.Client
	yt   *youtube.Client
	log  *slog.Logger
	now  func() time.Time
}

func NewService(repo *Repository, box *cryptobox.Box, cfg *config.Config, ig *instagram.Client, yt *youtube.Client, log *slog.Logger) *Service {
	return &Service{repo: repo, box: box, cfg: cfg, ig: ig, yt: yt, log: log, now: time.Now}
}

type AppError struct {
	Status  int
	Message string
	Code    string
}

func (e *AppError) Error() string { return e.Message }

// AccountDTO is the only shape an account ever leaves the server in. Tokens
// are deliberately absent.
type AccountDTO struct {
	Platform        string          `json:"platform"`
	Username        string          `json:"username"`
	DisplayName     string          `json:"display_name"`
	ProfileImageURL string          `json:"profile_image_url"`
	Status          string          `json:"status"`
	Scopes          []string        `json:"scopes"`
	Followers       *int64          `json:"followers"`
	MediaCount      *int64          `json:"media_count"`
	Profile         json.RawMessage `json:"profile"`
	Analytics       json.RawMessage `json:"analytics"`
	Media           json.RawMessage `json:"media"`
	ConnectedAt     time.Time       `json:"connected_at"`
	LastSyncedAt    *time.Time      `json:"last_synced_at"`
	LastError       string          `json:"last_error,omitempty"`
}

func accountDTO(a *Account) AccountDTO {
	scopes := a.Scopes
	if scopes == nil {
		scopes = []string{}
	}
	profile := a.Profile
	if len(profile) == 0 {
		profile = json.RawMessage(`{}`)
	}
	analytics := a.Analytics
	if len(analytics) == 0 {
		analytics = json.RawMessage(`{}`)
	}
	media := a.Media
	if len(media) == 0 {
		media = json.RawMessage(`[]`)
	}
	return AccountDTO{
		Platform: a.Platform, Username: a.Username, DisplayName: a.DisplayName,
		ProfileImageURL: a.ProfileImageURL, Status: a.Status, Scopes: scopes,
		Followers: a.Followers, MediaCount: a.MediaCount,
		Profile: profile, Analytics: analytics, Media: media,
		ConnectedAt: a.ConnectedAt, LastSyncedAt: a.LastSyncedAt, LastError: a.LastError,
	}
}

type StatusResponse struct {
	InstagramConfigured bool            `json:"instagram_configured"`
	YouTubeConfigured   bool            `json:"youtube_configured"`
	ConsentVersion      string          `json:"consent_version"`
	Consents            map[string]bool `json:"consents"`
	Accounts            []AccountDTO    `json:"accounts"`
}

func (s *Service) Status(ctx context.Context, userID int64) (*StatusResponse, error) {
	accounts, err := s.repo.ListForUser(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := make([]AccountDTO, 0, len(accounts))
	for _, a := range accounts {
		out = append(out, accountDTO(a))
	}
	consents := map[string]bool{}
	for _, platform := range []string{"instagram", "youtube"} {
		ok, err := s.repo.HasConsent(ctx, userID, platform, ConsentPolicyVersion)
		if err != nil {
			return nil, err
		}
		consents[platform] = ok
	}
	return &StatusResponse{
		InstagramConfigured: s.cfg.InstagramConfigured(),
		YouTubeConfigured:   s.cfg.YouTubeConfigured(),
		ConsentVersion:      ConsentPolicyVersion,
		Consents:            consents,
		Accounts:            out,
	}, nil
}

// RecordConsent records an explicit, audited consent for connecting a social
// platform. The user must call this before ConnectURL returns a provider URL.
func (s *Service) RecordConsent(ctx context.Context, claims *auth.Claims, platform, ip, userAgent string) error {
	platform = strings.ToLower(strings.TrimSpace(platform))
	if platform != "instagram" && platform != "youtube" {
		return &AppError{Status: http.StatusNotFound, Code: "unknown_platform", Message: "Unknown social platform."}
	}
	if claims.Role != "influencer" {
		return &AppError{Status: http.StatusForbidden, Code: "role", Message: "Only influencer accounts can connect Instagram or YouTube."}
	}
	if len(ip) > 64 {
		ip = ip[:64]
	}
	if len(userAgent) > 300 {
		userAgent = userAgent[:300]
	}
	return s.repo.RecordConsent(ctx, claims.UserID, platform, ConsentPolicyVersion, ip, userAgent)
}

func sanitizeRedirect(raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" || len(raw) > 200 {
		return "/dashboard"
	}
	if !strings.HasPrefix(raw, "/") || strings.HasPrefix(raw, "//") || strings.Contains(raw, "\\") || strings.Contains(raw, "://") {
		return "/dashboard"
	}
	return raw
}

// ConnectURL creates a single-use state row and returns the provider consent
// URL. The caller is already authenticated; callback resolves the user from
// the state hash and never trusts a user id in the query string.
func (s *Service) ConnectURL(ctx context.Context, claims *auth.Claims, platform, redirectAfter string) (string, error) {
	platform = strings.ToLower(strings.TrimSpace(platform))
	redirectAfter = sanitizeRedirect(redirectAfter)
	if claims.Role != "influencer" {
		return "", &AppError{Status: http.StatusForbidden, Code: "role", Message: "Only influencer accounts can connect Instagram or YouTube."}
	}
	var authURL string
	switch platform {
	case "instagram":
		if s.ig == nil {
			return "", &AppError{Status: http.StatusServiceUnavailable, Code: "not_configured", Message: "Instagram connection is not configured on this server yet."}
		}
	case "youtube":
		if s.yt == nil {
			return "", &AppError{Status: http.StatusServiceUnavailable, Code: "not_configured", Message: "YouTube connection is not configured on this server yet."}
		}
	default:
		return "", &AppError{Status: http.StatusNotFound, Code: "unknown_platform", Message: "Unknown social platform."}
	}
	consented, err := s.repo.HasConsent(ctx, claims.UserID, platform, ConsentPolicyVersion)
	if err != nil {
		return "", err
	}
	if !consented {
		return "", &AppError{
			Status:  http.StatusForbidden,
			Code:    "consent_required",
			Message: "Review and accept the data-sharing consent before connecting your account.",
		}
	}
	state, err := token.New()
	if err != nil {
		return "", err
	}
	if err := s.repo.CreateState(ctx, claims.UserID, platform, token.Hash(state), redirectAfter, s.now().Add(stateTTL)); err != nil {
		return "", err
	}
	if platform == "instagram" {
		authURL = s.ig.AuthURL(state)
	} else {
		authURL = s.yt.AuthURL(state)
	}
	return authURL, nil
}

func (s *Service) appURL(path string, params url.Values) string {
	base := strings.TrimRight(s.cfg.AppBaseURL, "/")
	sep := "?"
	if strings.Contains(path, "?") {
		sep = "&"
	}
	return base + path + sep + params.Encode()
}

func (s *Service) failureRedirect(redirectAfter, platform, reason string) string {
	q := url.Values{}
	q.Set("social", "error")
	q.Set("platform", platform)
	q.Set("reason", reason)
	return s.appURL(sanitizeRedirect(redirectAfter), q)
}

func (s *Service) successRedirect(redirectAfter, platform string) string {
	q := url.Values{}
	q.Set("social", "connected")
	q.Set("platform", platform)
	return s.appURL(sanitizeRedirect(redirectAfter), q)
}

// HandleCallback finishes the OAuth flow for both providers and always returns
// a browser redirect URL. Provider error details are logged server-side, not
// echoed into the URL.
func (s *Service) HandleCallback(ctx context.Context, platform string, q map[string]string) string {
	platform = strings.ToLower(strings.TrimSpace(platform))
	if platform != "instagram" && platform != "youtube" {
		return s.failureRedirect("/dashboard", platform, "unknown_platform")
	}
	if e := q["error"]; e != "" {
		s.log.Info("oauth provider returned error", "platform", platform, "error", e)
		reason := "denied"
		if e != "access_denied" {
			reason = "provider_error"
		}
		return s.failureRedirect("/dashboard", platform, reason)
	}
	stateRaw := strings.TrimSpace(q["state"])
	code := strings.TrimSpace(q["code"])
	if stateRaw == "" || code == "" {
		return s.failureRedirect("/dashboard", platform, "missing_code")
	}
	st, err := s.repo.ConsumeState(ctx, token.Hash(stateRaw), platform)
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			return s.failureRedirect("/dashboard", platform, "invalid_state")
		}
		s.log.Error("consume oauth state", "err", err)
		return s.failureRedirect("/dashboard", platform, "server_error")
	}
	var syncErr error
	if platform == "instagram" {
		syncErr = s.connectInstagram(ctx, st.UserID, code)
	} else {
		syncErr = s.connectYouTube(ctx, st.UserID, code)
	}
	if syncErr != nil {
		s.log.Warn("oauth connect failed", "platform", platform, "err", syncErr)
		reason := "exchange_failed"
		var ae *AppError
		if errors.As(syncErr, &ae) && ae.Code != "" {
			reason = ae.Code
		}
		return s.failureRedirect(st.RedirectAfter, platform, reason)
	}
	return s.successRedirect(st.RedirectAfter, platform)
}

func (s *Service) connectInstagram(ctx context.Context, userID int64, code string) error {
	if s.ig == nil {
		return &AppError{Status: http.StatusServiceUnavailable, Code: "not_configured", Message: "Instagram is not configured."}
	}
	tok, err := s.ig.ExchangeCode(ctx, code)
	if err != nil {
		return err
	}
	sysUser, err := s.ig.SystemUser(ctx, tok.AccessToken)
	if err != nil {
		return err
	}
	accounts, err := s.ig.AssignedAccounts(ctx, tok.AccessToken)
	if err != nil {
		return err
	}
	if len(accounts) == 0 {
		return &AppError{Status: http.StatusUnprocessableEntity, Code: "no_instagram_account", Message: "No Instagram professional account was shared."}
	}
	igAccount := accounts[0]
	var scopes []string
	if granted, err := s.ig.GrantedPermissions(ctx, tok.AccessToken); err == nil {
		scopes = granted
	}
	accessCipher, err := s.box.SealString(tok.AccessToken)
	if err != nil {
		return err
	}
	// Meta's Unified Login guide recommends storing the client business id and
	// the login configuration id alongside the token. They are kept in the
	// profile metadata block so a later sync never loses them.
	metaRaw, _ := json.Marshal(map[string]any{
		"system_user_id":     sysUser.ID,
		"client_business_id": sysUser.ClientBusinessID,
		"config_id":          s.ig.ConfigID(),
	})
	upsert := UpsertAccount{
		UserID:         userID,
		Platform:       "instagram",
		PlatformUserID: igAccount.ID,
		Username:       igAccount.Username,
		Scopes:         scopes,
		AccessCipher:   accessCipher,
		Status:         "connected",
		Profile:        metaRaw,
		Analytics:      json.RawMessage(`{}`),
		Media:          json.RawMessage(`[]`),
	}
	var expires *time.Time
	if !tok.ExpiresAt.IsZero() {
		expires = &tok.ExpiresAt
	}
	upsert.AccessExpiresAt = expires
	acc, err := s.repo.UpsertAccount(ctx, upsert)
	if errors.Is(err, ErrAccountUse) {
		return &AppError{Status: http.StatusConflict, Code: "account_in_use", Message: "This Instagram account is already connected to another AdOne profile."}
	}
	if err != nil {
		return err
	}
	// Replace the token with a freshly fetched, complete data snapshot.
	if err := s.syncInstagram(ctx, acc, tok.AccessToken, scopes); err != nil {
		_ = s.repo.SetStatus(ctx, acc.ID, "error", safeErr(err))
		return err
	}
	return nil
}

func (s *Service) connectYouTube(ctx context.Context, userID int64, code string) error {
	if s.yt == nil {
		return &AppError{Status: http.StatusServiceUnavailable, Code: "not_configured", Message: "YouTube is not configured."}
	}
	tok, err := s.yt.ExchangeCode(ctx, code)
	if err != nil {
		return err
	}
	info, err := s.yt.UserInfo(ctx, tok.AccessToken)
	if err != nil {
		return err
	}
	ch, subs, videos, err := s.yt.Channel(ctx, tok.AccessToken)
	if err != nil {
		return err
	}
	channelID := ch.ID
	if channelID == "" {
		channelID = info.Sub
	}
	accessCipher, err := s.box.SealString(tok.AccessToken)
	if err != nil {
		return err
	}
	var refreshCipher []byte
	refreshPlain := strings.TrimSpace(tok.RefreshToken)
	if refreshPlain != "" {
		refreshCipher, err = s.box.SealString(refreshPlain)
		if err != nil {
			return err
		}
	}
	scopes := make([]string, 0)
	for _, sc := range strings.Fields(tok.Scope) {
		scopes = append(scopes, sc)
	}
	upsert := UpsertAccount{
		UserID:          userID,
		Platform:        "youtube",
		PlatformUserID:  channelID,
		Username:        strings.TrimPrefix(ch.Snippet.CustomURL, "@"),
		DisplayName:     ch.Snippet.Title,
		ProfileImageURL: pickThumb(ch.Snippet.Thumbnails),
		Scopes:          scopes,
		AccessCipher:    accessCipher,
		RefreshCipher:   refreshCipher,
		Status:          "connected",
		Followers:       subs,
		MediaCount:      videos,
		Profile:         json.RawMessage(`{}`),
		Analytics:       json.RawMessage(`{}`),
		Media:           json.RawMessage(`[]`),
	}
	var expires *time.Time
	if !tok.ExpiresAt.IsZero() {
		expires = &tok.ExpiresAt
	}
	upsert.AccessExpiresAt = expires
	acc, err := s.repo.UpsertAccount(ctx, upsert)
	if errors.Is(err, ErrAccountUse) {
		return &AppError{Status: http.StatusConflict, Code: "account_in_use", Message: "This YouTube channel is already connected to another AdOne profile."}
	}
	if err != nil {
		return err
	}
	if err := s.syncYouTube(ctx, acc, tok.AccessToken, refreshPlain, scopes); err != nil {
		// The account is linked; a failed enrichment is recorded, not fatal.
		_ = s.repo.SetStatus(ctx, acc.ID, "error", safeErr(err))
		return &AppError{Status: http.StatusBadGateway, Code: "sync_failed", Message: "Connected, but reading YouTube data failed. Try Sync again."}
	}
	return nil
}

func (s *Service) Sync(ctx context.Context, userID int64, platform string) (*AccountDTO, error) {
	platform = strings.ToLower(strings.TrimSpace(platform))
	if platform != "instagram" && platform != "youtube" {
		return nil, &AppError{Status: http.StatusNotFound, Code: "unknown_platform", Message: "Unknown social platform."}
	}
	acc, err := s.repo.GetForUser(ctx, userID, platform)
	if errors.Is(err, ErrNotFound) {
		return nil, &AppError{Status: http.StatusNotFound, Code: "not_connected", Message: "Connect this platform first."}
	}
	if err != nil {
		return nil, err
	}
	access, err := s.box.OpenString(acc.AccessCipher)
	if err != nil {
		return nil, &AppError{Status: http.StatusConflict, Code: "reconnect", Message: "Stored credentials could not be read. Reconnect the account."}
	}
	if platform == "instagram" {
		if err := s.syncInstagram(ctx, acc, access, acc.Scopes); err != nil {
			_ = s.repo.SetStatus(ctx, acc.ID, "error", safeErr(err))
			return nil, &AppError{Status: http.StatusBadGateway, Code: "sync_failed", Message: "Could not refresh Instagram data. Try again later."}
		}
	} else {
		refreshPlain := ""
		if len(acc.RefreshCipher) > 0 {
			refreshPlain, _ = s.box.OpenString(acc.RefreshCipher)
		}
		// Refresh an expired/near-expiry access token before reading.
		if acc.AccessExpiresAt != nil && s.now().Add(2*time.Minute).After(*acc.AccessExpiresAt) && refreshPlain != "" {
			if s.yt == nil {
				return nil, &AppError{Status: http.StatusServiceUnavailable, Code: "not_configured", Message: "YouTube is not configured."}
			}
			tok, err := s.yt.Refresh(ctx, refreshPlain)
			if err != nil {
				_ = s.repo.SetStatus(ctx, acc.ID, "expired", "token refresh failed")
				return nil, &AppError{Status: http.StatusConflict, Code: "reconnect", Message: "YouTube authorization expired. Reconnect your channel."}
			}
			access = tok.AccessToken
			newCipher, serr := s.box.SealString(tok.AccessToken)
			if serr != nil {
				return nil, serr
			}
			var exp *time.Time
			if !tok.ExpiresAt.IsZero() {
				exp = &tok.ExpiresAt
			}
			if err := s.repo.UpdateTokens(ctx, acc.ID, newCipher, nil, exp, "connected", ""); err != nil {
				return nil, err
			}
		}
		if err := s.syncYouTube(ctx, acc, access, refreshPlain, acc.Scopes); err != nil {
			_ = s.repo.SetStatus(ctx, acc.ID, "error", safeErr(err))
			return nil, &AppError{Status: http.StatusBadGateway, Code: "sync_failed", Message: "Could not refresh YouTube data. Try again later."}
		}
	}
	updated, err := s.repo.GetForUser(ctx, userID, platform)
	if err != nil {
		return nil, err
	}
	dto := accountDTO(updated)
	return &dto, nil
}

func (s *Service) Disconnect(ctx context.Context, userID int64, platform string) error {
	platform = strings.ToLower(strings.TrimSpace(platform))
	if platform != "instagram" && platform != "youtube" {
		return &AppError{Status: http.StatusNotFound, Code: "unknown_platform", Message: "Unknown social platform."}
	}
	acc, err := s.repo.GetForUser(ctx, userID, platform)
	if errors.Is(err, ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	if platform == "youtube" && s.yt != nil {
		// Best-effort revocation at Google; local deletion is the source of truth.
		// Revoking the refresh token invalidates the whole grant; if we only
		// hold an access token (a re-consent without refresh_token), revoke that.
		var tokenPlain string
		if len(acc.RefreshCipher) > 0 {
			tokenPlain, _ = s.box.OpenString(acc.RefreshCipher)
		}
		if tokenPlain == "" && len(acc.AccessCipher) > 0 {
			tokenPlain, _ = s.box.OpenString(acc.AccessCipher)
		}
		if tokenPlain != "" {
			revokeCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
			_ = s.yt.Revoke(revokeCtx, tokenPlain)
			cancel()
		}
	}
	return s.repo.DeleteAccount(ctx, userID, platform)
}

func safeErr(err error) string {
	if err == nil {
		return ""
	}
	msg := err.Error()
	if len(msg) > 300 {
		msg = msg[:300]
	}
	return msg
}

// syncInstagram fetches the profile, recent media and (when granted) account
// insights, then stores them and appends a metric snapshot.
func (s *Service) syncInstagram(ctx context.Context, acc *Account, accessToken string, scopes []string) error {
	if s.ig == nil {
		return errors.New("instagram: not configured")
	}
	prof, err := s.ig.ProfileFlexible(ctx, accessToken, acc.PlatformUserID)
	if err != nil {
		return err
	}
	media, mediaErr := s.ig.RecentMedia(ctx, accessToken, acc.PlatformUserID, 12)
	if mediaErr != nil {
		s.log.Warn("instagram media read failed", "err", mediaErr)
		media = []instagram.Media{}
	}
	profileMap := map[string]any{
		"username":            prof.Username,
		"name":                prof.Name,
		"biography":           prof.Biography,
		"website":             prof.Website,
		"profile_picture_url": prof.ProfilePicture,
		"media_count":         prof.MediaCount,
		"followers_count":     prof.Followers,
		"follows_count":       prof.Follows,
	}
	// Carry forward token metadata written at connect time.
	var existing map[string]any
	if len(acc.Profile) > 0 && json.Unmarshal(acc.Profile, &existing) == nil {
		for _, k := range []string{"system_user_id", "client_business_id", "config_id"} {
			if v, ok := existing[k]; ok && v != "" {
				profileMap[k] = v
			}
		}
	}
	profileRaw, _ := json.Marshal(profileMap)
	mediaRaw, _ := json.Marshal(media)

	analytics := map[string]any{}
	metrics := map[string]any{}
	// An empty scope list means Meta's permission lookup could not be read, not
	// that access was denied: attempt the read and record the real outcome.
	insightsAllowed := len(scopes) == 0 ||
		hasScope(scopes, "instagram_business_manage_insights") ||
		hasScope(scopes, "instagram_manage_insights")
	if insightsAllowed {
		raw, err := s.ig.AccountInsights(ctx, accessToken, acc.PlatformUserID, []string{"reach", "profile_views"}, "day")
		if err != nil {
			s.log.Info("instagram insights unavailable", "err", err)
			analytics["insights_error"] = "Insights need the instagram_manage_insights permission and a professional account with enough data."
		} else {
			var parsed any
			if json.Unmarshal(raw, &parsed) == nil {
				analytics["insights"] = parsed
			}
		}
	} else {
		analytics["insights_error"] = "Insights permission was not granted."
	}
	analyticsRaw, _ := json.Marshal(analytics)

	username := prof.Username
	if username == "" {
		username = acc.Username
	}
	display := prof.Name
	if display == "" {
		display = username
	}
	upsert := UpsertAccount{
		UserID: acc.UserID, Platform: "instagram", PlatformUserID: acc.PlatformUserID,
		Username: username, DisplayName: display, ProfileImageURL: prof.ProfilePicture,
		Scopes: scopes, Status: "connected",
		Followers: prof.Followers, MediaCount: prof.MediaCount,
		Profile: profileRaw, Analytics: analyticsRaw, Media: mediaRaw,
	}
	if err := s.repo.UpdateData(ctx, upsert, acc.ID); err != nil {
		return err
	}
	// A media read failure does not fail the sync, but it must be visible.
	_ = s.repo.InsertSnapshot(ctx, SnapshotInsert{
		AccountID: acc.ID, Followers: prof.Followers, MediaCount: prof.MediaCount,
		Metrics: mustJSON(metrics), Error: errString(mediaErr),
	})
	return nil
}

func pickThumb(thumbs map[string]struct {
	URL string `json:"url"`
}) string {
	for _, k := range []string{"high", "medium", "default"} {
		if t, ok := thumbs[k]; ok && t.URL != "" {
			return t.URL
		}
	}
	for _, t := range thumbs {
		if t.URL != "" {
			return t.URL
		}
	}
	return ""
}

func hasScope(scopes []string, want string) bool {
	for _, s := range scopes {
		if s == want {
			return true
		}
	}
	return false
}

func errString(err error) string {
	if err == nil {
		return ""
	}
	return safeErr(err)
}

func mustJSON(v any) json.RawMessage {
	b, _ := json.Marshal(v)
	if len(b) == 0 {
		return json.RawMessage(`{}`)
	}
	return b
}

func parseCount(s string) *int64 {
	s = strings.TrimSpace(s)
	if s == "" {
		return nil
	}
	n, err := strconv.ParseInt(s, 10, 64)
	if err != nil {
		return nil
	}
	return &n
}

type ytVideo struct {
	VideoID      string `json:"video_id"`
	Title        string `json:"title"`
	Description  string `json:"description"`
	ThumbnailURL string `json:"thumbnail_url"`
	PublishedAt  string `json:"published_at"`
	Duration     string `json:"duration"`
	URL          string `json:"url"`
	ViewCount    *int64 `json:"view_count"`
	LikeCount    *int64 `json:"like_count"`
	CommentCount *int64 `json:"comment_count"`
}

func (s *Service) syncYouTube(ctx context.Context, acc *Account, accessToken, refreshPlain string, scopes []string) error {
	if s.yt == nil {
		return errors.New("youtube: not configured")
	}
	ch, subs, videos, err := s.yt.Channel(ctx, accessToken)
	if err != nil {
		return err
	}
	profileMap := map[string]any{
		"channel_id":         ch.ID,
		"title":              ch.Snippet.Title,
		"description":        ch.Snippet.Description,
		"custom_url":         ch.Snippet.CustomURL,
		"country":            ch.Snippet.Country,
		"published_at":       ch.Snippet.PublishedAt,
		"thumbnail_url":      pickThumb(ch.Snippet.Thumbnails),
		"banner_url":         ch.Branding.Image.BannerExternalURL,
		"subscriber_count":   subs,
		"video_count":        videos,
		"view_count":         parseCount(ch.Statistics.ViewCount),
		"hidden_subscribers": ch.Statistics.HiddenSubs,
	}
	profileRaw, _ := json.Marshal(profileMap)

	mediaOut := []ytVideo{}
	if uploadsID := ch.ContentDetails.RelatedPlaylists.Uploads; uploadsID != "" {
		if raw, err := s.yt.Uploads(ctx, accessToken, uploadsID, 12); err != nil {
			s.log.Warn("youtube uploads read failed", "err", err)
		} else if ids := extractVideoIDs(raw); len(ids) > 0 {
			if vraw, err := s.yt.Videos(ctx, accessToken, strings.Join(ids, ",")); err != nil {
				s.log.Warn("youtube videos read failed", "err", err)
			} else {
				mediaOut = parseYouTubeVideos(vraw)
			}
		}
	}
	mediaRaw, _ := json.Marshal(mediaOut)

	analytics := map[string]any{}
	if hasScope(scopes, youtube.ScopeAnalyticsReadonly) {
		end := s.now().UTC()
		start := end.AddDate(0, 0, -27)
		base := map[string]string{
			"ids":       "channel==MINE",
			"startDate": start.Format("2006-01-02"),
			"endDate":   end.Format("2006-01-02"),
			"metrics":   "views,estimatedMinutesWatched,subscribersGained,subscribersLost",
		}
		if daily, err := s.yt.AnalyticsReport(ctx, accessToken, withDim(base, "day")); err == nil {
			analytics["daily"] = daily
		} else {
			s.log.Info("youtube daily analytics unavailable", "err", err)
		}
		if totals, err := s.yt.AnalyticsReport(ctx, accessToken, withDim(base, "")); err == nil {
			analytics["totals"] = totals
		} else {
			s.log.Info("youtube totals analytics unavailable", "err", err)
		}
		analytics["period"] = map[string]string{"start": base["startDate"], "end": base["endDate"]}
	} else {
		analytics["insights_error"] = "YouTube Analytics permission was not granted."
	}
	analyticsRaw, _ := json.Marshal(analytics)

	username := strings.TrimPrefix(ch.Snippet.CustomURL, "@")
	if username == "" {
		username = ch.ID
	}
	upsert := UpsertAccount{
		UserID: acc.UserID, Platform: "youtube", PlatformUserID: ch.ID,
		Username: username, DisplayName: ch.Snippet.Title,
		ProfileImageURL: pickThumb(ch.Snippet.Thumbnails),
		Scopes:          scopes, Status: "connected",
		Followers: subs, MediaCount: videos,
		Profile: profileRaw, Analytics: analyticsRaw, Media: mediaRaw,
	}
	if err := s.repo.UpdateData(ctx, upsert, acc.ID); err != nil {
		return err
	}
	_ = s.repo.InsertSnapshot(ctx, SnapshotInsert{
		AccountID: acc.ID, Subscribers: subs, MediaCount: videos,
		Metrics: mustJSON(map[string]any{"analytics_available": analytics["totals"] != nil}),
	})
	return nil
}

func withDim(base map[string]string, dim string) map[string]string {
	out := map[string]string{}
	for k, v := range base {
		out[k] = v
	}
	if dim != "" {
		out["dimensions"] = dim
	}
	return out
}

func extractVideoIDs(raw json.RawMessage) []string {
	var payload struct {
		Items []struct {
			ContentDetails struct {
				VideoID string `json:"videoId"`
			} `json:"contentDetails"`
		} `json:"items"`
	}
	if err := json.Unmarshal(raw, &payload); err != nil {
		return nil
	}
	ids := make([]string, 0, len(payload.Items))
	for _, it := range payload.Items {
		if it.ContentDetails.VideoID != "" {
			ids = append(ids, it.ContentDetails.VideoID)
		}
	}
	return ids
}

func parseYouTubeVideos(raw json.RawMessage) []ytVideo {
	var payload struct {
		Items []struct {
			ID      string `json:"id"`
			Snippet struct {
				Title       string `json:"title"`
				Description string `json:"description"`
				PublishedAt string `json:"publishedAt"`
				Thumbnails  map[string]struct {
					URL string `json:"url"`
				} `json:"thumbnails"`
			} `json:"snippet"`
			Statistics struct {
				ViewCount    string `json:"viewCount"`
				LikeCount    string `json:"likeCount"`
				CommentCount string `json:"commentCount"`
			} `json:"statistics"`
			ContentDetails struct {
				Duration string `json:"duration"`
			} `json:"contentDetails"`
		} `json:"items"`
	}
	if err := json.Unmarshal(raw, &payload); err != nil {
		return []ytVideo{}
	}
	out := make([]ytVideo, 0, len(payload.Items))
	for _, it := range payload.Items {
		out = append(out, ytVideo{
			VideoID: it.ID, Title: it.Snippet.Title, Description: it.Snippet.Description,
			ThumbnailURL: pickThumb(it.Snippet.Thumbnails), PublishedAt: it.Snippet.PublishedAt,
			Duration: it.ContentDetails.Duration, URL: "https://www.youtube.com/watch?v=" + it.ID,
			ViewCount: parseCount(it.Statistics.ViewCount), LikeCount: parseCount(it.Statistics.LikeCount),
			CommentCount: parseCount(it.Statistics.CommentCount),
		})
	}
	return out
}

// Handler exposes the HTTP endpoints for social connections.
type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler { return &Handler{svc: svc} }

func (h *Handler) fail(c *gin.Context, err error) {
	var ae *AppError
	if errors.As(err, &ae) {
		status := ae.Status
		if status == 0 {
			status = http.StatusBadRequest
		}
		response.Error(c, status, ae.Message)
		return
	}
	h.svc.log.Error("social request failed", "err", err)
	response.InternalError(c, "Something went wrong. Please try again.")
}

func (h *Handler) Status(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	res, err := h.svc.Status(c.Request.Context(), claims.UserID)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "ok", res)
}

func (h *Handler) Connect(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	u, err := h.svc.ConnectURL(c.Request.Context(), claims, c.Param("platform"), c.Query("redirect_after"))
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "ok", gin.H{"url": u})
}

func (h *Handler) Consent(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	if err := h.svc.RecordConsent(c.Request.Context(), claims, c.Param("platform"), c.ClientIP(), c.Request.UserAgent()); err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "Consent recorded.", gin.H{"platform": strings.ToLower(strings.TrimSpace(c.Param("platform"))), "policy_version": ConsentPolicyVersion})
}

func (h *Handler) Callback(c *gin.Context) {
	q := map[string]string{
		"code":  c.Query("code"),
		"state": c.Query("state"),
		"error": c.Query("error"),
	}
	target := h.svc.HandleCallback(c.Request.Context(), c.Param("platform"), q)
	c.Header("Cache-Control", "no-store")
	c.Redirect(http.StatusFound, target)
}

func (h *Handler) Sync(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	dto, err := h.svc.Sync(c.Request.Context(), claims.UserID, c.Param("platform"))
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "Social data refreshed.", dto)
}

func (h *Handler) Disconnect(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	if err := h.svc.Disconnect(c.Request.Context(), claims.UserID, c.Param("platform")); err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "Disconnected.", nil)
}
