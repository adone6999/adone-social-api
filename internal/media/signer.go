// Package media wraps the B2 storage client with nil-safe helpers so services
// can resolve private object keys into short-lived signed URLs and clean up
// objects without repeating nil checks.
package media

import (
	"context"
	"time"

	"github.com/adone/adone-social-api/internal/storage"
)

type Signer struct {
	sc  *storage.Client
	ttl time.Duration
}

func NewSigner(sc *storage.Client, ttl time.Duration) *Signer {
	if ttl <= 0 {
		ttl = 15 * time.Minute
	}
	return &Signer{sc: sc, ttl: ttl}
}

func (s *Signer) Configured() bool { return s != nil && s.sc != nil }

func (s *Signer) Storage() *storage.Client {
	if s == nil {
		return nil
	}
	return s.sc
}

// Sign returns a fresh presigned GET URL for key, or "" when storage is not
// configured or the key is empty.
func (s *Signer) Sign(key string) string {
	if s == nil || s.sc == nil || key == "" {
		return ""
	}
	u, err := s.sc.PresignGet(key, s.ttl)
	if err != nil {
		return ""
	}
	return u
}

// IsUploadKey reports whether key belongs to userUUID's upload prefix.
func (s *Signer) IsUploadKey(userUUID, key string) bool {
	if s == nil || s.sc == nil || userUUID == "" || key == "" {
		return false
	}
	return s.sc.IsUploadKey(userUUID, key)
}

// Delete removes one object, best-effort. Missing storage is a no-op.
func (s *Signer) Delete(ctx context.Context, key string) {
	if s == nil || s.sc == nil || key == "" {
		return
	}
	_ = s.sc.Delete(ctx, key)
}

// DeleteMany removes several objects, best-effort.
func (s *Signer) DeleteMany(ctx context.Context, keys []string) {
	if s == nil || s.sc == nil || len(keys) == 0 {
		return
	}
	_ = s.sc.DeleteMany(ctx, keys)
}
