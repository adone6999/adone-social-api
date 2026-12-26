// Package ratelimit is a small in-process token-bucket limiter.
//
// Sufficient for per-instance abuse protection on Render. Account-level limits
// (OTP resend window, failed attempts) are enforced in Postgres, which is the
// authority across restarts and instances.
package ratelimit

import (
	"sync"
	"time"
)

type bucket struct {
	tokens     float64
	lastRefill time.Time
}

type Limiter struct {
	mu       sync.Mutex
	buckets  map[string]*bucket
	rate     float64
	capacity float64
	ttl      time.Duration
}

func New(perMinute, burst int, ttl time.Duration) *Limiter {
	return &Limiter{
		buckets:  map[string]*bucket{},
		rate:     float64(perMinute) / 60.0,
		capacity: float64(burst),
		ttl:      ttl,
	}
}

func (l *Limiter) Allow(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	b, ok := l.buckets[key]
	if !ok {
		l.buckets[key] = &bucket{tokens: l.capacity - 1, lastRefill: now}
		return true
	}
	elapsed := now.Sub(b.lastRefill).Seconds()
	b.tokens = minF(l.capacity, b.tokens+elapsed*l.rate)
	b.lastRefill = now
	if b.tokens < 1 {
		return false
	}
	b.tokens--
	return true
}

// Sweep drops idle buckets so the map does not grow forever.
func (l *Limiter) Sweep() {
	l.mu.Lock()
	defer l.mu.Unlock()
	cutoff := time.Now().Add(-l.ttl)
	for k, b := range l.buckets {
		if b.lastRefill.Before(cutoff) {
			delete(l.buckets, k)
		}
	}
}

func minF(a, b float64) float64 {
	if a < b {
		return a
	}
	return b
}
