import type {
  AdminOverview, AdminSocialAccount, AdminUser, AuthResponse, Billboard, BillboardInput, Catalog,
  InfluencerCard, MeResponse, Paged, Profile, PublicProfile, SocialAccount, SocialStatus, User,
} from './types'

const STORAGE_KEY = 'adone_social_auth'

// Same-origin by default (backend serves the SPA or Vite proxies /api). For
// GitHub Pages hosting set VITE_API_BASE_URL=https://social-api.adoneads.in
// at build time; the backend must allow that origin via CORS_ALLOWED_ORIGINS.
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')

function apiUrl(path: string): string {
  return `${API_BASE}${path}`
}

export interface StoredAuth {
  access_token: string
  refresh_token: string
  user: User
}

export class ApiError extends Error {
  status: number
  fields: Record<string, string>
  code?: string
  constructor(message: string, status: number, fields: Record<string, string> = {}, code?: string) {
    super(message)
    this.status = status
    this.fields = fields
    this.code = code
  }
}

export function getStoredAuth(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredAuth
    if (!parsed?.access_token || !parsed?.user) return null
    return parsed
  } catch {
    return null
  }
}

export function setStoredAuth(auth: StoredAuth | null) {
  if (auth) localStorage.setItem(STORAGE_KEY, JSON.stringify(auth))
  else localStorage.removeItem(STORAGE_KEY)
  window.dispatchEvent(new CustomEvent(auth ? 'adone:auth' : 'adone:logout'))
}

interface Envelope<T> {
  success: boolean
  message?: string
  data?: T
  errors?: Record<string, string>
  meta?: { page?: number; per_page?: number; total?: number; total_pages?: number }
  error_code?: string
}

let refreshPromise: Promise<StoredAuth | null> | null = null

async function refreshAuth(): Promise<StoredAuth | null> {
  if (refreshPromise) return refreshPromise
  const current = getStoredAuth()
  if (!current?.refresh_token) return null
  refreshPromise = (async () => {
    try {
      const res = await fetch(apiUrl('/api/v1/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: current.refresh_token }),
      })
      const body = (await res.json()) as Envelope<AuthResponse>
      if (!res.ok || !body.success || !body.data) return null
      const next: StoredAuth = {
        access_token: body.data.access_token,
        refresh_token: body.data.refresh_token,
        user: body.data.user,
      }
      setStoredAuth(next)
      return next
    } catch {
      return null
    } finally {
      window.setTimeout(() => { refreshPromise = null }, 0)
    }
  })()
  const out = await refreshPromise
  if (!out) setStoredAuth(null)
  return out
}

interface RequestOptions {
  method?: string
  body?: unknown
  auth?: boolean
  retry?: boolean
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<{ data: T; meta?: Envelope<T>['meta'] }> {
  const { method = 'GET', body, auth = false, retry = true } = opts
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth) {
    const stored = getStoredAuth()
    if (stored?.access_token) headers.Authorization = `Bearer ${stored.access_token}`
  }
  const res = await fetch(apiUrl(path), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  let envelope: Envelope<T> | null = null
  try {
    envelope = (await res.json()) as Envelope<T>
  } catch {
    envelope = null
  }
  if (res.status === 401 && auth && retry) {
    const refreshed = await refreshAuth()
    if (refreshed) return request<T>(path, { ...opts, retry: false })
  }
  if (!res.ok || !envelope?.success) {
    throw new ApiError(
      envelope?.message || `Request failed (${res.status})`,
      res.status,
      envelope?.errors || {},
      envelope?.error_code,
    )
  }
  return { data: envelope.data as T, meta: envelope.meta }
}

function qs(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v))
  }
  const s = sp.toString()
  return s ? `?${s}` : ''
}

export const api = {
  // Public
  catalog: () => request<Catalog>('/api/v1/catalog').then((r) => r.data),
  stats: () => request<{ billboards: number; influencers: number }>('/api/v1/stats').then((r) => r.data),
  billboards: (params: Record<string, string | number | undefined | null>) =>
    request<Billboard[]>(`/api/v1/billboards${qs(params)}`).then((r) => ({ items: r.data, meta: r.meta || {} }) as Paged<Billboard>),
  billboard: (uuid: string) => request<Billboard>(`/api/v1/billboards/${uuid}`).then((r) => r.data),
  influencers: (params: Record<string, string | number | undefined | null>) =>
    request<InfluencerCard[]>(`/api/v1/influencers${qs(params)}`).then((r) => ({ items: r.data, meta: r.meta || {} }) as Paged<InfluencerCard>),
  publicProfile: (uuid: string) => request<PublicProfile>(`/api/v1/profiles/${uuid}`).then((r) => r.data),

  // Auth
  signupRequestOTP: (body: {
    email: string; full_name: string; phone: string; role: string; password?: string; city?: string; state?: string
  }) => request<{ message: string; expires_in: number; dev_code?: string }>('/api/v1/auth/signup/request-otp', { method: 'POST', body }).then((r) => r.data),
  signupVerify: (email: string, code: string) =>
    request<AuthResponse>('/api/v1/auth/signup/verify', { method: 'POST', body: { email, code } }).then((r) => r.data),
  signupPassword: (body: {
    username: string; password: string; full_name: string; phone?: string;
    role: 'owner' | 'influencer'; email?: string; city?: string; state?: string
  }) => request<AuthResponse>('/api/v1/auth/signup/password', { method: 'POST', body }).then((r) => r.data),
  loginRequestOTP: (email: string) =>
    request<{ message: string; expires_in: number; dev_code?: string }>('/api/v1/auth/login/request-otp', { method: 'POST', body: { email } }).then((r) => r.data),
  loginVerify: (email: string, code: string) =>
    request<AuthResponse>('/api/v1/auth/login/verify', { method: 'POST', body: { email, code } }).then((r) => r.data),
  loginPassword: (identifier: string, password: string) =>
    request<AuthResponse>('/api/v1/auth/login/password', { method: 'POST', body: { identifier, password } }).then((r) => r.data),
  refresh: (refresh_token: string) =>
    request<AuthResponse>('/api/v1/auth/refresh', { method: 'POST', body: { refresh_token } }).then((r) => r.data),
  logout: (refresh_token: string) =>
    request<void>('/api/v1/auth/logout', { method: 'POST', body: { refresh_token } }).catch(() => undefined),
  changePassword: (current_password: string, new_password: string) =>
    request<AuthResponse>('/api/v1/auth/change-password', { method: 'PATCH', auth: true, body: { current_password, new_password } }).then((r) => r.data),
  me: () => request<MeResponse>('/api/v1/profile/me', { auth: true }).then((r) => r.data),
  updateProfile: (body: Partial<Profile> & { full_name?: string; phone?: string }) =>
    request<MeResponse>('/api/v1/profile/me', { method: 'PATCH', auth: true, body }).then((r) => r.data),

  // Owner billboards
  myBillboards: () => request<Billboard[]>('/api/v1/me/billboards', { auth: true }).then((r) => r.data),
  createBillboard: (body: BillboardInput) =>
    request<Billboard>('/api/v1/me/billboards', { method: 'POST', auth: true, body }).then((r) => r.data),
  updateBillboard: (uuid: string, body: BillboardInput) =>
    request<Billboard>(`/api/v1/me/billboards/${uuid}`, { method: 'PUT', auth: true, body }).then((r) => r.data),
  deleteBillboard: (uuid: string) =>
    request<void>(`/api/v1/me/billboards/${uuid}`, { method: 'DELETE', auth: true }),

  // Social
  socialStatus: () => request<SocialStatus>('/api/v1/social/status', { auth: true }).then((r) => r.data),
  socialConnectURL: (platform: string, redirect_after = '/dashboard') =>
    request<{ url: string }>(`/api/v1/social/connect/${platform}${qs({ redirect_after })}`, { auth: true }).then((r) => r.data.url),
  socialSync: (platform: string) =>
    request<SocialAccount>(`/api/v1/social/${platform}/sync`, { method: 'POST', auth: true }).then((r) => r.data),
  socialDisconnect: (platform: string) =>
    request<void>(`/api/v1/social/${platform}`, { method: 'DELETE', auth: true }),

  // Admin dashboard (admin role only)
  adminOverview: () => request<AdminOverview>('/api/v1/admin/overview', { auth: true }).then((r) => r.data),
  adminUsers: (params: Record<string, string | number | undefined | null>) =>
    request<AdminUser[]>(`/api/v1/admin/users${qs(params)}`, { auth: true }).then((r) => ({ items: r.data, meta: r.meta || {} }) as Paged<AdminUser>),
  adminUser: (uuid: string) => request<AdminUser>(`/api/v1/admin/users/${uuid}`, { auth: true }).then((r) => r.data),
  adminBillboards: (params: Record<string, string | number | undefined | null>) =>
    request<Billboard[]>(`/api/v1/admin/billboards${qs(params)}`, { auth: true }).then((r) => ({ items: r.data, meta: r.meta || {} }) as Paged<Billboard>),
  adminSocialAccounts: () => request<AdminSocialAccount[]>('/api/v1/admin/social-accounts', { auth: true }).then((r) => r.data),
}
