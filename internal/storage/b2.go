// Package storage is a minimal Backblaze B2 (S3-compatible) client.
//
// It implements only what this service needs — signed PUT, DELETE and
// short-lived presigned GET — with AWS Signature Version 4 built on the
// standard library. The bucket is private: objects are never public URLs, and
// every response resolves object keys into fresh signed URLs.
package storage

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"sort"
	"strings"
	"time"
)

type Config struct {
	KeyID     string
	AppKey    string
	Bucket    string
	Endpoint  string
	Region    string
	KeyPrefix string
}

type Client struct {
	keyID     string
	appKey    string
	bucket    string
	endpoint  string
	host      string
	scheme    string
	region    string
	keyRoot   string
	http      *http.Client
	timeout   time.Duration
	now       func() time.Time
}

func New(cfg Config) (*Client, error) {
	if cfg.KeyID == "" || cfg.AppKey == "" || cfg.Bucket == "" || cfg.Endpoint == "" || cfg.Region == "" {
		return nil, errors.New("storage: incomplete B2 configuration")
	}
	u, err := url.Parse(cfg.Endpoint)
	if err != nil || u.Host == "" || (u.Scheme != "https" && u.Scheme != "http") {
		return nil, errors.New("storage: B2_ENDPOINT must be an http(s) URL")
	}
	prefix := strings.Trim(cfg.KeyPrefix, "/")
	// Every object this service creates lives under its own `social/`
	// subfolder. Keeping B2_KEY_PREFIX in front allows sharing a bucket.
	root := "social"
	if prefix != "" {
		root = prefix + "/social"
	}
	return &Client{
		keyID: cfg.KeyID, appKey: cfg.AppKey, bucket: cfg.Bucket,
		endpoint: strings.TrimRight(cfg.Endpoint, "/"), host: u.Host, scheme: u.Scheme,
		region: cfg.Region, keyRoot: root, http: &http.Client{Timeout: 45 * time.Second},
		timeout: 45 * time.Second, now: time.Now,
	}, nil
}

// Key builds an object key under the configured prefix + social/ folder.
func (c *Client) Key(parts ...string) string {
	clean := make([]string, 0, len(parts)+1)
	clean = append(clean, c.keyRoot)
	for _, p := range parts {
		if p = strings.Trim(p, "/"); p != "" {
			clean = append(clean, p)
		}
	}
	return strings.Join(clean, "/")
}

// Bucket returns the configured bucket name (useful in logs/preflight).
func (c *Client) Bucket() string { return c.bucket }

// UploadKey builds a fresh object key owned by a user for a pre-save upload.
func (c *Client) UploadKey(userUUID, ext string) string {
	return c.Key("uploads", userUUID, randomID()+"."+ext)
}

// IsUploadKey reports whether key is an object this user uploaded. It blocks
// attaching someone else's key (or a path traversal) to a listing/profile.
func (c *Client) IsUploadKey(userUUID, key string) bool {
	if userUUID == "" || key == "" || strings.Contains(key, "..") || strings.Contains(key, "\\") {
		return false
	}
	prefix := c.Key("uploads", userUUID) + "/"
	if !strings.HasPrefix(key, prefix) {
		return false
	}
	rest := strings.TrimPrefix(key, prefix)
	return rest != "" && !strings.Contains(rest, "/")
}

func randomID() string {
	var b [16]byte
	if _, err := rand.Read(b[:]); err != nil {
		return fmt.Sprintf("%d", time.Now().UnixNano())
	}
	return hex.EncodeToString(b[:])
}

// Preflight verifies the credentials can reach the configured bucket. A key
// scoped to a different bucket still signs reads fine and fails only on write,
// so this runs at boot to make that visible immediately.
func (c *Client) Preflight(ctx context.Context) error {
	req, err := c.signedRequest(ctx, http.MethodHead, "/"+c.bucket, "", nil, nil)
	if err != nil {
		return err
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
		return fmt.Errorf("storage: preflight bucket %q: status %d: %s", c.bucket, resp.StatusCode, strings.TrimSpace(string(body)))
	}
	return nil
}

func (c *Client) Put(ctx context.Context, key, contentType string, data []byte) error {
	if key == "" {
		return errors.New("storage: empty key")
	}
	if contentType == "" {
		contentType = "application/octet-stream"
	}
	headers := map[string]string{"content-type": contentType}
	req, err := c.signedRequest(ctx, http.MethodPut, c.objectPath(key), "", data, headers)
	if err != nil {
		return err
	}
	req.ContentLength = int64(len(data))
	resp, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("storage: put: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
		return fmt.Errorf("storage: put %s: status %d: %s", key, resp.StatusCode, strings.TrimSpace(string(body)))
	}
	return nil
}

// Delete removes an object. A missing object is treated as success so cleanup
// is idempotent.
func (c *Client) Delete(ctx context.Context, key string) error {
	if key == "" {
		return nil
	}
	req, err := c.signedRequest(ctx, http.MethodDelete, c.objectPath(key), "", nil, nil)
	if err != nil {
		return err
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("storage: delete: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return nil
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
		return fmt.Errorf("storage: delete %s: status %d: %s", key, resp.StatusCode, strings.TrimSpace(string(body)))
	}
	return nil
}

// DeleteMany deletes keys best-effort; it returns the first error for logging.
func (c *Client) DeleteMany(ctx context.Context, keys []string) error {
	var first error
	for _, k := range keys {
		if k == "" {
			continue
		}
		if err := c.Delete(ctx, k); err != nil && first == nil {
			first = err
		}
	}
	return first
}

// PresignGet returns a short-lived signed GET URL for a private object.
func (c *Client) PresignGet(key string, ttl time.Duration) (string, error) {
	if key == "" {
		return "", errors.New("storage: empty key")
	}
	if ttl <= 0 {
		ttl = 15 * time.Minute
	}
	now := c.now().UTC()
	amzDate := now.Format("20060102T150405Z")
	date := now.Format("20060102")
	scope := date + "/" + c.region + "/s3/aws4_request"
	path := c.objectPath(key)

	params := map[string]string{
		"X-Amz-Algorithm":     "AWS4-HMAC-SHA256",
		"X-Amz-Credential":    c.keyID + "/" + scope,
		"X-Amz-Date":          amzDate,
		"X-Amz-Expires":       fmt.Sprintf("%d", int(ttl.Seconds())),
		"X-Amz-SignedHeaders": "host",
	}
	canonicalQuery := canonicalQuery(params)
	canonicalHeaders := "host:" + c.host + "\n"
	canonicalRequest := strings.Join([]string{
		http.MethodGet, path, canonicalQuery, canonicalHeaders, "host", "UNSIGNED-PAYLOAD",
	}, "\n")
	sig := c.signature(date, scope, amzDate, canonicalRequest)
	return c.scheme + "://" + c.host + path + "?" + canonicalQuery + "&X-Amz-Signature=" + sig, nil
}

func (c *Client) objectPath(key string) string {
	return "/" + awsEncodeSegment(c.bucket) + "/" + awsEncodePath(strings.TrimPrefix(key, "/"))
}

func (c *Client) signedRequest(ctx context.Context, method, rawPath, query string, body []byte, headers map[string]string) (*http.Request, error) {
	var reader io.Reader
	payloadHash := sha256Hex(nil)
	if len(body) > 0 {
		reader = bytes.NewReader(body)
		payloadHash = sha256Hex(body)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.scheme+"://"+c.host+rawPath+query, reader)
	if err != nil {
		return nil, err
	}
	now := c.now().UTC()
	amzDate := now.Format("20060102T150405Z")
	date := now.Format("20060102")
	scope := date + "/" + c.region + "/s3/aws4_request"

	hdr := map[string]string{
		"host":                 c.host,
		"x-amz-content-sha256": payloadHash,
		"x-amz-date":           amzDate,
	}
	for k, v := range headers {
		hdr[strings.ToLower(k)] = v
	}
	names := make([]string, 0, len(hdr))
	for k := range hdr {
		names = append(names, k)
	}
	sort.Strings(names)
	var canonHeaders strings.Builder
	for _, k := range names {
		canonHeaders.WriteString(k)
		canonHeaders.WriteByte(':')
		canonHeaders.WriteString(strings.TrimSpace(hdr[k]))
		canonHeaders.WriteByte('\n')
	}
	signedHeaders := strings.Join(names, ";")
	canonicalRequest := strings.Join([]string{
		method, rawPath, query, canonHeaders.String(), signedHeaders, payloadHash,
	}, "\n")
	sig := c.signature(date, scope, amzDate, canonicalRequest)

	req.Header.Set("X-Amz-Date", amzDate)
	req.Header.Set("X-Amz-Content-Sha256", payloadHash)
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	req.Header.Set("Authorization", "AWS4-HMAC-SHA256 Credential="+c.keyID+"/"+scope+
		", SignedHeaders="+signedHeaders+", Signature="+sig)
	return req, nil
}

func (c *Client) signature(date, scope, amzDate, canonicalRequest string) string {
	stringToSign := "AWS4-HMAC-SHA256\n" + amzDate + "\n" + scope + "\n" + sha256Hex([]byte(canonicalRequest))
	kDate := hmacSHA256([]byte("AWS4"+c.appKey), date)
	kRegion := hmacSHA256(kDate, c.region)
	kService := hmacSHA256(kRegion, "s3")
	kSigning := hmacSHA256(kService, "aws4_request")
	return hex.EncodeToString(hmacSHA256(kSigning, stringToSign))
}

func hmacSHA256(key []byte, data string) []byte {
	h := hmac.New(sha256.New, key)
	h.Write([]byte(data))
	return h.Sum(nil)
}

func sha256Hex(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

func canonicalQuery(params map[string]string) string {
	keys := make([]string, 0, len(params))
	for k := range params {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	parts := make([]string, 0, len(keys))
	for _, k := range keys {
		parts = append(parts, awsEncodeSegment(k)+"="+awsEncodeSegment(params[k]))
	}
	return strings.Join(parts, "&")
}

func awsEncodePath(p string) string {
	segs := strings.Split(p, "/")
	for i, s := range segs {
		segs[i] = awsEncodeSegment(s)
	}
	return strings.Join(segs, "/")
}

// awsEncodeSegment implements AWS's RFC 3986 URI encoding (spaces as %20, and
// only unreserved characters left as-is).
func awsEncodeSegment(s string) string {
	var b strings.Builder
	for i := 0; i < len(s); i++ {
		ch := s[i]
		if (ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') ||
			ch == '-' || ch == '_' || ch == '.' || ch == '~' {
			b.WriteByte(ch)
		} else {
			fmt.Fprintf(&b, "%%%02X", ch)
		}
	}
	return b.String()
}
