import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Scale, Trash2, X } from 'lucide-react'
import { api } from '../lib/api'
import type { Billboard, PublicProfile } from '../lib/types'
import { useCompare } from '../context/CompareContext'
import { useCatalog } from '../context/CatalogContext'
import { Avatar, Badge, Button, EmptyState, Spinner } from './ui'
import { AVAILABILITY_LABELS, formatNumber, priceLabel, rateLabel } from '../lib/format'

function billboardRows(b: Billboard, label: (v: string) => string): Array<[string, string]> {
  return [
    ['Type', label(b.category)],
    ['Location', [b.city, b.state].filter(Boolean).join(', ') || '—'],
    ['Price', priceLabel(b)],
    ['Size', b.width_ft && b.height_ft ? `${b.width_ft} × ${b.height_ft} ft` : 'Not specified'],
    ['Illuminated', b.illuminated ? 'Yes' : 'No'],
    ['Availability', AVAILABILITY_LABELS[b.availability] || b.availability],
    ['Listed by', b.owner?.company_name || b.owner?.display_name || '—'],
  ]
}

function influencerRows(p: PublicProfile, label: (v: string) => string, collabLabel: (v: string) => string): Array<[string, string]> {
  const ig = p.socials.find((s) => s.platform === 'instagram')
  const yt = p.socials.find((s) => s.platform === 'youtube')
  return [
    ['Location', [p.city, p.state].filter(Boolean).join(', ') || '—'],
    ['Rate', rateLabel(p.rate_min, p.rate_max)],
    ['Instagram', ig ? (ig.followers !== null ? `${formatNumber(ig.followers)} followers` : 'Not provided') : 'Not connected'],
    ['YouTube', yt ? (yt.followers !== null ? `${formatNumber(yt.followers)} subscribers` : 'Hidden') : 'Not connected'],
    ['Categories', p.content_categories.length ? p.content_categories.map((c) => label(c)).join(', ') : '—'],
    ['Languages', p.languages.length ? p.languages.join(', ') : '—'],
    ['Collaboration', p.collaboration_types.length ? p.collaboration_types.map(collabLabel).join(', ') : '—'],
  ]
}

export function ComparePanel() {
  const { items, remove, clear } = useCompare()
  const { catalog, optionLabel } = useCatalog()
  const [billboards, setBillboards] = useState<Record<string, Billboard>>({})
  const [influencers, setInfluencers] = useState<Record<string, PublicProfile>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const billboardIds = items.filter((i) => i.kind === 'billboard').map((i) => i.uuid)
  const influencerIds = items.filter((i) => i.kind === 'influencer').map((i) => i.uuid)
  const key = [...billboardIds, ...influencerIds].join(',')

  useEffect(() => {
    let alive = true
    const missingB = billboardIds.filter((id) => !billboards[id])
    const missingI = influencerIds.filter((id) => !influencers[id])
    if (missingB.length === 0 && missingI.length === 0) return
    setLoading(true); setError('')
    Promise.all([
      ...missingB.map((id) => api.billboard(id).then((b) => ({ kind: 'b' as const, id, data: b }))),
      ...missingI.map((id) => api.publicProfile(id).then((p) => ({ kind: 'i' as const, id, data: p }))),
    ])
      .then((results) => {
        if (!alive) return
        const nb: Record<string, Billboard> = {}
        const ni: Record<string, PublicProfile> = {}
        for (const r of results) {
          if (r.kind === 'b') nb[r.id] = r.data as Billboard
          else ni[r.id] = r.data as PublicProfile
        }
        setBillboards((prev) => ({ ...prev, ...nb }))
        setInfluencers((prev) => ({ ...prev, ...ni }))
      })
      .catch(() => { if (alive) setError('Some items could not be loaded.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  if (items.length === 0) {
    return (
      <div>
        <h2 className="text-xl font-bold">Compare options</h2>
        <EmptyState
          className="mt-4"
          title="Nothing to compare yet"
          description="Add billboards or creators to compare by pressing “Compare” on any listing card or profile."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/discover?type=billboards"><Button variant="outline">Browse billboards</Button></Link>
              <Link to="/discover?type=influencers"><Button variant="outline">Browse creators</Button></Link>
            </div>
          }
        />
      </div>
    )
  }

  const bbItems = items.filter((i) => i.kind === 'billboard')
  const infItems = items.filter((i) => i.kind === 'influencer')

  const renderTable = (
    kind: 'billboard' | 'influencer',
    list: typeof items,
    cols: number,
    header: (item: typeof items[number]) => React.ReactNode,
    rows: (item: typeof items[number]) => Array<[string, string]>,
  ) => {
    if (list.length === 0) return null
    const first = rows(list[0])
    return (
      <section className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-ink">
            <Scale className="h-4 w-4 text-forest-600" aria-hidden />
            {kind === 'billboard' ? 'Static billboards' : 'Creators'}
          </h3>
        </div>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-surface/60">
                <th scope="col" className="w-40 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-mute">Attribute</th>
                {list.map((it) => (
                  <th key={it.uuid} scope="col" className="min-w-[200px] px-4 py-3 text-left align-top font-semibold text-ink">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">{header(it)}</div>
                      <button
                        type="button"
                        onClick={() => remove(kind, it.uuid)}
                        className="rounded p-1 text-mute hover:bg-surface hover:text-red-600"
                        aria-label={`Remove ${it.label} from compare`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {first.map(([label], idx) => (
                <tr key={label} className={idx % 2 ? 'bg-surface/40' : ''}>
                  <th scope="row" className="px-4 py-3 text-left font-medium text-mute">{label}</th>
                  {list.map((it) => (
                    <td key={it.uuid} className="px-4 py-3 align-top text-body">
                      {rows(it)[idx]?.[1] ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-mute">{cols} options compared.</p>
      </section>
    )
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Compare options</h2>
          <p className="mt-1 text-sm text-mute">Side-by-side view of the billboards and creators you added. Up to four of each kind.</p>
        </div>
        <Button variant="outline" size="sm" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={clear}>Clear all</Button>
      </div>

      {error && <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">{error}</p>}
      {loading && <Spinner label="Loading comparison…" />}

      {renderTable(
        'billboard',
        bbItems,
        bbItems.length,
        (it) => {
          const b = billboards[it.uuid]
          return (
            <Link to={`/billboard/${it.uuid}`} className="flex items-center gap-2.5 hover:text-forest-700">
              {b?.photo_urls[0] ? (
                <img src={b.photo_urls[0]} alt="" className="h-10 w-12 shrink-0 rounded-md object-cover" />
              ) : (
                <span className="flex h-10 w-12 shrink-0 items-center justify-center rounded-md bg-forest-50 text-[10px] font-semibold text-forest-700">OOH</span>
              )}
              <span className="line-clamp-2">{it.label}</span>
            </Link>
          )
        },
        (it) => {
          const b = billboards[it.uuid]
          if (!b) return [['Status', 'Loading…']]
          return billboardRows(b, (v) => optionLabel(catalog.billboard_categories, v))
        },
      )}

      {renderTable(
        'influencer',
        infItems,
        infItems.length,
        (it) => {
          const p = influencers[it.uuid]
          return (
            <Link to={`/profile/${it.uuid}`} className="flex items-center gap-2.5 hover:text-forest-700">
              <Avatar src={p?.avatar_url} name={it.label} className="h-10 w-10" />
              <span className="line-clamp-2">{it.label}</span>
            </Link>
          )
        },
        (it) => {
          const p = influencers[it.uuid]
          if (!p) return [['Status', 'Loading…']]
          return influencerRows(
            p,
            (v) => optionLabel(catalog.influencer_categories, v),
            (v) => optionLabel(catalog.collaboration_types, v),
          )
        },
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {bbItems.length === 0 && (
          <Badge tone="neutral">No billboards selected</Badge>
        )}
        {infItems.length === 0 && (
          <Badge tone="neutral">No creators selected</Badge>
        )}
      </div>
      <div className="mt-4 rounded-xl bg-surface px-4 py-3 text-xs leading-relaxed text-mute">
        Prices and rates are set by owners and creators. Contact details stay private — reach out to the AdOne team to shortlist or start a conversation.
      </div>
    </div>
  )
}
