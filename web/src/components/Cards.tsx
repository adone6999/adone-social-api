import { Link } from 'react-router-dom'
import { BadgeCheck, Check, MapPin, Plus, Ruler } from 'lucide-react'
import type { Billboard, InfluencerCard } from '../lib/types'
import { AVAILABILITY_LABELS, compactNumber, formatNumber, priceLabel, rateLabel } from '../lib/format'
import { useCatalog } from '../context/CatalogContext'
import { useCompare } from '../context/CompareContext'
import { useAuth } from '../context/AuthContext'
import { Avatar, Badge, cx } from './ui'

function CompareButton({ kind, uuid, label }: { kind: 'billboard' | 'influencer'; uuid: string; label: string }) {
  const { user } = useAuth()
  const { has, toggle } = useCompare()
  const active = has(kind, uuid)
  if (!user || user.role !== 'advertiser') return null
  return (
    <button
      type="button"
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle({ kind, uuid, label }) }}
      className={cx(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition',
        active ? 'border-forest-600 bg-forest-700 text-white' : 'border-line bg-white/95 text-body hover:border-forest-300 hover:text-forest-800',
      )}
      aria-pressed={active}
      title={active ? 'Remove from compare' : 'Add to compare'}
    >
      {active ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Plus className="h-3.5 w-3.5" aria-hidden />}
      {active ? 'Comparing' : 'Compare'}
    </button>
  )
}

export function BillboardCard({ billboard }: { billboard: Billboard }) {
  const { catalog, optionLabel } = useCatalog()
  const b = billboard
  const cover = b.photo_urls[0]
  const availabilityTone = b.availability === 'available' ? 'green' : b.availability === 'booked' ? 'amber' : 'neutral'
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className="relative aspect-[16/10] overflow-hidden bg-forest-900">
        {cover ? (
          <img src={cover} alt={b.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        ) : (
          <div className="bg-grid-dark flex h-full w-full items-center justify-center bg-forest-900">
            <span className="text-xs font-medium uppercase tracking-widest text-forest-200">AdOne billboard</span>
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge tone="lime">{optionLabel(catalog.billboard_categories, b.category)}</Badge>
          <Badge tone={availabilityTone}>{AVAILABILITY_LABELS[b.availability] || b.availability}</Badge>
        </div>
        <div className="absolute bottom-3 right-3">
          <CompareButton kind="billboard" uuid={b.uuid} label={b.title} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <Link to={`/billboard/${b.uuid}`} className="text-base font-semibold leading-snug text-ink hover:text-forest-700">
          {b.title}
        </Link>
        <p className="mt-1 flex items-center gap-1 text-sm text-mute">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {b.city}{b.state ? `, ${b.state}` : ''}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-semibold text-forest-800">{priceLabel(b)}</span>
          {b.width_ft && b.height_ft && (
            <span className="inline-flex items-center gap-1 text-xs text-mute">
              <Ruler className="h-3.5 w-3.5" aria-hidden /> {b.width_ft} × {b.height_ft} ft
            </span>
          )}
          {b.illuminated && <Badge tone="neutral">Illuminated</Badge>}
        </div>
        <div className="mt-auto pt-4">
          <Link to={`/billboard/${b.uuid}`} className="inline-flex text-sm font-medium text-forest-700 hover:text-forest-900">
            View details →
          </Link>
        </div>
      </div>
    </article>
  )
}

export function InfluencerCard({ influencer }: { influencer: InfluencerCard }) {
  const { catalog, optionLabel } = useCatalog()
  const inf = influencer
  const ig = inf.instagram_followers
  const yt = inf.youtube_subscribers
  return (
    <article className="group flex h-full flex-col rounded-2xl border border-line bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className="flex items-start gap-3">
        <Avatar src={inf.avatar_url} name={inf.display_name} className="h-14 w-14" />
        <div className="min-w-0 flex-1">
          <Link to={`/profile/${inf.uuid}`} className="block truncate text-base font-semibold text-ink hover:text-forest-700">
            {inf.display_name}
          </Link>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-mute">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {inf.city || 'India'}{inf.state ? `, ${inf.state}` : ''}
          </p>
          {inf.full_name && inf.full_name !== inf.display_name && (
            <p className="truncate text-xs text-mute">{inf.full_name}</p>
          )}
        </div>
      </div>

      {inf.bio && <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-body">{inf.bio}</p>}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {inf.content_categories.slice(0, 3).map((c) => (
          <Badge key={c} tone="green">{optionLabel(catalog.influencer_categories, c)}</Badge>
        ))}
        {inf.content_categories.length > 3 && <Badge tone="neutral">+{inf.content_categories.length - 3}</Badge>}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-line bg-surface/60 px-3 py-2">
          <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-mute">
            <BadgeCheck className="h-3.5 w-3.5 text-forest-600" aria-hidden /> Instagram
          </p>
          <p className="mt-0.5 text-sm font-semibold text-ink">
            {ig !== null && ig !== undefined ? `${formatNumber(ig)} followers` : <span className="font-normal text-mute">Not connected</span>}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface/60 px-3 py-2">
          <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-mute">
            <BadgeCheck className="h-3.5 w-3.5 text-forest-600" aria-hidden /> YouTube
          </p>
          <p className="mt-0.5 text-sm font-semibold text-ink">
            {yt !== null && yt !== undefined ? `${formatNumber(yt)} subscribers` : <span className="font-normal text-mute">Not connected</span>}
          </p>
        </div>
      </div>

      <div className="mt-auto flex items-end justify-between gap-3 pt-4">
        <div>
          <p className="text-xs text-mute">Starting rate</p>
          <p className="text-sm font-semibold text-forest-800">{rateLabel(inf.rate_min, inf.rate_max)}</p>
        </div>
        <div className="flex items-center gap-2">
          <CompareButton kind="influencer" uuid={inf.uuid} label={inf.display_name} />
          <Link to={`/profile/${inf.uuid}`} className="rounded-lg bg-forest-50 px-3 py-1.5 text-sm font-medium text-forest-800 hover:bg-forest-100">
            View profile
          </Link>
        </div>
      </div>
      {(ig !== null && ig !== undefined) && <span className="sr-only">Reach {compactNumber(ig)}</span>}
    </article>
  )
}
