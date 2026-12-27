import { useCallback, useEffect, useState } from 'react'
import { BadgeCheck, ExternalLink, Instagram, Link2, RefreshCw, Unlink, Youtube } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import type { SocialAccount, SocialStatus } from '../lib/types'
import { Alert, Badge, Button, Card, Spinner } from './ui'
import { formatNumber, timeAgo } from '../lib/format'

function InstagramStats({ a }: { a: SocialAccount }) {
  const p = a.profile as { biography?: string; website?: string; follows_count?: number | null; media_count?: number | null; followers_count?: number | null }
  return (
    <div className="mt-4 space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-surface px-2 py-2.5">
          <p className="text-base font-bold text-ink">{a.followers !== null ? formatNumber(a.followers) : '—'}</p>
          <p className="text-[11px] text-mute">Followers</p>
        </div>
        <div className="rounded-xl bg-surface px-2 py-2.5">
          <p className="text-base font-bold text-ink">{p.follows_count != null ? formatNumber(p.follows_count) : '—'}</p>
          <p className="text-[11px] text-mute">Following</p>
        </div>
        <div className="rounded-xl bg-surface px-2 py-2.5">
          <p className="text-base font-bold text-ink">{a.media_count !== null ? formatNumber(a.media_count) : '—'}</p>
          <p className="text-[11px] text-mute">Posts</p>
        </div>
      </div>
      {p.biography && <p className="whitespace-pre-line text-sm leading-relaxed text-body">{p.biography}</p>}
      {p.website && (
        <a href={p.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-forest-700 hover:underline">
          <ExternalLink className="h-3.5 w-3.5" aria-hidden /> {p.website.replace(/^https?:\/\//, '')}
        </a>
      )}
      {Array.isArray(a.media) && a.media.length > 0 && (
        <div className="grid grid-cols-3 gap-1.5">
          {a.media.slice(0, 9).map((m, i) => {
            const item = m as { id?: string; media_url?: string; thumbnail_url?: string; permalink?: string; media_type?: string }
            const src = item.media_type === 'VIDEO' ? item.thumbnail_url || item.media_url : item.media_url || item.thumbnail_url
            if (!src) return null
            return (
              <a key={item.id || i} href={item.permalink || '#'} target="_blank" rel="noreferrer" className="aspect-square overflow-hidden rounded-lg bg-surface">
                <img src={src} alt="Instagram post" loading="lazy" className="h-full w-full object-cover transition hover:scale-105" />
              </a>
            )
          })}
        </div>
      )}
    </div>
  )
}

function YouTubeStats({ a }: { a: SocialAccount }) {
  const p = a.profile as { view_count?: number | null; video_count?: number | null; hidden_subscribers?: boolean }
  const analytics = a.analytics as { totals?: { rows?: Array<Record<string, number>> }; period?: { start?: string; end?: string }; insights_error?: string }
  const totals = analytics?.totals?.rows?.[0]
  const videos = Array.isArray(a.media) ? (a.media as Array<{ video_id?: string; title?: string; thumbnail_url?: string; url?: string; view_count?: number | null }>) : []
  return (
    <div className="mt-4 space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-surface px-2 py-2.5">
          <p className="text-base font-bold text-ink">{a.followers !== null ? formatNumber(a.followers) : 'Hidden'}</p>
          <p className="text-[11px] text-mute">Subscribers</p>
        </div>
        <div className="rounded-xl bg-surface px-2 py-2.5">
          <p className="text-base font-bold text-ink">{p.view_count != null ? formatNumber(p.view_count) : '—'}</p>
          <p className="text-[11px] text-mute">Total views</p>
        </div>
        <div className="rounded-xl bg-surface px-2 py-2.5">
          <p className="text-base font-bold text-ink">{p.video_count != null ? formatNumber(p.video_count) : '—'}</p>
          <p className="text-[11px] text-mute">Videos</p>
        </div>
      </div>
      {p.hidden_subscribers && (
        <p className="rounded-lg bg-surface px-3 py-2 text-xs text-mute">This channel hides its subscriber count, so we show “Hidden” instead of a misleading zero.</p>
      )}
      {totals ? (
        <div className="rounded-xl border border-line bg-forest-50/60 p-3">
          <p className="text-xs font-semibold text-forest-800">
            YouTube Analytics{analytics.period?.start && analytics.period?.end ? ` · ${analytics.period.start} to ${analytics.period.end}` : ''}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
            <div><span className="text-mute">Views: </span><span className="font-semibold text-ink">{formatNumber(totals.views ?? null)}</span></div>
            <div><span className="text-mute">Watch time: </span><span className="font-semibold text-ink">{totals.estimatedMinutesWatched != null ? `${formatNumber(totals.estimatedMinutesWatched)} min` : '—'}</span></div>
            <div><span className="text-mute">Subscribers gained: </span><span className="font-semibold text-ink">{formatNumber(totals.subscribersGained ?? null)}</span></div>
            <div><span className="text-mute">Subscribers lost: </span><span className="font-semibold text-ink">{formatNumber(totals.subscribersLost ?? null)}</span></div>
          </div>
        </div>
      ) : analytics?.insights_error ? (
        <p className="rounded-lg bg-surface px-3 py-2 text-xs text-mute">{analytics.insights_error}</p>
      ) : null}
      {videos.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {videos.slice(0, 6).map((v, i) => (
            <a key={v.video_id || i} href={v.url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-lg border border-line bg-white">
              {v.thumbnail_url && <img src={v.thumbnail_url} alt={v.title || 'YouTube video'} loading="lazy" className="aspect-video w-full object-cover" />}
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

export function SocialPanel() {
  const [status, setStatus] = useState<SocialStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [busyPlatform, setBusyPlatform] = useState('')
  const [error, setError] = useState('')
  // Explicit, per-platform consent checkbox state. The backend records an
  // audited consent row before it will issue an OAuth authorize URL.
  const [agreed, setAgreed] = useState<Record<string, boolean>>({})

  const load = useCallback(async () => {
    setError('')
    try {
      const s = await api.socialStatus()
      setStatus(s)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load your social connections.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const connect = async (platform: 'instagram' | 'youtube') => {
    setError(''); setBusyPlatform(platform)
    try {
      if (!status?.consents?.[platform]) {
        const res = await api.socialConsent(platform)
        setStatus((prev) => prev ? {
          ...prev,
          consent_version: res.policy_version || prev.consent_version,
          consents: { ...(prev.consents || {}), [platform]: true },
        } : prev)
      }
      const url = await api.socialConnectURL(platform, '/dashboard?tab=social')
      window.location.assign(url)
      return
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start the connection.')
    }
    setBusyPlatform('')
  }

  const sync = async (platform: 'instagram' | 'youtube') => {
    setError(''); setBusyPlatform(platform)
    try {
      const updated = await api.socialSync(platform)
      setStatus((prev) => prev ? {
        ...prev,
        accounts: prev.accounts.map((a) => (a.platform === platform ? updated : a)),
      } : prev)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not refresh this account.')
    } finally {
      setBusyPlatform('')
    }
  }

  const disconnect = async (platform: 'instagram' | 'youtube') => {
    const label = platform === 'youtube' ? 'YouTube' : 'Instagram'
    if (!window.confirm(`Disconnect ${label}? Your public profile will stop showing its verified data until you reconnect.`)) return
    setError(''); setBusyPlatform(platform)
    try {
      await api.socialDisconnect(platform)
      setStatus((prev) => prev ? { ...prev, accounts: prev.accounts.filter((a) => a.platform !== platform) } : prev)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not disconnect this account.')
    } finally {
      setBusyPlatform('')
    }
  }

  if (loading) return <Spinner label="Checking your connections…" />

  const account = (platform: 'instagram' | 'youtube') => status?.accounts.find((a) => a.platform === platform)
  const configured = (platform: 'instagram' | 'youtube') => platform === 'youtube' ? Boolean(status?.youtube_configured) : Boolean(status?.instagram_configured)

  const platforms = [
    { id: 'instagram' as const, label: 'Instagram', icon: Instagram, colour: 'text-pink-600', desc: 'Show verified followers, posts and account insights from your Instagram professional account.' },
    { id: 'youtube' as const, label: 'YouTube', icon: Youtube, colour: 'text-red-600', desc: 'Show verified subscribers, total views, recent videos and YouTube Analytics.' },
  ]
  const consentScopes: Record<'instagram' | 'youtube', string[]> = {
    instagram: [
      'Your Instagram professional profile, username and profile picture',
      'Follower count, media count and recent posts',
      'Account insights (reach and engagement metrics) the platform shares with approved apps',
    ],
    youtube: [
      'Your YouTube channel name, profile picture and subscriber count',
      'Your public videos and view counts',
      'YouTube Analytics totals such as views, watch time and subscriber changes',
    ],
  }

  return (
    <div className="space-y-6">
      {error && <Alert>{error}</Alert>}

      <Card className="p-6">
        <h2 className="text-lg font-semibold">Verified social connections</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-body">
          Connect the accounts you own. Advertisers see the numbers directly from Instagram and YouTube — never screenshots.
          Access tokens are stored encrypted and never shown anywhere.
        </p>
        <div className="mt-4 rounded-xl bg-surface px-4 py-3 text-xs leading-relaxed text-mute">
          We request read-only access. When you disconnect, we delete the stored tokens and stop syncing. If a number is hidden by
          the platform, your profile shows “not provided” or “Hidden” rather than zero.
        </div>
      </Card>

      {platforms.map((pl) => {
        const acc = account(pl.id)
        const isConfigured = configured(pl.id)
        const busy = busyPlatform === pl.id
        return (
          <Card key={pl.id} className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface">
                  <pl.icon className={`h-5 w-5 ${pl.colour}`} aria-hidden />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-ink">{pl.label}</h3>
                    {acc && acc.status === 'connected' && <Badge tone="green"><BadgeCheck className="h-3 w-3" aria-hidden /> Connected</Badge>}
                    {acc && acc.status !== 'connected' && <Badge tone="amber">Needs attention</Badge>}
                  </div>
                  <p className="mt-1 max-w-xl text-sm text-mute">{pl.desc}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {!acc ? (
                  status?.consents?.[pl.id] ? (
                    <Button
                      onClick={() => connect(pl.id)}
                      loading={busy}
                      disabled={!isConfigured}
                      icon={<Link2 className="h-4 w-4" />}
                    >
                      Connect {pl.label}
                    </Button>
                  ) : null
                ) : (
                  <>
                    <Button variant="outline" size="sm" loading={busy} onClick={() => sync(pl.id)} icon={<RefreshCw className="h-3.5 w-3.5" />}>
                      Sync now
                    </Button>
                    <Button variant="danger" size="sm" loading={busy} onClick={() => disconnect(pl.id)} icon={<Unlink className="h-3.5 w-3.5" />}>
                      Disconnect
                    </Button>
                  </>
                )}
              </div>
            </div>

            {!acc && !isConfigured && (
              <Alert tone="info" className="mt-4">
                {pl.label} connection is not configured on this server yet. Add the {pl.label} app credentials to enable it.
              </Alert>
            )}

            {!acc && isConfigured && !status?.consents?.[pl.id] && (
              <div className="mt-4 rounded-xl border border-line bg-surface/70 p-4">
                <p className="text-sm font-semibold text-ink">Before you connect {pl.label}</p>
                <p className="mt-1 text-xs leading-relaxed text-body">
                  AdOne will redirect you to {pl.label} to sign in and approve read-only access. We store the resulting access token encrypted at rest and use it only to display verified statistics on your public creator profile. We never post, message or change anything on your account.
                </p>
                <ul className="mt-3 space-y-1.5 text-xs text-body">
                  {consentScopes[pl.id].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest-500" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
                <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-ink">
                  <input
                    type="checkbox"
                    checked={Boolean(agreed[pl.id])}
                    onChange={(e) => setAgreed((prev) => ({ ...prev, [pl.id]: e.target.checked }))}
                    className="mt-0.5 h-4 w-4 rounded border-line accent-forest-700"
                  />
                  <span>
                    I consent to AdOne reading my {pl.label} data for display on AdOne. I understand I can disconnect at any time, which deletes the stored tokens, and that this consent is recorded in AdOne's audit log (policy {status?.consent_version || 'v1'}).
                  </span>
                </label>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <Button
                    onClick={() => connect(pl.id)}
                    loading={busy}
                    disabled={!agreed[pl.id]}
                    icon={<Link2 className="h-4 w-4" />}
                  >
                    Agree and connect {pl.label}
                  </Button>
                  <a
                    href="https://adoneads.in/privacy-policy"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-forest-700 hover:underline"
                  >
                    Privacy policy
                  </a>
                </div>
              </div>
            )}

            {!acc && isConfigured && status?.consents?.[pl.id] && (
              <p className="mt-4 text-xs text-mute">
                Consent recorded for {pl.label} (policy {status.consent_version}). You can still cancel on the {pl.label} screen and your token will not be stored.
              </p>
            )}

            {acc && (
              <div className="mt-5 border-t border-line pt-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {acc.profile_image_url ? (
                      <img src={acc.profile_image_url} alt="" className="h-11 w-11 rounded-full border border-line object-cover" />
                    ) : (
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-forest-100 font-semibold text-forest-800">
                        {(acc.display_name || acc.username || pl.label).charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div>
                      <p className="text-sm font-semibold text-ink">{acc.display_name || acc.username || pl.label}</p>
                      <p className="text-xs text-mute">{acc.username ? `@${acc.username}` : 'Connected account'}</p>
                    </div>
                  </div>
                  <p className="text-xs text-mute">Last synced {timeAgo(acc.last_synced_at)}</p>
                </div>
                {acc.last_error && (
                  <Alert tone="info" className="mt-4">
                    Last sync reported: {acc.last_error}. Try “Sync now” — if it fails again, reconnect the account.
                  </Alert>
                )}
                {acc.status === 'connected' && (acc.platform === 'youtube' ? <YouTubeStats a={acc} /> : <InstagramStats a={acc} />)}
              </div>
            )}
          </Card>
        )
      })}
    </div>
  )
}
