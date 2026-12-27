// Package upload handles authenticated image uploads to private B2 storage.
//
// Files are validated by sniffing their actual bytes (never by filename or
// client Content-Type), size-capped, and stored under the caller's own key
// prefix. Responses only carry the object key and a short-lived signed URL.
package upload

import (
	"errors"
	"io"
	"log/slog"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/adone/adone-social-api/internal/auth"
	"github.com/adone/adone-social-api/internal/storage"
	"github.com/adone/adone-social-api/pkg/ratelimit"
	"github.com/adone/adone-social-api/pkg/response"
)

const MaxImageBytes = 8 << 20 // 8 MB

type Handler struct {
	sc  *storage.Client
	ttl time.Duration
	log *slog.Logger
	rl  *ratelimit.Limiter
}

func NewHandler(sc *storage.Client, ttl time.Duration, log *slog.Logger) *Handler {
	if ttl <= 0 {
		ttl = 15 * time.Minute
	}
	return &Handler{
		sc: sc, ttl: ttl, log: log,
		rl: auth.NewLimiter(40, 12, 10*time.Minute),
	}
}

type uploadedImage struct {
	Key         string `json:"key"`
	URL         string `json:"url"`
	ExpiresIn   int    `json:"expires_in"`
	ContentType string `json:"content_type"`
	Size        int    `json:"size"`
}

func (h *Handler) readImage(c *gin.Context) ([]byte, string, string, error) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, MaxImageBytes+(1<<20))
	file, header, err := c.Request.FormFile("file")
	if err != nil {
		return nil, "", "", errors.New("Choose an image file (JPEG, PNG or WebP).")
	}
	defer file.Close()
	if header != nil && header.Size > MaxImageBytes {
		return nil, "", "", errors.New("Image is too large. Maximum size is 8 MB.")
	}
	data, err := io.ReadAll(io.LimitReader(file, MaxImageBytes+1))
	if err != nil {
		return nil, "", "", errors.New("Could not read the uploaded image.")
	}
	if len(data) == 0 {
		return nil, "", "", errors.New("The uploaded file is empty.")
	}
	if len(data) > MaxImageBytes {
		return nil, "", "", errors.New("Image is too large. Maximum size is 8 MB.")
	}
	ct := http.DetectContentType(data)
	ext := ""
	switch ct {
	case "image/jpeg":
		ext = "jpg"
	case "image/png":
		ext = "png"
	case "image/webp":
		ext = "webp"
	default:
		return nil, "", "", errors.New("Unsupported image type. Upload a JPEG, PNG or WebP.")
	}
	return data, ext, ct, nil
}

func (h *Handler) store(c *gin.Context, userUUID string, data []byte, ext, ct string) (*uploadedImage, error) {
	if h.sc == nil {
		return nil, errors.New("Image storage is not configured on this server yet.")
	}
	key := h.sc.UploadKey(userUUID, ext)
	if err := h.sc.Put(c.Request.Context(), key, ct, data); err != nil {
		h.log.Error("b2 upload failed", "err", err)
		return nil, errors.New("Could not store the image. Please try again.")
	}
	signed, err := h.sc.PresignGet(key, h.ttl)
	if err != nil {
		return nil, errors.New("Image stored, but could not create a preview link.")
	}
	return &uploadedImage{
		Key: key, URL: signed, ExpiresIn: int(h.ttl.Seconds()),
		ContentType: ct, Size: len(data),
	}, nil
}

func (h *Handler) fail(c *gin.Context, status int, msg string) {
	response.Error(c, status, msg)
}

// BillboardPhoto handles POST /me/billboards/photos (owner only).
func (h *Handler) BillboardPhoto(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	if claims.Role != "owner" {
		h.fail(c, http.StatusForbidden, "Only space owner accounts can upload billboard photos.")
		return
	}
	if !h.rl.Allow("photo:" + claims.UUID) {
		response.TooManyRequestsRetry(c, "Too many uploads. Please wait a moment.", 60)
		return
	}
	data, ext, ct, err := h.readImage(c)
	if err != nil {
		h.fail(c, http.StatusUnprocessableEntity, err.Error())
		return
	}
	out, err := h.store(c, claims.UUID, data, ext, ct)
	if err != nil {
		h.fail(c, http.StatusServiceUnavailable, err.Error())
		return
	}
	response.Created(c, "Photo uploaded.", out)
}

// Avatar handles POST /profile/me/avatar (any authenticated user).
func (h *Handler) Avatar(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	if !h.rl.Allow("avatar:" + claims.UUID) {
		response.TooManyRequestsRetry(c, "Too many uploads. Please wait a moment.", 60)
		return
	}
	data, ext, ct, err := h.readImage(c)
	if err != nil {
		h.fail(c, http.StatusUnprocessableEntity, err.Error())
		return
	}
	out, err := h.store(c, claims.UUID, data, ext, ct)
	if err != nil {
		h.fail(c, http.StatusServiceUnavailable, err.Error())
		return
	}
	response.Created(c, "Image uploaded.", out)
}
