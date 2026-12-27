export type Role = 'advertiser' | 'owner' | 'influencer' | 'admin'

export interface User {
  uuid: string
  username: string
  email: string
  phone: string
  role: Role
  full_name: string
  status: string
  has_password: boolean
  email_verified: boolean
  created_at: string
}

export interface Profile {
  display_name: string
  company_name: string
  bio: string
  city: string
  state: string
  country: string
  website: string
  avatar_url: string
  avatar_key?: string
  content_categories: string[]
  languages: string[]
  collaboration_types: string[]
  rate_min: number | null
  rate_max: number | null
  industry: string
  is_listed: boolean
  updated_at: string
}

export interface MeResponse {
  user: User
  profile: Profile
}

export interface AuthResponse {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
  user: User
}

export interface Option {
  value: string
  label: string
}

export interface Catalog {
  roles: Option[]
  billboard_categories: Option[]
  influencer_categories: Option[]
  collaboration_types: Option[]
  languages: Option[]
  availability: Option[]
  price_types: Option[]
  states: string[]
}

export interface OwnerSummary {
  uuid: string
  display_name: string
  company_name: string
  city: string
  state: string
  avatar_url: string
}

export interface Billboard {
  uuid: string
  title: string
  category: string
  description: string
  address: string
  city: string
  state: string
  pincode: string
  latitude: number | null
  longitude: number | null
  width_ft: number | null
  height_ft: number | null
  illuminated: boolean
  availability: string
  available_from: string | null
  price_type: string
  price_min: number | null
  price_max: number | null
  price_unit: string
  currency: string
  photo_urls: string[]
  photo_keys?: string[]
  legacy_photo_urls?: string[]
  is_active: boolean
  created_at: string
  updated_at: string
  owner?: OwnerSummary
}

export interface BillboardInput {
  title: string
  category: string
  description: string
  address: string
  city: string
  state: string
  pincode: string
  latitude: number | null
  longitude: number | null
  width_ft: number | null
  height_ft: number | null
  illuminated: boolean
  availability: string
  available_from: string
  price_type: string
  price_min: number | null
  price_max: number | null
  price_unit: string
  photo_urls: string[]
  photo_keys?: string[]
  is_active: boolean
}

export interface SocialPublic {
  platform: 'instagram' | 'youtube'
  username: string
  display_name: string
  profile_image_url: string
  status: string
  followers: number | null
  media_count: number | null
  profile: Record<string, unknown>
  analytics: Record<string, unknown>
  media: Array<Record<string, unknown>>
  connected_at: string
  last_synced_at: string | null
}

export interface InfluencerCard {
  uuid: string
  display_name: string
  full_name: string
  bio: string
  city: string
  state: string
  avatar_url: string
  content_categories: string[]
  languages: string[]
  collaboration_types: string[]
  rate_min: number | null
  rate_max: number | null
  socials: SocialPublic[]
  instagram_followers: number | null
  youtube_subscribers: number | null
  created_at: string
}

export interface PublicProfile {
  uuid: string
  role: Role
  full_name: string
  display_name: string
  company_name: string
  bio: string
  city: string
  state: string
  country: string
  website: string
  avatar_url: string
  content_categories: string[]
  languages: string[]
  collaboration_types: string[]
  rate_min: number | null
  rate_max: number | null
  industry: string
  is_listed: boolean
  created_at: string
  socials: SocialPublic[]
  instagram_followers: number | null
  youtube_subscribers: number | null
  billboards: Billboard[]
}

export interface SocialAccount {
  platform: 'instagram' | 'youtube'
  username: string
  display_name: string
  profile_image_url: string
  status: string
  scopes: string[]
  followers: number | null
  media_count: number | null
  profile: Record<string, unknown>
  analytics: Record<string, unknown>
  media: Array<Record<string, unknown>>
  connected_at: string
  last_synced_at: string | null
  last_error?: string
}

export interface SocialStatus {
  instagram_configured: boolean
  youtube_configured: boolean
  accounts: SocialAccount[]
  consent_version: string
  consents: Record<string, boolean>
}

export interface UploadResponse {
  key: string
  url: string
  expires_in: number
  content_type: string
  size: number
}

export interface GeoAddress {
  road: string
  neighbourhood: string
  suburb: string
  city: string
  town: string
  village: string
  county: string
  state: string
  postcode: string
  country: string
}

export interface GeoResult {
  place_id: number
  display_name: string
  lat: number
  lon: number
  address: GeoAddress
  city: string
  state: string
  postcode: string
}

export interface PageMeta {
  page?: number
  per_page?: number
  total?: number
  total_pages?: number
}

export interface Paged<T> {
  items: T[]
  meta: PageMeta
}

// ---------------------------------------------------------------------------
// Admin dashboard (read-only). OAuth tokens/ciphertext are never included.
// ---------------------------------------------------------------------------
export interface AdminOverview {
  users_total: number
  users_by_role: Record<string, number>
  users_active: number
  users_suspended: number
  profiles_total: number
  billboards_total: number
  billboards_active: number
  social_accounts_total: number
  social_accounts_connected: number
  metric_snapshots_total: number
}

export interface AdminProfile {
  display_name: string
  company_name: string
  bio: string
  city: string
  state: string
  country: string
  website: string
  avatar_url: string
  avatar_key?: string
  content_categories: string[]
  languages: string[]
  collaboration_types: string[]
  rate_min: number | null
  rate_max: number | null
  industry: string
  is_listed: boolean
  created_at: string
  updated_at: string
}

export interface AdminUserUpdate {
  full_name?: string
  username?: string
  email?: string
  phone?: string
  role?: Role
  status?: string
  password?: string
}

export interface AdminProfileUpdate {
  display_name?: string
  company_name?: string
  bio?: string
  city?: string
  state?: string
  country?: string
  website?: string
  avatar_url?: string
  avatar_key?: string
  content_categories?: string[]
  languages?: string[]
  collaboration_types?: string[]
  rate_min?: number
  rate_max?: number
  industry?: string
  is_listed?: boolean
}

export interface AdminSnapshot {
  id: number
  captured_at: string
  provenance: string
  followers: number | null
  subscribers: number | null
  media_count: number | null
  metrics: Record<string, unknown>
  error: string
}

export interface AdminSocialAccount {
  user_uuid?: string
  user_full_name?: string
  user_username?: string
  user_email?: string
  user_role?: string
  uuid: string
  platform: 'instagram' | 'youtube'
  platform_user_id: string
  username: string
  display_name: string
  profile_image_url: string
  scopes: string[]
  status: string
  followers: number | null
  media_count: number | null
  profile: Record<string, unknown>
  analytics: Record<string, unknown>
  media: Array<Record<string, unknown>>
  connected_at: string
  last_synced_at: string | null
  last_error: string
  has_access_token: boolean
  access_token_expires_at: string | null
  updated_at: string
  snapshots?: AdminSnapshot[]
}

export interface AdminUser {
  uuid: string
  username: string
  email: string
  phone: string
  role: Role
  full_name: string
  status: string
  has_password: boolean
  email_verified: boolean
  created_at: string
  updated_at: string
  profile: AdminProfile | null
  billboard_count: number
  billboards?: Billboard[]
  social_accounts: AdminSocialAccount[]
}
