package auth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"regexp"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"

	"github.com/adone/adone-social-api/internal/config"
	"github.com/adone/adone-social-api/pkg/mail"
	"github.com/adone/adone-social-api/pkg/otp"
	"github.com/adone/adone-social-api/pkg/token"
)

const (
	otpTTL        = 10 * time.Minute
	otpResendWait = 60 * time.Second
	otpHourlyMax  = 8
)

var (
	ErrNotFound       = errors.New("auth: not found")
	ErrEmailExists    = errors.New("auth: email already exists")
	ErrUsernameExists = errors.New("auth: username already exists")
	ErrOTPNotFound    = errors.New("auth: otp not found")
	ErrInvalidSession = errors.New("auth: invalid session")
	ErrSuspended      = errors.New("auth: account suspended")
	ErrBadCredentials = errors.New("auth: bad credentials")
	ErrInvalidOTP     = errors.New("auth: invalid or expired code")
)

// AppError carries the HTTP status and field errors a handler should return.
type AppError struct {
	Status     int
	Message    string
	Fields     map[string]string
	RetryAfter int
}

func (e *AppError) Error() string { return e.Message }

func fieldErr(fields map[string]string) *AppError {
	return &AppError{Status: http.StatusUnprocessableEntity, Message: "Please fix the highlighted fields.", Fields: fields}
}

var emailPattern = regexp.MustCompile(`^[a-z0-9.!#$%&'*+/=?^_` + "`" + `{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$`)

var usernamePattern = regexp.MustCompile(`^[a-z0-9][a-z0-9_.-]{2,29}$`)

func normalizeEmail(s string) string { return strings.ToLower(strings.TrimSpace(s)) }

func validEmail(s string) bool { return len(s) <= 320 && emailPattern.MatchString(s) }

func normalizeUsername(s string) string { return strings.ToLower(strings.TrimSpace(s)) }

func validUsername(s string) bool { return usernamePattern.MatchString(s) }

func normalizePhone(s string) (string, bool) {
	s = strings.TrimSpace(s)
	var b strings.Builder
	plus := strings.HasPrefix(s, "+")
	for _, r := range s {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}
	digits := b.String()
	if len(digits) < 10 || len(digits) > 15 {
		return "", false
	}
	if plus {
		return "+" + digits, true
	}
	return digits, true
}

func validatePassword(pw string) string {
	if len(pw) < 8 {
		return "Password must be at least 8 characters."
	}
	if len(pw) > 72 {
		return "Password must be 72 characters or fewer."
	}
	return ""
}

type Service struct {
	repo         *Repository
	tm           *TokenManager
	mailer       mail.Mailer
	pepper       string
	exposeDevOTP bool
	clock        func() time.Time
	log          *slog.Logger
	dummyHash    []byte
}

func NewService(repo *Repository, tm *TokenManager, mailer mail.Mailer, pepper string, exposeDevOTP bool, log *slog.Logger) *Service {
	dummy, _ := bcrypt.GenerateFromPassword([]byte("adone-dummy-password"), bcrypt.DefaultCost)
	return &Service{
		repo:         repo,
		tm:           tm,
		mailer:       mailer,
		pepper:       pepper,
		exposeDevOTP: exposeDevOTP,
		clock:        time.Now,
		log:          log,
		dummyHash:    dummy,
	}
}

// SignupPassword creates an owner or influencer account from a username and
// password. Advertisers stay on email verification; admin accounts are created
// only by the bootstrap environment variables.
func (s *Service) SignupPassword(ctx context.Context, req SignupPasswordRequest) (*AuthResponse, error) {
	username := normalizeUsername(req.Username)
	fields := map[string]string{}
	if !validUsername(username) {
		fields["username"] = "Use 3–30 characters: letters, numbers, dot, dash or underscore."
	} else if username == "admin" {
		fields["username"] = "That username is reserved. Choose another."
	}
	req.FullName = strings.TrimSpace(req.FullName)
	if l := len([]rune(req.FullName)); l < 2 || l > 120 {
		fields["full_name"] = "Enter your full name (2–120 characters)."
	}
	req.Role = strings.ToLower(strings.TrimSpace(req.Role))
	if req.Role != "owner" && req.Role != "influencer" {
		fields["role"] = "Choose space owner or influencer. Advertisers sign up with email."
	}
	if msg := validatePassword(req.Password); msg != "" {
		fields["password"] = msg
	}
	phone := ""
	if strings.TrimSpace(req.Phone) != "" {
		v, ok := normalizePhone(req.Phone)
		if !ok {
			fields["phone"] = "Enter a valid phone number with country code if outside India."
		} else {
			phone = v
		}
	}
	email := normalizeEmail(req.Email)
	if email != "" && !validEmail(email) {
		fields["email"] = "Enter a valid email address."
	}
	req.City = strings.TrimSpace(req.City)
	req.State = strings.TrimSpace(req.State)
	if len(req.City) > 100 {
		fields["city"] = "City is too long."
	}
	if len(req.State) > 100 {
		fields["state"] = "State is too long."
	}
	if len(fields) > 0 {
		return nil, fieldErr(fields)
	}

	if _, err := s.repo.ByUsername(ctx, username); err == nil {
		return nil, &AppError{Status: http.StatusConflict, Message: "That username is already taken. Choose another.", Fields: map[string]string{"username": "This username is already taken."}}
	} else if !errors.Is(err, ErrNotFound) {
		return nil, err
	}
	if email != "" {
		if _, err := s.repo.ByEmail(ctx, email); err == nil {
			return nil, &AppError{Status: http.StatusConflict, Message: "An account with this email already exists. Sign in instead.", Fields: map[string]string{"email": "This email is already registered."}}
		} else if !errors.Is(err, ErrNotFound) {
			return nil, err
		}
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return nil, fmt.Errorf("auth: hash password: %w", err)
	}
	u, err := s.repo.CreatePasswordUser(ctx, PasswordSignupPayload{
		Username: username, Email: email, Phone: phone, Role: req.Role,
		FullName: req.FullName, PasswordHash: string(hash), City: req.City, State: req.State,
	})
	if errors.Is(err, ErrUsernameExists) {
		return nil, &AppError{Status: http.StatusConflict, Message: "That username is already taken. Choose another.", Fields: map[string]string{"username": "This username is already taken."}}
	}
	if errors.Is(err, ErrEmailExists) {
		return nil, &AppError{Status: http.StatusConflict, Message: "An account with this email already exists. Sign in instead.", Fields: map[string]string{"email": "This email is already registered."}}
	}
	if err != nil {
		return nil, err
	}
	return s.issueTokens(ctx, u, "", "")
}

// BootstrapAdmin creates the initial admin account from env when no admin
// exists yet. Existing admins are never overwritten.
func (s *Service) BootstrapAdmin(ctx context.Context, username, password string) (bool, error) {
	username = normalizeUsername(username)
	if !validUsername(username) {
		return false, fmt.Errorf("auth: ADMIN_USERNAME must be 3–30 lowercase letters, numbers, dot, dash or underscore")
	}
	if msg := validatePassword(password); msg != "" {
		return false, fmt.Errorf("auth: ADMIN_PASSWORD: %s", msg)
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return false, fmt.Errorf("auth: hash admin password: %w", err)
	}
	return s.repo.EnsureAdmin(ctx, username, string(hash), "AdOne Admin")
}

func (s *Service) RequestSignupOTP(ctx context.Context, req SignupRequest) (*OTPRequestedResponse, error) {
	email := normalizeEmail(req.Email)
	fields := map[string]string{}
	if !validEmail(email) {
		fields["email"] = "Enter a valid email address."
	}
	req.FullName = strings.TrimSpace(req.FullName)
	if l := len([]rune(req.FullName)); l < 2 || l > 120 {
		fields["full_name"] = "Enter your full name (2–120 characters)."
	}
	phone, ok := normalizePhone(req.Phone)
	if !ok {
		fields["phone"] = "Enter a valid phone number with country code if outside India."
	}
	req.Role = strings.ToLower(strings.TrimSpace(req.Role))
	// Email OTP signup is for advertisers only. Owners and influencers sign up
	// with a username and password; admins are bootstrapped from the server env.
	if req.Role != "advertiser" {
		fields["role"] = "Advertisers sign up with email verification. Space owners and influencers sign up with a username and password."
	}
	if req.Password != "" {
		fields["password"] = "Advertisers sign in with an email code; passwords are not used."
	}
	pwHash := ""
	req.City = strings.TrimSpace(req.City)
	req.State = strings.TrimSpace(req.State)
	if len(req.City) > 100 {
		fields["city"] = "City is too long."
	}
	if len(req.State) > 100 {
		fields["state"] = "State is too long."
	}
	if len(fields) > 0 {
		return nil, fieldErr(fields)
	}

	if _, err := s.repo.ByEmail(ctx, email); err == nil {
		return nil, &AppError{Status: http.StatusConflict, Message: "An account with this email already exists. Sign in instead.", Fields: map[string]string{"email": "This email is already registered."}}
	} else if !errors.Is(err, ErrNotFound) {
		return nil, err
	}

	if err := s.checkResendWindow(ctx, email, "signup"); err != nil {
		return nil, err
	}

	code, err := otp.Generate()
	if err != nil {
		return nil, fmt.Errorf("auth: generate otp: %w", err)
	}
	payload := SignupPayload{FullName: req.FullName, Phone: phone, Role: req.Role, PasswordHash: pwHash, City: req.City, State: req.State}
	if err := s.repo.InvalidateOTPs(ctx, email, "signup"); err != nil {
		return nil, err
	}
	id, err := s.repo.InsertOTP(ctx, email, "signup", otp.Hash(code, s.pepper), payload, s.clock().Add(otpTTL))
	if err != nil {
		return nil, err
	}
	return s.sendOTP(ctx, id, email, code, "signup")
}

func (s *Service) RequestLoginOTP(ctx context.Context, rawEmail string) (*OTPRequestedResponse, error) {
	email := normalizeEmail(rawEmail)
	if !validEmail(email) {
		return nil, fieldErr(map[string]string{"email": "Enter a valid email address."})
	}
	resp := &OTPRequestedResponse{
		Message:   "If an account exists for this email, we have sent a verification code.",
		ExpiresIn: int(otpTTL.Seconds()),
	}
	u, err := s.repo.ByEmail(ctx, email)
	if errors.Is(err, ErrNotFound) {
		// Same response as a real account so this endpoint cannot enumerate users.
		return resp, nil
	}
	if err != nil {
		return nil, err
	}
	if u.Role != "advertiser" {
		return nil, &AppError{Status: http.StatusForbidden, Message: "This account signs in with a username and password."}
	}
	if u.Status != "active" {
		return nil, &AppError{Status: http.StatusForbidden, Message: "This account is suspended. Contact support."}
	}
	if err := s.checkResendWindow(ctx, email, "login"); err != nil {
		return nil, err
	}
	code, err := otp.Generate()
	if err != nil {
		return nil, fmt.Errorf("auth: generate otp: %w", err)
	}
	if err := s.repo.InvalidateOTPs(ctx, email, "login"); err != nil {
		return nil, err
	}
	id, err := s.repo.InsertOTP(ctx, email, "login", otp.Hash(code, s.pepper), map[string]any{}, s.clock().Add(otpTTL))
	if err != nil {
		return nil, err
	}
	out, err := s.sendOTP(ctx, id, email, code, "login")
	if err != nil {
		return nil, err
	}
	resp.DevCode = out.DevCode
	return resp, nil
}

func (s *Service) checkResendWindow(ctx context.Context, email, purpose string) error {
	last, count, err := s.repo.RecentOTPState(ctx, email, purpose)
	if err != nil {
		return err
	}
	if count >= otpHourlyMax {
		return &AppError{Status: http.StatusTooManyRequests, Message: "Too many codes requested for this email. Try again later.", RetryAfter: 900}
	}
	if last != nil {
		if wait := otpResendWait - s.clock().Sub(*last); wait > 0 {
			secs := int(wait.Seconds()) + 1
			return &AppError{Status: http.StatusTooManyRequests, Message: fmt.Sprintf("Please wait %d seconds before requesting another code.", secs), RetryAfter: secs}
		}
	}
	return nil
}

func (s *Service) sendOTP(ctx context.Context, otpID int64, email, code, purpose string) (*OTPRequestedResponse, error) {
	msg := mail.OTPMessage(email, code, purpose)
	if err := s.mailer.Send(ctx, msg); err != nil {
		// Remove the code so a failed delivery does not block a retry for 60s.
		_ = s.repo.DeleteOTP(ctx, otpID)
		s.log.Error("otp email failed", "purpose", purpose, "err", err)
		return nil, &AppError{Status: http.StatusBadGateway, Message: "We could not send the verification email. Please try again in a moment."}
	}
	resp := &OTPRequestedResponse{
		Message:   "Verification code sent. It expires in 10 minutes.",
		ExpiresIn: int(otpTTL.Seconds()),
	}
	if s.exposeDevOTP {
		resp.DevCode = code
	}
	return resp, nil
}

func (s *Service) checkOTP(rec *OTPRecord, code string) error {
	if rec == nil {
		return ErrInvalidOTP
	}
	if rec.ExpiresAt.Before(s.clock()) {
		return ErrInvalidOTP
	}
	if rec.Attempts >= rec.MaxAttempts {
		return &AppError{Status: http.StatusTooManyRequests, Message: "Too many incorrect attempts. Request a new code."}
	}
	return nil
}

func (s *Service) VerifySignupOTP(ctx context.Context, req VerifyOTPRequest) (*AuthResponse, error) {
	email := normalizeEmail(req.Email)
	code := strings.TrimSpace(req.Code)
	if !validEmail(email) || !regexp.MustCompile(`^\d{6}$`).MatchString(code) {
		return nil, fieldErr(map[string]string{"code": "Enter the 6-digit code from your email."})
	}
	rec, err := s.repo.LatestOTP(ctx, email, "signup")
	if errors.Is(err, ErrOTPNotFound) {
		return nil, &AppError{Status: http.StatusBadRequest, Message: "This code is invalid or has expired. Request a new code."}
	}
	if err != nil {
		return nil, err
	}
	if err := s.checkOTP(rec, code); err != nil {
		return nil, err
	}
	if !otp.Equal(otp.Hash(code, s.pepper), rec.CodeHash) {
		_ = s.repo.IncrementOTPAttempts(ctx, rec.ID)
		return nil, &AppError{Status: http.StatusBadRequest, Message: "That code is not correct. Check the email and try again."}
	}
	payloadRaw, err := s.repo.ConsumeOTP(ctx, rec.ID)
	if errors.Is(err, ErrOTPNotFound) {
		return nil, &AppError{Status: http.StatusBadRequest, Message: "This code has already been used. Request a new code."}
	}
	if err != nil {
		return nil, err
	}
	var payload SignupPayload
	if err := json.Unmarshal(payloadRaw, &payload); err != nil {
		return nil, fmt.Errorf("auth: decode signup payload: %w", err)
	}
	u, err := s.repo.CreateUser(ctx, email, payload)
	if errors.Is(err, ErrEmailExists) {
		return nil, &AppError{Status: http.StatusConflict, Message: "An account with this email already exists. Sign in instead."}
	}
	if err != nil {
		return nil, err
	}
	return s.issueTokens(ctx, u, "", "")
}

func (s *Service) VerifyLoginOTP(ctx context.Context, req VerifyOTPRequest) (*AuthResponse, error) {
	email := normalizeEmail(req.Email)
	code := strings.TrimSpace(req.Code)
	if !validEmail(email) || !regexp.MustCompile(`^\d{6}$`).MatchString(code) {
		return nil, fieldErr(map[string]string{"code": "Enter the 6-digit code from your email."})
	}
	rec, err := s.repo.LatestOTP(ctx, email, "login")
	if errors.Is(err, ErrOTPNotFound) {
		return nil, &AppError{Status: http.StatusBadRequest, Message: "This code is invalid or has expired. Request a new code."}
	}
	if err != nil {
		return nil, err
	}
	if err := s.checkOTP(rec, code); err != nil {
		return nil, err
	}
	if !otp.Equal(otp.Hash(code, s.pepper), rec.CodeHash) {
		_ = s.repo.IncrementOTPAttempts(ctx, rec.ID)
		return nil, &AppError{Status: http.StatusBadRequest, Message: "That code is not correct. Check the email and try again."}
	}
	if _, err := s.repo.ConsumeOTP(ctx, rec.ID); err != nil {
		if errors.Is(err, ErrOTPNotFound) {
			return nil, &AppError{Status: http.StatusBadRequest, Message: "This code has already been used. Request a new code."}
		}
		return nil, err
	}
	u, err := s.repo.ByEmail(ctx, email)
	if errors.Is(err, ErrNotFound) {
		return nil, &AppError{Status: http.StatusUnauthorized, Message: "No account exists for this email. Sign up first."}
	}
	if err != nil {
		return nil, err
	}
	if u.Role != "advertiser" {
		return nil, &AppError{Status: http.StatusForbidden, Message: "This account signs in with a username and password."}
	}
	if u.Status != "active" {
		return nil, &AppError{Status: http.StatusForbidden, Message: "This account is suspended. Contact support."}
	}
	return s.issueTokens(ctx, u, "", "")
}

func (s *Service) LoginPassword(ctx context.Context, req LoginPasswordRequest) (*AuthResponse, error) {
	identifier := strings.TrimSpace(req.Identifier)
	if identifier == "" {
		identifier = strings.TrimSpace(req.Username)
	}
	if identifier == "" {
		identifier = strings.TrimSpace(req.Email)
	}
	fields := map[string]string{}
	if identifier == "" {
		fields["identifier"] = "Enter your username or email address."
	}
	if req.Password == "" {
		fields["password"] = "Enter your password."
	}
	if len(fields) > 0 {
		return nil, fieldErr(fields)
	}

	isEmail := strings.Contains(identifier, "@")
	var u *User
	var err error
	if isEmail {
		email := normalizeEmail(identifier)
		if !validEmail(email) {
			return nil, fieldErr(map[string]string{"identifier": "Enter a valid username or email address."})
		}
		u, err = s.repo.ByEmail(ctx, email)
	} else {
		username := normalizeUsername(identifier)
		u, err = s.repo.ByUsername(ctx, username)
	}
	if errors.Is(err, ErrNotFound) || (err == nil && (u.PasswordHash == nil || *u.PasswordHash == "")) {
		// Compare against a dummy hash so a missing account and a wrong password
		// take similar time.
		_ = bcrypt.CompareHashAndPassword(s.dummyHash, []byte(req.Password))
		if isEmail {
			return nil, &AppError{Status: http.StatusUnauthorized, Message: "Invalid email or password."}
		}
		return nil, &AppError{Status: http.StatusUnauthorized, Message: "Invalid username or password."}
	}
	if err != nil {
		return nil, err
	}
	// Advertisers are OTP-only; they never sign in with a password.
	if u.Role == "advertiser" {
		return nil, &AppError{Status: http.StatusForbidden, Message: "Advertisers sign in with an email verification code."}
	}
	// Owners, influencers and admins sign in with their username. Allow an
	// admin to use their email if one is set on the account.
	if isEmail && u.Role != "admin" {
		return nil, fieldErr(map[string]string{"identifier": "Use your username to sign in."})
	}
	if err := bcrypt.CompareHashAndPassword([]byte(*u.PasswordHash), []byte(req.Password)); err != nil {
		if isEmail {
			return nil, &AppError{Status: http.StatusUnauthorized, Message: "Invalid email or password."}
		}
		return nil, &AppError{Status: http.StatusUnauthorized, Message: "Invalid username or password."}
	}
	if u.Status != "active" {
		return nil, &AppError{Status: http.StatusForbidden, Message: "This account is suspended. Contact support."}
	}
	return s.issueTokens(ctx, u, "", "")
}

func (s *Service) Refresh(ctx context.Context, rawRefresh, ua, ip string) (*AuthResponse, error) {
	if strings.TrimSpace(rawRefresh) == "" {
		return nil, &AppError{Status: http.StatusUnauthorized, Message: "Session expired. Please sign in again."}
	}
	newRaw, err := token.New()
	if err != nil {
		return nil, err
	}
	u, err := s.repo.RotateSession(ctx, token.Hash(rawRefresh), token.Hash(newRaw), s.clock().Add(config.RefreshTokenTTL), ua, ip)
	if errors.Is(err, ErrInvalidSession) {
		return nil, &AppError{Status: http.StatusUnauthorized, Message: "Session expired. Please sign in again."}
	}
	if err != nil {
		return nil, err
	}
	if u.Status != "active" {
		return nil, &AppError{Status: http.StatusForbidden, Message: "This account is suspended. Contact support."}
	}
	return s.signResponse(u, newRaw)
}

func (s *Service) Logout(ctx context.Context, rawRefresh string) {
	if strings.TrimSpace(rawRefresh) == "" {
		return
	}
	_ = s.repo.RevokeSession(ctx, token.Hash(rawRefresh))
}

func (s *Service) ChangePassword(ctx context.Context, claims *Claims, req ChangePasswordRequest) (*AuthResponse, error) {
	u, err := s.repo.ByID(ctx, claims.UserID)
	if err != nil {
		return nil, err
	}
	fields := map[string]string{}
	if u.PasswordHash != nil && *u.PasswordHash != "" {
		if req.CurrentPassword == "" {
			fields["current_password"] = "Enter your current password."
		} else if err := bcrypt.CompareHashAndPassword([]byte(*u.PasswordHash), []byte(req.CurrentPassword)); err != nil {
			fields["current_password"] = "Current password is not correct."
		}
	}
	if msg := validatePassword(req.NewPassword); msg != "" {
		fields["new_password"] = msg
	}
	if len(fields) > 0 {
		return nil, fieldErr(fields)
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		return nil, fmt.Errorf("auth: hash password: %w", err)
	}
	hashStr := string(hash)
	if err := s.repo.UpdatePassword(ctx, u.ID, hashStr); err != nil {
		return nil, err
	}
	u.PasswordHash = &hashStr
	if err := s.repo.RevokeAllSessions(ctx, u.ID); err != nil {
		return nil, err
	}
	return s.issueTokens(ctx, u, "", "")
}

func (s *Service) Me(ctx context.Context, claims *Claims) (*UserDTO, error) {
	u, err := s.repo.ByID(ctx, claims.UserID)
	if err != nil {
		return nil, err
	}
	dto := u.DTO()
	return &dto, nil
}

func (s *Service) issueTokens(ctx context.Context, u *User, ua, ip string) (*AuthResponse, error) {
	raw, err := token.New()
	if err != nil {
		return nil, err
	}
	if err := s.repo.CreateSession(ctx, u.ID, token.Hash(raw), s.clock().Add(config.RefreshTokenTTL), ua, ip); err != nil {
		return nil, err
	}
	return s.signResponse(u, raw)
}

func (s *Service) signResponse(u *User, refreshRaw string) (*AuthResponse, error) {
	access, exp, err := s.tm.AccessToken(u.ID, u.UUID, u.Role, u.Email)
	if err != nil {
		return nil, err
	}
	return &AuthResponse{
		AccessToken:  access,
		RefreshToken: refreshRaw,
		TokenType:    "Bearer",
		ExpiresIn:    int64(time.Until(exp).Seconds()),
		User:         u.DTO(),
	}, nil
}
