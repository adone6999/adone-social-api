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
	IsActive      bool          `json:"is_active"`
	CreatedAt     time.Time     `json:"created_at"`
	UpdatedAt     time.Time     `json:"updated_at"`
	Owner         *OwnerSummary `json:"owner,omitempty"`
}

func (b *Billboard) ToDTO(withOwner bool) DTO {
	photos := b.PhotoURLs
	if photos == nil {
		photos = []string{}
	}
	d := DTO{
		UUID: b.UUID, Title: b.Title, Category: b.Category, Description: b.Description,
		Address: b.Address, City: b.City, State: b.State, Pincode: b.Pincode,
		Latitude: b.Latitude, Longitude: b.Longitude, WidthFt: b.WidthFt, HeightFt: b.HeightFt,
		Illuminated: b.Illuminated, Availability: b.Availability, AvailableFrom: b.AvailableFrom,
		PriceType: b.PriceType, PriceMin: b.PriceMin, PriceMax: b.PriceMax,
		PriceUnit: b.PriceUnit, Currency: b.Currency, PhotoURLs: photos,
		IsActive: b.IsActive, CreatedAt: b.CreatedAt, UpdatedAt: b.UpdatedAt,
	}
	if withOwner {
		d.Owner = b.Owner
	}
	return d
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
