package auth

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func testLogger() *slog.Logger {
	return slog.New(slog.NewTextHandler(io.Discard, nil))
}

func TestValidUsername(t *testing.T) {
	cases := []struct {
		in   string
		want bool
	}{
		{"admin", true},
		{"chennai.owner", true},
		{"creator_01", true},
		{"a-b", true},
		{"ab", false},
		{"-bad", false},
		{"has space", false},
		{"", false},
	}
	for _, tc := range cases {
		if got := validUsername(normalizeUsername(tc.in)); got != tc.want {
			t.Errorf("validUsername(%q) = %v, want %v", tc.in, got, tc.want)
		}
	}
	if got := normalizeUsername("  Admin.User  "); got != "admin.user" {
		t.Errorf("normalizeUsername = %q, want admin.user", got)
	}
}

func TestValidatePassword(t *testing.T) {
	if msg := validatePassword("short"); msg == "" {
		t.Fatal("expected short password to be rejected")
	}
	if msg := validatePassword("long-enough-password"); msg != "" {
		t.Fatalf("expected valid password, got %q", msg)
	}
}

func TestTokenManagerAllowsEmptyEmail(t *testing.T) {
	tm := NewTokenManager("0123456789abcdef0123456789abcdef")
	raw, _, err := tm.AccessToken(7, "11111111-1111-1111-1111-111111111111", "admin", "")
	if err != nil {
		t.Fatalf("AccessToken: %v", err)
	}
	claims, err := tm.ParseAccessToken(raw)
	if err != nil {
		t.Fatalf("ParseAccessToken: %v", err)
	}
	if claims.Role != "admin" || claims.Email != "" || claims.UserID != 7 {
		t.Fatalf("unexpected claims: %+v", claims)
	}
}

func TestRequireRole(t *testing.T) {
	gin.SetMode(gin.TestMode)
	tm := NewTokenManager("0123456789abcdef0123456789abcdef")

	router := gin.New()
	router.GET("/admin", RequireAuth(tm), RequireRole("admin"), func(c *gin.Context) {
		c.Status(http.StatusOK)
	})

	adminToken, _, err := tm.AccessToken(1, "11111111-1111-1111-1111-111111111111", "admin", "")
	if err != nil {
		t.Fatal(err)
	}
	ownerToken, _, err := tm.AccessToken(2, "22222222-2222-2222-2222-222222222222", "owner", "")
	if err != nil {
		t.Fatal(err)
	}

	cases := []struct {
		name   string
		token  string
		status int
	}{
		{"admin allowed", adminToken, http.StatusOK},
		{"owner forbidden", ownerToken, http.StatusForbidden},
		{"missing token", "", http.StatusUnauthorized},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/admin", nil)
			if tc.token != "" {
				req.Header.Set("Authorization", "Bearer "+tc.token)
			}
			rec := httptest.NewRecorder()
			router.ServeHTTP(rec, req)
			if rec.Code != tc.status {
				t.Fatalf("status = %d, want %d (body: %s)", rec.Code, tc.status, rec.Body.String())
			}
		})
	}
}

func TestSignupPasswordValidation(t *testing.T) {
	svc := NewService(nil, nil, nil, "", false, testLogger())
	cases := []struct {
		name  string
		req   SignupPasswordRequest
		field string
	}{
		{
			name:  "admin role rejected",
			req:   SignupPasswordRequest{Username: "admin2", FullName: "Admin Two", Role: "admin", Password: "long-enough-password"},
			field: "role",
		},
		{
			name:  "advertiser role rejected",
			req:   SignupPasswordRequest{Username: "adv", FullName: "Advertiser", Role: "advertiser", Password: "long-enough-password"},
			field: "role",
		},
		{
			name:  "bad username",
			req:   SignupPasswordRequest{Username: "x", FullName: "Owner One", Role: "owner", Password: "long-enough-password"},
			field: "username",
		},
		{
			name:  "short password",
			req:   SignupPasswordRequest{Username: "owner1", FullName: "Owner One", Role: "owner", Password: "short"},
			field: "password",
		},
		{
			name:  "reserved admin username",
			req:   SignupPasswordRequest{Username: "admin", FullName: "Owner One", Role: "owner", Password: "long-enough-password"},
			field: "username",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := svc.SignupPassword(context.Background(), tc.req)
			var ae *AppError
			if !errors.As(err, &ae) {
				t.Fatalf("expected AppError, got %v", err)
			}
			if ae.Fields[tc.field] == "" {
				t.Fatalf("expected field error for %q, got %+v", tc.field, ae.Fields)
			}
		})
	}
}

func TestBootstrapAdminValidation(t *testing.T) {
	svc := NewService(nil, nil, nil, "", false, testLogger())
	if _, err := svc.BootstrapAdmin(context.Background(), "x", "long-enough-password"); err == nil {
		t.Fatal("expected invalid username error")
	}
	if _, err := svc.BootstrapAdmin(context.Background(), "admin", "short"); err == nil {
		t.Fatal("expected short password error")
	}
}

func TestLoginPasswordValidation(t *testing.T) {
	svc := NewService(nil, nil, nil, "", false, testLogger())
	_, err := svc.LoginPassword(context.Background(), LoginPasswordRequest{})
	var ae *AppError
	if !errors.As(err, &ae) {
		t.Fatalf("expected AppError, got %v", err)
	}
	if ae.Fields["identifier"] == "" || ae.Fields["password"] == "" {
		t.Fatalf("expected identifier and password field errors, got %+v", ae.Fields)
	}
}
