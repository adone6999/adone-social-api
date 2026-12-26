package auth

import (
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/adone/adone-social-api/pkg/response"
)

const ctxKey = "adone.auth.claims"

// RequireAuth validates the bearer access token and puts Claims on the context.
func RequireAuth(tm *TokenManager) gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.GetHeader("Authorization")
		if !strings.HasPrefix(strings.ToLower(h), "bearer ") {
			response.Unauthorized(c, "authentication required")
			return
		}
		raw := strings.TrimSpace(h[7:])
		claims, err := tm.ParseAccessToken(raw)
		if err != nil {
			response.Unauthorized(c, "your session has expired; please sign in again")
			return
		}
		c.Set(ctxKey, claims)
		c.Next()
	}
}

// Current returns the authenticated caller. The second value is false when
// RequireAuth did not run or the token was invalid.
func Current(c *gin.Context) (*Claims, bool) {
	v, ok := c.Get(ctxKey)
	if !ok {
		return nil, false
	}
	claims, ok := v.(*Claims)
	return claims, ok && claims != nil
}

// RequireRole rejects authenticated callers whose token role is not in the
// allowed set. It must run after RequireAuth.
func RequireRole(roles ...string) gin.HandlerFunc {
	allowed := make(map[string]bool, len(roles))
	for _, r := range roles {
		allowed[r] = true
	}
	return func(c *gin.Context) {
		claims, ok := Current(c)
		if !ok {
			response.Unauthorized(c, "authentication required")
			return
		}
		if !allowed[claims.Role] {
			response.Forbidden(c, "You do not have access to this resource.")
			return
		}
		c.Next()
	}
}
