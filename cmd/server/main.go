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
	"github.com/adone/adone-social-api/internal/geo"
	"github.com/adone/adone-social-api/internal/media"
	"github.com/adone/adone-social-api/internal/profile"
	"github.com/adone/adone-social-api/internal/social"
	"github.com/adone/adone-social-api/internal/storage"
	"github.com/adone/adone-social-api/internal/upload"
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

	// Private B2 media storage. Optional outside production; uploads return a
	// clear 503 when it is not configured, while legacy external URLs keep
	// working.
	var b2Client *storage.Client
	if cfg.B2Configured() {
		b2Client, err = storage.New(storage.Config{
			KeyID: cfg.B2KeyID, AppKey: cfg.B2AppKey, Bucket: cfg.B2Bucket,
			Endpoint: cfg.B2Endpoint, Region: cfg.B2Region, KeyPrefix: cfg.B2KeyPrefix,
		})
		if err != nil {
			log.Error("B2 client init failed", "err", err)
			os.Exit(1)
		}
		pctx, cancel := context.WithTimeout(ctx, 10*time.Second)
		if err := b2Client.Preflight(pctx); err != nil {
			log.Error("B2 PREFLIGHT FAILED", "bucket", cfg.B2Bucket, "prefix", cfg.B2KeyPrefix, "err", err)
		} else {
			log.Info("B2 ready", "bucket", cfg.B2Bucket, "prefix", cfg.B2KeyPrefix)
		}
		cancel()
	} else {
		log.Warn("B2 media storage not configured; image uploads are disabled")
	}
	signer := media.NewSigner(b2Client, cfg.B2SignedURLTTL)
	uploadH := upload.NewHandler(b2Client, cfg.B2SignedURLTTL, log)
	geoH := geo.NewHandler(geo.NewService(geo.Config{
		BaseURL: cfg.GeoBaseURL, UserAgent: cfg.GeoUserAgent,
	}, log))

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
	profileSvc := profile.NewService(profileRepo, signer, log)
	profileH := profile.NewHandler(profileSvc, log)

	// Billboard module.
	billboardSvc := billboard.NewService(pool, signer)
	billboardH := billboard.NewHandler(billboardSvc)

	// Discover / public directory.
	discoverSvc := discover.NewService(pool, billboardSvc, signer)
	discoverH := discover.NewHandler(discoverSvc)

	// Admin dashboard.
	adminSvc := admin.NewService(pool, billboardSvc, signer, log)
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
	router.Use(securityHeaders(cfg.IsProduction()))
	router.Use(canonicalHostRedirect(cfg.IsProduction()))
	router.MaxMultipartMemory = upload.MaxImageBytes

	if len(cfg.CORSAllowedOrigins) > 0 {
		router.Use(cors.New(cors.Config{
			AllowOrigins:     cfg.CORSAllowedOrigins,
			AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
			AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization"},
			AllowCredentials: false,
			MaxAge:           12 * time.Hour,
		}))
	}

	// Broad per-IP limiter for the whole API. Auth, geocoding and uploads have
	// tighter endpoint-specific limits on top of this; this one protects the
	// free-tier instance from naive flooding.
	apiRL := auth.NewLimiter(240, 60, 10*time.Minute)
	router.Use(func(c *gin.Context) {
		if strings.HasPrefix(c.Request.URL.Path, "/api/") && !apiRL.Allow("api:"+c.ClientIP()) {
			c.Header("Retry-After", "60")
			response.TooManyRequestsRetry(c, "Too many requests. Please wait a moment and try again.", 60)
			c.Abort()
			return
		}
		c.Next()
	})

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
			"b2":        cfg.B2Configured(),
		})
	})

	api := router.Group("/api/v1")
	{
		// Auth is the only public API surface (plus OAuth callbacks below).
		a := api.Group("/auth")
		a.POST("/signup/request-otp", authH.SignupRequestOTP)
		a.POST("/signup/verify", authH.SignupVerify)
		a.POST("/signup/password", authH.SignupPassword)
		a.POST("/login/request-otp", authH.LoginRequestOTP)
		a.POST("/login/verify", authH.LoginVerify)
		a.POST("/login/password", authH.LoginPassword)
		a.POST("/refresh", authH.Refresh)
		a.POST("/logout", authH.Logout)
		aP := a.Group("", auth.RequireActiveUser(pool, tm))
		aP.PATCH("/change-password", authH.ChangePassword)

		// Public OAuth callbacks (state binds the user; consent recorded first).
		api.GET("/social/:platform/callback", socialH.Callback)

		// Authenticated catalog, directory and listings.
		requireUser := auth.RequireActiveUser(pool, tm)
		p := api.Group("", requireUser)
		p.GET("/auth/me", authH.Me)
		p.GET("/catalog", discoverH.Meta)
		p.GET("/stats", discoverH.Stats)
		p.GET("/billboards", billboardH.ListPublic)
		p.GET("/billboards/:uuid", billboardH.GetPublic)
		p.GET("/influencers", discoverH.ListInfluencers)
		p.GET("/profiles/:uuid", discoverH.PublicProfile)

		p.GET("/profile/me", profileH.Me)
		p.PATCH("/profile/me", profileH.Update)
		p.POST("/profile/me/avatar", uploadH.Avatar)

		p.GET("/me/billboards", billboardH.ListMine)
		p.POST("/me/billboards", billboardH.Create)
		p.POST("/me/billboards/photos", uploadH.BillboardPhoto)
		p.GET("/me/billboards/:uuid", billboardH.GetMine)
		p.PUT("/me/billboards/:uuid", billboardH.Update)
		p.DELETE("/me/billboards/:uuid", billboardH.Delete)

		p.GET("/geo/search", geoH.Search)
		p.GET("/geo/reverse", geoH.Reverse)

		p.GET("/social/status", socialH.Status)
		p.POST("/social/:platform/consent", socialH.Consent)
		p.GET("/social/connect/:platform", socialH.Connect)
		p.POST("/social/:platform/sync", socialH.Sync)
		p.DELETE("/social/:platform", socialH.Disconnect)

		// Admin — every route is admin-only.
		adm := api.Group("/admin", requireUser, auth.RequireRole("admin"))
		adm.GET("/overview", adminH.Overview)
		adm.GET("/users", adminH.ListUsers)
		adm.GET("/users/:uuid", adminH.GetUser)
		adm.PATCH("/users/:uuid", adminH.UpdateUser)
		adm.DELETE("/users/:uuid", adminH.DeleteUser)
		adm.PUT("/users/:uuid/profile", adminH.UpdateProfile)
		adm.DELETE("/users/:uuid/profile", adminH.DeleteProfile)
		adm.GET("/billboards", adminH.ListBillboards)
		adm.PATCH("/billboards/:uuid", adminH.UpdateBillboard)
		adm.DELETE("/billboards/:uuid", adminH.DeleteBillboard)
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

func securityHeaders(production bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("X-Content-Type-Options", "nosniff")
		c.Header("X-Frame-Options", "DENY")
		c.Header("Referrer-Policy", "strict-origin-when-cross-origin")
		c.Header("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)")
		if production {
			c.Header("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		}
		if strings.HasPrefix(c.Request.URL.Path, "/api/") {
			c.Header("Cache-Control", "no-store")
		} else if c.Request.URL.Path != "/health" {
			// The merged site calls its own API same-origin; the explicit origins
			// keep direct API access and the account-deletion flow on adoneads.in
			// (which talks to Fielders and Center) working under one policy.
			c.Header("Content-Security-Policy",
				"default-src 'self'; img-src 'self' data: blob: https:; media-src 'self' blob: https:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' https://social-api.adoneads.in https://fielders-api.adoneads.in https://center-api.adoneads.in; font-src 'self' data:; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'")
		}
		c.Next()
	}
}

// canonicalHostRedirect keeps the public hostnames tidy at the application
// edge, independent of DNS: www goes to the apex, and the old social hostname's
// root opens AdOne Social rather than repeating the main marketing home page.
func canonicalHostRedirect(production bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		// Render terminates TLS and redirects HTTP to HTTPS itself; this is a
		// second lock in case a proxy forwards plain HTTP to the container.
		if production && strings.EqualFold(c.GetHeader("X-Forwarded-Proto"), "http") {
			c.Redirect(http.StatusPermanentRedirect, "https://"+c.Request.Host+c.Request.URL.RequestURI())
			c.Abort()
			return
		}
		host := strings.ToLower(c.Request.Host)
		if i := strings.IndexByte(host, ':'); i >= 0 {
			host = host[:i]
		}
		switch host {
		case "www.adoneads.in":
			c.Redirect(http.StatusMovedPermanently, "https://adoneads.in"+c.Request.URL.RequestURI())
			c.Abort()
			return
		case "social.adoneads.in":
			if c.Request.URL.Path == "/" {
				target := "/social"
				if q := c.Request.URL.RawQuery; q != "" {
					target += "?" + q
				}
				c.Redirect(http.StatusFound, target)
				c.Abort()
				return
			}
		}
		c.Next()
	}
}

func spaHandler(webDist string) gin.HandlerFunc {
	index := filepath.Join(webDist, "index.html")
	// Client-rendered routes (social app pages, dynamic detail URLs, unknown
	// paths) get an empty shell instead of the pre-rendered homepage, so the
	// first paint is not the marketing home and its canonical tag is not "/".
	shell := filepath.Join(webDist, "app.html")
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
				if st, err := os.Stat(full); err == nil {
					if st.IsDir() {
						// Pre-rendered pages include <path>/index.html as well as
						// <path>.html, so pretty URLs keep their static HTML.
						dirIndex := filepath.Join(full, "index.html")
						if ist, ierr := os.Stat(dirIndex); ierr == nil && !ist.IsDir() {
							c.Header("Cache-Control", "no-cache")
							c.File(dirIndex)
							return
						}
					} else {
						if strings.HasPrefix(strings.TrimPrefix(clean, "/"), "assets/") {
							c.Header("Cache-Control", "public, max-age=31536000, immutable")
						} else if strings.HasSuffix(strings.ToLower(clean), ".html") {
							c.Header("Cache-Control", "no-cache")
						}
						c.File(full)
						return
					}
				}
				// A route with no directory but a matching pre-rendered file.
				if legacy := full + ".html"; strings.HasSuffix(clean, "/") || !strings.HasSuffix(clean, ".html") {
					if st, err := os.Stat(legacy); err == nil && !st.IsDir() {
						if rel, err := filepath.Rel(webDist, legacy); err == nil && !strings.HasPrefix(rel, "..") {
							c.Header("Cache-Control", "no-cache")
							c.File(legacy)
							return
						}
					}
				}
			}
		}
		target := index
		if clean != "/" {
			if st, err := os.Stat(shell); err == nil && !st.IsDir() {
				target = shell
			}
		}
		if _, err := os.Stat(target); err != nil {
			response.NotFound(c, "The web app has not been built yet (web/dist missing).")
			return
		}
		c.Header("Cache-Control", "no-cache")
		c.File(target)
	}
}
