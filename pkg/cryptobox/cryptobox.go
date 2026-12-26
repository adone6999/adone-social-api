// Package cryptobox seals small secrets at rest with AES-256-GCM.
//
// It exists for OAuth access and refresh tokens. A social token is a bearer
// credential for someone else's account, so it is never stored in plaintext
// and is never returned by any API response. This is not a password hash: a
// token has to be decrypted to be used, so a one-way hash is the wrong tool.
// It is also not a KMS — the key lives in TOKEN_ENC_KEY and is rotated by
// re-sealing.
package cryptobox

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
)

const KeySize = 32

type Box struct {
	aead cipher.AEAD
}

func New(key []byte) (*Box, error) {
	if len(key) != KeySize {
		return nil, fmt.Errorf("cryptobox: key must be %d bytes, got %d", KeySize, len(key))
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, fmt.Errorf("cryptobox: cipher: %w", err)
	}
	aead, err := cipher.NewGCM(block)
	if err != nil {
		return nil, fmt.Errorf("cryptobox: gcm: %w", err)
	}
	return &Box{aead: aead}, nil
}

// ParseKey accepts base64 (standard or raw), hex, or the raw 32 bytes.
func ParseKey(s string) ([]byte, error) {
	if s == "" {
		return nil, errors.New("cryptobox: key is empty")
	}
	if b, err := base64.StdEncoding.DecodeString(s); err == nil && len(b) == KeySize {
		return b, nil
	}
	if b, err := base64.RawStdEncoding.DecodeString(s); err == nil && len(b) == KeySize {
		return b, nil
	}
	if b, err := hex.DecodeString(s); err == nil && len(b) == KeySize {
		return b, nil
	}
	if len(s) == KeySize {
		return []byte(s), nil
	}
	return nil, fmt.Errorf("cryptobox: key must be %d bytes (base64, hex or raw)", KeySize)
}

// Seal encrypts plaintext and returns nonce||ciphertext||tag.
func (b *Box) Seal(plaintext []byte) ([]byte, error) {
	nonce := make([]byte, b.aead.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return nil, fmt.Errorf("cryptobox: nonce: %w", err)
	}
	return b.aead.Seal(nonce, nonce, plaintext, nil), nil
}

// Open reverses Seal. A wrong key or a tampered value fails authentication.
func (b *Box) Open(ciphertext []byte) ([]byte, error) {
	n := b.aead.NonceSize()
	if len(ciphertext) < n {
		return nil, errors.New("cryptobox: ciphertext is shorter than a nonce")
	}
	nonce, body := ciphertext[:n], ciphertext[n:]
	out, err := b.aead.Open(nil, nonce, body, nil)
	if err != nil {
		return nil, errors.New("cryptobox: authentication failed (wrong key or tampered value)")
	}
	return out, nil
}

func (b *Box) SealString(plaintext string) ([]byte, error) { return b.Seal([]byte(plaintext)) }

func (b *Box) OpenString(ciphertext []byte) (string, error) {
	out, err := b.Open(ciphertext)
	if err != nil {
		return "", err
	}
	return string(out), nil
}
