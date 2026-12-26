package config

import "testing"

func setBaseEnv(t *testing.T) {
	t.Helper()
	t.Setenv("APP_ENV", "development")
	t.Setenv("DATABASE_URL", "postgres://user:pass@localhost:5432/test?sslmode=disable")
	t.Setenv("JWT_SECRET", "0123456789abcdef0123456789abcdef")
	t.Setenv("TOKEN_ENC_KEY", "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=")
	t.Setenv("ADMIN_USERNAME", "")
	t.Setenv("ADMIN_PASSWORD", "")
	t.Setenv("CORS_ALLOWED_ORIGINS", "")
	t.Setenv("TRUSTED_PROXIES", "")
	t.Setenv("EXPOSE_DEV_OTP", "")
	t.Setenv("AUTO_MIGRATE", "")
	t.Setenv("SMTP_HOST", "")
	t.Setenv("SMTP_FROM_EMAIL", "")
	t.Setenv("RESEND_API_KEY", "")
	t.Setenv("META_APP_ID", "")
	t.Setenv("META_APP_SECRET", "")
	t.Setenv("META_CONFIG_ID", "")
	t.Setenv("YOUTUBE_CLIENT_ID", "")
	t.Setenv("YOUTUBE_CLIENT_SECRET", "")
}

func TestLoadAdminBootstrapPair(t *testing.T) {
	t.Run("neither set is allowed", func(t *testing.T) {
		setBaseEnv(t)
		cfg, err := Load()
		if err != nil {
			t.Fatalf("Load: %v", err)
		}
		if cfg.AdminUsername != "" || cfg.AdminPassword != "" {
			t.Fatalf("expected empty admin config, got %q/%q", cfg.AdminUsername, cfg.AdminPassword)
		}
	})

	t.Run("only username is rejected", func(t *testing.T) {
		setBaseEnv(t)
		t.Setenv("ADMIN_USERNAME", "admin")
		if _, err := Load(); err == nil {
			t.Fatal("expected error when ADMIN_PASSWORD is missing")
		}
	})

	t.Run("only password is rejected", func(t *testing.T) {
		setBaseEnv(t)
		t.Setenv("ADMIN_PASSWORD", "long-enough-password")
		if _, err := Load(); err == nil {
			t.Fatal("expected error when ADMIN_USERNAME is missing")
		}
	})

	t.Run("both set is accepted", func(t *testing.T) {
		setBaseEnv(t)
		t.Setenv("ADMIN_USERNAME", "admin")
		t.Setenv("ADMIN_PASSWORD", "long-enough-password")
		cfg, err := Load()
		if err != nil {
			t.Fatalf("Load: %v", err)
		}
		if cfg.AdminUsername != "admin" || cfg.AdminPassword != "long-enough-password" {
			t.Fatalf("unexpected admin config: %q/%q", cfg.AdminUsername, cfg.AdminPassword)
		}
	})
}
