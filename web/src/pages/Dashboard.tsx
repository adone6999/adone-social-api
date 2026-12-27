import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import {
  Building2, CheckCircle2, Compass, ExternalLink, LayoutDashboard, LogOut, Megaphone,
  Pencil, Plus, Scale, Sparkles, Trash2, UserRound,
} from 'lucide-react'
import { api, ApiError, getStoredAuth } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import type { Billboard, MeResponse } from '../lib/types'
import { Alert, Badge, Button, Card, EmptyState, Field, Input, Spinner, cx } from '../components/ui'
import { ProfileForm } from '../components/ProfileForm'
import { BillboardForm } from '../components/BillboardForm'
import { SocialPanel } from '../components/SocialPanel'
import { ComparePanel } from '../components/ComparePanel'
import { AVAILABILITY_LABELS, ROLE_LABELS, formatDate, priceLabel, timeAgo } from '../lib/format'

type TabId = 'overview' | 'profile' | 'billboards' | 'social' | 'compare' | 'account'

export function Dashboard() {
  const { user, signIn, signOut, updateUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [me, setMe] = useState<MeResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [billboards, setBillboards] = useState<Billboard[]>([])
  const [bbLoading, setBbLoading] = useState(false)
  const [editing, setEditing] = useState<Billboard | null | undefined>(undefined)
  const [socialNotice, setSocialNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const role = user?.role
  const tabParam = searchParams.get('tab') as TabId | null
  const defaultTab: TabId = role === 'owner' ? 'billboards' : role === 'influencer' ? 'social' : 'overview'
  const tab: TabId = tabParam && ['overview', 'profile', 'billboards', 'social', 'compare', 'account'].includes(tabParam) ? tabParam : defaultTab

  const loadMe = useCallback(async () => {
    setLoadError('')
    try {
      const res = await api.me()
      setMe(res)
      updateUser(res.user)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        await signOut()
        navigate('/login', { replace: true })
        return
      }
      setLoadError(err instanceof Error ? err.message : 'Could not load your account.')
    } finally {
      setLoading(false)
    }
  }, [navigate, signOut, updateUser])

  useEffect(() => { if (user && user.role !== 'admin') void loadMe() }, [user?.uuid, user?.role, loadMe])

  const loadBillboards = useCallback(async () => {
    setBbLoading(true)
    try {
      const list = await api.myBillboards()
      setBillboards(list)
    } catch {
      setBillboards([])
    } finally {
      setBbLoading(false)
    }
  }, [])

  useEffect(() => {
    if (role === 'owner' && (tab === 'billboards' || tab === 'overview')) void loadBillboards()
  }, [role, tab, loadBillboards])

  // Handle the OAuth callback redirect params once.
  useEffect(() => {
    const social = searchParams.get('social')
    if (!social) {
      if (searchParams.get('welcome') === '1') {
        const sp = new URLSearchParams(searchParams)
        sp.delete('welcome')
        setSearchParams(sp, { replace: true })
      }
      return
    }
    const platform = searchParams.get('platform') || 'social'
    const name = platform === 'youtube' ? 'YouTube' : platform === 'instagram' ? 'Instagram' : platform
    if (social === 'connected') {
      setSocialNotice({ tone: 'success', text: `${name} connected. Your verified data is now on your public profile.` })
    } else {
      const reason = searchParams.get('reason') || ''
      const readable =
        reason === 'denied' ? 'You cancelled the permission screen.'
        : reason === 'invalid_state' || reason === 'missing_code' ? 'The connection link expired. Please try again.'
        : reason === 'no_instagram_account' ? 'No Instagram professional account was shared. Make sure your Instagram account is a professional/creator account linked to the Facebook Page you selected.'
        : 'We could not finish connecting that account. Please try again.'
      setSocialNotice({ tone: 'error', text: readable })
    }
    const sp = new URLSearchParams(searchParams)
    sp.delete('social'); sp.delete('platform'); sp.delete('reason')
    if (tabParam) sp.set('tab', tabParam)
    setSearchParams(sp, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setTab = (next: TabId) => {
    const sp = new URLSearchParams(searchParams)
    sp.set('tab', next)
    setEditing(undefined)
    setSearchParams(sp)
  }

  const handleProfileSaved = (next: MeResponse) => {
    setMe(next)
    updateUser(next.user)
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/social', { replace: true })
  }

  const tabs = useMemo(() => {
    const base: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'profile', label: 'Profile', icon: UserRound },
    ]
    if (role === 'owner') base.push({ id: 'billboards', label: 'My billboards', icon: Building2 })
    if (role === 'influencer') base.push({ id: 'social', label: 'Social connections', icon: Sparkles })
    if (role === 'advertiser') base.push({ id: 'compare', label: 'Compare', icon: Scale })
    base.push({ id: 'account', label: 'Account', icon: Megaphone })
    return base
  }, [role])

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  if (user.role === 'admin') {
    return <Navigate to="/admin" replace />
  }

  if (loading) return <div className="container-page py-16"><Spinner label="Loading your dashboard…" /></div>

  if (loadError || !me) {
    return (
      <div className="container-page py-16">
        <Alert>{loadError || 'Could not load your account.'}</Alert>
        <Button className="mt-4" onClick={() => { setLoading(true); void loadMe() }}>Try again</Button>
      </div>
    )
  }

  const stored = getStoredAuth()
  const profileLink = `/profile/${me.user.uuid}`
  const activeBillboards = billboards.filter((b) => b.is_active).length

  return (
    <div className="bg-surface/50">
      <div className="border-b border-line bg-white">
        <div className="container-page py-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-forest-600">{ROLE_LABELS[me.user.role]} dashboard</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Hi, {me.user.full_name.split(' ')[0]}</h1>
              <p className="mt-1 text-sm text-mute">
                {[me.user.username ? `@${me.user.username}` : '', me.user.email, me.user.phone].filter(Boolean).join(' · ')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {me.user.role !== 'advertiser' && (
                <a href={profileLink} className="inline-flex">
                  <Button variant="outline" size="sm" icon={<ExternalLink className="h-3.5 w-3.5" />}>View public page</Button>
                </a>
              )}
              <Button variant="ghost" size="sm" icon={<LogOut className="h-3.5 w-3.5" />} onClick={handleSignOut}>Sign out</Button>
            </div>
          </div>

          <div className="mt-6 flex gap-1 overflow-x-auto border-b border-line -mb-px">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cx(
                  'inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium transition',
                  tab === t.id ? 'border-forest-700 text-forest-800' : 'border-transparent text-mute hover:border-line hover:text-ink',
                )}
                aria-current={tab === t.id ? 'page' : undefined}
              >
                <t.icon className="h-4 w-4" aria-hidden /> {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="container-page py-8">
        {socialNotice && (
          <Alert tone={socialNotice.tone} className="mb-6">{socialNotice.text}</Alert>
        )}

        {tab === 'overview' && (
          <div className="space-y-6">
            {me.user.role === 'advertiser' && (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Card className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wide text-mute">Find static billboards</p>
                    <p className="mt-2 text-sm text-body">Filter by city, format, availability and budget.</p>
                    <Link to="/discover?type=billboards" className="mt-3 inline-flex text-sm font-semibold text-forest-700 hover:underline">Browse billboards →</Link>
                  </Card>
                  <Card className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wide text-mute">Find creators</p>
                    <p className="mt-2 text-sm text-body">Compare verified Instagram and YouTube audiences.</p>
                    <Link to="/discover?type=influencers" className="mt-3 inline-flex text-sm font-semibold text-forest-700 hover:underline">Browse creators →</Link>
                  </Card>
                  <Card className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wide text-mute">Your compare list</p>
                    <p className="mt-2 text-sm text-body">Add options from discovery, then compare them side by side here.</p>
                    <button type="button" onClick={() => setTab('compare')} className="mt-3 inline-flex text-sm font-semibold text-forest-700 hover:underline">Open compare →</button>
                  </Card>
                </div>
                <Card className="p-6">
                  <h2 className="text-lg font-semibold">Getting started as an advertiser</h2>
                  <ol className="mt-4 space-y-3 text-sm text-body">
                    <li className="flex gap-2.5"><span className="font-semibold text-forest-700">1.</span> Complete your profile so owners and creators know who you are.</li>
                    <li className="flex gap-2.5"><span className="font-semibold text-forest-700">2.</span> Browse billboards and creators, then press “Compare” to shortlist options.</li>
                    <li className="flex gap-2.5"><span className="font-semibold text-forest-700">3.</span> Contact the AdOne team to start a conversation — contact details stay private.</li>
                  </ol>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" icon={<UserRound className="h-3.5 w-3.5" />} onClick={() => setTab('profile')}>Complete profile</Button>
                    <Link to="/discover?type=billboards"><Button variant="outline" size="sm" icon={<Compass className="h-3.5 w-3.5" />}>Explore billboards</Button></Link>
                  </div>
                </Card>
              </>
            )}

            {me.user.role === 'owner' && (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Card className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wide text-mute">Total listings</p>
                    <p className="mt-1 text-3xl font-bold text-ink">{billboards.length}</p>
                  </Card>
                  <Card className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wide text-mute">Listed publicly</p>
                    <p className="mt-1 text-3xl font-bold text-ink">{activeBillboards}</p>
                  </Card>
                  <Card className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wide text-mute">Availability</p>
                    <p className="mt-2 text-sm text-body">
                      {billboards.filter((b) => b.availability === 'available').length} available · {billboards.filter((b) => b.availability === 'booked').length} booked
                    </p>
                  </Card>
                </div>
                <Card className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold">Manage your billboard listings</h2>
                      <p className="mt-0.5 text-sm text-mute">Add boards, update pricing and availability, or hide a board from discovery.</p>
                    </div>
                    <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setTab('billboards'); setEditing(null) }}>Add billboard</Button>
                  </div>
                </Card>
              </>
            )}

            {me.user.role === 'influencer' && (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Card className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wide text-mute">Profile visibility</p>
                    <p className="mt-1 flex items-center gap-1.5 text-lg font-semibold text-ink">
                      {me.profile.is_listed ? <><CheckCircle2 className="h-4 w-4 text-forest-600" aria-hidden /> Listed publicly</> : 'Hidden'}
                    </p>
                  </Card>
                  <Card className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wide text-mute">Instagram</p>
                    <p className="mt-1 text-sm text-body">Connect your professional account to show verified followers.</p>
                  </Card>
                  <Card className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wide text-mute">YouTube</p>
                    <p className="mt-1 text-sm text-body">Connect your channel to show subscribers and analytics.</p>
                  </Card>
                </div>
                <Card className="p-6">
                  <h2 className="text-lg font-semibold">Make your creator profile stand out</h2>
                  <ol className="mt-4 space-y-3 text-sm text-body">
                    <li className="flex gap-2.5"><span className="font-semibold text-forest-700">1.</span> Add categories, languages, collaboration formats and your rate range in your profile.</li>
                    <li className="flex gap-2.5"><span className="font-semibold text-forest-700">2.</span> Connect Instagram and YouTube with read-only access. Verified numbers update when you sync.</li>
                    <li className="flex gap-2.5"><span className="font-semibold text-forest-700">3.</span> Keep your profile listed so advertisers can find and compare you.</li>
                  </ol>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => setTab('social')}>Connect socials</Button>
                    <Button variant="outline" size="sm" icon={<UserRound className="h-3.5 w-3.5" />} onClick={() => setTab('profile')}>Edit profile</Button>
                  </div>
                </Card>
              </>
            )}
          </div>
        )}

        {tab === 'profile' && (
          <div className="max-w-3xl">
            <div className="mb-5">
              <h2 className="text-xl font-bold">Your profile</h2>
              <p className="mt-1 text-sm text-mute">Keep this up to date — it is what advertisers and partners see.</p>
            </div>
            <ProfileForm me={me} onSaved={handleProfileSaved} />
          </div>
        )}

        {tab === 'billboards' && role === 'owner' && (
          <div>
            {editing !== undefined ? (
              <div className="max-w-3xl">
                <BillboardForm
                  initial={editing}
                  onCancel={() => setEditing(undefined)}
                  onSaved={(saved) => {
                    setBillboards((prev) => {
                      const exists = prev.some((b) => b.uuid === saved.uuid)
                      return exists ? prev.map((b) => (b.uuid === saved.uuid ? saved : b)) : [saved, ...prev]
                    })
                    setEditing(undefined)
                  }}
                />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">My billboards</h2>
                    <p className="mt-1 text-sm text-mute">Static OOH placements you have listed.</p>
                  </div>
                  <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing(null)}>Add billboard</Button>
                </div>

                {bbLoading ? <Spinner label="Loading your listings…" /> : billboards.length === 0 ? (
                  <EmptyState
                    className="mt-5"
                    title="No billboard listings yet"
                    description="Add your first static billboard with photos, size, availability and pricing so advertisers can discover it."
                    action={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing(null)}>Add your first billboard</Button>}
                  />
                ) : (
                  <div className="mt-5 space-y-3">
                    {billboards.map((b) => (
                      <Card key={b.uuid} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                        <div className="h-20 w-full shrink-0 overflow-hidden rounded-xl bg-forest-50 sm:w-28">
                          {b.photo_urls[0] ? (
                            <img src={b.photo_urls[0]} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold uppercase tracking-wider text-forest-700">No photo</div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate font-semibold text-ink">{b.title}</p>
                            <Badge tone={b.is_active ? 'green' : 'neutral'}>{b.is_active ? 'Listed publicly' : 'Hidden'}</Badge>
                            <Badge tone={b.availability === 'available' ? 'green' : b.availability === 'booked' ? 'amber' : 'neutral'}>
                              {AVAILABILITY_LABELS[b.availability] || b.availability}
                            </Badge>
                          </div>
                          <p className="mt-1 text-sm text-mute">{[b.city, b.state].filter(Boolean).join(', ')} · {priceLabel(b)}</p>
                          <p className="mt-0.5 text-xs text-mute">Updated {timeAgo(b.updated_at)}{b.available_from ? ` · Available from ${formatDate(b.available_from)}` : ''}</p>
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-2">
                          <a href={`/billboard/${b.uuid}`} className="inline-flex">
                            <Button variant="ghost" size="sm" icon={<ExternalLink className="h-3.5 w-3.5" />}>View</Button>
                          </a>
                          <Button variant="outline" size="sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditing(b)}>Edit</Button>
                          <Button
                            variant="danger"
                            size="sm"
                            icon={<Trash2 className="h-3.5 w-3.5" />}
                            onClick={async () => {
                              if (!window.confirm(`Delete “${b.title}”? This removes the listing from discovery.`)) return
                              try {
                                await api.deleteBillboard(b.uuid)
                                setBillboards((prev) => prev.filter((x) => x.uuid !== b.uuid))
                              } catch (err) {
                                window.alert(err instanceof ApiError ? err.message : 'Could not delete this listing.')
                              }
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {tab === 'social' && role === 'influencer' && (
          <div className="max-w-3xl">
            <SocialPanel />
          </div>
        )}

        {tab === 'compare' && role === 'advertiser' && <ComparePanel />}

        {tab === 'account' && (
          <AccountTab
            me={me}
            onSignedIn={(auth) => {
              signIn(auth)
              setMe((prev) => (prev ? { ...prev, user: auth.user } : prev))
            }}
            onSignOut={handleSignOut}
            hasRefreshToken={Boolean(stored?.refresh_token)}
          />
        )}
      </div>
    </div>
  )
}

function AccountTab({
  me,
  onSignedIn,
  onSignOut,
  hasRefreshToken,
}: {
  me: MeResponse
  onSignedIn: (auth: Awaited<ReturnType<typeof api.changePassword>>) => void
  onSignOut: () => Promise<void>
  hasRefreshToken: boolean
}) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setMessage(''); setFields({})
    if (next !== confirm) {
      setFields({ confirm_password: 'Passwords do not match.' })
      return
    }
    setBusy(true)
    try {
      const auth = await api.changePassword(current, next)
      onSignedIn(auth)
      setCurrent(''); setNext(''); setConfirm('')
      setMessage('Password updated. You are signed in on this device only.')
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
        setFields(err.fields)
      } else {
        setError('Could not change your password.')
      }
    } finally {
      setBusy(false)
    }
  }

  const signedInWithPassword = me.user.has_password
  const providerLabel = signedInWithPassword
    ? (me.user.username ? 'Username and password' : 'Email and password')
    : 'Email one-time code'

  return (
    <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
      <Card className="p-6">
        <h2 className="text-lg font-semibold">Account</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex justify-between gap-4 border-b border-line pb-3">
            <dt className="text-mute">Username</dt>
            <dd className="font-medium text-ink">{me.user.username ? `@${me.user.username}` : '—'}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line pb-3">
            <dt className="text-mute">Email</dt>
            <dd className="font-medium text-ink">{me.user.email || '—'}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line pb-3">
            <dt className="text-mute">Phone</dt>
            <dd className="font-medium text-ink">{me.user.phone || '—'}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line pb-3">
            <dt className="text-mute">Role</dt>
            <dd className="font-medium text-ink">{ROLE_LABELS[me.user.role]}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line pb-3">
            <dt className="text-mute">Email verified</dt>
            <dd className="font-medium text-ink">{me.user.email_verified ? 'Yes' : 'No'}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-mute">Sign-in methods</dt>
            <dd className="font-medium text-ink">
              {me.user.has_password
                ? (me.user.username ? 'Username and password' : 'Email and password')
                : 'Email code'}
            </dd>
          </div>
        </dl>
        <p className="mt-4 rounded-xl bg-surface px-3 py-2.5 text-xs leading-relaxed text-mute">
          Signed in using {providerLabel}. {hasRefreshToken ? 'Your session refreshes automatically.' : ''}
        </p>
        <Button variant="outline" className="mt-4" icon={<LogOut className="h-4 w-4" />} onClick={onSignOut}>Sign out of this device</Button>
      </Card>

      <Card className="p-6">
        <h2 className="text-lg font-semibold">{me.user.has_password ? 'Change password' : 'Set a password'}</h2>
        <p className="mt-0.5 text-sm text-mute">
          {me.user.has_password ? 'Use at least 8 characters.' : 'Add a password so you can sign in with a password next time.'}
        </p>
        {error && <Alert className="mt-4">{error}</Alert>}
        {message && <Alert tone="success" className="mt-4">{message}</Alert>}
        <form className="mt-4 space-y-4" onSubmit={submit} noValidate>
          <Field label={me.user.has_password ? 'Current password' : 'Current password (not set)'} htmlFor="acc-current" error={fields.current_password} required={me.user.has_password}>
            <Input id="acc-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder={me.user.has_password ? 'Current password' : 'Leave blank if you signed in by email code'} />
          </Field>
          <Field label="New password" htmlFor="acc-new" error={fields.new_password} required>
            <Input id="acc-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
          </Field>
          <Field label="Confirm new password" htmlFor="acc-confirm" error={fields.confirm_password} required>
            <Input id="acc-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </Field>
          <Button type="submit" loading={busy}>{me.user.has_password ? 'Update password' : 'Set password'}</Button>
        </form>
      </Card>
    </div>
  )
}
