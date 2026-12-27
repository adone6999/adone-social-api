import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Building2, Check, ExternalLink, MapPin, Plus, Ruler, Sun } from 'lucide-react'
import { api } from '../lib/api'
import type { Billboard } from '../lib/types'
import { useCatalog } from '../context/CatalogContext'
import { useCompare } from '../context/CompareContext'
import { useAuth } from '../context/AuthContext'
import { Avatar, Badge, Button, Card, EmptyState, Spinner } from '../components/ui'
import { LocationMap, TILE_URL } from '../components/LocationPicker'
import { AVAILABILITY_LABELS, formatDate, priceLabel } from '../lib/format'

export function BillboardDetail() {
  const { uuid = '' } = useParams()
  const { catalog, optionLabel } = useCatalog()
  const { user } = useAuth()
  const { has, toggle } = useCompare()
  const [b, setB] = useState<Billboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [photo, setPhoto] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true); setError('')
    api.billboard(uuid)
      .then((res) => { if (alive) setB(res) })
      .catch((err: unknown) => { if (alive) setError(err instanceof Error ? err.message : 'Could not load this billboard.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [uuid])

  if (loading) return <div className="container-page py-16"><Spinner /></div>
  if (error || !b) {
    return (
      <div className="container-page py-16">
        <EmptyState
          title="Billboard not found"
          description={error || 'This listing may have been removed or is no longer active.'}
          action={<Link to="/discover?type=billboards"><Button variant="outline">Back to billboards</Button></Link>}
        />
      </div>
    )
  }

  const cover = b.photo_urls[photo] || b.photo_urls[0]
  const comparing = has('billboard', b.uuid)
  const availabilityTone = b.availability === 'available' ? 'green' : b.availability === 'booked' ? 'amber' : 'neutral'

  return (
    <div className="container-page py-8">
      <Link to="/discover?type=billboards" className="inline-flex items-center gap-1.5 text-sm font-medium text-mute hover:text-forest-700">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All billboards
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1.4fr_0.9fr]">
        <div>
          <div className="overflow-hidden rounded-2xl border border-line bg-forest-900 shadow-card">
            <div className="aspect-[16/10] w-full bg-forest-900">
              {cover ? (
                <img src={cover} alt={b.title} className="h-full w-full object-cover" />
              ) : (
                <div className="bg-grid-dark flex h-full w-full items-center justify-center text-sm uppercase tracking-widest text-forest-200">
                  Photos coming soon
                </div>
              )}
            </div>
          </div>
          {b.photo_urls.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {b.photo_urls.map((url, i) => (
                <button
                  key={url + i}
                  type="button"
                  onClick={() => setPhoto(i)}
                  className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 ${i === photo ? 'border-forest-600' : 'border-line'}`}
                  aria-label={`Photo ${i + 1}`}
                >
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <div className="mt-8">
            <div className="flex flex-wrap gap-2">
              <Badge tone="green">{optionLabel(catalog.billboard_categories, b.category)}</Badge>
              <Badge tone={availabilityTone}>{AVAILABILITY_LABELS[b.availability] || b.availability}</Badge>
              {!b.is_active && <Badge tone="red">Inactive</Badge>}
              {b.illuminated && <Badge tone="lime"><Sun className="h-3 w-3" aria-hidden /> Illuminated</Badge>}
            </div>
            <h1 className="mt-3 text-3xl font-bold tracking-tight">{b.title}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-mute">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden />
              {[b.address, b.city, b.state, b.pincode].filter(Boolean).join(', ')}
            </p>
            {b.description && (
              <div className="mt-6">
                <h2 className="text-base font-semibold">About this placement</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-body">{b.description}</p>
              </div>
            )}

            {b.latitude !== null && b.longitude !== null && (
              <div className="mt-8">
                <h2 className="text-base font-semibold">Exact location</h2>
                <p className="mt-2 flex items-start gap-1.5 text-sm text-body">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" aria-hidden />
                  <span>{[b.address, b.city, b.state, b.pincode].filter(Boolean).join(', ')}</span>
                </p>
                <div className="mt-4">
                  <LocationMap latitude={b.latitude} longitude={b.longitude} title={b.title} className="h-72" />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-xs font-medium text-ink" aria-label="Exact coordinates">
                    {b.latitude.toFixed(6)}, {b.longitude.toFixed(6)}
                  </p>
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${b.latitude}&mlon=${b.longitude}#map=17/${b.latitude}/${b.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-forest-700 hover:underline"
                  >
                    Open in OpenStreetMap <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                </div>
                {!TILE_URL && (
                  <p className="mt-2 text-xs text-mute">Map tiles are not configured on this build — the exact coordinates above are the pin.</p>
                )}
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-5">
          <Card className="p-6">
            <p className="text-xs font-medium uppercase tracking-wider text-mute">Price</p>
            <p className="mt-1 text-2xl font-bold text-forest-800">{priceLabel(b)}</p>
            {b.availability === 'available' && <p className="mt-1 text-xs text-mute">Marked available by the owner.</p>}
            {b.available_from && <p className="mt-1 text-sm text-body">Available from {formatDate(b.available_from)}</p>}

            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 text-sm">
              <div>
                <dt className="text-xs text-mute">Format</dt>
                <dd className="mt-0.5 font-medium text-ink">{optionLabel(catalog.billboard_categories, b.category)}</dd>
              </div>
              <div>
                <dt className="text-xs text-mute">City</dt>
                <dd className="mt-0.5 font-medium text-ink">{b.city}</dd>
              </div>
              <div>
                <dt className="text-xs text-mute">Dimensions</dt>
                <dd className="mt-0.5 flex items-center gap-1 font-medium text-ink">
                  <Ruler className="h-3.5 w-3.5 text-mute" aria-hidden />
                  {b.width_ft && b.height_ft ? `${b.width_ft} × ${b.height_ft} ft` : 'Not specified'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-mute">Illumination</dt>
                <dd className="mt-0.5 font-medium text-ink">{b.illuminated ? 'Lit' : 'Non-lit'}</dd>
              </div>
              {b.latitude !== null && b.longitude !== null && (
                <div className="col-span-2">
                  <dt className="text-xs text-mute">Exact coordinates</dt>
                  <dd className="mt-0.5 font-mono text-xs font-medium text-ink">
                    {b.latitude.toFixed(6)}, {b.longitude.toFixed(6)}
                  </dd>
                </div>
              )}
            </dl>

            {user?.role === 'advertiser' ? (
              <Button
                variant={comparing ? 'secondary' : 'primary'}
                className="mt-6 w-full"
                icon={comparing ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                onClick={() => toggle({ kind: 'billboard', uuid: b.uuid, label: b.title })}
              >
                {comparing ? 'Added to compare' : 'Add to compare'}
              </Button>
            ) : !user ? (
              <Link to="/login" className="mt-6 block">
                <Button className="w-full">Sign in to compare</Button>
              </Link>
            ) : (
              <p className="mt-6 rounded-xl bg-surface px-3 py-2.5 text-xs leading-relaxed text-mute">
                Compare tools are available to advertiser accounts.
              </p>
            )}
            {user?.role === 'advertiser' && comparing && (
              <Link to="/dashboard?tab=compare" className="mt-2 block text-center text-xs font-medium text-forest-700">Open compare table →</Link>
            )}
          </Card>

          {b.owner && (
            <Card className="p-6">
              <p className="text-xs font-medium uppercase tracking-wider text-mute">Listed by</p>
              <Link to={`/profile/${b.owner.uuid}`} className="mt-3 flex items-center gap-3 rounded-xl p-2 -mx-2 transition hover:bg-surface">
                <Avatar src={b.owner.avatar_url} name={b.owner.display_name || 'Owner'} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{b.owner.company_name || b.owner.display_name}</p>
                  <p className="truncate text-xs text-mute">{b.owner.display_name}{b.owner.city ? ` · ${b.owner.city}` : ''}</p>
                </div>
                <Building2 className="ml-auto h-4 w-4 shrink-0 text-mute" aria-hidden />
              </Link>
              <p className="mt-3 text-xs leading-relaxed text-mute">
                AdOne connects advertisers and owners. Contact details stay private — reach out through the AdOne team.
              </p>
            </Card>
          )}
        </aside>
      </div>
    </div>
  )
}
