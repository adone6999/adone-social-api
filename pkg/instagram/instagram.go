// Package instagram is a read client for the Instagram API with Meta Unified
// Login ("Instagram API with Unified Login").
//
// Authorize is https://www.facebook.com/dialog/oauth with a Login for Business
// configuration id (config_id) — the authorization URL deliberately carries no
// scope parameter; the saved configuration is the authority on permissions.
// Code exchange and graph reads happen against graph.facebook.com.
//
// What Meta returns is a Business Integration System User Access Token (SUAT)
// that covers the Instagram accounts shared in the consent dialog. `/me` is the
// system user, so the account id comes from /me/assigned_instagram_accounts.
//
// Nothing here scrapes, and no metric is fabricated: a field Meta omits decodes
// to nil, never zero.
package instagram

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"time"
)

const APIVersion = "v27.0"

const (
	defaultAuthBaseURL  = "https://www.facebook.com"
	defaultGraphBaseURL = "https://graph.facebook.com/" + APIVersion
)

type Config struct {
	AppID        string
	AppSecret    string
	RedirectURI  string
	ConfigID     string
	AuthBaseURL  string
	GraphBaseURL string
	HTTPClient   *http.Client
}

type Client struct {
	cfg Config
}

func New(cfg Config) (*Client, error) {
	if strings.TrimSpace(cfg.AppID) == "" {
		return nil, errors.New("instagram: AppID is required")
	}
	if strings.TrimSpace(cfg.AppSecret) == "" {
		return nil, errors.New("instagram: AppSecret is required")
	}
	if strings.TrimSpace(cfg.RedirectURI) == "" {
		return nil, errors.New("instagram: RedirectURI is required")
	}
	if strings.TrimSpace(cfg.ConfigID) == "" {
		return nil, errors.New("instagram: ConfigID is required")
	}
	if cfg.AuthBaseURL == "" {
		cfg.AuthBaseURL = defaultAuthBaseURL
	}
	if cfg.GraphBaseURL == "" {
		cfg.GraphBaseURL = defaultGraphBaseURL
	}
	return &Client{cfg: cfg}, nil
}

func (c *Client) ConfigID() string { return c.cfg.ConfigID }

func (c *Client) http() *http.Client {
	if c.cfg.HTTPClient != nil {
		return c.cfg.HTTPClient
	}
	return &http.Client{Timeout: 20 * time.Second}
}

// AuthURL is the URL the browser is sent to. state is the single-use CSRF
// value stored hashed by the service and re-checked on the callback.
func (c *Client) AuthURL(state string) string {
	q := url.Values{}
	q.Set("client_id", c.cfg.AppID)
	q.Set("config_id", c.cfg.ConfigID)
	q.Set("redirect_uri", c.cfg.RedirectURI)
	q.Set("response_type", "code")
	q.Set("display", "popup")
	q.Set("prompt", "login")
	if state != "" {
		q.Set("state", state)
	}
	return strings.TrimRight(c.cfg.AuthBaseURL, "/") + "/dialog/oauth?" + q.Encode()
}

// Token is a Business Integration System User Access Token. ExpiresIn is 0
// when the configuration issues a token that does not expire.
type Token struct {
	AccessToken string
	TokenType   string
	ExpiresIn   int64
	ExpiresAt   time.Time
}

func (c *Client) ExchangeCode(ctx context.Context, code string) (*Token, error) {
	if strings.TrimSpace(code) == "" {
		return nil, errors.New("instagram: authorization code is empty")
	}
	q := url.Values{}
	q.Set("client_id", c.cfg.AppID)
	q.Set("client_secret", c.cfg.AppSecret)
	q.Set("redirect_uri", c.cfg.RedirectURI)
	q.Set("code", code)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet,
		strings.TrimRight(c.cfg.GraphBaseURL, "/")+"/oauth/access_token?"+q.Encode(), nil)
	if err != nil {
		return nil, fmt.Errorf("instagram: build token request: %w", err)
	}
	var raw struct {
		AccessToken string `json:"access_token"`
		TokenType   string `json:"token_type"`
		ExpiresIn   int64  `json:"expires_in"`
	}
	if err := c.doJSON(req, &raw); err != nil {
		return nil, err
	}
	if raw.AccessToken == "" {
		return nil, errors.New("instagram: token exchange returned no access_token")
	}
	tok := &Token{AccessToken: raw.AccessToken, TokenType: raw.TokenType, ExpiresIn: raw.ExpiresIn}
	if raw.ExpiresIn > 0 {
		tok.ExpiresAt = time.Now().Add(time.Duration(raw.ExpiresIn) * time.Second)
	}
	return tok, nil
}

type SystemUser struct {
	ID               string `json:"id"`
	ClientBusinessID string `json:"client_business_id"`
}

func (c *Client) SystemUser(ctx context.Context, accessToken string) (*SystemUser, error) {
	q := url.Values{}
	q.Set("fields", "id,client_business_id")
	q.Set("access_token", accessToken)
	var u SystemUser
	if err := c.getGraph(ctx, "/me", q, &u); err != nil {
		return nil, err
	}
	if u.ClientBusinessID == "" {
		return nil, errors.New("instagram: Meta returned no client_business_id")
	}
	return &u, nil
}

type AssignedAccount struct {
	ID       string `json:"id"`
	Username string `json:"username"`
}

func (c *Client) AssignedAccounts(ctx context.Context, accessToken string) ([]AssignedAccount, error) {
	q := url.Values{}
	q.Set("fields", "id,username")
	q.Set("access_token", accessToken)
	var out struct {
		Data []AssignedAccount `json:"data"`
	}
	if err := c.getGraph(ctx, "/me/assigned_instagram_accounts", q, &out); err != nil {
		return nil, err
	}
	return out.Data, nil
}

// GrantedPermissions reads the permissions Meta actually granted. Configured
// scopes are only a request; storing them as granted would turn a metric into
// a lie.
//
// A Unified Login token is a Business Integration System User Access Token, and
// /me/permissions is documented for user tokens. When it fails or reports
// nothing we fall back to /debug_token with an app access token, which reports
// the token's granted scopes (including granular Instagram scopes).
func (c *Client) GrantedPermissions(ctx context.Context, accessToken string) ([]string, error) {
	perms, err := c.userPermissions(ctx, accessToken)
	if err == nil && len(perms) > 0 {
		return perms, nil
	}
	scopes, debugErr := c.debugTokenScopes(ctx, accessToken)
	if debugErr == nil && len(scopes) > 0 {
		return scopes, nil
	}
	if err != nil {
		if debugErr != nil {
			return nil, fmt.Errorf("instagram: permissions failed: %v; debug_token failed: %w", err, debugErr)
		}
		return nil, err
	}
	return perms, nil
}

func (c *Client) userPermissions(ctx context.Context, accessToken string) ([]string, error) {
	q := url.Values{}
	q.Set("access_token", accessToken)
	var out struct {
		Data []struct {
			Permission string `json:"permission"`
			Status     string `json:"status"`
		} `json:"data"`
	}
	if err := c.getGraph(ctx, "/me/permissions", q, &out); err != nil {
		return nil, err
	}
	seen := map[string]struct{}{}
	perms := make([]string, 0, len(out.Data))
	for _, p := range out.Data {
		if p.Status != "granted" || !strings.HasPrefix(p.Permission, "instagram_") {
			continue
		}
		if _, ok := seen[p.Permission]; ok {
			continue
		}
		seen[p.Permission] = struct{}{}
		perms = append(perms, p.Permission)
	}
	sort.Strings(perms)
	return perms, nil
}

func (c *Client) debugTokenScopes(ctx context.Context, accessToken string) ([]string, error) {
	q := url.Values{}
	q.Set("input_token", accessToken)
	q.Set("access_token", c.cfg.AppID+"|"+c.cfg.AppSecret)
	var out struct {
		Data struct {
			Scopes         []string `json:"scopes"`
			GranularScopes []struct {
				Scope string `json:"scope"`
			} `json:"granular_scopes"`
		} `json:"data"`
	}
	if err := c.getGraph(ctx, "/debug_token", q, &out); err != nil {
		return nil, err
	}
	seen := map[string]struct{}{}
	scopes := make([]string, 0)
	add := func(s string) {
		if !strings.HasPrefix(s, "instagram_") {
			return
		}
		if _, ok := seen[s]; ok {
			return
		}
		seen[s] = struct{}{}
		scopes = append(scopes, s)
	}
	for _, s := range out.Data.Scopes {
		add(s)
	}
	for _, g := range out.Data.GranularScopes {
		add(g.Scope)
	}
	sort.Strings(scopes)
	return scopes, nil
}

// Profile is the public identity of one connected Instagram account. Counts
// are pointers on purpose: Meta omits fields it does not provide, and absence
// must stay "not provided", never 0.
type Profile struct {
	ID             string `json:"id"`
	Username       string `json:"username"`
	Name           string `json:"name,omitempty"`
	Biography      string `json:"biography,omitempty"`
	Website        string `json:"website,omitempty"`
	ProfilePicture string `json:"profile_picture_url,omitempty"`
	MediaCount     *int64 `json:"media_count"`
	Followers      *int64 `json:"followers_count"`
	Follows        *int64 `json:"follows_count"`
}

// ProfileFlexible tries the richest field set first and falls back when the
// Unified Login endpoint rejects a field (older Graph fields can fail with #100).
func (c *Client) ProfileFlexible(ctx context.Context, accessToken, igUserID string) (*Profile, error) {
	if strings.TrimSpace(igUserID) == "" {
		return nil, errors.New("instagram: igUserID is required")
	}
	attempts := [][]string{
		{"id", "username", "name", "biography", "website", "profile_picture_url", "followers_count", "follows_count", "media_count"},
		{"id", "username", "biography", "website", "profile_picture_url", "followers_count", "follows_count", "media_count"},
		{"id", "username", "followers_count", "media_count"},
	}
	var lastErr error
	for _, fields := range attempts {
		q := url.Values{}
		q.Set("fields", strings.Join(fields, ","))
		q.Set("access_token", accessToken)
		var p Profile
		err := c.getGraph(ctx, "/"+url.PathEscape(igUserID), q, &p)
		if err == nil {
			return &p, nil
		}
		lastErr = err
		var apiErr *APIError
		if !errors.As(err, &apiErr) || (apiErr.Code != 100 && !strings.Contains(strings.ToLower(apiErr.Message), "nonexisting field")) {
			return nil, err
		}
	}
	return nil, lastErr
}

// Profile is the minimal identity read kept for tests and simple callers.
func (c *Client) Profile(ctx context.Context, accessToken, igUserID string) (*Profile, error) {
	if strings.TrimSpace(igUserID) == "" {
		return nil, errors.New("instagram: igUserID is required")
	}
	q := url.Values{}
	q.Set("fields", "id,username,media_count,followers_count")
	q.Set("access_token", accessToken)
	var p Profile
	if err := c.getGraph(ctx, "/"+url.PathEscape(igUserID), q, &p); err != nil {
		return nil, err
	}
	return &p, nil
}

type Media struct {
	ID            string `json:"id"`
	Caption       string `json:"caption"`
	MediaType     string `json:"media_type"`
	MediaProduct  string `json:"media_product_type,omitempty"`
	MediaURL      string `json:"media_url"`
	Permalink     string `json:"permalink"`
	ThumbnailURL  string `json:"thumbnail_url"`
	Timestamp     string `json:"timestamp"`
	LikeCount     *int64 `json:"like_count"`
	CommentsCount *int64 `json:"comments_count"`
}

func (c *Client) RecentMedia(ctx context.Context, accessToken, igUserID string, limit int) ([]Media, error) {
	if igUserID == "" {
		return nil, errors.New("instagram: igUserID is required")
	}
	if limit <= 0 || limit > 50 {
		limit = 12
	}
	q := url.Values{}
	q.Set("fields", "id,caption,media_type,media_product_type,media_url,permalink,thumbnail_url,timestamp,like_count,comments_count")
	q.Set("limit", strconv.Itoa(limit))
	q.Set("access_token", accessToken)
	var out struct {
		Data []Media `json:"data"`
	}
	err := c.getGraph(ctx, "/"+url.PathEscape(igUserID)+"/media", q, &out)
	if err != nil {
		// Retry without media_product_type if Meta rejects it.
		q.Set("fields", "id,caption,media_type,media_url,permalink,thumbnail_url,timestamp,like_count,comments_count")
		if err2 := c.getGraph(ctx, "/"+url.PathEscape(igUserID)+"/media", q, &out); err2 != nil {
			return nil, err
		}
	}
	return out.Data, nil
}

// AccountInsights reads account-level metrics. Insights require
// instagram_manage_insights (App Review); a refusal is an error, never zeros.
//
// Metrics do not all share one request shape: reach is returned as a daily
// series, while profile_views requires metric_type=total_value. A combined
// request is tried first, then each metric individually, with a total_value
// retry, and successful results are merged into one `data` array.
func (c *Client) AccountInsights(ctx context.Context, accessToken, igUserID string, metrics []string, period string) (json.RawMessage, error) {
	if igUserID == "" {
		return nil, errors.New("instagram: igUserID is required")
	}
	if len(metrics) == 0 {
		return nil, errors.New("instagram: at least one metric is required")
	}
	if period == "" {
		period = "day"
	}
	combined, firstErr := c.insightsCall(ctx, accessToken, igUserID, strings.Join(metrics, ","), period, "")
	if firstErr == nil {
		return combined, nil
	}
	if len(metrics) == 1 {
		if retry, err := c.insightsCall(ctx, accessToken, igUserID, metrics[0], period, "total_value"); err == nil {
			return retry, nil
		}
		return nil, firstErr
	}
	merged := make([]json.RawMessage, 0, len(metrics))
	failures := make([]string, 0)
	for _, metric := range metrics {
		raw, err := c.insightsCall(ctx, accessToken, igUserID, metric, period, "")
		if err != nil {
			raw, err = c.insightsCall(ctx, accessToken, igUserID, metric, period, "total_value")
		}
		if err != nil {
			failures = append(failures, metric+": "+err.Error())
			continue
		}
		var envelope struct {
			Data []json.RawMessage `json:"data"`
		}
		if json.Unmarshal(raw, &envelope) == nil && len(envelope.Data) > 0 {
			merged = append(merged, envelope.Data...)
		}
	}
	if len(merged) == 0 {
		if len(failures) > 0 {
			return nil, errors.New("instagram: insights failed: " + strings.Join(failures, "; "))
		}
		return nil, firstErr
	}
	out, err := json.Marshal(map[string]any{"data": merged})
	if err != nil {
		return nil, err
	}
	return out, nil
}

func (c *Client) insightsCall(ctx context.Context, accessToken, igUserID, metric, period, metricType string) (json.RawMessage, error) {
	q := url.Values{}
	q.Set("metric", metric)
	q.Set("period", period)
	if metricType != "" {
		q.Set("metric_type", metricType)
	}
	q.Set("access_token", accessToken)
	var raw json.RawMessage
	if err := c.getGraph(ctx, "/"+url.PathEscape(igUserID)+"/insights", q, &raw); err != nil {
		return nil, err
	}
	return raw, nil
}

func (c *Client) getGraph(ctx context.Context, path string, q url.Values, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet,
		strings.TrimRight(c.cfg.GraphBaseURL, "/")+path+"?"+q.Encode(), nil)
	if err != nil {
		return fmt.Errorf("instagram: build request: %w", err)
	}
	return c.doJSON(req, out)
}

type APIError struct {
	StatusCode int
	Type       string
	Code       int
	Subcode    int
	Message    string
	TraceID    string
}

func (e *APIError) Error() string {
	if e.Message == "" {
		return fmt.Sprintf("instagram: http %d", e.StatusCode)
	}
	if e.Code != 0 {
		return fmt.Sprintf("instagram: %s (http %d, code %d)", e.Message, e.StatusCode, e.Code)
	}
	return fmt.Sprintf("instagram: %s (http %d)", e.Message, e.StatusCode)
}

func (c *Client) doJSON(req *http.Request, out any) error {
	req.Header.Set("Accept", "application/json")
	resp, err := c.http().Do(req)
	if err != nil {
		return fmt.Errorf("instagram: %w", err)
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return fmt.Errorf("instagram: read response: %w", err)
	}
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return parseAPIError(resp.StatusCode, body)
	}
	if out == nil {
		return nil
	}
	if err := json.Unmarshal(body, out); err != nil {
		return fmt.Errorf("instagram: decode response: %w", err)
	}
	return nil
}

func parseAPIError(status int, body []byte) error {
	var envelope struct {
		Error struct {
			Message   string `json:"message"`
			Type      string `json:"type"`
			Code      int    `json:"code"`
			Subcode   int    `json:"error_subcode"`
			FBTraceID string `json:"fbtrace_id"`
		} `json:"error"`
		ErrorType  string `json:"error_type"`
		ErrorMessg string `json:"error_message"`
		Code       int    `json:"code"`
	}
	if err := json.Unmarshal(body, &envelope); err == nil {
		e := &APIError{
			StatusCode: status,
			Type:       envelope.Error.Type,
			Code:       envelope.Error.Code,
			Subcode:    envelope.Error.Subcode,
			Message:    envelope.Error.Message,
			TraceID:    envelope.Error.FBTraceID,
		}
		if e.Message == "" && envelope.ErrorMessg != "" {
			e.Message = envelope.ErrorMessg
			e.Type = envelope.ErrorType
			e.Code = envelope.Code
		}
		if e.Message != "" {
			return e
		}
	}
	return &APIError{StatusCode: status, Message: truncate(string(body), 300)}
}

func truncate(s string, n int) string {
	s = strings.TrimSpace(s)
	if len(s) <= n {
		return s
	}
	return s[:n] + "..."
}
