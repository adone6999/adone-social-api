package billboard

import "time"

type Billboard struct {
	ID            int64
	UUID          string
	OwnerID       int64
	Title         string
	Category      string
	Description   string
	Address       string
	City          string
	State         string
	Pincode       string
	Latitude      *float64
	Longitude     *float64
	WidthFt       *float64
	HeightFt      *float64
	Illuminated   bool
	Availability  string
	AvailableFrom *string
	PriceType     string
	PriceMin      *int64
	PriceMax      *int64
	PriceUnit     string
	Currency      string
	PhotoURLs     []string
	PhotoKeys     []string
	IsActive      bool
	CreatedAt     time.Time
	UpdatedAt     time.Time
	Owner         *OwnerSummary
}

type OwnerSummary struct {
	UUID        string `json:"uuid"`
	DisplayName string `json:"display_name"`
	CompanyName string `json:"company_name"`
	City        string `json:"city"`
	State       string `json:"state"`
	AvatarURL   string `json:"avatar_url"`
	AvatarKey   string `json:"-"`
}

type DTO struct {
	UUID          string        `json:"uuid"`
	Title         string        `json:"title"`
	Category      string        `json:"category"`
	Description   string        `json:"description"`
	Address       string        `json:"address"`
	City          string        `json:"city"`
	State         string        `json:"state"`
	Pincode       string        `json:"pincode"`
	Latitude      *float64      `json:"latitude"`
	Longitude     *float64      `json:"longitude"`
	WidthFt       *float64      `json:"width_ft"`
	HeightFt      *float64      `json:"height_ft"`
	Illuminated   bool          `json:"illuminated"`
	Availability  string        `json:"availability"`
	AvailableFrom *string       `json:"available_from"`
	PriceType     string        `json:"price_type"`
	PriceMin      *int64        `json:"price_min"`
	PriceMax      *int64        `json:"price_max"`
	PriceUnit     string        `json:"price_unit"`
	Currency      string        `json:"currency"`
	PhotoURLs     []string      `json:"photo_urls"`
	PhotoKeys     []string      `json:"photo_keys,omitempty"`
	// LegacyPhotoURLs are the external URLs stored in photo_urls, kept separate
	// from signed URLs so edit forms can round-trip them without re-uploading.
	LegacyPhotoURLs []string `json:"legacy_photo_urls"`
	IsActive        bool     `json:"is_active"`
	CreatedAt     time.Time     `json:"created_at"`
	UpdatedAt     time.Time     `json:"updated_at"`
	Owner         *OwnerSummary `json:"owner,omitempty"`
}

// ToDTO builds the response shape. Legacy external photo_urls stay as-is and
// uploaded photo_keys are resolved into fresh signed URLs so every response
// carries a usable photo_urls list.
func (b *Billboard) ToDTO(withOwner bool, sign func(string) string) DTO {
	photos := make([]string, 0, len(b.PhotoURLs)+len(b.PhotoKeys))
	for _, u := range b.PhotoURLs {
		if u = trimSpace(u); u != "" {
			photos = append(photos, u)
		}
	}
	for _, k := range b.PhotoKeys {
		if k == "" {
			continue
		}
		if sign != nil {
			if u := sign(k); u != "" {
				photos = append(photos, u)
			}
		}
	}
	keys := append([]string{}, b.PhotoKeys...)
	if keys == nil {
		keys = []string{}
	}
	legacy := make([]string, 0, len(b.PhotoURLs))
	for _, u := range b.PhotoURLs {
		if u = trimSpace(u); u != "" {
			legacy = append(legacy, u)
		}
	}
	d := DTO{
		UUID: b.UUID, Title: b.Title, Category: b.Category, Description: b.Description,
		Address: b.Address, City: b.City, State: b.State, Pincode: b.Pincode,
		Latitude: b.Latitude, Longitude: b.Longitude, WidthFt: b.WidthFt, HeightFt: b.HeightFt,
		Illuminated: b.Illuminated, Availability: b.Availability, AvailableFrom: b.AvailableFrom,
		PriceType: b.PriceType, PriceMin: b.PriceMin, PriceMax: b.PriceMax,
		PriceUnit: b.PriceUnit, Currency: b.Currency, PhotoURLs: photos,
		PhotoKeys: keys, LegacyPhotoURLs: legacy,
		IsActive: b.IsActive, CreatedAt: b.CreatedAt, UpdatedAt: b.UpdatedAt,
	}
	if withOwner && b.Owner != nil {
		owner := *b.Owner
		if sign != nil && owner.AvatarKey != "" {
			if u := sign(owner.AvatarKey); u != "" {
				owner.AvatarURL = u
			}
		}
		d.Owner = &owner
	}
	return d
}

func trimSpace(s string) string {
	start, end := 0, len(s)
	for start < end && (s[start] == ' ' || s[start] == '\t' || s[start] == '\n' || s[start] == '\r') {
		start++
	}
	for end > start && (s[end-1] == ' ' || s[end-1] == '\t' || s[end-1] == '\n' || s[end-1] == '\r') {
		end--
	}
	return s[start:end]
}

// UpsertRequest is the full representation sent by the listing form.
type UpsertRequest struct {
	Title         string   `json:"title"`
	Category      string   `json:"category"`
	Description   string   `json:"description"`
	Address       string   `json:"address"`
	City          string   `json:"city"`
	State         string   `json:"state"`
	Pincode       string   `json:"pincode"`
	Latitude      *float64 `json:"latitude"`
	Longitude     *float64 `json:"longitude"`
	WidthFt       *float64 `json:"width_ft"`
	HeightFt      *float64 `json:"height_ft"`
	Illuminated   bool     `json:"illuminated"`
	Availability  string   `json:"availability"`
	AvailableFrom string   `json:"available_from"`
	PriceType     string   `json:"price_type"`
	PriceMin      *int64   `json:"price_min"`
	PriceMax      *int64   `json:"price_max"`
	PriceUnit     string   `json:"price_unit"`
	PhotoURLs     []string `json:"photo_urls"`
	PhotoKeys     []string `json:"photo_keys"`
	IsActive      *bool    `json:"is_active"`
}

type ListFilter struct {
	Q            string
	Category     string
	City         string
	State        string
	Availability string
	PriceType    string
	MinPrice     *int64
	MaxPrice     *int64
	Page         int
	PerPage      int
	Sort         string
}

type Page struct {
	Items      []DTO `json:"items"`
	Page       int   `json:"page"`
	PerPage    int   `json:"per_page"`
	Total      int   `json:"total"`
	TotalPages int   `json:"total_pages"`
}
