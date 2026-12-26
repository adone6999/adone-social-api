import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  Building2, Eye, LogOut, Megaphone, RefreshCw, Search, ShieldCheck, Sparkles, UserRound, Users, X,
} from 'lucide-react'
import { api, ApiError, getStoredAuth } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import type {
  AdminOverview, AdminSocialAccount, AdminUser, Billboard, PageMeta,
} from '../lib/types'
import {
  Alert, Avatar, Badge, Button, Card, EmptyState, Field, Input, Select, Spinner, cx,
} from '../components/ui'
import {
  AVAILABILITY_LABELS, PLATFORM_LABELS, ROLE_LABELS, formatDate, formatNumber, priceLabel, timeAgo,
} from '../lib/format'

type TabId = 'overview' | 'users' | 'billboards' | 'social' | 'account'

const ROLE_TONES: Record<string, 'green' | 'blue' | 'amber' | 'neutral' | 'red'> = {
  admin: 'red', advertiser: 'blue', owner: 'green', influencer: 'amber',
}

function jsonBlock(value: unknown): string {
  try { return JSON.stringify(value, null, 2) } catch { return String(value) }
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-line py-2 last:border-0 sm:flex-row sm:justify-between sm:gap-6">
      <dt className="text-xs font-medium uppercase tracking-wide text-mute">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-ink sm:text-right">{children}</dd>
    </div>
  )
}

export function Admin() {
  const { user, signIn, signOut } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<TabId>('overview')

  const [overview, setOverview] = useState<AdminOverview | null>(null)
  const [overviewError, setOverviewError] = useState('')

  const [users, setUsers] = useState<AdminUser[]>([])
  const [userMeta, setUserMeta] = useState<PageMeta>({})
  const [userLoading, setUserLoading] = useState(false)
  const [userError, setUserError] = useState('')
  const [userQuery, setUserQuery] = useState('')
  const [userRole, setUserRole] = useState('')
  const [userStatus, setUserStatus] = useState('')
  const [userPage, setUserPage] = useState(1)

  const [billboards, setBillboards] = useState<Billboard[]>([])
  const [bbMeta, setBbMeta] = useState<PageMeta>({})
  const [bbLoading, setBbLoading] = useState(false)
  const [bbError, setBbError] = useState('')
  const [bbQuery, setBbQuery] = useState('')
  const [bbActive, setBbActive] = useState('')
  const [bbPage, setBbPage] = useState(1)

  const [socials, setSocials] = useState<AdminSocialAccount[]>([])
  const [socialLoading, setSocialLoading] = useState(false)
  const [socialError, setSocialError] = useState('')

  const [detail, setDetail] = useState<AdminUser | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')

  const loadOverview = useCallback(async () => {
    setOverviewError('')
    try {
      setOverview(await api.adminOverview())
    } catch (err) {
      setOverviewError(err instanceof ApiError ? err.message : 'Could not load the overview.')
    }
  }, [])

  const loadUsers = useCallback(async () => {
    setUserLoading(true); setUserError('')
    try {
      const res = await api.adminUsers({
        q: userQuery.trim() || undefined, role: userRole || undefined,
        status: userStatus || undefined, page: userPage, per_page: 25,
      })
      setUsers(res.items)
      setUserMeta(res.meta)
    } catch (err) {
      setUserError(err instanceof ApiError ? err.message : 'Could not load users.')
    } finally {
      setUserLoading(false)
    }
  }, [userQuery, userRole, userStatus, userPage])

  const loadBillboards = useCallback(async () => {
    setBbLoading(true); setBbError('')
    try {
      const res = await api.adminBillboards({
        q: bbQuery.trim() || undefined, active: bbActive || undefined,
        page: bbPage, per_page: 25,
      })
      setBillboards(res.items)
      setBbMeta(res.meta)
    } catch (err) {
      setBbError(err instanceof ApiError ? err.message : 'Could not load billboards.')
    } finally {
      setBbLoading(false)
    }
  }, [bbQuery, bbActive, bbPage])

  const loadSocials = useCallback(async () => {
    setSocialLoading(true); setSocialError('')
    try {
      setSocials(await api.adminSocialAccounts())
    } catch (err) {
      setSocialError(err instanceof ApiError ? err.message : 'Could not load social accounts.')
    } finally {
      setSocialLoading(false)
    }
  }, [])

  useEffect(() => { if (user?.role === 'admin') void loadOverview() }, [user?.role, loadOverview])
  useEffect(() => { if (user?.role === 'admin' && tab === 'users') void loadUsers() }, [user?.role, tab, loadUsers])
  useEffect(() => { if (user?.role === 'admin' && tab === 'billboards') void loadBillboards() }, [user?.role, tab, loadBillboards])
  useEffect(() => { if (user?.role === 'admin' && tab === 'social') void loadSocials() }, [user?.role, tab, loadSocials])

  if (!user) {
    return <Navigate to="/login" replace state={{ from: '/admin' }} />
  }
  if (user.role !== 'admin') {
    return <Navigate to="/dashboard" replace />
  }

  const openUser = async (uuid: string) => {
    setDetail(null); setDetailError(''); setDetailLoading(true)
    try {
      setDetail(await api.adminUser(uuid))
    } catch (err) {
      setDetailError(err instanceof ApiError ? err.message : 'Could not load this user.')
    } finally {
      setDetailLoading(false)
    }
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/', { replace: true })
  }

  const tabs: Array<{ id: TabId; label: string; icon: typeof Users }> = [
    { id: 'overview', label: 'Overview', icon: ShieldCheck },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'billboards', label: 'Billboards', icon: Building2 },
    { id: 'social', label: 'Social accounts', icon: Sparkles },
    { id: 'account', label: 'Account', icon: UserRound },
  ]

  return (
    <div className="bg-surface/50">
      <div className="border-b border-line bg-white">
        <div className="container-page py-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-red-600">Admin dashboard</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">All AdOne Social details</h1>
              <p className="mt-1 text-sm text-mute">
                Signed in as {user.full_name} (@{user.username}) · full read-only view of accounts, profiles, listings and connected socials
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => {
                void loadOverview()
                if (tab === 'users') void loadUsers()
                if (tab === 'billboards') void loadBillboards()
                if (tab === 'social') void loadSocials()
              }}>
                Refresh
              </Button>
              <Button variant="ghost" size="sm" icon={<LogOut className="h-3.5 w-3.5" />} onClick={handleSignOut}>Sign out</Button>
            </div>
          </div>

          <div className="mt-6 -mb-px flex gap-1 overflow-x-auto border-b border-line">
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
        {tab === 'overview' && (
          <div className="space-y-6">
            {overviewError && <Alert>{overviewError}</Alert>}
            {!overview && !overviewError ? <Spinner label="Loading overview…" /> : overview && (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <StatCard label="Total users" value={overview.users_total} sub={`${overview.users_active} active · ${overview.users_suspended} suspended`} />
                  <StatCard label="Profiles" value={overview.profiles_total} sub="One profile row per account" />
                  <StatCard label="Billboards" value={overview.billboards_total} sub={`${overview.billboards_active} listed publicly`} />
                  <StatCard label="Social accounts" value={overview.social_accounts_total} sub={`${overview.social_accounts_connected} connected`} />
                </div>
                <Card className="p-6">
                  <h2 className="text-lg font-semibold">Users by role</h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-4">
                    {(['admin', 'advertiser', 'owner', 'influencer'] as const).map((r) => (
                      <div key={r} className="rounded-xl border border-line bg-surface/60 p-4">
                        <div className="flex items-center gap-2">
                          {r === 'admin' ? <ShieldCheck className="h-4 w-4 text-red-600" aria-hidden />
                            : r === 'advertiser' ? <Megaphone className="h-4 w-4 text-sky-700" aria-hidden />
                              : r === 'owner' ? <Building2 className="h-4 w-4 text-forest-700" aria-hidden />
                                : <Sparkles className="h-4 w-4 text-amber-700" aria-hidden />}
                          <p className="text-sm font-medium text-body">{ROLE_LABELS[r]}</p>
                        </div>
                        <p className="mt-2 text-3xl font-bold text-ink">{overview.users_by_role[r] || 0}</p>
                      </div>
                    ))}
                  </div>
                </Card>
                <Card className="p-6">
                  <h2 className="text-lg font-semibold">Metric snapshots</h2>
                  <p className="mt-1 text-sm text-mute">Append-only verified metric history rows stored across all connected accounts.</p>
                  <p className="mt-4 text-3xl font-bold text-ink">{overview.metric_snapshots_total}</p>
                </Card>
              </>
            )}
          </div>
        )}

        {tab === 'users' && (
          <div className="space-y-5">
            <Card className="p-5">
              <form
                className="grid gap-4 md:grid-cols-[1fr_180px_180px_auto] md:items-end"
                onSubmit={(e) => { e.preventDefault(); setUserPage(1); void loadUsers() }}
              >
                <Field label="Search users" htmlFor="admin-user-q">
                  <Input id="admin-user-q" value={userQuery} onChange={(e) => setUserQuery(e.target.value)} placeholder="Name, username, email or phone" />
                </Field>
                <Field label="Role" htmlFor="admin-user-role">
                  <Select id="admin-user-role" value={userRole} onChange={(e) => { setUserRole(e.target.value); setUserPage(1) }}>
                    <option value="">All roles</option>
                    <option value="admin">Admin</option>
                    <option value="advertiser">Advertiser</option>
                    <option value="owner">Space owner</option>
                    <option value="influencer">Influencer</option>
                  </Select>
                </Field>
                <Field label="Status" htmlFor="admin-user-status">
                  <Select id="admin-user-status" value={userStatus} onChange={(e) => { setUserStatus(e.target.value); setUserPage(1) }}>
                    <option value="">All statuses</option>
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </Select>
                </Field>
                <Button type="submit" icon={<Search className="h-4 w-4" />}>Search</Button>
              </form>
            </Card>

            {userError && <Alert>{userError}</Alert>}
            {userLoading ? <Spinner label="Loading users…" /> : users.length === 0 ? (
              <EmptyState title="No users match these filters" description="Try clearing the search or role filter." />
            ) : (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1000px] text-left text-sm">
                    <thead className="border-b border-line bg-surface/70 text-xs uppercase tracking-wide text-mute">
                      <tr>
                        <th className="px-4 py-3 font-semibold">User</th>
                        <th className="px-4 py-3 font-semibold">Role</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Profile</th>
                        <th className="px-4 py-3 font-semibold">Billboards</th>
                        <th className="px-4 py-3 font-semibold">Socials</th>
                        <th className="px-4 py-3 font-semibold">Joined</th>
                        <th className="px-4 py-3 font-semibold text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {users.map((u) => (
                        <tr key={u.uuid} className="align-top hover:bg-surface/40">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-ink">{u.full_name}</p>
                            <p className="text-xs text-mute">@{u.username || '—'}</p>
                            {u.email && <p className="text-xs text-mute">{u.email}</p>}
                            {u.phone && <p className="text-xs text-mute">{u.phone}</p>}
                          </td>
                          <td className="px-4 py-3"><Badge tone={ROLE_TONES[u.role] || 'neutral'}>{ROLE_LABELS[u.role] || u.role}</Badge></td>
                          <td className="px-4 py-3"><Badge tone={u.status === 'active' ? 'green' : 'red'}>{u.status}</Badge></td>
                          <td className="px-4 py-3 text-xs text-body">
                            {u.profile ? (
                              <>
                                <p className="font-medium text-ink">{u.profile.display_name || '(no display name)'}</p>
                                <p>{[u.profile.city, u.profile.state].filter(Boolean).join(', ') || 'No location'}</p>
                                {u.profile.company_name && <p>{u.profile.company_name}</p>}
                                <p className="text-mute">{u.profile.is_listed ? 'Listed' : 'Hidden'}</p>
                              </>
                            ) : <span className="text-mute">No profile row</span>}
                          </td>
                          <td className="px-4 py-3 font-medium text-ink">{u.billboard_count}</td>
                          <td className="px-4 py-3 text-xs">
                            {u.social_accounts.length === 0 ? <span className="text-mute">None</span> : (
                              <div className="space-y-1">
                                {u.social_accounts.map((a) => (
                                  <p key={a.uuid} className="text-body">
                                    {PLATFORM_LABELS[a.platform] || a.platform} <span className="font-medium text-ink">@{a.username || a.display_name}</span>
                                    {' '}· {a.followers === null ? 'hidden' : `${formatNumber(a.followers)} followers`}
                                    {' '}<span className={a.status === 'connected' ? 'text-forest-700' : 'text-red-600'}>({a.status})</span>
                                  </p>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-mute">{formatDate(u.created_at)}</td>
                          <td className="px-4 py-3 text-right">
                            <Button variant="outline" size="sm" icon={<Eye className="h-3.5 w-3.5" />} onClick={() => void openUser(u.uuid)}>View</Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pager meta={userMeta} page={userPage} onPage={setUserPage} />
              </Card>
            )}
          </div>
        )}

        {tab === 'billboards' && (
          <div className="space-y-5">
            <Card className="p-5">
              <form
                className="grid gap-4 md:grid-cols-[1fr_200px_auto] md:items-end"
                onSubmit={(e) => { e.preventDefault(); setBbPage(1); void loadBillboards() }}
              >
                <Field label="Search billboards" htmlFor="admin-bb-q">
                  <Input id="admin-bb-q" value={bbQuery} onChange={(e) => setBbQuery(e.target.value)} placeholder="Title, city, state or owner" />
                </Field>
                <Field label="Visibility" htmlFor="admin-bb-active">
                  <Select id="admin-bb-active" value={bbActive} onChange={(e) => { setBbActive(e.target.value); setBbPage(1) }}>
                    <option value="">All</option>
                    <option value="true">Listed publicly</option>
                    <option value="false">Hidden</option>
                  </Select>
                </Field>
                <Button type="submit" icon={<Search className="h-4 w-4" />}>Search</Button>
              </form>
            </Card>
            {bbError && <Alert>{bbError}</Alert>}
            {bbLoading ? <Spinner label="Loading billboards…" /> : billboards.length === 0 ? (
              <EmptyState title="No billboard listings yet" />
            ) : (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="border-b border-line bg-surface/70 text-xs uppercase tracking-wide text-mute">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Billboard</th>
                        <th className="px-4 py-3 font-semibold">Owner</th>
                        <th className="px-4 py-3 font-semibold">Location</th>
                        <th className="px-4 py-3 font-semibold">Price</th>
                        <th className="px-4 py-3 font-semibold">Availability</th>
                        <th className="px-4 py-3 font-semibold">Visibility</th>
                        <th className="px-4 py-3 font-semibold">Updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {billboards.map((b) => (
                        <tr key={b.uuid} className="align-top">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-ink">{b.title}</p>
                            <p className="text-xs text-mute">{b.category} · {b.width_ft ?? '—'} × {b.height_ft ?? '—'} ft {b.illuminated ? '· illuminated' : ''}</p>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {b.owner ? (
                              <>
                                <p className="font-medium text-ink">{b.owner.display_name || b.owner.company_name}</p>
                                <p className="text-mute">{b.owner.company_name}</p>
                                <p className="text-mute">{[b.owner.city, b.owner.state].filter(Boolean).join(', ')}</p>
                              </>
                            ) : <span className="text-mute">Unknown</span>}
                          </td>
                          <td className="px-4 py-3 text-xs text-body">
                            <p>{b.city}, {b.state}</p>
                            <p className="text-mute">{b.address}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-body">{priceLabel(b)}</td>
                          <td className="px-4 py-3"><Badge tone={b.availability === 'available' ? 'green' : b.availability === 'booked' ? 'amber' : 'neutral'}>{AVAILABILITY_LABELS[b.availability] || b.availability}</Badge></td>
                          <td className="px-4 py-3"><Badge tone={b.is_active ? 'green' : 'neutral'}>{b.is_active ? 'Listed' : 'Hidden'}</Badge></td>
                          <td className="px-4 py-3 text-xs text-mute">{timeAgo(b.updated_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pager meta={bbMeta} page={bbPage} onPage={setBbPage} />
              </Card>
            )}
          </div>
        )}

        {tab === 'social' && (
          <div className="space-y-5">
            {socialError && <Alert>{socialError}</Alert>}
            {socialLoading ? <Spinner label="Loading social accounts…" /> : socials.length === 0 ? (
              <EmptyState title="No social accounts connected yet" description="Connect Instagram or YouTube from an influencer dashboard to see verified data here." />
            ) : (
              <div className="space-y-4">
                {socials.map((a) => (
                  <Card key={a.uuid} className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <Avatar src={a.profile_image_url || undefined} name={a.display_name || a.username} className="h-11 w-11" />
                        <div>
                          <p className="font-semibold text-ink">
                            {PLATFORM_LABELS[a.platform] || a.platform} · @{a.username || a.display_name}
                          </p>
                          <p className="text-xs text-mute">
                            {a.user_full_name} ({a.user_username ? `@${a.user_username}` : a.user_email || 'no username'}) · {ROLE_LABELS[a.user_role || ''] || a.user_role}
                          </p>
                          <p className="mt-1 text-xs text-mute">
                            Connected {formatDate(a.connected_at)} · Last synced {timeAgo(a.last_synced_at)} · Token {a.has_access_token ? 'stored (encrypted)' : 'not stored'}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={a.status === 'connected' ? 'green' : 'red'}>{a.status}</Badge>
                        {a.user_role !== 'admin' && a.user_uuid && (
                          <Button variant="outline" size="sm" icon={<Eye className="h-3.5 w-3.5" />} onClick={() => void openUser(a.user_uuid!)}>User details</Button>
                        )}
                      </div>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-4">
                      <MiniStat label="Followers / subscribers" value={a.followers === null ? 'Hidden' : formatNumber(a.followers)} />
                      <MiniStat label="Posts / videos" value={a.media_count === null ? '—' : formatNumber(a.media_count)} />
                      <MiniStat label="Scopes" value={a.scopes.length ? a.scopes.join(', ') : 'None'} />
                      <MiniStat label="Expires" value={a.access_token_expires_at ? formatDate(a.access_token_expires_at) : '—'} />
                    </div>
                    {a.last_error && <Alert className="mt-4">{a.last_error}</Alert>}
                    <div className="mt-4 grid gap-3 lg:grid-cols-3">
                      <DataDetails title="Profile data" value={a.profile} />
                      <DataDetails title="Analytics data" value={a.analytics} />
                      <DataDetails title={`Media (${Array.isArray(a.media) ? a.media.length : 0})`} value={a.media} />
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'account' && (
          <AdminAccount
            onSignedIn={(auth) => {
              signIn(auth)
            }}
            onSignOut={handleSignOut}
            hasRefreshToken={Boolean(getStoredAuth()?.refresh_token)}
          />
        )}
      </div>

      {(detail || detailLoading || detailError) && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-forest-950/50 p-4 backdrop-blur-sm sm:p-8" role="dialog" aria-modal="true" aria-label="User details">
          <div className="w-full max-w-4xl rounded-2xl border border-line bg-white shadow-lift">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-2xl border-b border-line bg-white px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-forest-600">User details</p>
                <h2 className="text-lg font-bold text-ink">{detail ? detail.full_name : 'Loading…'}</h2>
              </div>
              <button type="button" className="rounded-lg p-2 text-mute hover:bg-surface hover:text-ink" onClick={() => { setDetail(null); setDetailError('') }} aria-label="Close details">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5">
              {detailLoading && <Spinner label="Loading full user details…" />}
              {detailError && <Alert>{detailError}</Alert>}
              {detail && <UserDetail detail={detail} />}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <Card className="p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-mute">{label}</p>
      <p className="mt-1 text-3xl font-bold text-ink">{value}</p>
      <p className="mt-1 text-xs text-mute">{sub}</p>
    </Card>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface/60 px-3 py-2.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-mute">{label}</p>
      <p className="mt-0.5 break-words text-sm font-semibold text-ink">{value}</p>
    </div>
  )
}

function DataDetails({ title, value }: { title: string; value: unknown }) {
  return (
    <details className="rounded-xl border border-line bg-surface/40 p-3">
      <summary className="cursor-pointer text-xs font-semibold text-ink">{title}</summary>
      <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-white p-2 text-[11px] leading-relaxed text-body">{jsonBlock(value)}</pre>
    </details>
  )
}

function Pager({ meta, page, onPage }: { meta: PageMeta; page: number; onPage: (p: number) => void }) {
  const totalPages = meta.total_pages || 0
  if (totalPages <= 1) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-mute">
      <p>Page {page} of {totalPages} · {meta.total ?? 0} total</p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </div>
  )
}

function UserDetail({ detail }: { detail: AdminUser }) {
  const p = detail.profile
  const billboards = detail.billboards || []
  return (
    <div className="space-y-6">
      <section>
        <h3 className="text-sm font-semibold text-ink">Account</h3>
        <dl className="mt-2 rounded-xl border border-line px-4 py-1">
          <DetailRow label="UUID">{detail.uuid}</DetailRow>
          <DetailRow label="Full name">{detail.full_name}</DetailRow>
          <DetailRow label="Username">{detail.username || '—'}</DetailRow>
          <DetailRow label="Email">{detail.email || '—'}</DetailRow>
          <DetailRow label="Phone">{detail.phone || '—'}</DetailRow>
          <DetailRow label="Role"><Badge tone={ROLE_TONES[detail.role] || 'neutral'}>{ROLE_LABELS[detail.role] || detail.role}</Badge></DetailRow>
          <DetailRow label="Status"><Badge tone={detail.status === 'active' ? 'green' : 'red'}>{detail.status}</Badge></DetailRow>
          <DetailRow label="Password set">{detail.has_password ? 'Yes' : 'No'}</DetailRow>
          <DetailRow label="Email verified">{detail.email_verified ? 'Yes' : 'No'}</DetailRow>
          <DetailRow label="Created">{formatDate(detail.created_at)}</DetailRow>
          <DetailRow label="Updated">{timeAgo(detail.updated_at)}</DetailRow>
        </dl>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-ink">Profile</h3>
        {!p ? <p className="mt-2 text-sm text-mute">No profile row exists for this account.</p> : (
          <dl className="mt-2 rounded-xl border border-line px-4 py-1">
            <DetailRow label="Display name">{p.display_name || '—'}</DetailRow>
            <DetailRow label="Company / industry">{[p.company_name, p.industry].filter(Boolean).join(' · ') || '—'}</DetailRow>
            <DetailRow label="Bio"><span className="whitespace-pre-line">{p.bio || '—'}</span></DetailRow>
            <DetailRow label="Location">{[p.city, p.state, p.country].filter(Boolean).join(', ') || '—'}</DetailRow>
            <DetailRow label="Website">{p.website || '—'}</DetailRow>
            <DetailRow label="Avatar">{p.avatar_url || '—'}</DetailRow>
            <DetailRow label="Categories">{p.content_categories.length ? p.content_categories.join(', ') : '—'}</DetailRow>
            <DetailRow label="Languages">{p.languages.length ? p.languages.join(', ') : '—'}</DetailRow>
            <DetailRow label="Collaborations">{p.collaboration_types.length ? p.collaboration_types.join(', ') : '—'}</DetailRow>
            <DetailRow label="Rate range">
              {p.rate_min === null && p.rate_max === null ? '—'
                : `₹${p.rate_min ?? '—'} – ₹${p.rate_max ?? '—'}`}
            </DetailRow>
            <DetailRow label="Listed publicly">{p.is_listed ? 'Yes' : 'No'}</DetailRow>
            <DetailRow label="Profile updated">{timeAgo(p.updated_at)}</DetailRow>
          </dl>
        )}
      </section>

      <section>
        <h3 className="text-sm font-semibold text-ink">Billboards ({billboards.length})</h3>
        {billboards.length === 0 ? <p className="mt-2 text-sm text-mute">No billboard listings.</p> : (
          <div className="mt-2 space-y-2">
            {billboards.map((b) => (
              <div key={b.uuid} className="rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-ink">{b.title}</p>
                  <Badge tone={b.is_active ? 'green' : 'neutral'}>{b.is_active ? 'Listed' : 'Hidden'}</Badge>
                  <Badge tone={b.availability === 'available' ? 'green' : b.availability === 'booked' ? 'amber' : 'neutral'}>{AVAILABILITY_LABELS[b.availability] || b.availability}</Badge>
                </div>
                <p className="mt-1 text-xs text-body">
                  {b.category} · {b.width_ft ?? '—'} × {b.height_ft ?? '—'} ft {b.illuminated ? '· illuminated' : ''} · {priceLabel(b)}
                </p>
                <p className="mt-0.5 text-xs text-mute">{[b.address, b.city, b.state, b.pincode].filter(Boolean).join(', ')}</p>
                <p className="mt-0.5 text-xs text-mute">Updated {timeAgo(b.updated_at)} · {b.photo_urls.length} photo(s)</p>
                {b.description && <p className="mt-1 whitespace-pre-line text-xs text-body">{b.description}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h3 className="text-sm font-semibold text-ink">Connected social accounts ({detail.social_accounts.length})</h3>
        {detail.social_accounts.length === 0 ? <p className="mt-2 text-sm text-mute">No connected social accounts.</p> : (
          <div className="mt-2 space-y-3">
            {detail.social_accounts.map((a) => (
              <div key={a.uuid} className="rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Avatar src={a.profile_image_url || undefined} name={a.display_name || a.username} className="h-9 w-9" />
                    <div>
                      <p className="text-sm font-semibold text-ink">{PLATFORM_LABELS[a.platform] || a.platform} · @{a.username || a.display_name}</p>
                      <p className="text-xs text-mute">Platform user id {a.platform_user_id}</p>
                    </div>
                  </div>
                  <Badge tone={a.status === 'connected' ? 'green' : 'red'}>{a.status}</Badge>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-4">
                  <MiniStat label="Followers / subscribers" value={a.followers === null ? 'Hidden' : formatNumber(a.followers)} />
                  <MiniStat label="Media count" value={a.media_count === null ? '—' : formatNumber(a.media_count)} />
                  <MiniStat label="Last synced" value={timeAgo(a.last_synced_at)} />
                  <MiniStat label="Token expiry" value={a.access_token_expires_at ? formatDate(a.access_token_expires_at) : '—'} />
                </div>
                <p className="mt-2 text-xs text-mute">Scopes: {a.scopes.length ? a.scopes.join(', ') : 'None'} · Connected {formatDate(a.connected_at)} · Access token stored: {a.has_access_token ? 'yes (encrypted)' : 'no'}</p>
                {a.last_error && <Alert className="mt-2">{a.last_error}</Alert>}
                <div className="mt-3 grid gap-2 lg:grid-cols-3">
                  <DataDetails title="Profile JSON" value={a.profile} />
                  <DataDetails title="Analytics JSON" value={a.analytics} />
                  <DataDetails title={`Media (${Array.isArray(a.media) ? a.media.length : 0})`} value={a.media} />
                </div>
                {a.snapshots && a.snapshots.length > 0 && (
                  <details className="mt-2 rounded-xl border border-line bg-surface/40 p-3">
                    <summary className="cursor-pointer text-xs font-semibold text-ink">Metric snapshots ({a.snapshots.length}, newest first)</summary>
                    <div className="mt-2 max-h-56 overflow-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="text-mute">
                          <tr>
                            <th className="py-1 pr-2 font-medium">Captured</th>
                            <th className="py-1 pr-2 font-medium">Provenance</th>
                            <th className="py-1 pr-2 font-medium">Followers</th>
                            <th className="py-1 pr-2 font-medium">Subscribers</th>
                            <th className="py-1 pr-2 font-medium">Media</th>
                            <th className="py-1 font-medium">Error</th>
                          </tr>
                        </thead>
                        <tbody>
                          {a.snapshots.map((sn) => (
                            <tr key={sn.id} className="border-t border-line">
                              <td className="py-1 pr-2">{formatDate(sn.captured_at)}</td>
                              <td className="py-1 pr-2">{sn.provenance}</td>
                              <td className="py-1 pr-2">{sn.followers === null ? '—' : formatNumber(sn.followers)}</td>
                              <td className="py-1 pr-2">{sn.subscribers === null ? '—' : formatNumber(sn.subscribers)}</td>
                              <td className="py-1 pr-2">{sn.media_count === null ? '—' : formatNumber(sn.media_count)}</td>
                              <td className="py-1">{sn.error || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function AdminAccount({
  onSignedIn,
  onSignOut,
  hasRefreshToken,
}: {
  onSignedIn: (auth: Awaited<ReturnType<typeof api.changePassword>>) => void
  onSignOut: () => Promise<void>
  hasRefreshToken: boolean
}) {
  const { user } = useAuth()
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

  return (
    <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
      <Card className="p-6">
        <h2 className="text-lg font-semibold">Admin account</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex justify-between gap-4 border-b border-line pb-3">
            <dt className="text-mute">Full name</dt>
            <dd className="font-medium text-ink">{user?.full_name}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line pb-3">
            <dt className="text-mute">Username</dt>
            <dd className="font-medium text-ink">@{user?.username}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line pb-3">
            <dt className="text-mute">Role</dt>
            <dd className="font-medium text-ink">{ROLE_LABELS[user?.role || ''] || user?.role}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-mute">Session</dt>
            <dd className="font-medium text-ink">{hasRefreshToken ? 'Refreshes automatically' : 'Current device'}</dd>
          </div>
        </dl>
        <Button variant="outline" className="mt-4" icon={<LogOut className="h-4 w-4" />} onClick={onSignOut}>Sign out of this device</Button>
      </Card>

      <Card className="p-6">
        <h2 className="text-lg font-semibold">Change admin password</h2>
        <p className="mt-0.5 text-sm text-mute">Use at least 8 characters. All other sessions are signed out.</p>
        {error && <Alert className="mt-4">{error}</Alert>}
        {message && <Alert tone="success" className="mt-4">{message}</Alert>}
        <form className="mt-4 space-y-4" onSubmit={submit} noValidate>
          <Field label="Current password" htmlFor="admin-acc-current" error={fields.current_password} required>
            <Input id="admin-acc-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
          </Field>
          <Field label="New password" htmlFor="admin-acc-new" error={fields.new_password} required>
            <Input id="admin-acc-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
          </Field>
          <Field label="Confirm new password" htmlFor="admin-acc-confirm" error={fields.confirm_password} required>
            <Input id="admin-acc-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </Field>
          <Button type="submit" loading={busy}>Update password</Button>
        </form>
      </Card>
    </div>
  )
}
