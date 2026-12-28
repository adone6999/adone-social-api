package instagram

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"testing"
)

func writeJSON(w http.ResponseWriter, status int, body string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_, _ = w.Write([]byte(body))
}

func TestAuthURLUsesConfigAndNoScope(t *testing.T) {
	c, err := New(Config{
		AppID: "app-id", AppSecret: "secret", ConfigID: "cfg-1",
		RedirectURI: "https://social-api.adoneads.in/api/v1/social/instagram/callback",
	})
	if err != nil {
		t.Fatal(err)
	}
	u, err := url.Parse(c.AuthURL("state-123"))
	if err != nil {
		t.Fatal(err)
	}
	q := u.Query()
	if u.Host != "www.facebook.com" || u.Path != "/dialog/oauth" {
		t.Fatalf("unexpected auth endpoint %q", u.String())
	}
	for k, want := range map[string]string{
		"client_id":     "app-id",
		"config_id":     "cfg-1",
		"redirect_uri":  "https://social-api.adoneads.in/api/v1/social/instagram/callback",
		"response_type": "code",
		"display":       "popup",
		"prompt":        "login",
		"state":         "state-123",
	} {
		if got := q.Get(k); got != want {
			t.Errorf("%s = %q, want %q", k, got, want)
		}
	}
	if q.Has("scope") {
		t.Errorf("auth URL must not carry scope, got %q", q.Get("scope"))
	}
}

func TestGrantedPermissionsFallsBackToDebugToken(t *testing.T) {
	var mu sync.Mutex
	var paths []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		paths = append(paths, r.URL.Path)
		mu.Unlock()
		switch r.URL.Path {
		case "/me/permissions":
			writeJSON(w, http.StatusBadRequest, `{"error":{"message":"Unsupported get request","type":"GraphMethodException","code":100}}`)
		case "/debug_token":
			if got := r.URL.Query().Get("access_token"); got != "app-id|secret" {
				t.Errorf("debug_token app token = %q", got)
			}
			if got := r.URL.Query().Get("input_token"); got != "suat" {
				t.Errorf("debug_token input_token = %q", got)
			}
			writeJSON(w, http.StatusOK, `{"data":{"scopes":["instagram_basic","public_profile"],"granular_scopes":[{"scope":"instagram_manage_insights"}]}}`)
		default:
			writeJSON(w, http.StatusNotFound, `{"error":{"message":"unknown path"}}`)
		}
	}))
	defer srv.Close()

	c, err := New(Config{
		AppID: "app-id", AppSecret: "secret", ConfigID: "cfg-1",
		RedirectURI: "https://example.test/callback", GraphBaseURL: srv.URL,
	})
	if err != nil {
		t.Fatal(err)
	}
	got, err := c.GrantedPermissions(context.Background(), "suat")
	if err != nil {
		t.Fatalf("GrantedPermissions: %v", err)
	}
	want := []string{"instagram_basic", "instagram_manage_insights"}
	if strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("permissions = %v, want %v", got, want)
	}
	if len(paths) != 2 || paths[0] != "/me/permissions" || paths[1] != "/debug_token" {
		t.Fatalf("request paths = %v", paths)
	}
}

func TestGrantedPermissionsPrefersUserPermissions(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/debug_token" {
			t.Error("debug_token should not be called when /me/permissions succeeds")
		}
		writeJSON(w, http.StatusOK, `{"data":[
			{"permission":"instagram_basic","status":"granted"},
			{"permission":"instagram_manage_insights","status":"granted"},
			{"permission":"instagram_content_publish","status":"declined"},
			{"permission":"email","status":"granted"}
		]}`)
	}))
	defer srv.Close()
	c, err := New(Config{
		AppID: "app-id", AppSecret: "secret", ConfigID: "cfg-1",
		RedirectURI: "https://example.test/callback", GraphBaseURL: srv.URL,
	})
	if err != nil {
		t.Fatal(err)
	}
	got, err := c.GrantedPermissions(context.Background(), "token")
	if err != nil {
		t.Fatal(err)
	}
	if strings.Join(got, ",") != "instagram_basic,instagram_manage_insights" {
		t.Fatalf("permissions = %v", got)
	}
}

func TestAccountInsightsFallsBackPerMetricWithTotalValue(t *testing.T) {
	var mu sync.Mutex
	type call struct{ metric, metricType string }
	var calls []call
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/ig-user/insights" {
			writeJSON(w, http.StatusNotFound, `{"error":{"message":"unknown path"}}`)
			return
		}
		q := r.URL.Query()
		metric, metricType := q.Get("metric"), q.Get("metric_type")
		mu.Lock()
		calls = append(calls, call{metric, metricType})
		mu.Unlock()
		switch {
		case metric == "reach,profile_views":
			writeJSON(w, http.StatusBadRequest, `{"error":{"message":"metric_type is required for profile_views","code":100}}`)
		case metric == "reach" && metricType == "":
			writeJSON(w, http.StatusOK, `{"data":[{"name":"reach","period":"day","values":[{"value":12}]}]}`)
		case metric == "profile_views" && metricType == "":
			writeJSON(w, http.StatusBadRequest, `{"error":{"message":"metric_type is required for profile_views","code":100}}`)
		case metric == "profile_views" && metricType == "total_value":
			writeJSON(w, http.StatusOK, `{"data":[{"name":"profile_views","period":"day","total_value":{"value":34}}]}`)
		default:
			writeJSON(w, http.StatusBadRequest, `{"error":{"message":"unexpected metric call"}}`)
		}
	}))
	defer srv.Close()
	c, err := New(Config{
		AppID: "app-id", AppSecret: "secret", ConfigID: "cfg-1",
		RedirectURI: "https://example.test/callback", GraphBaseURL: srv.URL,
	})
	if err != nil {
		t.Fatal(err)
	}
	raw, err := c.AccountInsights(context.Background(), "token", "ig-user", []string{"reach", "profile_views"}, "day")
	if err != nil {
		t.Fatalf("AccountInsights: %v", err)
	}
	var out struct {
		Data []struct {
			Name       string          `json:"name"`
			Values     json.RawMessage `json:"values"`
			TotalValue json.RawMessage `json:"total_value"`
		} `json:"data"`
	}
	if err := json.Unmarshal(raw, &out); err != nil {
		t.Fatal(err)
	}
	if len(out.Data) != 2 || out.Data[0].Name != "reach" || out.Data[1].Name != "profile_views" {
		t.Fatalf("merged insights = %s", raw)
	}
	if len(out.Data[0].Values) == 0 || len(out.Data[1].TotalValue) == 0 {
		t.Fatalf("insights payload lost values: %s", raw)
	}
	wantCalls := []call{
		{"reach,profile_views", ""},
		{"reach", ""},
		{"profile_views", ""},
		{"profile_views", "total_value"},
	}
	if len(calls) != len(wantCalls) {
		t.Fatalf("calls = %+v", calls)
	}
	for i := range wantCalls {
		if calls[i] != wantCalls[i] {
			t.Fatalf("call %d = %+v, want %+v", i, calls[i], wantCalls[i])
		}
	}
}
