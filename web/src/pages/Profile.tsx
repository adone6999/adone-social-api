import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  ArrowLeft, BadgeCheck, ExternalLink, Globe, Languages, MapPin, Sparkles, Briefcase,
} from 'lucide-react'
import { api } from '../lib/api'
import type { PublicProfile, SocialPublic } from '../lib/types'
import { useCatalog } from '../context/CatalogContext'
import { Avatar, Badge, Button, Card, EmptyState, Spinner } from '../components/ui'
import { BillboardCard } from '../components/Cards'
import { InstagramIcon, YouTubeIcon } from '../components/BrandIcons'
import { PLATFORM_LABELS, ROLE_LABELS, formatNumber, rateLabel, timeAgo } from '../lib/format'

function InstagramBody({ sp }: { sp: SocialPublic }) {
  const p = sp.profile as { biography?: string; website?: string; follows_count?: number | null; followers_count?: number | null; media_count?: number | null }
  return (
    <div className="mt-4 space-y-3">
      {sp.followers !== null && sp.followers !== undefined && (
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-surface px-2 py-2.5">
            <p className="text-base font-bold text-ink">{formatNumber(sp.followers)}</p>
            <p className="text-[11px] text-mute">Followers</p>
          </div>
          <div className="rounded-xl bg-surface px-2 py-2.5">
            <p className="text-base font-bold text-ink">{p.follows_count !== null && p.follows_count !== undefined ? formatNumber(p.follows_count) : '—'}</p>
            <p className="text-[11px] text-mute">Following</p>
          </div>
          <div className="rounded-xl bg-surface px-2 py-2.5">
            <p className="text-base font-bold text-ink">{sp.media_count !== null && sp.media_count !== undefined ? formatNumber(sp.media_count) : '—'}</p>
            <p className="text-[11px] text-mute">Posts</p>
          </div>
        </div>
      )}
      {p.biography && <p className="whitespace-pre-line text-sm leading-relaxed text-body">{p.biography}</p>}
      {p.website && (
        <a href={p.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-forest-700 hover:underline">
          <Globe className="h-3.5 w-3.5" aria-hidden /> {p.website.replace(/^https?:\/\//, '')}
        </a>
      )}
      {Array.isArray(sp.media) && sp.media.length > 0 && (
        <div className="grid grid-cols-3 gap-1.5">
          {sp.media.slice(0, 9).map((m, i) => {
            const item = m as { id?: string; media_url?: string; thumbnail_url?: string; permalink?: string; media_type?: string; caption?: string }
            const src = item.media_type === 'VIDEO' ? item.thumbnail_url || item.media_url : item.media_url || item.thumbnail_url
            if (!src) return null
            return (
              <a key={item.id || i} href={item.permalink || '#'} target="_blank" rel="noreferrer" className="group relative aspect-square overflow-hidden rounded-lg bg-surface">
                <img src={src} alt={item.caption?.slice(0, 60) || 'Instagram post'} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
              </a>
            )
          })}
        </div>
      )}
    </div>
  )
}

function YouTubeBody({ sp }: { sp: SocialPublic }) {
  const p = sp.profile as {
    title?: string; description?: string; view_count?: number | null; video_count?: number | null;
    hidden_subscribers?: boolean; banner_url?: string; custom_url?: string; country?: string
  }
  const analytics = sp.analytics as {
    totals?: { rows?: Array<Record<string, number>> }
    daily?: { rows?: Array<Record<string, number | string>> }
    period?: { start?: string; end?: string }
    insights_error?: string
  }
  const totals = analytics?.totals?.rows?.[0]
  const videos = Array.isArray(sp.media) ? sp.media as Array<{
    video_id?: string; title?: string; thumbnail_url?: string; url?: string; view_count?: number | null;
    like_count?: number | null; comment_count?: number | null; published_at?: string;
  }> : []

  return (
    <div className="mt-4 space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-surface px-2 py-2.5">
          <p className="text-base font-bold text-ink">{sp.followers !== null && sp.followers !== undefined ? formatNumber(sp.followers) : 'Hidden'}</p>
          <p className="text-[11px] text-mute">Subscribers</p>
        </div>
        <div className="rounded-xl bg-surface px-2 py-2.5">
          <p className="text-base font-bold text-ink">{p.view_count !== null && p.view_count !== undefined ? formatNumber(p.view_count) : '—'}</p>
          <p className="text-[11px] text-mute">Total views</p>
        </div>
        <div className="rounded-xl bg-surface px-2 py-2.5">
          <p className="text-base font-bold text-ink">{p.video_count !== null && p.video_count !== undefined ? formatNumber(p.video_count) : '—'}</p>
          <p className="text-[11px] text-mute">Videos</p>
        </div>
      </div>
      {p.hidden_subscribers && (
        <p className="rounded-lg bg-surface px-3 py-2 text-xs text-mute">This channel hides its subscriber count on YouTube, so no number is shown.</p>
      )}
      {totals ? (
        <div className="rounded-xl border border-line bg-forest-50/60 p-3">
          <p className="text-xs font-semibold text-forest-800">YouTube Analytics {analytics.period?.start && analytics.period?.end ? `· ${analytics.period.start} to ${analytics.period.end}` : ''}</p>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
            <div><span className="text-mute">Views: </span><span className="font-semibold text-ink">{formatNumber(totals.views ?? null)}</span></div>
            <div><span className="text-mute">Watch time: </span><span className="font-semibold text-ink">{totals.estimatedMinutesWatched != null ? `${formatNumber(totals.estimatedMinutesWatched)} min` : '—'}</span></div>
            <div><span className="text-mute">Gained: </span><span className="font-semibold text-ink">{formatNumber(totals.subscribersGained ?? null)}</span></div>
            <div><span className="text-mute">Lost: </span><span className="font-semibold text-ink">{formatNumber(totals.subscribersLost ?? null)}</span></div>
          </div>
        </div>
      ) : analytics?.insights_error ? (
        <p className="rounded-lg bg-surface px-3 py-2 text-xs text-mute">{analytics.insights_error}</p>
      ) : null}
      {videos.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {videos.slice(0, 6).map((v, i) => (
            <a key={v.video_id || i} href={v.url} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-lg border border-line bg-white">
              {v.thumbnail_url && (
                <div className="aspect-video overflow-hidden bg-surface">
                  <img src={v.thumbnail_url} alt={v.title || 'YouTube video'} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
                </div>
              )}
              <div className="p-2">
                <p className="line-clamp-2 text-xs font-medium text-ink">{v.title}</p>
                <p className="mt-1 text-[11px] text-mute">{v.view_count != null ? `${formatNumber(v.view_count)} views` : ''}</p>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  )
}

export function Profile() {
  const { uuid = '' } = useParams()
  const { catalog, optionLabel } = useCatalog()
  const [p, setP] = useState<PublicProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setLoading(true); setError('')
    api.publicProfile(uuid)
      .then((res) => { if (alive) setP(res) })
      .catch((err: unknown) => { if (alive) setError(err instanceof Error ? err.message : 'Could not load this profile.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [uuid])

  if (loading) return <div className="container-page py-16"><Spinner /></div>
  if (error || !p) {
    return (
      <div className="container-page py-16">
        <EmptyState
          title="Profile not found"
          description={error || 'This profile may be unavailable.'}
          action={<Link to="/discover"><Button variant="outline">Back to discover</Button></Link>}
        />
      </div>
    )
  }

  const isOwner = p.role === 'owner'
  const isInfluencer = p.role === 'influencer'

  return (
    <div>
      <section className="border-b border-line bg-surface bg-grid-light">
        <div className="container-page py-8">
          <Link to={isInfluencer ? '/discover?type=influencers' : isOwner ? '/discover?type=billboards' : '/discover'} className="inline-flex items-center gap-1.5 text-sm font-medium text-mute hover:text-forest-700">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to discover
          </Link>
          <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <Avatar src={p.avatar_url} name={p.display_name || p.full_name} className="h-20 w-20 text-2xl" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{p.display_name || p.full_name}</h1>
                  <Badge tone="green">{ROLE_LABELS[p.role] || p.role}</Badge>
                  {isInfluencer && p.socials.some((s) => s.status === 'connected') && (
                    <Badge tone="lime"><BadgeCheck className="h-3 w-3" aria-hidden /> Social verified</Badge>
                  )}
                </div>
                {p.company_name && <p className="mt-1 text-sm font-medium text-body">{p.company_name}</p>}
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mute">
                  {(p.city || p.state || p.country) && (
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden />{[p.city, p.state, p.country].filter(Boolean).join(', ')}</span>
                  )}
                  {p.website && (
                    <a href={p.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-forest-700 hover:underline">
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden />{p.website.replace(/^https?:\/\//, '')}
                    </a>
                  )}
                </p>
                {p.bio && <p className="mt-4 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-body">{p.bio}</p>}
              </div>
            </div>
            {isInfluencer && (
              <Card className="w-full shrink-0 p-4 sm:w-56">
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-mute"><Sparkles className="h-3.5 w-3.5" aria-hidden /> Rate card</p>
                <p className="mt-2 text-lg font-bold text-forest-800">{rateLabel(p.rate_min, p.rate_max)}</p>
                <p className="mt-1 text-xs text-mute">Final pricing is agreed per collaboration.</p>
              </Card>
            )}
          </div>
        </div>
      </section>

      <div className="container-page grid gap-8 py-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-8">
          {isInfluencer && (
            <section>
              <h2 className="text-xl font-bold">Connected platforms</h2>
              {p.socials.length === 0 ? (
                <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface/60 p-6 text-sm text-mute">
                  This creator has not connected Instagram or YouTube yet.
                </p>
              ) : (
                <div className="mt-4 grid gap-5 md:grid-cols-2">
                  {p.socials.map((sp) => (
                    <Card key={sp.platform} className="p-5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {sp.platform === 'youtube' ? <YouTubeIcon className="h-5 w-5 text-red-600" aria-hidden /> : <InstagramIcon className="h-5 w-5 text-pink-600" aria-hidden />}
                          <div>
                            <p className="text-sm font-semibold text-ink">{PLATFORM_LABELS[sp.platform] || sp.platform}</p>
                            <p className="text-xs text-mute">@{sp.username || sp.display_name}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <Badge tone={sp.status === 'connected' ? 'green' : 'amber'}>{sp.status}</Badge>
                          <p className="mt-1 text-[11px] text-mute">Synced {timeAgo(sp.last_synced_at)}</p>
                        </div>
                      </div>
                      {sp.status === 'connected' ? (
                        sp.platform === 'youtube' ? <YouTubeBody sp={sp} /> : <InstagramBody sp={sp} />
                      ) : (
                        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">This connection needs attention. Ask the creator to sync it again.</p>
                      )}
                    </Card>
                  ))}
                </div>
              )}
            </section>
          )}

          {isOwner && (
            <section>
              <h2 className="text-xl font-bold">Billboard listings ({p.billboards.length})</h2>
              {p.billboards.length === 0 ? (
                <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface/60 p-6 text-sm text-mute">No active billboard listings yet.</p>
              ) : (
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  {p.billboards.map((b) => <BillboardCard key={b.uuid} billboard={b} />)}
                </div>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-5">
          {isInfluencer && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-mute">About the creator</h2>
              <div className="mt-4 space-y-4 text-sm">
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-mute"><Briefcase className="h-3.5 w-3.5" aria-hidden /> Content categories</p>
                  <div className="flex flex-wrap gap-1.5">
                    {p.content_categories.length === 0 ? <span className="text-mute">Not specified</span> : p.content_categories.map((c) => (
                      <Badge key={c} tone="green">{optionLabel(catalog.influencer_categories, c)}</Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-mute"><Languages className="h-3.5 w-3.5" aria-hidden /> Languages</p>
                  <div className="flex flex-wrap gap-1.5">
                    {p.languages.length === 0 ? <span className="text-mute">Not specified</span> : p.languages.map((l) => (
                      <Badge key={l} tone="neutral">{optionLabel(catalog.languages, l)}</Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium text-mute">Collaboration formats</p>
                  <div className="flex flex-wrap gap-1.5">
                    {p.collaboration_types.length === 0 ? <span className="text-mute">Not specified</span> : p.collaboration_types.map((c) => (
                      <Badge key={c} tone="lime">{optionLabel(catalog.collaboration_types, c)}</Badge>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          )}
          {p.role === 'advertiser' && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-mute">About the advertiser</h2>
              <p className="mt-3 text-sm text-body">{p.industry ? `Industry: ${p.industry}` : 'Industry not specified.'}</p>
            </Card>
          )}
          <Card className="p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-mute">How to work together</h2>
            <p className="mt-3 text-sm leading-relaxed text-body">
              AdOne connects advertisers, owners and creators — contact details stay private. Reach the AdOne team to start a conversation about this profile.
            </p>
            <Link to="/contact" className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-forest-700 px-4 py-2 text-sm font-medium text-white hover:bg-forest-800">
              Contact AdOne
            </Link>
          </Card>
        </aside>
      </div>
    </div>
  )
}
