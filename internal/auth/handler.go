package auth

import (
	"errors"
	"log/slog"
	"sync"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/adone/adone-social-api/pkg/ratelimit"
	"github.com/adone/adone-social-api/pkg/response"
)

var (
	limitersMu  sync.Mutex
	allLimiters []*ratelimit.Limiter
)

// SweepRateLimits drops idle per-IP buckets from every handler limiter.
func SweepRateLimits() {
	limitersMu.Lock()
	defer limitersMu.Unlock()
	for _, l := range allLimiters {
		l.Sweep()
	}
}

func newLimiter(perMinute, burst int, ttl time.Duration) *ratelimit.Limiter {
	l := ratelimit.New(perMinute, burst, ttl)
	limitersMu.Lock()
	allLimiters = append(allLimiters, l)
	limitersMu.Unlock()
	return l
}

// NewLimiter creates a limiter that SweepRateLimits also cleans up, so other
// handlers (uploads, geocoding, admin writes) share the same sweeper.
func NewLimiter(perMinute, burst int, ttl time.Duration) *ratelimit.Limiter {
	return newLimiter(perMinute, burst, ttl)
}

type Handler struct {
	svc    *Service
	log    *slog.Logger
	otpRL  *ratelimit.Limiter
	authRL *ratelimit.Limiter
}

func NewHandler(svc *Service, log *slog.Logger) *Handler {
	return &Handler{
		svc:    svc,
		log:    log,
		otpRL:  newLimiter(60, 10, 10*time.Minute),
		authRL: newLimiter(120, 30, 10*time.Minute),
	}
}

func (h *Handler) clientIP(c *gin.Context) string { return c.ClientIP() }

func (h *Handler) fail(c *gin.Context, err error) {
	var ae *AppError
	if errors.As(err, &ae) {
		if ae.RetryAfter > 0 {
			c.Header("Retry-After", itoa(ae.RetryAfter))
		}
		if len(ae.Fields) > 0 {
			response.ValidationError(c, ae.Message, ae.Fields)
			return
		}
		response.Error(c, ae.Status, ae.Message)
		return
	}
	if errors.Is(err, ErrSuspended) {
		response.Forbidden(c, "This account is suspended. Contact support.")
		return
	}
	h.log.Error("auth request failed", "err", err)
	response.InternalError(c, "Something went wrong. Please try again.")
}

func itoa(n int) string {
	if n <= 0 {
		return "1"
	}
	// small non-importing conversion avoids pulling strconv use into every file
	digits := ""
	for n > 0 {
		digits = string(rune('0'+n%10)) + digits
		n /= 10
	}
	return digits
}

func (h *Handler) SignupRequestOTP(c *gin.Context) {
	if !h.otpRL.Allow("signup:" + h.clientIP(c)) {
		response.TooManyRequestsRetry(c, "Too many requests. Please wait a moment and try again.", 60)
		return
	}
	var req SignupRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	out, err := h.svc.RequestSignupOTP(c.Request.Context(), req)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, out.Message, out)
}

func (h *Handler) SignupVerify(c *gin.Context) {
	if !h.authRL.Allow("signup-verify:" + h.clientIP(c)) {
		response.TooManyRequestsRetry(c, "Too many attempts. Please wait a moment.", 60)
		return
	}
	var req VerifyOTPRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	res, err := h.svc.VerifySignupOTP(c.Request.Context(), req)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.Created(c, "Account created. Welcome to AdOne.", res)
}

func (h *Handler) SignupPassword(c *gin.Context) {
	if !h.otpRL.Allow("signup-pw:" + h.clientIP(c)) {
		response.TooManyRequestsRetry(c, "Too many requests. Please wait a moment and try again.", 60)
		return
	}
	var req SignupPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	res, err := h.svc.SignupPassword(c.Request.Context(), req)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.Created(c, "Account created. Welcome to AdOne.", res)
}

func (h *Handler) LoginRequestOTP(c *gin.Context) {
	if !h.otpRL.Allow("login:" + h.clientIP(c)) {
		response.TooManyRequestsRetry(c, "Too many requests. Please wait a moment and try again.", 60)
		return
	}
	var req struct {
		Email string `json:"email"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	out, err := h.svc.RequestLoginOTP(c.Request.Context(), req.Email)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, out.Message, out)
}

func (h *Handler) LoginVerify(c *gin.Context) {
	if !h.authRL.Allow("login-verify:" + h.clientIP(c)) {
		response.TooManyRequestsRetry(c, "Too many attempts. Please wait a moment.", 60)
		return
	}
	var req VerifyOTPRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	res, err := h.svc.VerifyLoginOTP(c.Request.Context(), req)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "Signed in.", res)
}

func (h *Handler) LoginPassword(c *gin.Context) {
	if !h.authRL.Allow("login-pw:" + h.clientIP(c)) {
		response.TooManyRequestsRetry(c, "Too many attempts. Please wait a moment.", 60)
		return
	}
	var req LoginPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	res, err := h.svc.LoginPassword(c.Request.Context(), req)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "Signed in.", res)
}

func (h *Handler) Refresh(c *gin.Context) {
	var req RefreshRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	res, err := h.svc.Refresh(c.Request.Context(), req.RefreshToken, c.GetHeader("User-Agent"), h.clientIP(c))
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "ok", res)
}

func (h *Handler) Logout(c *gin.Context) {
	var req RefreshRequest
	_ = c.ShouldBindJSON(&req)
	h.svc.Logout(c.Request.Context(), req.RefreshToken)
	response.OK(c, "Signed out.", nil)
}

func (h *Handler) ChangePassword(c *gin.Context) {
	claims, ok := Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	var req ChangePasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	res, err := h.svc.ChangePassword(c.Request.Context(), claims, req)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "Password updated.", res)
}

func (h *Handler) Me(c *gin.Context) {
	claims, ok := Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	u, err := h.svc.Me(c.Request.Context(), claims)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "ok", u)
}
