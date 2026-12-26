// Package youtube is a read client for Google OAuth 2.0, YouTube Data API v3
// and YouTube Analytics API.
//
// Scopes:
//   - youtube.readonly     channel profile, uploads and public video statistics
//   - yt-analytics.readonly aggregated audience analytics (no individual viewer)
//   - openid profile email Google account identity
//
// Absence stays nil: a channel that hides its subscriber count omits
// subscriberCount, and an analytics report with too little data returns no
// rows. Neither is turned into zero.
package youtube

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const (
	ScopeYouTubeReadonly   = "https://www.googleapis.com/auth/youtube.readonly"
	ScopeAnalyticsReadonly = "https://www.googleapis.com/auth/yt-analytics.readonly"

	defaultAuthURL      = "https://accounts.google.com/o/oauth2/v2/auth"
	defaultTokenURL     = "https://oauth2.googleapis.com/token"
	defaultRevokeURL    = "https://oauth2.googleapis.com/revoke"
	defaultUserInfoURL  = "https://openidconnect.googleapis.com/v1/userinfo"
	defaultDataAPIURL   = "https://www.googleapis.com/youtube/v3"
	defaultAnalyticsURL = "https://youtubeanalytics.googleapis.com/v2/reports"
)

type Config struct {
	ClientID     string
	ClientSecret string
	RedirectURI  string

	AuthURL      string
	TokenURL     string
	RevokeURL    string
	UserInfoURL  string
	DataAPIURL   string
	AnalyticsURL string
	HTTPClient   *http.Client
}

type Client struct {
	cfg Config
}

func New(cfg Config) (*Client, error) {
	if strings.TrimSpace(cfg.ClientID) == "" {
		return nil, errors.New("youtube: ClientID is required")
	}
	if strings.TrimSpace(cfg.ClientSecret) == "" {
		return nil, errors.New("youtube: ClientSecret is required")
	}
	if strings.TrimSpace(cfg.RedirectURI) == "" {
		return nil, errors.New("youtube: RedirectURI is required")
	}
	if cfg.AuthURL == "" {
		cfg.AuthURL = defaultAuthURL
	}
	if cfg.TokenURL == "" {
		cfg.TokenURL = defaultTokenURL
	}
	if cfg.RevokeURL == "" {
		cfg.RevokeURL = defaultRevokeURL
	}
	if cfg.UserInfoURL == "" {
		cfg.UserInfoURL = defaultUserInfoURL
	}
	if cfg.DataAPIURL == "" {
		cfg.DataAPIURL = defaultDataAPIURL
	}
	if cfg.AnalyticsURL == "" {
		cfg.AnalyticsURL = defaultAnalyticsURL
	}
	return &Client{cfg: cfg}, nil
}

func (c *Client) http() *http.Client {
	if c.cfg.HTTPClient != nil {
		return c.cfg.HTTPClient
	}
	return &http.Client{Timeout: 25 * time.Second}
}

func Scopes() []string {
	return []string{
		ScopeYouTubeReadonly,
		ScopeAnalyticsReadonly,
		"openid", "profile", "email",
	}
}

// AuthURL builds the Google consent URL. access_type=offline plus prompt=consent
// is what makes Google return a refresh token, so the connection survives the
// one-hour access token lifetime.
func (c *Client) AuthURL(state string) string {
	q := url.Values{}
	q.Set("client_id", c.cfg.ClientID)
	q.Set("redirect_uri", c.cfg.RedirectURI)
	q.Set("response_type", "code")
	q.Set("scope", strings.Join(Scopes(), " "))
	q.Set("access_type", "offline")
	q.Set("include_granted_scopes", "true")
	q.Set("prompt", "consent")
	q.Set("state", state)
	return c.cfg.AuthURL + "?" + q.Encode()
}

type Token struct {
	AccessToken  string
	RefreshToken string
	TokenType    string
	ExpiresIn    int64
	Scope        string
	ExpiresAt    time.Time
}

func (c *Client) ExchangeCode(ctx context.Context, code string) (*Token, error) {
	if strings.TrimSpace(code) == "" {
		return nil, errors.New("youtube: authorization code is empty")
	}
	form := url.Values{}
	form.Set("grant_type", "authorization_code")
	form.Set("code", code)
	form.Set("redirect_uri", c.cfg.RedirectURI)
	form.Set("client_id", c.cfg.ClientID)
	form.Set("client_secret", c.cfg.ClientSecret)
	return c.tokenRequest(ctx, form)
}

// Refresh exchanges a stored refresh token for a new access token. Google may
// omit refresh_token on refresh; callers keep the existing one in that case.
func (c *Client) Refresh(ctx context.Context, refreshToken string) (*Token, error) {
	if strings.TrimSpace(refreshToken) == "" {
		return nil, errors.New("youtube: refresh token is empty")
	}
	form := url.Values{}
	form.Set("grant_type", "refresh_token")
	form.Set("refresh_token", refreshToken)
	form.Set("client_id", c.cfg.ClientID)
	form.Set("client_secret", c.cfg.ClientSecret)
	return c.tokenRequest(ctx, form)
}

func (c *Client) tokenRequest(ctx context.Context, form url.Values) (*Token, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.cfg.TokenURL, strings.NewReader(form.Encode()))
	if err != nil {
		return nil, fmt.Errorf("youtube: build token request: %w", err)
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.Header.Set("Accept", "application/json")
	var raw struct {
		AccessToken  string `json:"access_token"`
		RefreshToken string `json:"refresh_token"`
		TokenType    string `json:"token_type"`
		ExpiresIn    int64  `json:"expires_in"`
		Scope        string `json:"scope"`
		Error        string `json:"error"`
		ErrorDesc    string `json:"error_description"`
	}
	if err := c.doJSON(req, &raw); err != nil {
		return nil, err
	}
	if raw.AccessToken == "" {
		return nil, errors.New("youtube: token response had no access_token")
	}
	tok := &Token{
		AccessToken: raw.AccessToken, RefreshToken: raw.RefreshToken,
		TokenType: raw.TokenType, ExpiresIn: raw.ExpiresIn, Scope: raw.Scope,
	}
	if raw.ExpiresIn > 0 {
		tok.ExpiresAt = time.Now().Add(time.Duration(raw.ExpiresIn) * time.Second)
	}
	return tok, nil
}

// Revoke tells Google to invalidate a token. Best-effort: a local delete must
// not fail because Google was unreachable or the token had already expired.
func (c *Client) Revoke(ctx context.Context, token string) error {
	if strings.TrimSpace(token) == "" {
		return nil
	}
	form := url.Values{}
	form.Set("token", token)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.cfg.RevokeURL, strings.NewReader(form.Encode()))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	resp, err := c.http().Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 1<<16))
	if resp.StatusCode >= 200 && resp.StatusCode < 300 {
		return nil
	}
	return fmt.Errorf("youtube: revoke returned http %d", resp.StatusCode)
}

func (c *Client) get(ctx context.Context, baseURL string, params url.Values, token string) (json.RawMessage, error) {
	u := baseURL
	if len(params) > 0 {
		u += "?" + params.Encode()
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return nil, fmt.Errorf("youtube: build request: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Accept", "application/json")
	var raw json.RawMessage
	if err := c.doJSON(req, &raw); err != nil {
		return nil, err
	}
	return raw, nil
}

func (c *Client) doJSON(req *http.Request, out any) error {
	resp, err := c.http().Do(req)
	if err != nil {
		return fmt.Errorf("youtube: %w", err)
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	if err != nil {
		return fmt.Errorf("youtube: read response: %w", err)
	}
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		var e struct {
			Error     json.RawMessage `json:"error"`
			ErrorDesc string          `json:"error_description"`
		}
		if json.Unmarshal(body, &e) == nil {
			var obj struct {
				Code    int    `json:"code"`
				Message string `json:"message"`
				Status  string `json:"status"`
			}
			msg, reason := "", ""
			if len(e.Error) > 0 && json.Unmarshal(e.Error, &obj) == nil {
				msg, reason = obj.Message, obj.Status
			} else if len(e.Error) > 0 {
				var code string
				if json.Unmarshal(e.Error, &code) == nil {
					msg = code
				}
			}
			if msg == "" {
				msg = e.ErrorDesc
			}
			if msg != "" {
				return &APIError{StatusCode: resp.StatusCode, Message: msg, Reason: reason}
			}
		}
		return &APIError{StatusCode: resp.StatusCode, Message: truncate(string(body), 300)}
	}
	if out == nil {
		return nil
	}
	if err := json.Unmarshal(body, out); err != nil {
		return fmt.Errorf("youtube: decode response: %w", err)
	}
	return nil
}

type APIError struct {
	StatusCode int
	Message    string
	Reason     string
}

func (e *APIError) Error() string {
	return fmt.Sprintf("youtube: %s (http %d)", e.Message, e.StatusCode)
}

func truncate(s string, n int) string {
	s = strings.TrimSpace(s)
	if len(s) <= n {
		return s
	}
	return s[:n] + "..."
}

// ---------- Convenience typed reads ---------------------------------------

type UserInfo struct {
	Sub           string `json:"sub"`
	Email         string `json:"email"`
	EmailVerified bool   `json:"email_verified"`
	Name          string `json:"name"`
	Picture       string `json:"picture"`
}

func (c *Client) UserInfo(ctx context.Context, token string) (*UserInfo, error) {
	raw, err := c.get(ctx, c.cfg.UserInfoURL, nil, token)
	if err != nil {
		return nil, err
	}
	var u UserInfo
	if err := json.Unmarshal(raw, &u); err != nil {
		return nil, err
	}
	return &u, nil
}

type Channel struct {
	ID      string `json:"id"`
	Snippet struct {
		Title       string `json:"title"`
		Description string `json:"description"`
		CustomURL   string `json:"customUrl"`
		Country     string `json:"country"`
		PublishedAt string `json:"publishedAt"`
		Thumbnails  map[string]struct {
			URL string `json:"url"`
		} `json:"thumbnails"`
	} `json:"snippet"`
	Statistics struct {
		ViewCount       string `json:"viewCount"`
		SubscriberCount string `json:"subscriberCount"`
		HiddenSubs      bool   `json:"hiddenSubscriberCount"`
		VideoCount      string `json:"videoCount"`
	} `json:"statistics"`
	ContentDetails struct {
		RelatedPlaylists struct {
			Uploads string `json:"uploads"`
		} `json:"relatedPlaylists"`
	} `json:"contentDetails"`
	Branding struct {
		Image struct {
			BannerExternalURL string `json:"bannerExternalUrl"`
		} `json:"image"`
	} `json:"brandingSettings"`
}

// Channel fetches the authorized user's own channel. The returned pointer to
// Subscribers is nil when the channel hides it; callers must render "not
// provided", never 0.
func (c *Client) Channel(ctx context.Context, token string) (*Channel, *int64, *int64, error) {
	q := url.Values{}
	q.Set("part", "id,snippet,statistics,contentDetails,brandingSettings")
	q.Set("mine", "true")
	raw, err := c.get(ctx, c.cfg.DataAPIURL+"/channels", q, token)
	if err != nil {
		return nil, nil, nil, err
	}
	var out struct {
		Items []Channel `json:"items"`
	}
	if err := json.Unmarshal(raw, &out); err != nil {
		return nil, nil, nil, err
	}
	if len(out.Items) == 0 {
		return nil, nil, nil, errors.New("youtube: this Google account has no YouTube channel")
	}
	ch := &out.Items[0]
	var subs, videos *int64
	if !ch.Statistics.HiddenSubs && ch.Statistics.SubscriberCount != "" {
		var n int64
		if _, err := fmt.Sscan(ch.Statistics.SubscriberCount, &n); err == nil {
			subs = &n
		}
	}
	if ch.Statistics.VideoCount != "" {
		var n int64
		if _, err := fmt.Sscan(ch.Statistics.VideoCount, &n); err == nil {
			videos = &n
		}
	}
	return ch, subs, videos, nil
}

func (c *Client) Uploads(ctx context.Context, token, playlistID string, max int) (json.RawMessage, error) {
	if max <= 0 || max > 50 {
		max = 12
	}
	q := url.Values{}
	q.Set("part", "snippet,contentDetails")
	q.Set("playlistId", playlistID)
	q.Set("maxResults", fmt.Sprint(max))
	return c.get(ctx, c.cfg.DataAPIURL+"/playlistItems", q, token)
}

func (c *Client) Videos(ctx context.Context, token, ids string) (json.RawMessage, error) {
	q := url.Values{}
	q.Set("part", "snippet,statistics,contentDetails")
	q.Set("id", ids)
	return c.get(ctx, c.cfg.DataAPIURL+"/videos", q, token)
}

// AnalyticsReport calls the YouTube Analytics API and returns rows as objects
// keyed by column name. An empty report (too few viewers) yields an empty rows
// slice, not zeros.
func (c *Client) AnalyticsReport(ctx context.Context, token string, params map[string]string) (map[string]any, error) {
	q := url.Values{}
	for k, v := range params {
		if v != "" {
			q.Set(k, v)
		}
	}
	raw, err := c.get(ctx, c.cfg.AnalyticsURL, q, token)
	if err != nil {
		return nil, err
	}
	var payload struct {
		ColumnHeaders []struct {
			Name string `json:"name"`
		} `json:"columnHeaders"`
		Rows [][]json.RawMessage `json:"rows"`
	}
	if err := json.Unmarshal(raw, &payload); err != nil {
		return nil, err
	}
	cols := make([]string, len(payload.ColumnHeaders))
	for i, h := range payload.ColumnHeaders {
		cols[i] = h.Name
	}
	rows := make([]map[string]any, 0, len(payload.Rows))
	for _, r := range payload.Rows {
		obj := map[string]any{}
		for i, v := range r {
			if i >= len(cols) {
				break
			}
			var val any
			_ = json.Unmarshal(v, &val)
			obj[cols[i]] = val
		}
		rows = append(rows, obj)
	}
	return map[string]any{"columns": cols, "rows": rows}, nil
}
