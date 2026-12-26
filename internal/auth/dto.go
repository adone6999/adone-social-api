package auth

import "time"

type SignupRequest struct {
	Email    string `json:"email"`
	FullName string `json:"full_name"`
	Phone    string `json:"phone"`
	Role     string `json:"role"`
	Password string `json:"password"`
	City     string `json:"city"`
	State    string `json:"state"`
}

// SignupPasswordRequest creates an owner or influencer account directly from
// a username and password (no email OTP).
type SignupPasswordRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
	FullName string `json:"full_name"`
	Phone    string `json:"phone"`
	Role     string `json:"role"`
	Email    string `json:"email"`
	City     string `json:"city"`
	State    string `json:"state"`
}

type VerifyOTPRequest struct {
	Email string `json:"email"`
	Code  string `json:"code"`
}

// LoginPasswordRequest accepts a username or an email in any of the fields so
// existing email+password clients keep working while the UI sends `identifier`.
type LoginPasswordRequest struct {
	Identifier string `json:"identifier"`
	Username   string `json:"username"`
	Email      string `json:"email"`
	Password   string `json:"password"`
}

type RefreshRequest struct {
	RefreshToken string `json:"refresh_token"`
}

type ChangePasswordRequest struct {
	CurrentPassword string `json:"current_password"`
	NewPassword     string `json:"new_password"`
}

type UserDTO struct {
	UUID          string    `json:"uuid"`
	Username      string    `json:"username"`
	Email         string    `json:"email"`
	Phone         string    `json:"phone"`
	Role          string    `json:"role"`
	FullName      string    `json:"full_name"`
	Status        string    `json:"status"`
	HasPassword   bool      `json:"has_password"`
	EmailVerified bool      `json:"email_verified"`
	CreatedAt     time.Time `json:"created_at"`
}

type AuthResponse struct {
	AccessToken  string  `json:"access_token"`
	RefreshToken string  `json:"refresh_token"`
	TokenType    string  `json:"token_type"`
	ExpiresIn    int64   `json:"expires_in"`
	User         UserDTO `json:"user"`
}

type OTPRequestedResponse struct {
	Message   string `json:"message"`
	ExpiresIn int    `json:"expires_in"`
	// DevCode is present only outside production when mail is not configured.
	DevCode string `json:"dev_code,omitempty"`
}
