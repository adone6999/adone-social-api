package profile

import (
	"time"

	"github.com/adone/adone-social-api/internal/auth"
)

type Profile struct {
	UserID             int64
	DisplayName        string
	CompanyName        string
	Bio                string
	City               string
	State              string
	Country            string
	Website            string
	AvatarURL          string
	AvatarKey          string
	ContentCategories  []string
	Languages          []string
	CollaborationTypes []string
	RateMin            *int64
	RateMax            *int64
	Industry           string
	IsListed           bool
	UpdatedAt          time.Time
}

type DTO struct {
	DisplayName        string    `json:"display_name"`
	CompanyName        string    `json:"company_name"`
	Bio                string    `json:"bio"`
	City               string    `json:"city"`
	State              string    `json:"state"`
	Country            string    `json:"country"`
	Website            string    `json:"website"`
	AvatarURL          string    `json:"avatar_url"`
	AvatarKey          string    `json:"avatar_key,omitempty"`
	ContentCategories  []string  `json:"content_categories"`
	Languages          []string  `json:"languages"`
	CollaborationTypes []string  `json:"collaboration_types"`
	RateMin            *int64    `json:"rate_min"`
	RateMax            *int64    `json:"rate_max"`
	Industry           string    `json:"industry"`
	IsListed           bool      `json:"is_listed"`
	UpdatedAt          time.Time `json:"updated_at"`
}

func (p *Profile) ToDTO(sign func(string) string) DTO {
	cats := p.ContentCategories
	if cats == nil {
		cats = []string{}
	}
	langs := p.Languages
	if langs == nil {
		langs = []string{}
	}
	collabs := p.CollaborationTypes
	if collabs == nil {
		collabs = []string{}
	}
	avatar := p.AvatarURL
	if p.AvatarKey != "" && sign != nil {
		if signed := sign(p.AvatarKey); signed != "" {
			avatar = signed
		}
	}
	return DTO{
		DisplayName:        p.DisplayName,
		CompanyName:        p.CompanyName,
		Bio:                p.Bio,
		City:               p.City,
		State:              p.State,
		Country:            p.Country,
		Website:            p.Website,
		AvatarURL:          avatar,
		AvatarKey:          p.AvatarKey,
		ContentCategories:  cats,
		Languages:          langs,
		CollaborationTypes: collabs,
		RateMin:            p.RateMin,
		RateMax:            p.RateMax,
		Industry:           p.Industry,
		IsListed:           p.IsListed,
		UpdatedAt:          p.UpdatedAt,
	}
}

type MeResponse struct {
	User    auth.UserDTO `json:"user"`
	Profile DTO          `json:"profile"`
}

// UpdateRequest uses pointers so an omitted field is unchanged and `false` or
// "" is a real edit. RateMin/RateMax: send 0 to clear the value.
type UpdateRequest struct {
	FullName           *string   `json:"full_name"`
	Phone              *string   `json:"phone"`
	DisplayName        *string   `json:"display_name"`
	CompanyName        *string   `json:"company_name"`
	Bio                *string   `json:"bio"`
	City               *string   `json:"city"`
	State              *string   `json:"state"`
	Country            *string   `json:"country"`
	Website            *string   `json:"website"`
	AvatarURL          *string   `json:"avatar_url"`
	AvatarKey          *string   `json:"avatar_key"`
	ContentCategories  *[]string `json:"content_categories"`
	Languages          *[]string `json:"languages"`
	CollaborationTypes *[]string `json:"collaboration_types"`
	RateMin            *int64    `json:"rate_min"`
	RateMax            *int64    `json:"rate_max"`
	Industry           *string   `json:"industry"`
	IsListed           *bool     `json:"is_listed"`
}
