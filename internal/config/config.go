package config

import (
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

// Config is everything the service reads from the environment. OAuth
// credentials are optional as a group: an unconfigured provider is disabled
// with an honest 503 rather than a route that always fails at the provider.
type Config struct {
	AppEnv      string
	Port        string
	DatabaseURL string
	AutoMigrate bool
	WebDist     string

	JWTSecret   string
	OTPPepper   string
	TokenEncKey string

	PublicBaseURL string
	AppBaseURL    string

	CORSAllowedOrigins []string
	TrustedProxies     []string

	MetaAppID            string
	MetaAppSecret        string
	MetaConfigID         string
	InstagramRedirectURI string

	YouTubeClientID     string
	YouTubeClientSecret string
	YouTubeRedirectURI  string

	SMTPHost     string
	SMTPPort     int
	SMTPUsername string
	SMTPPassword string
	SMTPUseTLS   bool
	SMTPFrom     string
	SMTPFromName string
	ResendAPIKey string

	// ExposeDevOTP returns the code in the API response so local development
	// works without a mail provider. Forced false in production.
	ExposeDevOTP bool

	// AdminUsername / AdminPassword bootstrap the one initial admin account on
	// first boot when no admin exists. Leave empty to skip bootstrap.
	AdminUsername string
	AdminPassword string

	// Backblaze B2 (S3-compatible) private media storage. Configured as a
	// group; when absent, uploads are disabled and legacy external URLs keep
	// working.
	B2KeyID        string
	B2AppKey       string
	B2Bucket       string
	B2Endpoint     string
	B2Region       string
	B2KeyPrefix    string
	B2SignedURLTTL time.Duration

	// OpenStreetMap Nominatim proxy for the exact-location picker.
	GeoBaseURL  string
	GeoUserAgent string
}

func (c *Config) IsProduction() bool {
	return strings.EqualFold(c.AppEnv, "production")
}

func (c *Config) InstagramConfigured() bool {
	return c.MetaAppID != "" && c.MetaAppSecret != "" && c.MetaConfigID != "" && c.InstagramRedirectURI != ""
}

func (c *Config) YouTubeConfigured() bool {
	return c.YouTubeClientID != "" && c.YouTubeClientSecret != "" && c.YouTubeRedirectURI != ""
}

func (c *Config) MailConfigured() bool {
	return (c.SMTPHost != "" && c.SMTPFrom != "") || c.ResendAPIKey != ""
}

func (c *Config) B2Configured() bool {
	return c.B2KeyID != "" && c.B2AppKey != "" && c.B2Bucket != "" && c.B2Endpoint != "" && c.B2Region != ""
}

// Load reads and validates the environment. A partial configuration for a
// feature is an error at boot rather than a surprise for the first user.
func Load() (*Config, error) {
	c := &Config{
		AppEnv:               env("APP_ENV", "development"),
		Port:                 env("PORT", "8104"),
		DatabaseURL:          strings.TrimSpace(os.Getenv("DATABASE_URL")),
		WebDist:              env("WEB_DIST", "./web/dist"),
		JWTSecret:            strings.TrimSpace(os.Getenv("JWT_SECRET")),
		OTPPepper:            strings.TrimSpace(os.Getenv("OTP_PEPPER")),
		TokenEncKey:          strings.TrimSpace(os.Getenv("TOKEN_ENC_KEY")),
		PublicBaseURL:        strings.TrimRight(strings.TrimSpace(env("PUBLIC_BASE_URL", "http://localhost:8104")), "/"),
		AppBaseURL:           strings.TrimRight(strings.TrimSpace(os.Getenv("APP_BASE_URL")), "/"),
		MetaAppID:            strings.TrimSpace(os.Getenv("META_APP_ID")),
		MetaAppSecret:        strings.TrimSpace(os.Getenv("META_APP_SECRET")),
		MetaConfigID:         strings.TrimSpace(os.Getenv("META_CONFIG_ID")),
		YouTubeClientID:      strings.TrimSpace(os.Getenv("YOUTUBE_CLIENT_ID")),
		YouTubeClientSecret:  strings.TrimSpace(os.Getenv("YOUTUBE_CLIENT_SECRET")),
		InstagramRedirectURI: strings.TrimSpace(os.Getenv("INSTAGRAM_REDIRECT_URI")),
		YouTubeRedirectURI:   strings.TrimSpace(os.Getenv("YOUTUBE_REDIRECT_URI")),
		SMTPHost:             strings.TrimSpace(os.Getenv("SMTP_HOST")),
		SMTPUsername:         strings.TrimSpace(os.Getenv("SMTP_USER")),
		SMTPPassword:         os.Getenv("SMTP_PASSWORD"),
		SMTPFrom:             strings.TrimSpace(os.Getenv("SMTP_FROM_EMAIL")),
		SMTPFromName:         env("SMTP_FROM_NAME", "AdOne"),
		ResendAPIKey:         strings.TrimSpace(os.Getenv("RESEND_API_KEY")),
		AdminUsername:        strings.TrimSpace(os.Getenv("ADMIN_USERNAME")),
		AdminPassword:        os.Getenv("ADMIN_PASSWORD"),
		B2KeyID:              strings.TrimSpace(os.Getenv("B2_KEY_ID")),
		B2AppKey:             strings.TrimSpace(os.Getenv("B2_APP_KEY")),
		B2Bucket:             strings.TrimSpace(os.Getenv("B2_BUCKET")),
		B2Endpoint:           strings.TrimRight(strings.TrimSpace(os.Getenv("B2_ENDPOINT")), "/"),
		B2Region:             strings.TrimSpace(os.Getenv("B2_REGION")),
		B2KeyPrefix:          strings.Trim(strings.TrimSpace(os.Getenv("B2_KEY_PREFIX")), "/"),
		B2SignedURLTTL:       15 * time.Minute,
		GeoBaseURL:           strings.TrimRight(strings.TrimSpace(env("GEO_BASE_URL", "https://nominatim.openstreetmap.org")), "/"),
		GeoUserAgent:         env("GEO_USER_AGENT", "AdOneSocial/1.0 (https://adoneads.in)"),
	}
	if c.AppBaseURL == "" {
		c.AppBaseURL = c.PublicBaseURL
	}
	if c.DatabaseURL == "" {
		return nil, errors.New("config: DATABASE_URL is required")
	}
	if c.JWTSecret == "" {
		return nil, errors.New("config: JWT_SECRET is required")
	}
	if len(c.JWTSecret) < 32 && c.IsProduction() {
		return nil, errors.New("config: JWT_SECRET must be at least 32 characters in production")
	}
	if c.OTPPepper == "" {
		// Derive a stable fallback from JWT_SECRET so a dev instance works
		// without an extra variable, while production still sets its own.
		c.OTPPepper = c.JWTSecret
	}
	if c.TokenEncKey == "" {
		return nil, errors.New("config: TOKEN_ENC_KEY is required (openssl rand -base64 32)")
	}
	if c.InstagramRedirectURI == "" {
		c.InstagramRedirectURI = c.PublicBaseURL + "/api/v1/social/instagram/callback"
	}
	if c.YouTubeRedirectURI == "" {
		c.YouTubeRedirectURI = c.PublicBaseURL + "/api/v1/social/youtube/callback"
	}
	if c.IsProduction() && strings.HasPrefix(c.PublicBaseURL, "http://") {
		return nil, errors.New("config: PUBLIC_BASE_URL must be https in production")
	}

	if a := os.Getenv("AUTO_MIGRATE"); a != "" {
		b, err := strconv.ParseBool(a)
		if err != nil {
			return nil, fmt.Errorf("config: AUTO_MIGRATE must be true or false")
		}
		c.AutoMigrate = b
	} else {
		c.AutoMigrate = true
	}
	if p := os.Getenv("SMTP_PORT"); p != "" {
		n, err := strconv.Atoi(p)
		if err != nil {
			return nil, fmt.Errorf("config: SMTP_PORT must be a number")
		}
		c.SMTPPort = n
	} else {
		c.SMTPPort = 587
	}
	if t := os.Getenv("SMTP_USE_TLS"); t != "" {
		b, err := strconv.ParseBool(t)
		if err != nil {
			return nil, fmt.Errorf("config: SMTP_USE_TLS must be true or false")
		}
		c.SMTPUseTLS = b
	} else {
		c.SMTPUseTLS = true
	}
	if v := strings.TrimSpace(os.Getenv("CORS_ALLOWED_ORIGINS")); v != "" {
		for _, o := range strings.Split(v, ",") {
			if o = strings.TrimSpace(o); o != "" {
				c.CORSAllowedOrigins = append(c.CORSAllowedOrigins, strings.TrimRight(o, "/"))
			}
		}
	} else if !c.IsProduction() {
		c.CORSAllowedOrigins = []string{"http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174"}
	}
	if v := strings.TrimSpace(os.Getenv("TRUSTED_PROXIES")); v != "" {
		for _, p := range strings.Split(v, ",") {
			if p = strings.TrimSpace(p); p != "" {
				c.TrustedProxies = append(c.TrustedProxies, p)
			}
		}
	} else {
		// Render / local reverse proxy addresses. Never trust arbitrary XFF.
		c.TrustedProxies = []string{"127.0.0.1", "::1", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"}
	}
	if v := strings.TrimSpace(os.Getenv("EXPOSE_DEV_OTP")); v != "" {
		b, err := strconv.ParseBool(v)
		if err != nil {
			return nil, errors.New("config: EXPOSE_DEV_OTP must be true or false")
		}
		c.ExposeDevOTP = b
	} else {
		c.ExposeDevOTP = !c.IsProduction()
	}
	if (c.AdminUsername == "") != (c.AdminPassword == "") {
		return nil, errors.New("config: set ADMIN_USERNAME and ADMIN_PASSWORD together (or leave both empty)")
	}
	if c.IsProduction() {
		c.ExposeDevOTP = false
		if !c.MailConfigured() {
			return nil, errors.New("config: SMTP_HOST+SMTP_FROM_EMAIL or RESEND_API_KEY is required in production")
		}
	}
	// Partial OAuth groups are refused: all values or none.
	if !c.InstagramConfigured() && (c.MetaAppID != "" || c.MetaAppSecret != "" || c.MetaConfigID != "") {
		return nil, errors.New("config: set META_APP_ID, META_APP_SECRET and META_CONFIG_ID together (or leave all empty)")
	}
	if !c.YouTubeConfigured() && (c.YouTubeClientID != "" || c.YouTubeClientSecret != "") {
		return nil, errors.New("config: set YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET together (or leave both empty)")
	}
	// B2 is a group too: a half-configured bucket must fail at boot, not on the
	// first owner upload.
	b2Parts := []string{c.B2KeyID, c.B2AppKey, c.B2Bucket, c.B2Endpoint, c.B2Region}
	setParts := 0
	for _, p := range b2Parts {
		if p != "" {
			setParts++
		}
	}
	if setParts > 0 && setParts < len(b2Parts) {
		return nil, errors.New("config: set B2_KEY_ID, B2_APP_KEY, B2_BUCKET, B2_ENDPOINT and B2_REGION together (or leave all empty)")
	}
	if c.IsProduction() && !c.B2Configured() {
		return nil, errors.New("config: B2 media storage is required in production")
	}
	if c.B2SignedURLTTL <= 0 {
		c.B2SignedURLTTL = 15 * time.Minute
	}
	return c, nil
}

func env(k, def string) string {
	if v := strings.TrimSpace(os.Getenv(k)); v != "" {
		return v
	}
	return def
}

// AccessTokenTTL is deliberately short: the SPA refreshes transparently.
const AccessTokenTTL = time.Hour

// RefreshTokenTTL is how long a session survives without signing in again.
const RefreshTokenTTL = 30 * 24 * time.Hour
