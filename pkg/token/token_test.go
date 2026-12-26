package token

import (
	"regexp"
	"testing"
)

func TestNewIsURLSafeAndUnique(t *testing.T) {
	urlSafe := regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)
	seen := map[string]bool{}
	for i := 0; i < 100; i++ {
		raw, err := New()
		if err != nil {
			t.Fatal(err)
		}
		if !urlSafe.MatchString(raw) {
			t.Fatalf("token %q is not 32-byte raw URL base64", raw)
		}
		if seen[raw] {
			t.Fatal("duplicate token generated")
		}
		seen[raw] = true
	}
}

func TestHashIsDeterministicHexSHA256(t *testing.T) {
	a := Hash("sample-token")
	b := Hash("sample-token")
	if a != b {
		t.Fatal("hash is not deterministic")
	}
	if len(a) != 64 {
		t.Fatalf("hash length = %d, want 64", len(a))
	}
	if a == Hash("sample-token2") {
		t.Fatal("different inputs collided")
	}
}
