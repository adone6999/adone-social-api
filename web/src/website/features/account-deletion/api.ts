import { api } from '../../config/site'

// The account-deletion flow talks straight to the Fielders / Center APIs:
// OTP sign-in → POST /me/delete. Tokens live only in component state for the
// duration of the flow; the one thing persisted is the device id the apps also
// send, which the backend uses to rate-limit OTP requests.

export type AppKey = 'fielders' | 'center'

// TEMP(email-otp): `verify` selects the identity method per app. BOTH apps are
// temporarily switched to email OTP (both backends expose /auth/email/*), so both
// deletion paths verify by email. This is not cosmetic: anyone who registered
// during the email window has NO phone on their users row, so phone verification
// here would lock them out of deleting the account they just created. Whichever
// app reverts first sets its own `verify` back to 'phone'; the two are independent.
// See apps/adone_fielders/EMAIL_VERIFICATION_TEMP.md and
// apps/adone-center/EMAIL_VERIFICATION_TEMP.md.
export const APPS: Record<
  AppKey,
  { base: string; label: string; role: string; other: string; otherLabel: string; verify: 'email' | 'phone' }
> = {
  fielders: { base: api.fielders, label: 'space owner', role: 'Owner', other: 'Advertiser', otherLabel: 'advertiser', verify: 'email' },
  center: { base: api.center, label: 'advertiser', role: 'Advertiser', other: 'Owner', otherLabel: 'space-owner', verify: 'email' },
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function deviceId() {
  const KEY = 'adone_device_id'
  let id: string | null = null
  try {
    id = localStorage.getItem(KEY)
  } catch {
    /* storage unavailable */
  }
  if (!id) {
    id = crypto?.randomUUID?.() ?? `web-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`
    try {
      localStorage.setItem(KEY, id)
    } catch {
      /* storage unavailable */
    }
  }
  return id
}

export async function call<T = unknown>(app: AppKey, method: string, path: string, opts: { body?: unknown; token?: string } = {}): Promise<T> {
  const base = APPS[app].base
  if (!base) throw new ApiError(0, 'This deletion page is not configured. Please contact support.')

  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-Device-Id': deviceId() }
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`

  let res: Response
  try {
    res = await fetch(base + path, { method, headers, body: opts.body ? JSON.stringify(opts.body) : undefined })
  } catch {
    throw new ApiError(-1, 'We couldn’t reach AdOne. Check your connection and try again.')
  }
  if (res.status === 204) return {} as T

  const text = await res.text()
  let json: { message?: string } & Record<string, unknown> = {}
  try {
    json = text ? JSON.parse(text) : {}
  } catch {
    /* not JSON */
  }
  if (!res.ok) {
    if (res.status === 429) {
      const after = res.headers.get('Retry-After')
      const mins = after ? Math.max(1, Math.ceil(parseInt(after, 10) / 60)) : null
      throw new ApiError(429, json.message || `Too many requests. Please try again ${mins ? `in about ${mins} minute(s).` : 'later.'}`)
    }
    throw new ApiError(res.status, json.message || 'Something went wrong. Please try again.')
  }
  return json as T
}

export type VerifyResponse = {
  data?: {
    is_new_user?: boolean
    access_token?: string
    refresh_token?: string
    user?: { full_name?: string; roles?: string[] }
  }
}
