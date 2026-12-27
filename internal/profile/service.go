package profile

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	"github.com/adone/adone-social-api/internal/auth"
	"github.com/adone/adone-social-api/internal/catalog"
	"github.com/adone/adone-social-api/internal/media"
	"github.com/adone/adone-social-api/pkg/response"
)

type Service struct {
	repo   *Repository
	signer *media.Signer
	log    *slog.Logger
}

func NewService(repo *Repository, signer *media.Signer, log *slog.Logger) *Service {
	return &Service{repo: repo, signer: signer, log: log}
}

// AppError mirrors auth.AppError's shape so handlers stay simple.
type AppError struct {
	Status  int
	Message string
	Fields  map[string]string
}

func (e *AppError) Error() string { return e.Message }

func (s *Service) Me(ctx context.Context, claims *auth.Claims) (*MeResponse, error) {
	u, err := s.repo.UserByID(ctx, claims.UserID)
	if err != nil {
		return nil, err
	}
	p, err := s.repo.GetByUserID(ctx, claims.UserID)
	if errors.Is(err, ErrNotFound) {
		if err := s.repo.Ensure(ctx, u.ID, u.FullName); err != nil {
			return nil, err
		}
		p, err = s.repo.GetByUserID(ctx, claims.UserID)
	}
	if err != nil {
		return nil, err
	}
	dto := u.DTO()
	return &MeResponse{User: dto, Profile: p.ToDTO(s.signer.Sign)}, nil
}

func isHTTPURL(raw string) bool {
	if raw == "" {
		return true
	}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "http" && u.Scheme != "https" {
		return false
	}
	return u.Host != ""
}

func (s *Service) Update(ctx context.Context, claims *auth.Claims, req UpdateRequest) (*MeResponse, error) {
	u, err := s.repo.UserByID(ctx, claims.UserID)
	if err != nil {
		return nil, err
	}
	p, err := s.repo.GetByUserID(ctx, claims.UserID)
	if errors.Is(err, ErrNotFound) {
		if err := s.repo.Ensure(ctx, u.ID, u.FullName); err != nil {
			return nil, err
		}
		p, err = s.repo.GetByUserID(ctx, claims.UserID)
	}
	if err != nil {
		return nil, err
	}

	fields := map[string]string{}
	newFullName, newPhone := u.FullName, u.Phone
	if req.FullName != nil {
		v := strings.TrimSpace(*req.FullName)
		if l := utf8.RuneCountInString(v); l < 2 || l > 120 {
			fields["full_name"] = "Enter your full name (2–120 characters)."
		} else {
			newFullName = v
		}
	}
	if req.Phone != nil {
		v := strings.TrimSpace(*req.Phone)
		if v == "" && u.Role != "advertiser" {
			// Phone is optional for owners and influencers; advertisers keep it
			// required because it is how AdOne follows up on inquiries.
			newPhone = ""
		} else {
			var b strings.Builder
			plus := strings.HasPrefix(v, "+")
			for _, r := range v {
				if r >= '0' && r <= '9' {
					b.WriteRune(r)
				}
			}
			if len(b.String()) < 10 || len(b.String()) > 15 {
				fields["phone"] = "Enter a valid phone number."
			} else if plus {
				newPhone = "+" + b.String()
			} else {
				newPhone = b.String()
			}
		}
	}

	setStr := func(dst *string, src *string, key, label string, max int) {
		if src == nil {
			return
		}
		v := strings.TrimSpace(*src)
		if utf8.RuneCountInString(v) > max {
			fields[key] = label + " is too long."
			return
		}
		*dst = v
	}
	setStr(&p.DisplayName, req.DisplayName, "display_name", "Display name", 140)
	setStr(&p.CompanyName, req.CompanyName, "company_name", "Company name", 160)
	setStr(&p.Bio, req.Bio, "bio", "Bio", 2000)
	setStr(&p.City, req.City, "city", "City", 100)
	setStr(&p.State, req.State, "state", "State", 100)
	setStr(&p.Country, req.Country, "country", "Country", 100)
	setStr(&p.Industry, req.Industry, "industry", "Industry", 100)

	if req.Website != nil {
		v := strings.TrimSpace(*req.Website)
		if len(v) > 300 {
			fields["website"] = "Website URL is too long."
		} else if !isHTTPURL(v) {
			fields["website"] = "Enter a full URL starting with http:// or https://."
		} else {
			p.Website = v
		}
	}
	if req.AvatarURL != nil {
		v := strings.TrimSpace(*req.AvatarURL)
		if len(v) > 600 {
			fields["avatar_url"] = "Avatar URL is too long."
		} else if !isHTTPURL(v) {
			fields["avatar_url"] = "Enter a full URL starting with http:// or https://."
		} else {
			p.AvatarURL = v
		}
	}
	oldAvatarKey := p.AvatarKey
	if req.AvatarKey != nil {
		v := strings.TrimSpace(*req.AvatarKey)
		if v == "" {
			p.AvatarKey = ""
		} else if len(v) > 600 || !s.signer.IsUploadKey(u.UUID, v) {
			fields["avatar_key"] = "This uploaded image cannot be used. Upload it again."
		} else {
			p.AvatarKey = v
		}
	}
	if req.ContentCategories != nil {
		vals := catalog.FilterOptions(catalog.InfluencerCategories, *req.ContentCategories)
		if len(vals) > 8 {
			fields["content_categories"] = "Choose up to 8 categories."
		} else {
			p.ContentCategories = vals
		}
	}
	if req.Languages != nil {
		vals := catalog.FilterOptions(catalog.Languages, *req.Languages)
		if len(vals) > 10 {
			fields["languages"] = "Choose up to 10 languages."
		} else {
			p.Languages = vals
		}
	}
	if req.CollaborationTypes != nil {
		vals := catalog.FilterOptions(catalog.CollaborationTypes, *req.CollaborationTypes)
		if len(vals) > 8 {
			fields["collaboration_types"] = "Choose up to 8 collaboration types."
		} else {
			p.CollaborationTypes = vals
		}
	}
	if req.RateMin != nil {
		if *req.RateMin <= 0 {
			p.RateMin = nil
		} else {
			v := *req.RateMin
			p.RateMin = &v
		}
	}
	if req.RateMax != nil {
		if *req.RateMax <= 0 {
			p.RateMax = nil
		} else {
			v := *req.RateMax
			p.RateMax = &v
		}
	}
	if p.RateMin != nil && p.RateMax != nil && *p.RateMin > *p.RateMax {
		fields["rate_min"] = "Minimum rate cannot be greater than the maximum."
	}
	if req.IsListed != nil {
		p.IsListed = *req.IsListed
	}
	if p.DisplayName == "" {
		p.DisplayName = newFullName
	}
	if len(fields) > 0 {
		return nil, &AppError{Status: http.StatusUnprocessableEntity, Message: "Please fix the highlighted fields.", Fields: fields}
	}

	if newFullName != u.FullName || newPhone != u.Phone {
		if err := s.repo.UpdateUserIdentity(ctx, u.ID, newFullName, newPhone); err != nil {
			return nil, err
		}
	}
	updated, err := s.repo.Update(ctx, p)
	if err != nil {
		return nil, err
	}
	if oldAvatarKey != "" && oldAvatarKey != updated.AvatarKey {
		s.signer.Delete(ctx, oldAvatarKey)
	}
	me, err := s.repo.UserByID(ctx, u.ID)
	if err != nil {
		return nil, err
	}
	dto := me.DTO()
	return &MeResponse{User: dto, Profile: updated.ToDTO(s.signer.Sign)}, nil
}

type Handler struct {
	svc *Service
	log *slog.Logger
}

func NewHandler(svc *Service, log *slog.Logger) *Handler {
	return &Handler{svc: svc, log: log}
}

func (h *Handler) fail(c *gin.Context, err error) {
	var ae *AppError
	if errors.As(err, &ae) {
		if len(ae.Fields) > 0 {
			response.ValidationError(c, ae.Message, ae.Fields)
			return
		}
		response.Error(c, ae.Status, ae.Message)
		return
	}
	h.log.Error("profile request failed", "err", err)
	response.InternalError(c, "Something went wrong. Please try again.")
}

func (h *Handler) Me(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	res, err := h.svc.Me(c.Request.Context(), claims)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "ok", res)
}

func (h *Handler) Update(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	var req UpdateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	res, err := h.svc.Update(c.Request.Context(), claims, req)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "Profile saved.", res)
}
