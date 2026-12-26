// Package response writes the AdOne JSON envelope shared by all backends:
//
//	{ "success": true,  "message": "...", "data": {}, "meta": {} }
//	{ "success": false, "message": "...", "errors": { "field": "msg" } }
package response

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type Envelope struct {
	Success bool              `json:"success"`
	Message string            `json:"message,omitempty"`
	Data    any               `json:"data,omitempty"`
	Errors  map[string]string `json:"errors,omitempty"`
	Meta    any               `json:"meta,omitempty"`
}

type Meta struct {
	Page       int `json:"page,omitempty"`
	PerPage    int `json:"per_page,omitempty"`
	Total      int `json:"total,omitempty"`
	TotalPages int `json:"total_pages,omitempty"`
}

func OK(c *gin.Context, msg string, data any) {
	c.JSON(http.StatusOK, Envelope{Success: true, Message: msg, Data: data})
}

func OKWithMeta(c *gin.Context, msg string, d, m any) {
	c.JSON(http.StatusOK, Envelope{Success: true, Message: msg, Data: d, Meta: m})
}

func Created(c *gin.Context, msg string, data any) {
	c.JSON(http.StatusCreated, Envelope{Success: true, Message: msg, Data: data})
}

func Error(c *gin.Context, status int, msg string) {
	c.AbortWithStatusJSON(status, Envelope{Success: false, Message: msg})
}

func ValidationError(c *gin.Context, msg string, fe map[string]string) {
	c.AbortWithStatusJSON(http.StatusUnprocessableEntity, Envelope{Success: false, Message: msg, Errors: fe})
}

func BadRequest(c *gin.Context, msg string) { Error(c, http.StatusBadRequest, msg) }

func Unauthorized(c *gin.Context, msg string) {
	if msg == "" {
		msg = "authentication required"
	}
	Error(c, http.StatusUnauthorized, msg)
}

func Forbidden(c *gin.Context, msg string) {
	if msg == "" {
		msg = "forbidden"
	}
	Error(c, http.StatusForbidden, msg)
}

func NotFound(c *gin.Context, msg string) {
	if msg == "" {
		msg = "not found"
	}
	Error(c, http.StatusNotFound, msg)
}

func Conflict(c *gin.Context, msg string) { Error(c, http.StatusConflict, msg) }
func TooManyRequests(c *gin.Context, msg string) {
	if msg == "" {
		msg = "too many requests"
	}
	Error(c, http.StatusTooManyRequests, msg)
}

// TooManyRequestsRetry adds Retry-After (seconds) so clients know when a slot
// is free again.
func TooManyRequestsRetry(c *gin.Context, msg string, retryAfterSeconds int) {
	if msg == "" {
		msg = "too many requests"
	}
	if retryAfterSeconds > 0 {
		c.Header("Retry-After", strconv.Itoa(retryAfterSeconds))
	}
	Error(c, http.StatusTooManyRequests, msg)
}

func InternalError(c *gin.Context, msg string) {
	if msg == "" {
		msg = "internal error"
	}
	Error(c, http.StatusInternalServerError, msg)
}
