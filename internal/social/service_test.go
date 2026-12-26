package social

import (
	"encoding/json"
	"testing"
)

func TestSanitizeRedirect(t *testing.T) {
	cases := map[string]string{
		"":                          "/dashboard",
		"/dashboard":                "/dashboard",
		"/dashboard?tab=social":     "/dashboard?tab=social",
		"/profile/abc":              "/profile/abc",
		"https://evil.example":      "/dashboard",
		"//evil.example":            "/dashboard",
		"/\\evil.example":           "/dashboard",
		"/redirect?to=https://x.io": "/dashboard",
		"relative/path":             "/dashboard",
	}
	for in, want := range cases {
		if got := sanitizeRedirect(in); got != want {
			t.Errorf("sanitizeRedirect(%q) = %q, want %q", in, got, want)
		}
	}
	long := "/" + string(make([]byte, 250))
	if got := sanitizeRedirect(long); got != "/dashboard" {
		t.Errorf("overlong redirect not rejected: %q", got)
	}
}

func TestParseCountStaysAbsentWhenMissing(t *testing.T) {
	if got := parseCount(""); got != nil {
		t.Fatalf("empty count = %d, want nil", *got)
	}
	if got := parseCount("abc"); got != nil {
		t.Fatalf("invalid count = %d, want nil", *got)
	}
	if got := parseCount("123abc"); got != nil {
		t.Fatalf("partially numeric count = %d, want nil", *got)
	}
	got := parseCount("42")
	if got == nil || *got != 42 {
		t.Fatalf("parseCount(42) = %v", got)
	}
}

func TestParseYouTubeVideosKeepsHiddenOrMissingStatsNil(t *testing.T) {
	raw := json.RawMessage(`{
		"items": [
			{
				"id": "vid1",
				"snippet": {"title": "One", "publishedAt": "2026-01-02T03:04:05Z", "thumbnails": {"high": {"url": "https://img/h.jpg"}}},
				"statistics": {"viewCount": "100", "likeCount": "7", "commentCount": "2"},
				"contentDetails": {"duration": "PT1M"}
			},
			{
				"id": "vid2",
				"snippet": {"title": "Two"},
				"statistics": {}
			}
		]
	}`)
	videos := parseYouTubeVideos(raw)
	if len(videos) != 2 {
		t.Fatalf("videos = %d, want 2", len(videos))
	}
	first := videos[0]
	if first.ViewCount == nil || *first.ViewCount != 100 || first.LikeCount == nil || *first.LikeCount != 7 {
		t.Fatalf("first video counts = %+v", first)
	}
	if first.URL != "https://www.youtube.com/watch?v=vid1" {
		t.Fatalf("url = %q", first.URL)
	}
	second := videos[1]
	if second.ViewCount != nil || second.LikeCount != nil || second.CommentCount != nil {
		t.Fatalf("missing counts must stay nil, got %+v", second)
	}
	if parsed := parseYouTubeVideos(json.RawMessage(`not json`)); len(parsed) != 0 {
		t.Fatalf("invalid payload parsed to %v", parsed)
	}
}

func TestExtractVideoIDs(t *testing.T) {
	raw := json.RawMessage(`{"items":[{"contentDetails":{"videoId":"a"}},{"contentDetails":{}},{"contentDetails":{"videoId":"b"}}]}`)
	ids := extractVideoIDs(raw)
	if len(ids) != 2 || ids[0] != "a" || ids[1] != "b" {
		t.Fatalf("ids = %v", ids)
	}
	if len(extractVideoIDs(json.RawMessage(`{}`))) != 0 {
		t.Fatal("empty payload returned ids")
	}
}
