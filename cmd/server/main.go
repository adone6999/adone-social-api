package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"

	"github.com/adone/adone-social-api/internal/admin"
	"github.com/adone/adone-social-api/internal/auth"
	"github.com/adone/adone-social-api/internal/billboard"
	"github.com/adone/adone-social-api/internal/config"
	"github.com/adone/adone-social-api/internal/database"
	"github.com/adone/adone-social-api/internal/discover"
	"github.com/adone/adone-social-api/internal/profile"
	"github.com/adone/adone-social-api/internal/social"
	"github.com/adone/adone-social-api/pkg/cryptobox"
	"github.com/adone/adone-social-api/pkg/instagram"
	"github.com/adone/adone-social-api/pkg/mail"
	"github.com/adone/adone-social-api/pkg/response"
	"github.com/adone/adone-social-api/pkg/youtube"
)

func main() {
	// Optional env file: ENV_FILE points somewhere explicit; otherwise .env is
	// loaded if present. Real environment variables always win.
	if f := strings.TrimSpace(os.Getenv("ENV_FILE")); f != "" {
		if err := godotenv.Load(f); err != nil {
			// The explicit file may itself be where DATABASE_URL came from, so
			// only fail when loading an existing file errors.
			if !errors.Is(err, os.ErrNotExist) {
				panic("load env file: " + err.Error())
			}
		}
	} else if _, err := os.Stat(".env"); err == nil {
		_ = godotenv.Load(".env")
	}

	cfg, err := config.Load()
	if err != nil {
		panic(err.Error())
	}

	var log *slog.Logger
	if cfg.IsProduction() {
		log = slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
		gin.SetMode(gin.ReleaseMode)
	} else {
		log = slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	pool, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Error("database connect failed", "err", err)
		os.Exit(1)
	}
	defer pool.Close()

	if cfg.AutoMigrate {
		if err := database.Migrate(ctx, pool, log); err != nil {
			log.Error("migration failed", "err", err)
			os.Exit(1)
		}
	}

	key, err := cryptobox.ParseKey(cfg.TokenEncKey)
	if err != nil {
		log.Error("invalid TOKEN_ENC_KEY", "err", err)
		os.Exit(1)
	}
	box, err := cryptobox.New(key)
	if err != nil {
		log.Error("cryptobox init failed", "err", err)
		os.Exit(1)
	}

	mailer, err := mail.New(mail.Config{
		SMTPHost: cfg.SMTPHost, SMTPPort: cfg.SMTPPort, SMTPUsername: cfg.SMTPUsername,
		SMTPPassword: cfg.SMTPPassword, SMTPUseTLS: cfg.SMTPUseTLS,
		FromEmail: cfg.SMTPFrom, FromName: cfg.SMTPFromName, ResendAPIKey: cfg.ResendAPIKey,
	}, log)
	if err != nil {
		log.Error("mail init failed", "err", err)
		os.Exit(1)
	}
	if !mailer.Configured() {
		log.Warn("no mail provider configured; verification codes will be logged and, outside production, returned in the API response")
	}

	var igClient *instagram.Client
	if cfg.InstagramConfigured() {
		igClient, err = instagram.New(instagram.Config{
			AppID: cfg.MetaAppID, AppSecret: cfg.MetaAppSecret,
			ConfigID: cfg.MetaConfigID, RedirectURI: cfg.InstagramRedirectURI,
		})
		if err != nil {
			log.Error("instagram client init failed", "err", err)
			os.Exit(1)
		}
	} else {
		log.Warn("instagram OAuth not configured; Instagram connect returns 503")
	}
	var ytClient *youtube.Client
	if cfg.YouTubeConfigured() {
		ytClient, err = youtube.New(youtube.Config{
			ClientID: cfg.YouTubeClientID, ClientSecret: cfg.YouTubeClientSecret,
			RedirectURI: cfg.YouTubeRedirectURI,
		})
		if err != nil {
			log.Error("youtube client init failed", "err", err)
			os.Exit(1)
		}
	} else {
		log.Warn("youtube OAuth not configured; YouTube connect returns 503")
	}

	// Auth module.
	authRepo := auth.NewRepository(pool)
	tm := auth.NewTokenManager(cfg.JWTSecret)
	authSvc := auth.NewService(authRepo, tm, mailer, cfg.OTPPepper, cfg.ExposeDevOTP, log)
	if cfg.AdminUsername != "" && cfg.AdminPassword != "" {
		created, err := authSvc.BootstrapAdmin(ctx, cfg.AdminUsername, cfg.AdminPassword)
		if err != nil {
			log.Error("admin bootstrap failed", "err", err)
			os.Exit(1)
		}
		if created {
			log.Info("bootstrap admin account created", "username", cfg.AdminUsername)
		} else {
			log.Info("admin account already exists; bootstrap skipped")
		}
	} else {
		log.Warn("ADMIN_USERNAME/ADMIN_PASSWORD not set; skipping admin bootstrap")
	}
	authH := auth.NewHandler(authSvc, log)

	// Profile module.
	profileRepo := profile.NewRepository(pool)
	profileSvc := profile.NewService(profileRepo, log)
	profileH := profile.NewHandler(profileSvc, log)

	// Billboard module.
	billboardSvc := billboard.NewService(pool)
	billboardH := billboard.NewHandler(billboardSvc)

	// Discover / public directory.
	discoverSvc := discover.NewService(pool, billboardSvc)
	discoverH := discover.NewHandler(discoverSvc)

	// Admin dashboard (read-only).
	adminSvc := admin.NewService(pool, billboardSvc, log)
	adminH := admin.NewHandler(adminSvc, log)

	// Social connections.
	socialRepo := social.NewRepository(pool)
	socialSvc := social.NewService(socialRepo, box, cfg, igClient, ytClient, log)
	socialH := social.NewHandler(socialSvc)

	router := gin.New()
	router.Use(gin.Recovery())
	if err := router.SetTrustedProxies(cfg.TrustedProxies); err != nil {
		log.Warn("trusted proxies config", "err", err)
	}
	router.Use(requestLogger(log))
	router.Use(securityHeaders())
	router.MaxMultipartMemory = 1 << 20

	if len(cfg.CORSAllowedOrigins) > 0 {
		router.Use(cors.New(cors.Config{
			AllowOrigins:     cfg.CORSAllowedOrigins,
			AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
			AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization"},
			AllowCredentials: false,
			MaxAge:           12 * time.Hour,
		}))
	}

	router.GET("/health", func(c *gin.Context) {
		hc, cancel := context.WithTimeout(c.Request.Context(), 3*time.Second)
		defer cancel()
		if err := pool.Ping(hc); err != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"ok": false, "db": false})
			return
		}
		c.JSON(http.StatusOK, gin.H{
			"ok": true, "db": true, "env": cfg.AppEnv,
			"instagram": cfg.InstagramConfigured(),
			"youtube":   cfg.YouTubeConfigured(),
		})
	})

	api := router.Group("/api/v1")
	{
		api.GET("/catalog", discoverH.Meta)
		api.GET("/stats", discoverH.Stats)
		api.GET("/billboards", billboardH.ListPublic)
		api.GET("/billboards/:uuid", billboardH.GetPublic)
		api.GET("/influencers", discoverH.ListInfluencers)
		api.GET("/profiles/:uuid", discoverH.PublicProfile)

		// Auth.
		a := api.Group("/auth")
		a.POST("/signup/request-otp", authH.SignupRequestOTP)
		a.POST("/signup/verify", authH.SignupVerify)
		a.POST("/signup/password", authH.SignupPassword)
		a.POST("/login/request-otp", authH.LoginRequestOTP)
		a.POST("/login/verify", authH.LoginVerify)
		a.POST("/login/password", authH.LoginPassword)
		a.POST("/refresh", authH.Refresh)
		a.POST("/logout", authH.Logout)
		aP := a.Group("", auth.RequireAuth(tm))
		aP.PATCH("/change-password", authH.ChangePassword)

		// Public OAuth callbacks (state binds the user).
		api.GET("/social/:platform/callback", socialH.Callback)

		// Authenticated.
		p := api.Group("", auth.RequireAuth(tm))
		p.GET("/auth/me", authH.Me)
		p.GET("/profile/me", profileH.Me)
		p.PATCH("/profile/me", profileH.Update)

		p.GET("/me/billboards", billboardH.ListMine)
		p.POST("/me/billboards", billboardH.Create)
		p.GET("/me/billboards/:uuid", billboardH.GetMine)
		p.PUT("/me/billboards/:uuid", billboardH.Update)
		p.DELETE("/me/billboards/:uuid", billboardH.Delete)

		p.GET("/social/status", socialH.Status)
		p.GET("/social/connect/:platform", socialH.Connect)
		p.POST("/social/:platform/sync", socialH.Sync)
		p.DELETE("/social/:platform", socialH.Disconnect)

		// Admin dashboard — every route is admin-only.
		adm := api.Group("/admin", auth.RequireAuth(tm), auth.RequireRole("admin"))
		adm.GET("/overview", adminH.Overview)
		adm.GET("/users", adminH.ListUsers)
		adm.GET("/users/:uuid", adminH.GetUser)
		adm.GET("/billboards", adminH.ListBillboards)
		adm.GET("/social-accounts", adminH.ListSocialAccounts)
	}

	// Periodic sweeper for in-memory rate-limit buckets.
	go func() {
		t := time.NewTicker(10 * time.Minute)
		defer t.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-t.C:
				auth.SweepRateLimits()
			}
		}
	}()

	router.NoRoute(spaHandler(cfg.WebDist))

	addr := ":" + cfg.Port
	srv := &http.Server{
		Addr:              addr,
		Handler:           router,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       120 * time.Second,
	}
	go func() {
		log.Info("adone-social-api listening", "addr", addr, "env", cfg.AppEnv, "web_dist", cfg.WebDist)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Error("server error", "err", err)
			stop()
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Error("graceful shutdown failed", "err", err)
	}
	log.Info("adone-social-api stopped")
}

func requestLogger(log *slog.Logger) gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		c.Next()
		path := c.Request.URL.Path
		// Never log query strings (OAuth callback carries code/state).
		log.Info("http",
			"method", c.Request.Method,
			"path", path,
			"status", c.Writer.Status(),
			"ms", time.Since(start).Milliseconds(),
			"ip", c.ClientIP(),
		)
	}
}

func securityHeaders() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("X-Content-Type-Options", "nosniff")
		c.Header("X-Frame-Options", "DENY")
		c.Header("Referrer-Policy", "strict-origin-when-cross-origin")
		c.Header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		if !strings.HasPrefix(c.Request.URL.Path, "/api/") && c.Request.URL.Path != "/health" {
			c.Header("Content-Security-Policy",
				"default-src 'self'; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
		}
		c.Next()
	}
}

func spaHandler(webDist string) gin.HandlerFunc {
	index := filepath.Join(webDist, "index.html")
	return func(c *gin.Context) {
		path := c.Request.URL.Path
		if strings.HasPrefix(path, "/api/") {
			response.NotFound(c, "Endpoint not found.")
			return
		}
		if c.Request.Method != http.MethodGet && c.Request.Method != http.MethodHead {
			response.NotFound(c, "Not found.")
			return
		}
		clean := filepath.Clean("/" + path)
		if clean != "/" {
			full := filepath.Join(webDist, filepath.FromSlash(strings.TrimPrefix(clean, "/")))
			// Defense in depth: only serve files inside webDist.
			if rel, err := filepath.Rel(webDist, full); err == nil && !strings.HasPrefix(rel, "..") {
				if st, err := os.Stat(full); err == nil && !st.IsDir() {
					if strings.HasPrefix(strings.TrimPrefix(clean, "/"), "assets/") {
						c.Header("Cache-Control", "public, max-age=31536000, immutable")
					}
					c.File(full)
					return
				}
			}
		}
		if _, err := os.Stat(index); err != nil {
			response.NotFound(c, "The web app has not been built yet (web/dist missing).")
			return
		}
		c.Header("Cache-Control", "no-cache")
		c.File(index)
	}
}
