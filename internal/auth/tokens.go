package auth

import (
	"errors"
	"fmt"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"

	"github.com/adone/adone-social-api/internal/config"
)

const issuer = "adone-social-api"

// Claims is the identity carried by an access token. UserID is internal to the
// database; UUID is the only user identifier exposed to clients.
type Claims struct {
	UserID int64  `json:"uid"`
	UUID   string `json:"uuid"`
	Role   string `json:"role"`
	Email  string `json:"email"`
	jwt.RegisteredClaims
}

type TokenManager struct {
	secret []byte
}

func NewTokenManager(secret string) *TokenManager {
	return &TokenManager{secret: []byte(secret)}
}

func (m *TokenManager) AccessToken(userID int64, userUUID, role, email string) (string, time.Time, error) {
	now := time.Now()
	exp := now.Add(config.AccessTokenTTL)
	claims := Claims{
		UserID: userID,
		UUID:   userUUID,
		Role:   role,
		Email:  email,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   userUUID,
			Issuer:    issuer,
			Audience:  jwt.ClaimStrings{"adone-social-web"},
			ID:        uuid.NewString(),
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(exp),
		},
	}
	tok := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	signed, err := tok.SignedString(m.secret)
	if err != nil {
		return "", time.Time{}, fmt.Errorf("auth: sign token: %w", err)
	}
	return signed, exp, nil
}

func (m *TokenManager) ParseAccessToken(raw string) (*Claims, error) {
	claims := &Claims{}
	tok, err := jwt.ParseWithClaims(raw, claims, func(t *jwt.Token) (any, error) {
		if t.Method.Alg() != jwt.SigningMethodHS256.Alg() {
			return nil, errors.New("unexpected signing method")
		}
		return m.secret, nil
	}, jwt.WithIssuer(issuer), jwt.WithAudience("adone-social-web"), jwt.WithExpirationRequired())
	if err != nil {
		return nil, err
	}
	if !tok.Valid || claims.UUID == "" || claims.UserID == 0 {
		return nil, errors.New("invalid token")
	}
	return claims, nil
}
