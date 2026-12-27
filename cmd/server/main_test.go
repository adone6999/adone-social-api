package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func testWebDist(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	files := map[string]string{
		"index.html":                "ROOT",
		"app.html":                  "SHELL",
		"about/index.html":          "ABOUT",
		"privacy-policy.html":       "POLICY",
		"account/delete/index.html": "DELETE",
		"assets/app.js":             "JS",
	}
	for name, body := range files {
		full := filepath.Join(dir, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(full, []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	return dir
}

func testRouter(t *testing.T) *gin.Engine {
	t.Helper()
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(securityHeaders(true))
	r.Use(canonicalHostRedirect(true))
	r.NoRoute(spaHandler(testWebDist(t)))
	return r
}

func perform(r http.Handler, method, target, host string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, target, nil)
	if host != "" {
		req.Host = host
	}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func TestSpaHandlerServesMergedSiteRoutes(t *testing.T) {
	r := testRouter(t)

	cases := []struct {
		path string
		body string
	}{
		{"/", "ROOT"},
		{"/about", "ABOUT"},
		{"/about/", "ABOUT"},
		{"/privacy-policy.html", "POLICY"},
		{"/account/delete", "DELETE"},
		{"/discover", "SHELL"}, // SPA route, rendered client-side from the clean shell
		{"/login", "SHELL"},
		{"/billboard/abc", "SHELL"},
		{"/not-a-page", "SHELL"},
	}
	for _, tc := range cases {
		w := perform(r, http.MethodGet, tc.path, "adoneads.in")
		if w.Code != http.StatusOK || w.Body.String() != tc.body {
			t.Fatalf("GET %s = %d %q, want 200 %q", tc.path, w.Code, w.Body.String(), tc.body)
		}
	}

	asset := perform(r, http.MethodGet, "/assets/app.js", "adoneads.in")
	if asset.Code != http.StatusOK || asset.Header().Get("Cache-Control") != "public, max-age=31536000, immutable" {
		t.Fatalf("asset response = %d cache=%q", asset.Code, asset.Header().Get("Cache-Control"))
	}

	csp := perform(r, http.MethodGet, "/", "adoneads.in").Header().Get("Content-Security-Policy")
	for _, want := range []string{"connect-src 'self' https://social-api.adoneads.in", "https://fielders-api.adoneads.in", "https://center-api.adoneads.in"} {
		if !strings.Contains(csp, want) {
			t.Fatalf("CSP %q missing %q", csp, want)
		}
	}

	if api := perform(r, http.MethodGet, "/api/v1/missing", "adoneads.in"); api.Code != http.StatusNotFound {
		t.Fatalf("unknown API route = %d, want 404", api.Code)
	}
}

func TestCanonicalHostRedirects(t *testing.T) {
	r := testRouter(t)

	www := perform(r, http.MethodGet, "/about", "www.adoneads.in")
	if www.Code != http.StatusMovedPermanently || www.Header().Get("Location") != "https://adoneads.in/about" {
		t.Fatalf("www redirect = %d %q", www.Code, www.Header().Get("Location"))
	}

	social := perform(r, http.MethodGet, "/", "social.adoneads.in")
	if social.Code != http.StatusFound || social.Header().Get("Location") != "/social" {
		t.Fatalf("social root = %d %q", social.Code, social.Header().Get("Location"))
	}

	plain := httptest.NewRequest(http.MethodGet, "/about?x=1", nil)
	plain.Host = "adoneads.in"
	plain.Header.Set("X-Forwarded-Proto", "http")
	pw := httptest.NewRecorder()
	r.ServeHTTP(pw, plain)
	if pw.Code != http.StatusPermanentRedirect || pw.Header().Get("Location") != "https://adoneads.in/about?x=1" {
		t.Fatalf("http redirect = %d %q", pw.Code, pw.Header().Get("Location"))
	}

	deep := perform(r, http.MethodGet, "/login", "social.adoneads.in")
	if deep.Code != http.StatusOK || deep.Body.String() != "SHELL" {
		t.Fatalf("social deep link = %d %q", deep.Code, deep.Body.String())
	}
}
