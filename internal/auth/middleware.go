package auth

import (
	"errors"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/adone/adone-social-api/pkg/response"
)

const ctxKey = "adone.auth.claims"

func authenticate(c *gin.Context, tm *TokenManager) (*Claims, bool) {
	h := c.GetHeader("Authorization")
	if !strings.HasPrefix(strings.ToLower(h), "bearer ") {
		response.Unauthorized(c, "authentication required")
		return nil, false
	}
	raw := strings.TrimSpace(h[7:])
	claims, err := tm.ParseAccessToken(raw)
	if err != nil {
		response.Unauthorized(c, "your session has expired; please sign in again")
		return nil, false
	}
	c.Set(ctxKey, claims)
	return claims, true
}

// RequireAuth validates the bearer access token and puts Claims on the context.
func RequireAuth(tm *TokenManager) gin.HandlerFunc {
	return func(c *gin.Context) {
		if _, ok := authenticate(c, tm); !ok {
			return
		}
		c.Next()
	}
}

// RequireActiveUser validates the token and confirms the account still exists
// and is active, refreshing the role and email from the database. Suspension,
// deletion or a role change therefore takes effect on the next request instead
// of waiting for the access token to expire.
func RequireActiveUser(pool *pgxpool.Pool, tm *TokenManager) gin.HandlerFunc {
	return func(c *gin.Context) {
		claims, ok := authenticate(c, tm)
		if !ok {
			return
		}
		var role, status, email string
		err := pool.QueryRow(c.Request.Context(), `SELECT role, status, COALESCE(email, '')
			FROM social_users WHERE id=$1`, claims.UserID).Scan(&role, &status, &email)
		if errors.Is(err, pgx.ErrNoRows) {
			response.Unauthorized(c, "your session is no longer valid; please sign in again")
			return
		}
		if err != nil {
			response.InternalError(c, "Something went wrong. Please try again.")
			return
		}
		if status != "active" {
			response.Forbidden(c, "This account is suspended. Contact support.")
			return
		}
		claims.Role = role
		claims.Email = email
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
