package billboard

import (
	"context"
	"errors"
	"fmt"
	"math"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/adone/adone-social-api/internal/auth"
	"github.com/adone/adone-social-api/internal/catalog"
	"github.com/adone/adone-social-api/internal/media"
	"github.com/adone/adone-social-api/pkg/response"
)

var ErrNotFound = errors.New("billboard: not found")

type AppError struct {
	Status  int
	Message string
	Fields  map[string]string
}

func (e *AppError) Error() string { return e.Message }

type Service struct {
	pool   *pgxpool.Pool
	signer *media.Signer
}

func NewService(pool *pgxpool.Pool, signer *media.Signer) *Service {
	return &Service{pool: pool, signer: signer}
}

func (s *Service) sign(key string) string {
	if s.signer == nil {
		return ""
	}
	return s.signer.Sign(key)
}

const billboardCols = `b.id, b.uuid::text, b.owner_id, b.title, b.category, b.description, b.address,
	b.city, b.state, b.pincode, b.latitude, b.longitude, b.width_ft, b.height_ft,
	b.illuminated, b.availability, to_char(b.available_from, 'YYYY-MM-DD'), b.price_type,
	b.price_min, b.price_max, b.price_unit, b.currency, b.photo_urls, b.photo_keys, b.is_active,
	b.created_at, b.updated_at`

const ownerCols = `u.uuid::text, p.display_name, p.company_name, p.city, p.state, p.avatar_url, COALESCE(p.avatar_key, '')`

func scanBillboard(row pgx.Row, withOwner bool) (*Billboard, error) {
	var b Billboard
	dest := []any{&b.ID, &b.UUID, &b.OwnerID, &b.Title, &b.Category, &b.Description, &b.Address,
		&b.City, &b.State, &b.Pincode, &b.Latitude, &b.Longitude, &b.WidthFt, &b.HeightFt,
		&b.Illuminated, &b.Availability, &b.AvailableFrom, &b.PriceType,
		&b.PriceMin, &b.PriceMax, &b.PriceUnit, &b.Currency, &b.PhotoURLs, &b.PhotoKeys, &b.IsActive,
		&b.CreatedAt, &b.UpdatedAt}
	var owner OwnerSummary
	if withOwner {
		dest = append(dest, &owner.UUID, &owner.DisplayName, &owner.CompanyName, &owner.City, &owner.State, &owner.AvatarURL, &owner.AvatarKey)
	}
	err := row.Scan(dest...)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if withOwner {
		b.Owner = &owner
	}
	return &b, nil
}

func isHTTPURL(raw string) bool {
	if raw == "" {
		return false
	}
	u, err := url.Parse(raw)
	return err == nil && (u.Scheme == "http" || u.Scheme == "https") && u.Host != ""
}

var pincodePattern = regexp.MustCompile(`^[0-9A-Za-z -]{0,12}$`)

// build validates an upsert request into a Billboard (without identity).
// ownerUUID is the owner the listing belongs to; uploaded keys must live under
// that owner's upload prefix.
func (s *Service) build(req UpsertRequest, ownerUUID string) (*Billboard, map[string]string) {
	fields := map[string]string{}
	b := &Billboard{
		Title:        strings.TrimSpace(req.Title),
		Category:     strings.ToLower(strings.TrimSpace(req.Category)),
		Description:  strings.TrimSpace(req.Description),
		Address:      strings.TrimSpace(req.Address),
		City:         strings.TrimSpace(req.City),
		State:        strings.TrimSpace(req.State),
		Pincode:      strings.TrimSpace(req.Pincode),
		Latitude:     req.Latitude,
		Longitude:    req.Longitude,
		WidthFt:      req.WidthFt,
		HeightFt:     req.HeightFt,
		Illuminated:  req.Illuminated,
		Availability: strings.ToLower(strings.TrimSpace(req.Availability)),
		PriceType:    strings.ToLower(strings.TrimSpace(req.PriceType)),
		PriceMin:     req.PriceMin,
		PriceMax:     req.PriceMax,
		PriceUnit:    strings.TrimSpace(req.PriceUnit),
		Currency:     "INR",
		IsActive:     true,
	}
	if req.IsActive != nil {
		b.IsActive = *req.IsActive
	}

	if l := utf8.RuneCountInString(b.Title); l < 3 || l > 180 {
		fields["title"] = "Enter a title (3–180 characters)."
	}
	if !catalog.HasOption(catalog.BillboardCategories, b.Category) {
		fields["category"] = "Choose a billboard category."
	}
	if utf8.RuneCountInString(b.Description) > 4000 {
		fields["description"] = "Description is too long (max 4000 characters)."
	}
	if utf8.RuneCountInString(b.Address) > 300 {
		fields["address"] = "Address is too long."
	}
	if l := utf8.RuneCountInString(b.City); l < 1 || l > 100 {
		fields["city"] = "City is required."
	}
	if l := utf8.RuneCountInString(b.State); l < 1 || l > 100 {
		fields["state"] = "State is required."
	}
	if !pincodePattern.MatchString(b.Pincode) {
		fields["pincode"] = "Enter a valid pincode."
	}
	if (b.Latitude == nil) != (b.Longitude == nil) {
		fields["latitude"] = "Provide both latitude and longitude, or neither."
	} else if b.Latitude != nil {
		if math.IsNaN(*b.Latitude) || math.IsInf(*b.Latitude, 0) || *b.Latitude < -90 || *b.Latitude > 90 {
			fields["latitude"] = "Latitude must be between -90 and 90."
		}
		if math.IsNaN(*b.Longitude) || math.IsInf(*b.Longitude, 0) || *b.Longitude < -180 || *b.Longitude > 180 {
			fields["longitude"] = "Longitude must be between -180 and 180."
		}
	}
	if b.WidthFt != nil && (*b.WidthFt <= 0 || *b.WidthFt > 10000 || math.IsNaN(*b.WidthFt)) {
		fields["width_ft"] = "Width must be a positive number."
	}
	if b.HeightFt != nil && (*b.HeightFt <= 0 || *b.HeightFt > 10000 || math.IsNaN(*b.HeightFt)) {
		fields["height_ft"] = "Height must be a positive number."
	}
	if b.Availability == "" {
		b.Availability = "available"
	}
	if !catalog.HasOption(catalog.Availability, b.Availability) {
		fields["availability"] = "Choose an availability status."
	}
	if av := strings.TrimSpace(req.AvailableFrom); av != "" {
		if _, err := time.Parse("2006-01-02", av); err != nil {
			fields["available_from"] = "Use a valid date (YYYY-MM-DD)."
		} else {
			b.AvailableFrom = &av
		}
	}

	if b.PriceType == "" {
		b.PriceType = "none"
	}
	switch b.PriceType {
	case "none":
		b.PriceMin, b.PriceMax = nil, nil
	case "fixed":
		if b.PriceMin == nil || *b.PriceMin < 0 {
			fields["price_min"] = "Enter a fixed price of 0 or more."
		}
		b.PriceMax = nil
	case "range":
		if b.PriceMin == nil || *b.PriceMin < 0 {
			fields["price_min"] = "Enter the minimum price."
		}
		if b.PriceMax == nil || *b.PriceMax < 0 {
			fields["price_max"] = "Enter the maximum price."
		}
		if b.PriceMin != nil && b.PriceMax != nil && *b.PriceMin > *b.PriceMax {
			fields["price_max"] = "Maximum price must be at least the minimum."
		}
	default:
		fields["price_type"] = "Choose how the price is shown."
	}
	if b.PriceUnit == "" {
		b.PriceUnit = "per month"
	}
	if l := utf8.RuneCountInString(b.PriceUnit); l > 40 {
		fields["price_unit"] = "Price unit is too long."
	}

	photos := make([]string, 0, len(req.PhotoURLs))
	for i, p := range req.PhotoURLs {
		p = strings.TrimSpace(p)
		if p == "" {
			continue
		}
		if !isHTTPURL(p) || len(p) > 600 {
			fields[fmt.Sprintf("photo_urls.%d", i)] = "Photo URLs must start with http:// or https://."
			continue
		}
		photos = append(photos, p)
	}
	seenKeys := map[string]bool{}
	keys := make([]string, 0, len(req.PhotoKeys))
	for i, k := range req.PhotoKeys {
		k = strings.TrimSpace(k)
		if k == "" {
			continue
		}
		if seenKeys[k] {
			continue
		}
		if len(k) > 600 || !s.signer.IsUploadKey(ownerUUID, k) {
			fields[fmt.Sprintf("photo_keys.%d", i)] = "This uploaded photo cannot be attached. Upload it again."
			continue
		}
		seenKeys[k] = true
		keys = append(keys, k)
	}
	if len(photos)+len(keys) > 8 {
		if len(keys) > 0 {
			fields["photo_keys"] = "Add up to 8 photos."
		} else {
			fields["photo_urls"] = "Add up to 8 photos."
		}
	}
	b.PhotoURLs = photos
	b.PhotoKeys = keys
	return b, fields
}

const billboardReturning = `id, uuid::text, owner_id, title, category, description, address, city, state, pincode,
	latitude, longitude, width_ft, height_ft, illuminated, availability, to_char(available_from, 'YYYY-MM-DD'),
	price_type, price_min, price_max, price_unit, currency, photo_urls, photo_keys, is_active, created_at, updated_at`

func (s *Service) Create(ctx context.Context, claims *auth.Claims, req UpsertRequest) (*DTO, error) {
	if claims.Role != "owner" {
		return nil, &AppError{Status: http.StatusForbidden, Message: "Only space owner accounts can create billboard listings."}
	}
	b, fields := s.build(req, claims.UUID)
	if len(fields) > 0 {
		return nil, &AppError{Status: http.StatusUnprocessableEntity, Message: "Please fix the highlighted fields.", Fields: fields}
	}
	row := s.pool.QueryRow(ctx, `INSERT INTO social_billboards
		(owner_id, title, category, description, address, city, state, pincode, latitude, longitude,
		 width_ft, height_ft, illuminated, availability, available_from, price_type, price_min, price_max,
		 price_unit, currency, photo_urls, photo_keys, is_active)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
		RETURNING `+billboardReturning,
		claims.UserID, b.Title, b.Category, b.Description, b.Address, b.City, b.State, b.Pincode,
		b.Latitude, b.Longitude, b.WidthFt, b.HeightFt, b.Illuminated, b.Availability, b.AvailableFrom,
		b.PriceType, b.PriceMin, b.PriceMax, b.PriceUnit, b.Currency, b.PhotoURLs, b.PhotoKeys, b.IsActive)
	created, err := scanBillboard(row, false)
	if err != nil {
		return nil, err
	}
	dto := created.ToDTO(false, s.sign)
	return &dto, nil
}

func (s *Service) Update(ctx context.Context, claims *auth.Claims, uuid string, req UpsertRequest) (*DTO, error) {
	if claims.Role != "owner" {
		return nil, &AppError{Status: http.StatusForbidden, Message: "Only space owner accounts can edit billboard listings."}
	}
	return s.update(ctx, uuid, claims.UserID, req)
}

// UpdateAsAdmin edits any listing regardless of owner. Photo keys are still
// validated against the listing owner's upload prefix.
func (s *Service) UpdateAsAdmin(ctx context.Context, uuid string, req UpsertRequest) (*DTO, error) {
	return s.update(ctx, uuid, 0, req)
}

func (s *Service) update(ctx context.Context, uuid string, ownerID int64, req UpsertRequest) (*DTO, error) {
	var ownerUUID string
	var existingKeys []string
	var existingActive bool
	err := s.pool.QueryRow(ctx, `SELECT u.uuid::text, b.photo_keys, b.is_active
		FROM social_billboards b JOIN social_users u ON u.id=b.owner_id
		WHERE b.uuid=$1 AND ($2::bigint=0 OR b.owner_id=$2)`, uuid, ownerID).
		Scan(&ownerUUID, &existingKeys, &existingActive)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, &AppError{Status: http.StatusNotFound, Message: "Billboard listing not found."}
	}
	if err != nil {
		return nil, err
	}
	b, fields := s.build(req, ownerUUID)
	if req.IsActive == nil {
		// Editing a hidden listing must not silently republish it.
		b.IsActive = existingActive
	}
	if len(fields) > 0 {
		return nil, &AppError{Status: http.StatusUnprocessableEntity, Message: "Please fix the highlighted fields.", Fields: fields}
	}
	row := s.pool.QueryRow(ctx, `UPDATE social_billboards b SET
		title=$3, category=$4, description=$5, address=$6, city=$7, state=$8, pincode=$9,
		latitude=$10, longitude=$11, width_ft=$12, height_ft=$13, illuminated=$14,
		availability=$15, available_from=$16, price_type=$17, price_min=$18, price_max=$19,
		price_unit=$20, currency=$21, photo_urls=$22, photo_keys=$23, is_active=$24, updated_at=now()
		WHERE b.uuid=$1 AND ($2::bigint=0 OR b.owner_id=$2)
		RETURNING `+billboardReturning,
		uuid, ownerID, b.Title, b.Category, b.Description, b.Address, b.City, b.State, b.Pincode,
		b.Latitude, b.Longitude, b.WidthFt, b.HeightFt, b.Illuminated, b.Availability, b.AvailableFrom,
		b.PriceType, b.PriceMin, b.PriceMax, b.PriceUnit, b.Currency, b.PhotoURLs, b.PhotoKeys, b.IsActive)
	updated, err := scanBillboard(row, false)
	if errors.Is(err, ErrNotFound) {
		return nil, &AppError{Status: http.StatusNotFound, Message: "Billboard listing not found."}
	}
	if err != nil {
		return nil, err
	}
	// Clean up objects that were detached in this edit.
	keep := make(map[string]bool, len(updated.PhotoKeys))
	for _, k := range updated.PhotoKeys {
		keep[k] = true
	}
	var removed []string
	for _, k := range existingKeys {
		if k != "" && !keep[k] {
			removed = append(removed, k)
		}
	}
	if len(removed) > 0 {
		s.signer.DeleteMany(ctx, removed)
	}
	dto := updated.ToDTO(false, s.sign)
	return &dto, nil
}

func (s *Service) Delete(ctx context.Context, claims *auth.Claims, uuid string) error {
	if claims.Role != "owner" {
		return &AppError{Status: http.StatusForbidden, Message: "Only space owner accounts can delete billboard listings."}
	}
	return s.delete(ctx, uuid, claims.UserID)
}

func (s *Service) DeleteAsAdmin(ctx context.Context, uuid string) error {
	return s.delete(ctx, uuid, 0)
}

func (s *Service) delete(ctx context.Context, uuid string, ownerID int64) error {
	var keys []string
	err := s.pool.QueryRow(ctx, `DELETE FROM social_billboards
		WHERE uuid=$1 AND ($2::bigint=0 OR owner_id=$2) RETURNING photo_keys`, uuid, ownerID).Scan(&keys)
	if errors.Is(err, pgx.ErrNoRows) {
		return &AppError{Status: http.StatusNotFound, Message: "Billboard listing not found."}
	}
	if err != nil {
		return err
	}
	s.signer.DeleteMany(ctx, keys)
	return nil
}

func (s *Service) ListMine(ctx context.Context, claims *auth.Claims) ([]DTO, error) {
	if claims.Role != "owner" {
		return nil, &AppError{Status: http.StatusForbidden, Message: "Only space owner accounts have billboard listings."}
	}
	rows, err := s.pool.Query(ctx, `SELECT `+billboardCols+` FROM social_billboards b
		WHERE b.owner_id=$1 ORDER BY b.created_at DESC`, claims.UserID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []DTO{}
	for rows.Next() {
		b, err := scanBillboard(rows, false)
		if err != nil {
			return nil, err
		}
		out = append(out, b.ToDTO(false, s.sign))
	}
	return out, rows.Err()
}

func (s *Service) GetMine(ctx context.Context, claims *auth.Claims, uuid string) (*DTO, error) {
	row := s.pool.QueryRow(ctx, `SELECT `+billboardCols+` FROM social_billboards b
		WHERE b.uuid=$1 AND b.owner_id=$2`, uuid, claims.UserID)
	b, err := scanBillboard(row, false)
	if errors.Is(err, ErrNotFound) {
		return nil, &AppError{Status: http.StatusNotFound, Message: "Billboard listing not found."}
	}
	if err != nil {
		return nil, err
	}
	dto := b.ToDTO(false, s.sign)
	return &dto, nil
}

func escapeLike(s string) string {
	s = strings.ReplaceAll(s, `\`, `\\`)
	s = strings.ReplaceAll(s, `%`, `\%`)
	s = strings.ReplaceAll(s, `_`, `\_`)
	return s
}

// ListPublic searches active listings with filters. Values are bound as
// parameters; sort order is chosen from a fixed whitelist.
func (s *Service) ListPublic(ctx context.Context, f ListFilter) (*Page, error) {
	if f.Page < 1 {
		f.Page = 1
	}
	if f.PerPage < 1 || f.PerPage > 50 {
		f.PerPage = 24
	}
	where := []string{"b.is_active = TRUE", "u.status = 'active'"}
	args := []any{}
	add := func(cond string, val any) {
		args = append(args, val)
		where = append(where, fmt.Sprintf(cond, len(args)))
	}
	if q := strings.TrimSpace(f.Q); q != "" {
		add(`(b.title ILIKE $%d ESCAPE '\' OR b.description ILIKE $%d ESCAPE '\' OR b.city ILIKE $%d ESCAPE '\' OR b.address ILIKE $%d ESCAPE '\')`, "%"+escapeLike(q)+"%")
	}
	if f.Category != "" {
		add(`b.category = $%d`, f.Category)
	}
	if f.City != "" {
		add(`LOWER(b.city) = LOWER($%d)`, strings.TrimSpace(f.City))
	}
	if f.State != "" {
		add(`LOWER(b.state) = LOWER($%d)`, strings.TrimSpace(f.State))
	}
	if f.Availability != "" {
		add(`b.availability = $%d`, f.Availability)
	}
	if f.PriceType != "" {
		add(`b.price_type = $%d`, f.PriceType)
	}
	if f.MinPrice != nil && *f.MinPrice > 0 {
		add(`b.price_type <> 'none' AND COALESCE(b.price_max, b.price_min) >= $%d`, *f.MinPrice)
	}
	if f.MaxPrice != nil && *f.MaxPrice > 0 {
		add(`b.price_type <> 'none' AND COALESCE(b.price_min, b.price_max) <= $%d`, *f.MaxPrice)
	}
	order := "b.created_at DESC"
	switch f.Sort {
	case "price_asc":
		order = "b.price_min ASC NULLS LAST, b.created_at DESC"
	case "price_desc":
		order = "b.price_max DESC NULLS LAST, b.created_at DESC"
	case "oldest":
		order = "b.created_at ASC"
	}
	whereSQL := strings.Join(where, " AND ")

	var total int
	if err := s.pool.QueryRow(ctx, `SELECT count(*) FROM social_billboards b
		JOIN social_users u ON u.id = b.owner_id WHERE `+whereSQL, args...).Scan(&total); err != nil {
		return nil, err
	}
	args = append(args, f.PerPage, (f.Page-1)*f.PerPage)
	limitPos := len(args) - 1
	offsetPos := len(args)
	rows, err := s.pool.Query(ctx, `SELECT `+billboardCols+`, `+ownerCols+`
		FROM social_billboards b
		JOIN social_users u ON u.id = b.owner_id
		LEFT JOIN social_profiles p ON p.user_id = u.id
		WHERE `+whereSQL+`
		ORDER BY `+order+`
		LIMIT $`+fmt.Sprint(limitPos)+` OFFSET $`+fmt.Sprint(offsetPos), args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []DTO{}
	for rows.Next() {
		b, err := scanBillboard(rows, true)
		if err != nil {
			return nil, err
		}
		items = append(items, b.ToDTO(true, s.sign))
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	totalPages := int(math.Ceil(float64(total) / float64(f.PerPage)))
	return &Page{Items: items, Page: f.Page, PerPage: f.PerPage, Total: total, TotalPages: totalPages}, nil
}

func (s *Service) GetPublic(ctx context.Context, uuid string) (*DTO, error) {
	row := s.pool.QueryRow(ctx, `SELECT `+billboardCols+`, `+ownerCols+`
		FROM social_billboards b
		JOIN social_users u ON u.id = b.owner_id
		LEFT JOIN social_profiles p ON p.user_id = u.id
		WHERE b.uuid=$1 AND b.is_active=TRUE AND u.status='active'`, uuid)
	b, err := scanBillboard(row, true)
	if errors.Is(err, ErrNotFound) {
		return nil, &AppError{Status: http.StatusNotFound, Message: "Billboard listing not found."}
	}
	if err != nil {
		return nil, err
	}
	dto := b.ToDTO(true, s.sign)
	return &dto, nil
}

// ListByOwner returns active billboards for the public owner profile.
func (s *Service) ListByOwner(ctx context.Context, ownerUUID string) ([]DTO, error) {
	rows, err := s.pool.Query(ctx, `SELECT `+billboardCols+` FROM social_billboards b
		JOIN social_users u ON u.id=b.owner_id
		WHERE u.uuid=$1 AND b.is_active=TRUE AND u.status='active'
		ORDER BY b.created_at DESC LIMIT 50`, ownerUUID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []DTO{}
	for rows.Next() {
		b, err := scanBillboard(rows, false)
		if err != nil {
			return nil, err
		}
		out = append(out, b.ToDTO(false, s.sign))
	}
	return out, rows.Err()
}

type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler { return &Handler{svc: svc} }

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
	response.InternalError(c, "Something went wrong. Please try again.")
}

func (h *Handler) Create(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	var req UpsertRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	dto, err := h.svc.Create(c.Request.Context(), claims, req)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.Created(c, "Billboard listing created.", dto)
}

func (h *Handler) Update(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	var req UpsertRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Invalid request body.")
		return
	}
	dto, err := h.svc.Update(c.Request.Context(), claims, c.Param("uuid"), req)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "Billboard listing updated.", dto)
}

func (h *Handler) Delete(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	if err := h.svc.Delete(c.Request.Context(), claims, c.Param("uuid")); err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "Billboard listing deleted.", nil)
}

func (h *Handler) ListMine(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	items, err := h.svc.ListMine(c.Request.Context(), claims)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "ok", items)
}

func (h *Handler) GetMine(c *gin.Context) {
	claims, ok := auth.Current(c)
	if !ok {
		response.Unauthorized(c, "authentication required")
		return
	}
	dto, err := h.svc.GetMine(c.Request.Context(), claims, c.Param("uuid"))
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "ok", dto)
}

func parseOptionalInt64(v string) *int64 {
	v = strings.TrimSpace(v)
	if v == "" {
		return nil
	}
	var n int64
	if _, err := fmt.Sscan(v, &n); err != nil || n < 0 {
		return nil
	}
	return &n
}

func parsePage(v string) int {
	v = strings.TrimSpace(v)
	n := 0
	_, _ = fmt.Sscan(v, &n)
	return n
}

func (h *Handler) ListPublic(c *gin.Context) {
	f := ListFilter{
		Q:            c.Query("q"),
		Category:     strings.ToLower(strings.TrimSpace(c.Query("category"))),
		City:         c.Query("city"),
		State:        c.Query("state"),
		Availability: strings.ToLower(strings.TrimSpace(c.Query("availability"))),
		PriceType:    strings.ToLower(strings.TrimSpace(c.Query("price_type"))),
		MinPrice:     parseOptionalInt64(c.Query("min_price")),
		MaxPrice:     parseOptionalInt64(c.Query("max_price")),
		Page:         parsePage(c.DefaultQuery("page", "1")),
		PerPage:      parsePage(c.DefaultQuery("per_page", "24")),
		Sort:         c.Query("sort"),
	}
	if f.Category != "" && !catalog.HasOption(catalog.BillboardCategories, f.Category) {
		response.OKWithMeta(c, "ok", []DTO{}, response.Meta{Page: 1, PerPage: f.PerPage, Total: 0})
		return
	}
	page, err := h.svc.ListPublic(c.Request.Context(), f)
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OKWithMeta(c, "ok", page.Items, response.Meta{Page: page.Page, PerPage: page.PerPage, Total: page.Total, TotalPages: page.TotalPages})
}

func (h *Handler) GetPublic(c *gin.Context) {
	dto, err := h.svc.GetPublic(c.Request.Context(), c.Param("uuid"))
	if err != nil {
		h.fail(c, err)
		return
	}
	response.OK(c, "ok", dto)
}

// ListAll returns every billboard regardless of active state for the admin
// dashboard. It reuses the same scanner as public reads so DTO shape stays
// identical.
func (s *Service) ListAll(ctx context.Context, q string, active *bool, page, perPage int) (*Page, error) {
	if page < 1 {
		page = 1
	}
	if perPage < 1 || perPage > 100 {
		perPage = 50
	}
	where := []string{"1=1"}
	args := []any{}
	if q = strings.TrimSpace(q); q != "" {
		args = append(args, "%"+escapeLike(q)+"%")
		n := len(args)
		where = append(where, fmt.Sprintf(`(b.title ILIKE $%d ESCAPE '\' OR b.city ILIKE $%d ESCAPE '\' OR b.state ILIKE $%d ESCAPE '\' OR u.full_name ILIKE $%d ESCAPE '\' OR u.username ILIKE $%d ESCAPE '\' OR u.email ILIKE $%d ESCAPE '\')`, n, n, n, n, n, n))
	}
	if active != nil {
		args = append(args, *active)
		where = append(where, fmt.Sprintf("b.is_active = $%d", len(args)))
	}
	whereSQL := strings.Join(where, " AND ")

	var total int
	if err := s.pool.QueryRow(ctx, `SELECT count(*) FROM social_billboards b
		JOIN social_users u ON u.id=b.owner_id WHERE `+whereSQL, args...).Scan(&total); err != nil {
		return nil, err
	}
	args = append(args, perPage, (page-1)*perPage)
	limitPos := len(args) - 1
	offsetPos := len(args)
	rows, err := s.pool.Query(ctx, `SELECT `+billboardCols+`, `+ownerCols+`
		FROM social_billboards b
		JOIN social_users u ON u.id=b.owner_id
		LEFT JOIN social_profiles p ON p.user_id=u.id
		WHERE `+whereSQL+`
		ORDER BY b.created_at DESC
		LIMIT $`+fmt.Sprint(limitPos)+` OFFSET $`+fmt.Sprint(offsetPos), args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []DTO{}
	for rows.Next() {
		b, err := scanBillboard(rows, true)
		if err != nil {
			return nil, err
		}
		items = append(items, b.ToDTO(true, s.sign))
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	totalPages := int(math.Ceil(float64(total) / float64(perPage)))
	return &Page{Items: items, Page: page, PerPage: perPage, Total: total, TotalPages: totalPages}, nil
}

// ListAllByOwner returns every billboard (active or hidden) for one owner.
func (s *Service) ListAllByOwner(ctx context.Context, ownerID int64) ([]DTO, error) {
	rows, err := s.pool.Query(ctx, `SELECT `+billboardCols+` FROM social_billboards b
		WHERE b.owner_id=$1 ORDER BY b.created_at DESC`, ownerID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []DTO{}
	for rows.Next() {
		b, err := scanBillboard(rows, false)
		if err != nil {
			return nil, err
		}
		out = append(out, b.ToDTO(false, s.sign))
	}
	return out, rows.Err()
}
