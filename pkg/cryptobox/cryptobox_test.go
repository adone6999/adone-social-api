package cryptobox

import (
	"bytes"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"testing"
)

func testKey(t *testing.T) []byte {
	t.Helper()
	k := make([]byte, KeySize)
	if _, err := rand.Read(k); err != nil {
		t.Fatal(err)
	}
	return k
}

func TestSealOpenRoundTrip(t *testing.T) {
	key := testKey(t)
	box, err := New(key)
	if err != nil {
		t.Fatal(err)
	}
	sealed, err := box.SealString("instagram-token-value")
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(sealed, []byte("instagram-token-value")) {
		t.Fatal("ciphertext contains plaintext")
	}
	got, err := box.OpenString(sealed)
	if err != nil {
		t.Fatal(err)
	}
	if got != "instagram-token-value" {
		t.Fatalf("round trip = %q", got)
	}
	// A fresh nonce means sealing twice never repeats ciphertext.
	again, err := box.SealString("instagram-token-value")
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Equal(sealed, again) {
		t.Fatal("two seals produced identical ciphertext")
	}
}

func TestOpenRejectsTamperAndWrongKey(t *testing.T) {
	box, _ := New(testKey(t))
	other, _ := New(testKey(t))
	sealed, _ := box.SealString("secret")

	if _, err := other.Open(sealed); err == nil {
		t.Fatal("wrong key decrypted the value")
	}
	sealed[len(sealed)-1] ^= 0x01
	if _, err := box.Open(sealed); err == nil {
		t.Fatal("tampered ciphertext decrypted")
	}
	if _, err := box.Open([]byte{1, 2}); err == nil {
		t.Fatal("short ciphertext accepted")
	}
}

func TestNewRejectsWrongKeySize(t *testing.T) {
	if _, err := New(make([]byte, KeySize-1)); err == nil {
		t.Fatal("short key accepted")
	}
}

func TestParseKey(t *testing.T) {
	raw := testKey(t)
	valid := []string{
		base64.StdEncoding.EncodeToString(raw),
		base64.RawStdEncoding.EncodeToString(raw),
		hex.EncodeToString(raw),
		string(raw),
	}
	for i, s := range valid {
		got, err := ParseKey(s)
		if err != nil {
			t.Fatalf("case %d: %v", i, err)
		}
		if !bytes.Equal(got, raw) {
			t.Fatalf("case %d: parsed key differs", i)
		}
	}
	for _, bad := range []string{"", "not-a-key", "AAAA"} {
		if _, err := ParseKey(bad); err == nil {
			t.Fatalf("ParseKey(%q) unexpectedly succeeded", bad)
		}
	}
}
