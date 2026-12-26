export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined) return 'Not provided'
  if (n >= 10_000_000) return `${(n / 10_000_000).toFixed(n % 10_000_000 === 0 ? 0 : 1)} Cr`
  if (n >= 100_000) return `${(n / 100_000).toFixed(n % 100_000 === 0 ? 0 : 1)} L`
  return n.toLocaleString('en-IN')
}

export function compactNumber(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}K`
  return String(n)
}

export function formatINR(n: number | null | undefined): string {
  if (n === null || n === undefined) return 'Ask for price'
  return `₹${n.toLocaleString('en-IN')}`
}

export function priceLabel(b: {
  price_type: string
  price_min: number | null
  price_max: number | null
  price_unit?: string
}): string {
  const unit = b.price_unit ? ` ${b.price_unit}` : ''
  if (b.price_type === 'fixed' && b.price_min !== null) return `${formatINR(b.price_min)}${unit}`
  if (b.price_type === 'range' && b.price_min !== null && b.price_max !== null) {
    return `${formatINR(b.price_min)} – ${formatINR(b.price_max)}${unit}`
  }
  return 'Ask for price'
}

export function rateLabel(min: number | null | undefined, max: number | null | undefined): string {
  if (min && max) return `₹${min.toLocaleString('en-IN')} – ₹${max.toLocaleString('en-IN')}`
  if (min) return `From ₹${min.toLocaleString('en-IN')}`
  if (max) return `Up to ₹${max.toLocaleString('en-IN')}`
  return 'Rate not listed'
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return 'Never'
  const ms = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(ms)) return ''
  const mins = Math.floor(ms / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 30) return `${days}d ago`
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const ROLE_LABELS: Record<string, string> = {
  advertiser: 'Advertiser',
  owner: 'Space owner',
  influencer: 'Influencer / creator',
  admin: 'Admin',
}

export const PLATFORM_LABELS: Record<string, string> = {
  instagram: 'Instagram',
  youtube: 'YouTube',
}

export const AVAILABILITY_LABELS: Record<string, string> = {
  available: 'Available',
  booked: 'Booked',
  coming_soon: 'Coming soon',
}
