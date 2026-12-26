// Package mail sends transactional email (OTP codes) over SMTP or Resend.
//
// If neither SMTP nor Resend is configured, the development mailer logs the
// message to stderr instead of sending it. Production refuses to boot without
// a real sender (see config.Load), so a deployed instance never silently
// swallows a login code.
package mail

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/wneessen/go-mail"
)

type Config struct {
	SMTPHost     string
	SMTPPort     int
	SMTPUsername string
	SMTPPassword string
	SMTPUseTLS   bool
	FromEmail    string
	FromName     string

	ResendAPIKey string
}

type Message struct {
	To       string
	Subject  string
	HTMLBody string
	TextBody string
}

// Mailer is the single method auth needs. Tests inject a fake.
type Mailer interface {
	Send(ctx context.Context, msg Message) error
	Configured() bool
}

type Sender struct {
	cfg    Config
	client *mail.Client
	log    *slog.Logger
}

// New builds the real sender. It returns ErrNotConfigured only when neither
// transport has credentials; callers decide whether that is fatal.
func New(cfg Config, log *slog.Logger) (*Sender, error) {
	cfg.SMTPHost = strings.TrimSpace(cfg.SMTPHost)
	cfg.ResendAPIKey = strings.TrimSpace(cfg.ResendAPIKey)
	cfg.FromEmail = strings.TrimSpace(cfg.FromEmail)
	if cfg.FromName == "" {
		cfg.FromName = "AdOne"
	}
	if cfg.SMTPHost == "" && cfg.ResendAPIKey == "" {
		return &Sender{cfg: cfg, log: log}, nil
	}
	if cfg.SMTPHost != "" {
		if cfg.SMTPPort == 0 {
			cfg.SMTPPort = 587
		}
		if cfg.FromEmail == "" {
			return nil, errors.New("mail: SMTP_FROM_EMAIL is required when SMTP_HOST is set")
		}
		opts := []mail.Option{
			mail.WithPort(cfg.SMTPPort),
			mail.WithSMTPAuth(mail.SMTPAuthPlain),
			mail.WithUsername(cfg.SMTPUsername),
			mail.WithPassword(cfg.SMTPPassword),
			mail.WithTimeout(15 * time.Second),
		}
		if cfg.SMTPUseTLS {
			opts = append(opts, mail.WithTLSPolicy(mail.TLSMandatory))
		} else {
			opts = append(opts, mail.WithTLSPolicy(mail.TLSOpportunistic))
		}
		client, err := mail.NewClient(cfg.SMTPHost, opts...)
		if err != nil {
			return nil, fmt.Errorf("mail: smtp client: %w", err)
		}
		return &Sender{cfg: cfg, client: client, log: log}, nil
	}
	// Resend requires a verified From address.
	if cfg.FromEmail == "" {
		return nil, errors.New("mail: SMTP_FROM_EMAIL (the From address for Resend) is required")
	}
	return &Sender{cfg: cfg, log: log}, nil
}

func (s *Sender) Configured() bool {
	return s != nil && (s.cfg.SMTPHost != "" || s.cfg.ResendAPIKey != "")
}

func (s *Sender) Send(ctx context.Context, msg Message) error {
	if !s.Configured() {
		// Development fallback: log the message so a local OTP can be copied.
		s.log.Info("mail not configured; printing message", "to", msg.To, "subject", msg.Subject, "text", msg.TextBody)
		return nil
	}
	if s.cfg.SMTPHost != "" {
		m := mail.NewMsg()
		if err := m.FromFormat(s.cfg.FromName, s.cfg.FromEmail); err != nil {
			return fmt.Errorf("mail: from: %w", err)
		}
		if err := m.To(msg.To); err != nil {
			return fmt.Errorf("mail: to: %w", err)
		}
		m.Subject(msg.Subject)
		if msg.TextBody != "" {
			m.SetBodyString(mail.TypeTextPlain, msg.TextBody)
		}
		if msg.HTMLBody != "" {
			if msg.TextBody != "" {
				m.AddAlternativeString(mail.TypeTextHTML, msg.HTMLBody)
			} else {
				m.SetBodyString(mail.TypeTextHTML, msg.HTMLBody)
			}
		}
		if err := s.client.DialAndSendWithContext(ctx, m); err != nil {
			return fmt.Errorf("mail: smtp send: %w", err)
		}
		return nil
	}
	return s.sendResend(ctx, msg)
}

func (s *Sender) sendResend(ctx context.Context, msg Message) error {
	payload := map[string]any{
		"from":    fmt.Sprintf("%s <%s>", s.cfg.FromName, s.cfg.FromEmail),
		"to":      []string{msg.To},
		"subject": msg.Subject,
		"text":    msg.TextBody,
	}
	if msg.HTMLBody != "" {
		payload["html"] = msg.HTMLBody
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://api.resend.com/emails", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+s.cfg.ResendAPIKey)
	req.Header.Set("Content-Type", "application/json")
	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("mail: resend request: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
		return fmt.Errorf("mail: resend rejected message (http %d): %s", resp.StatusCode, strings.TrimSpace(string(b)))
	}
	return nil
}

// OTPMessage builds the standard login/signup code email. Codes are short
// enough to retype; we never put an OAuth token or account detail in email.
func OTPMessage(to, code, purpose string) Message {
	action := "sign in to"
	if purpose == "signup" {
		action = "verify your email for"
	}
	text := fmt.Sprintf("Your AdOne verification code is %s.\n\nUse it to %s AdOne. It expires in 10 minutes.\nIf you did not request this, you can ignore this email.\n", code, action)
	html := fmt.Sprintf(`<!doctype html><html><body style="font-family:Inter,Arial,sans-serif;background:#f6f8f7;padding:24px">
<div style="max-width:480px;margin:auto;background:#fff;border:1px solid #e3e9e5;border-radius:16px;padding:28px">
<h2 style="margin:0 0 8px;color:#0c1712;font-size:20px">Your AdOne code</h2>
<p style="margin:0 0 20px;color:#3a4741;font-size:14px">Use this code to %s AdOne. It expires in 10 minutes.</p>
<div style="font-size:34px;letter-spacing:8px;font-weight:700;color:#155833;background:#f0f7f2;border-radius:12px;padding:16px;text-align:center">%s</div>
<p style="margin:20px 0 0;color:#68766f;font-size:12px">If you did not request this code, you can safely ignore this email.</p>
</div></body></html>`, action, code)
	return Message{
		To:       to,
		Subject:  fmt.Sprintf("%s — your AdOne verification code", code),
		TextBody: text,
		HTMLBody: html,
	}
}
