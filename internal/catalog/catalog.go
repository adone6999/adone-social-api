// Package catalog holds the controlled vocabularies used to collect and filter
// billboards and influencer profiles. Values are stable codes; labels are
// presentation and may change without rewriting stored rows.
package catalog

type Option struct {
	Value string `json:"value"`
	Label string `json:"label"`
}

var Roles = []Option{
	{Value: "advertiser", Label: "Advertiser"},
	{Value: "owner", Label: "Space owner"},
	{Value: "influencer", Label: "Influencer / creator"},
}

var BillboardCategories = []Option{
	{Value: "hoarding", Label: "Hoarding"},
	{Value: "billboard", Label: "Static billboard"},
	{Value: "unipole", Label: "Unipole"},
	{Value: "wall_wrap", Label: "Wall wrap"},
	{Value: "gantry", Label: "Gantry / overhead"},
	{Value: "bus_shelter", Label: "Bus shelter"},
	{Value: "bridge_panel", Label: "Bridge panel"},
	{Value: "other", Label: "Other static OOH"},
}

var InfluencerCategories = []Option{
	{Value: "fashion", Label: "Fashion & style"},
	{Value: "beauty", Label: "Beauty & skincare"},
	{Value: "food", Label: "Food & restaurant"},
	{Value: "travel", Label: "Travel"},
	{Value: "tech", Label: "Tech & gadgets"},
	{Value: "fitness", Label: "Fitness & health"},
	{Value: "lifestyle", Label: "Lifestyle"},
	{Value: "gaming", Label: "Gaming"},
	{Value: "education", Label: "Education"},
	{Value: "finance", Label: "Finance & business"},
	{Value: "entertainment", Label: "Entertainment & comedy"},
	{Value: "auto", Label: "Automotive"},
	{Value: "real_estate", Label: "Real estate"},
	{Value: "family", Label: "Family & parenting"},
	{Value: "sports", Label: "Sports"},
	{Value: "music", Label: "Music & dance"},
}

var CollaborationTypes = []Option{
	{Value: "sponsored_post", Label: "Sponsored post"},
	{Value: "video_review", Label: "Video review"},
	{Value: "reel", Label: "Reel / short"},
	{Value: "story", Label: "Story"},
	{Value: "brand_ambassador", Label: "Brand ambassador"},
	{Value: "event_cover", Label: "Event coverage"},
	{Value: "ugc", Label: "UGC content"},
}

var Languages = []Option{
	{Value: "english", Label: "English"},
	{Value: "tamil", Label: "Tamil"},
	{Value: "hindi", Label: "Hindi"},
	{Value: "telugu", Label: "Telugu"},
	{Value: "kannada", Label: "Kannada"},
	{Value: "malayalam", Label: "Malayalam"},
	{Value: "marathi", Label: "Marathi"},
	{Value: "bengali", Label: "Bengali"},
	{Value: "gujarati", Label: "Gujarati"},
	{Value: "punjabi", Label: "Punjabi"},
	{Value: "odia", Label: "Odia"},
	{Value: "urdu", Label: "Urdu"},
}

var Availability = []Option{
	{Value: "available", Label: "Available"},
	{Value: "booked", Label: "Booked"},
	{Value: "coming_soon", Label: "Coming soon"},
}

var PriceTypes = []Option{
	{Value: "none", Label: "Ask for price"},
	{Value: "fixed", Label: "Fixed price"},
	{Value: "range", Label: "Price range"},
}

// IndianStates is a convenience list for pickers; API validation only requires
// a non-empty state so a union territory or an unusual spelling is not rejected.
var IndianStates = []string{
	"Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa",
	"Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
	"Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland",
	"Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
	"Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands",
	"Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
	"Ladakh", "Lakshadweep", "Puducherry",
}

func HasOption(list []Option, v string) bool {
	for _, o := range list {
		if o.Value == v {
			return true
		}
	}
	return false
}

// FilterOptions keeps only values present in list, preserving input order and
// dropping duplicates. Returns an empty (never nil) slice so JSON is `[]`.
func FilterOptions(list []Option, values []string) []string {
	seen := map[string]bool{}
	out := make([]string, 0, len(values))
	for _, v := range values {
		if HasOption(list, v) && !seen[v] {
			seen[v] = true
			out = append(out, v)
		}
	}
	return out
}
