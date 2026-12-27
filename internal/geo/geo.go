// Package geo proxies OpenStreetMap Nominatim for the exact-location picker.
//
// The public Nominatim service requires an identifying User-Agent, a low
// request rate and caching. Clients never call it directly: this backend adds
// the User-Agent, serialises outbound calls to at most one per second, caches
// results for a day, and requires authentication on the API routes.
package geo

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"math"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/adone/adone-social-api/internal/auth"
	"github.com/adone/adone-social-api/pkg/ratelimit"
	"github.com/adone/adone-social-api/pkg/response"
)

type Config struct {
	BaseURL   string
	UserAgent string
}

type Address struct {
	Road        string `json:"road"`
	Neighbourhood string `json:"neighbourhood"`
	Suburb      string `json:"suburb"`
	City        string `json:"city"`
	Town        string `json:"town"`
	Village     string `json:"village"`
	County      string `json:"county"`
	State       string `json:"state"`
	Postcode    string `json:"postcode"`
	Country     string `json:"country"`
}

type Result struct {
	PlaceID     int64   `json:"place_id"`
	DisplayName string  `json:"display_name"`
	Lat         float64 `json:"lat"`
	Lon         float64 `json:"lon"`
	Address     Address `json:"address"`
	City        string  `json:"city"`
	State       string  `json:"state"`
	Postcode    string  `json:"postcode"`
}

type Service struct {
	baseURL   string
	userAgent string
	http      *http.Client
	log       *slog.Logger

	cacheMu sync.Mutex
	cache   map[string]cacheEntry

	rateMu   sync.Mutex
	lastCall time.Time
	interval time.Duration
}

type cacheEntry struct {
	value   any
	expires time.Time
}

func NewService(cfg Config, log *slog.Logger) *Service {
	return &Service{
		baseURL:   strings.TrimRight(cfg.BaseURL, "/"),
		userAgent: cfg.UserAgent,
		http:      &http.Client{Timeout: 10 * time.Second},
		log:       log,
		cache:     map[string]cacheEntry{},
		interval:  1100 * time.Millisecond,
	}
}

func (s *Service) cacheGet(key string) (any, bool) {
	s.cacheMu.Lock()
	defer s.cacheMu.Unlock()
	e, ok := s.cache[key]
	if !ok || time.Now().After(e.expires) {
		if ok {
			delete(s.cache, key)
		}
		return nil, false
	}
	return e.value, true
}

func (s *Service) cacheSet(key string, val any) {
	s.cacheMu.Lock()
	defer s.cacheMu.Unlock()
	if len(s.cache) >= 1000 {
		for k := range s.cache {
			delete(s.cache, k)
			break
		}
	}
	s.cache[key] = cacheEntry{value: val, expires: time.Now().Add(24 * time.Hour)}
}

// waitSlot enforces the ~1 request/second outbound budget required by the
// public Nominatim usage policy.
func (s *Service) waitSlot(ctx context.Context) error {
	s.rateMu.Lock()
	defer s.rateMu.Unlock()
	if wait := s.interval - time.Since(s.lastCall); wait > 0 {
		t := time.NewTimer(wait)
		defer t.Stop()
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-t.C:
		}
	}
	s.lastCall = time.Now()
	return nil
}

func (s *Service) do(ctx context.Context, endpoint string, params url.Values, out any) error {
	if err := s.waitSlot(ctx); err != nil {
		return err
	}
	reqURL := s.baseURL + endpoint + "?" + params.Encode()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, reqURL, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", s.userAgent)
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Accept-Language", "en")
	resp, err := s.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusTooManyRequests || resp.StatusCode == http.StatusServiceUnavailable {
		return &AppError{Status: http.StatusTooManyRequests, Message: "Address search is busy right now. Please wait a moment and try again."}
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
		s.log.Warn("nominatim status", "status", resp.StatusCode, "body", strings.TrimSpace(string(body)))
		return &AppError{Status: http.StatusBadGateway, Message: "Address search is unavailable right now."}
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 4<<20)).Decode(out); err != nil {
		return fmt.Errorf("geo: decode response: %w", err)
	}
	return nil
}

type AppError struct {
	Status  int
	Message string
}

func (e *AppError) Error() string { return e.Message }

type rawResult struct {
	PlaceID     int64   `json:"place_id"`
	DisplayName string  `json:"display_name"`
	Lat         string  `json:"lat"`
	Lon         string  `json:"lon"`
	Address     Address `json:"address"`
}

func normalize(r rawResult) Result {
	lat, _ := strconv.ParseFloat(r.Lat, 64)
	lon, _ := strconv.ParseFloat(r.Lon, 64)
	city := firstNonEmpty(r.Address.City, r.Address.Town, r.Address.Village, r.Address.County)
	return Result{
		PlaceID: r.PlaceID, DisplayName: r.DisplayName, Lat: lat, Lon: lon,
		Address: r.Address, City: city, State: r.Address.State, Postcode: r.Address.Postcode,
	}
}

func firstNonEmpty(vals ...string) string {
	for _, v := range vals {
		if strings.TrimSpace(v) != "" {
			return strings.TrimSpace(v)
		}
	}
	return ""
}

func (s *Service) Search(ctx context.Context, q string) ([]Result, error) {
	q = strings.TrimSpace(q)
	if len([]rune(q)) < 2 || len([]rune(q)) > 200 {
		return nil, &AppError{Status: http.StatusUnprocessableEntity, Message: "Enter at least 2 characters to search for a place."}
	}
	key := "s:" + strings.ToLower(strings.Join(strings.Fields(q), " "))
	if v, ok := s.cacheGet(key); ok {
		return v.([]Result), nil
	}
	params := url.Values{}
	params.Set("q", q)
	params.Set("format", "jsonv2")
	params.Set("addressdetails", "1")
	params.Set("limit", "6")
	params.Set("dedupe", "1")
	var raw []rawResult
	if err := s.do(ctx, "/search", params, &raw); err != nil {
		return nil, err
	}
	out := make([]Result, 0, len(raw))
	for _, r := range raw {
		out = append(out, normalize(r))
	}
	s.cacheSet(key, out)
	return out, nil
}

func (s *Service) Reverse(ctx context.Context, lat, lon float64) (*Result, error) {
	if math.IsNaN(lat) || math.IsNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180 {
		return nil, &AppError{Status: http.StatusUnprocessableEntity, Message: "Coordinates are out of range."}
	}
	key := fmt.Sprintf("r:%.5f,%.5f", lat, lon)
	if v, ok := s.cacheGet(key); ok {
		return v.(*Result), nil
	}
	params := url.Values{}
	params.Set("lat", strconv.FormatFloat(lat, 'f', 7, 64))
	params.Set("lon", strconv.FormatFloat(lon, 'f', 7, 64))
	params.Set("format", "jsonv2")
	params.Set("addressdetails", "1")
	params.Set("zoom", "18")
	var raw struct {
		rawResult
		Error string `json:"error"`
	}
	if err := s.do(ctx, "/reverse", params, &raw); err != nil {
		return nil, err
	}
	if raw.Error != "" || raw.DisplayName == "" {
		return nil, &AppError{Status: http.StatusNotFound, Message: "No address found near that point."}
	}
	res := normalize(raw.rawResult)
	if res.Lat == 0 && res.Lon == 0 {
		res.Lat, res.Lon = lat, lon
	}
	s.cacheSet(key, &res)
	return &res, nil
}

type Handler struct {
	svc *Service
	rl  *ratelimit.Limiter
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc, rl: auth.NewLimiter(60, 20, 10*time.Minute)}
}

func (h *Handler) fail(c *gin.Context, err error) {
	var ae *AppError
	if errors.As(err, &ae) {
		response.Error(c, ae.Status, ae.Message)
		return
	}
	if errors.Is(err, context.Canceled) {
		return
	}
	response.Error(c, http.StatusBadGateway, "Address search is unavailable right now.")
}

func (h *Handler) Search(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	if !h.rl.Allow("geo-search:" + claims.UUID) {
		response.TooManyRequestsRetry(c, "Too many address searches. Please wait a moment.", 1)
		return
	}
	results, err := h.svc.Search(c.Request.Context(), c.Query("q"))
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "ok", results)
}

func (h *Handler) Reverse(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	if !h.rl.Allow("geo-rev:" + claims.UUID) {
		response.TooManyRequestsRetry(c, "Too many address lookups. Please wait a moment.", 1)
		return
	}
	lat, err1 := strconv.ParseFloat(strings.TrimSpace(c.Query("lat")), 64)
	lon, err2 := strconv.ParseFloat(strings.TrimSpace(c.Query("lon")), 64)
	if err1 != nil || err2 != nil {
		response.BadRequest(c, "Provide numeric lat and lon query parameters.")
		return
	}
	res, err := h.svc.Reverse(c.Request.Context(), lat, lon)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "ok", res)
}
