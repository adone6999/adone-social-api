import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, BadgeCheck, Building2, Compass, LogIn, MapPin, Megaphone, ShieldCheck, Sparkles, UserPlus, Users,
} from 'lucide-react'
import { api } from '../lib/api'
import { useCatalog } from '../context/CatalogContext'
import { useAuth } from '../context/AuthContext'
import { Badge, Button } from '../components/ui'
import { formatNumber } from '../lib/format'

const STEPS = [
  { n: '01', title: 'Create your profile', text: 'Pick advertiser, billboard owner or influencer. Email verification keeps the directory real.' },
  { n: '02', title: 'List or connect', text: 'Owners add static billboards with photos and exact map location. Influencers connect Instagram and YouTube to verify followers and analytics.' },
  { n: '03', title: 'Discover and compare', text: 'Advertisers filter by city, category, price or audience and compare options side by side.' },
]

const AUDIENCES = [
  {
    role: 'advertiser', icon: Megaphone, title: 'For advertisers',
    text: 'Search verified static billboards across India and shortlist creators with real Instagram and YouTube numbers. Compare locations, reach, formats and pricing in one place.',
    points: ['Filter by city, category and budget', 'Compare up to four options', 'Verified social metrics, not screenshots'],
  },
  {
    role: 'owner', icon: Building2, title: 'For billboard owners',
    text: 'Publish your static OOH inventory with photos, exact map location, size, illumination, availability and pricing. Keep listings fresh and let advertisers find your boards.',
    points: ['Hoarding, unipole, gantry, bus shelter and more', 'OpenStreetMap exact location picker', 'Availability and price range controls'],
  },
  {
    role: 'influencer', icon: Sparkles, title: 'For influencers',
    text: 'One profile for your content categories, languages, location and rates — with verified Instagram and YouTube stats pulled directly from the platforms you authorise.',
    points: ['Instagram and YouTube OAuth with consent', 'Followers, media and analytics', 'Fresh data whenever you sync'],
  },
]

const ROLE_ENTRY = [
  { role: 'advertiser', label: 'Advertiser', icon: Megaphone, note: 'Email one-time code sign in' },
  { role: 'influencer', label: 'Influencer', icon: Sparkles, note: 'Username and password' },
  { role: 'owner', label: 'Space owner', icon: Building2, note: 'Username and password' },
] as const

export function Home() {
  const { user } = useAuth()
  const { catalog } = useCatalog()
  const [stats, setStats] = useState<{ billboards: number; influencers: number } | null>(null)

  useEffect(() => {
    if (!user) { setStats(null); return }
    let alive = true
    api.stats().then((s) => { if (alive) setStats(s) }).catch(() => {})
    return () => { alive = false }
  }, [user?.uuid])

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line bg-forest-950 text-forest-100">
        <div className="bg-grid-dark absolute inset-0 opacity-70" aria-hidden />
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-forest-500/25 blur-3xl" aria-hidden />
        <div className="absolute -bottom-40 left-1/3 h-96 w-96 rounded-full bg-lime/10 blur-3xl" aria-hidden />
        <div className="container-page relative grid gap-12 py-20 lg:grid-cols-[1.15fr_0.85fr] lg:py-28">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-forest-100">
              <span className="h-1.5 w-1.5 rounded-full bg-lime" /> Out-of-home advertising, creators and brands
            </span>
            <h1 className="mt-5 max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Billboards, creators and advertisers — <span className="text-lime">in one place.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-forest-100/85 sm:text-lg">
              AdOne Social connects advertisers with static OOH space and verified digital creators across India.
              Owners list their boards, influencers connect Instagram and YouTube, and advertisers compare real data.
            </p>

            {user ? (
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/discover?type=billboards">
                  <Button variant="lime" size="lg" icon={<Compass className="h-4 w-4" aria-hidden />}>Explore billboards</Button>
                </Link>
                <Link to="/discover?type=influencers">
                  <Button variant="outline" size="lg" className="border-white/20 bg-white/5 text-white hover:bg-white/10" icon={<Users className="h-4 w-4" aria-hidden />}>
                    Find creators
                  </Button>
                </Link>
                <Link to={user.role === 'admin' ? '/admin' : '/dashboard'}>
                  <Button variant="ghost" size="lg" className="text-forest-100 hover:bg-white/10 hover:text-white">
                    Open dashboard <ArrowRight className="h-4 w-4" aria-hidden />
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="mt-8">
                <p className="text-xs font-semibold uppercase tracking-wider text-forest-200">Choose how you want to continue</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {ROLE_ENTRY.map((r) => (
                    <div key={r.role} className="rounded-2xl border border-white/15 bg-white/[0.06] p-4 backdrop-blur">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-lime">
                          <r.icon className="h-4 w-4" aria-hidden />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-white">{r.label}</p>
                          <p className="text-[11px] text-forest-200">{r.note}</p>
                        </div>
                      </div>
                      <div className="mt-4 grid gap-2">
                        <Link to={`/login?role=${r.role}`} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-lime px-3 py-2 text-xs font-semibold text-forest-950 transition hover:brightness-95">
                          <LogIn className="h-3.5 w-3.5" aria-hidden /> Log in
                        </Link>
                        <Link to={`/signup?role=${r.role}`} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/10">
                          <UserPlus className="h-3.5 w-3.5" aria-hidden /> Sign up
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {user && (
              <div className="mt-10 flex flex-wrap gap-x-8 gap-y-4">
                <div>
                  <p className="text-2xl font-bold text-white">{stats ? stats.billboards.toLocaleString('en-IN') : '—'}</p>
                  <p className="text-xs uppercase tracking-wider text-forest-200">Active billboards</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">{stats ? stats.influencers.toLocaleString('en-IN') : '—'}</p>
                  <p className="text-xs uppercase tracking-wider text-forest-200">Listed creators</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">2</p>
                  <p className="text-xs uppercase tracking-wider text-forest-200">Verified social platforms</p>
                </div>
              </div>
            )}
          </div>

          <div className="relative animate-rise">
            <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur">
              <div className="flex items-center justify-between text-xs text-forest-200">
                <span>Verified creator card</span>
                <Badge tone="lime">OAuth verified</Badge>
              </div>
              <div className="mt-4 rounded-2xl bg-white p-5 text-body shadow-lift">
                <div className="flex items-center gap-3">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-forest-100 text-lg font-bold text-forest-800">A</div>
                  <div>
                    <p className="flex items-center gap-1 font-semibold text-ink">
                      AdOne Creator <BadgeCheck className="h-4 w-4 text-forest-600" aria-hidden />
                    </p>
                    <p className="flex items-center gap-1 text-xs text-mute"><MapPin className="h-3 w-3" aria-hidden /> Chennai, Tamil Nadu</p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-line bg-surface/70 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-mute">Instagram</p>
                    <p className="mt-0.5 text-lg font-bold text-ink">{formatNumber(24500)}</p>
                    <p className="text-xs text-mute">followers</p>
                  </div>
                  <div className="rounded-xl border border-line bg-surface/70 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-mute">YouTube</p>
                    <p className="mt-0.5 text-lg font-bold text-ink">{formatNumber(18000)}</p>
                    <p className="text-xs text-mute">subscribers</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge tone="green">Food & restaurant</Badge>
                  <Badge tone="green">Travel</Badge>
                  <Badge tone="neutral">Tamil · English</Badge>
                </div>
                <div className="mt-4 flex items-center gap-2 rounded-xl bg-forest-50 px-3 py-2 text-xs text-forest-800">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />
                  Counts come straight from Meta and Google. Hidden or unavailable fields show “not provided”, never zero.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Audiences */}
      <section className="container-page py-20">
        <div className="max-w-2xl">
          <Badge tone="green">Built for three roles</Badge>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">One account. One clear job.</h2>
          <p className="mt-3 text-base leading-relaxed text-body">
            Advertisers, billboard owners and influencers each get a tailored dashboard on the same platform — no mixed permissions, no clutter.
          </p>
        </div>
        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {AUDIENCES.map((a) => (
            <div key={a.role} className="flex flex-col rounded-2xl border border-line bg-white p-6 shadow-card">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-forest-50 text-forest-700">
                <a.icon className="h-5 w-5" aria-hidden />
              </span>
              <h3 className="mt-4 text-xl font-semibold">{a.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-body">{a.text}</p>
              <ul className="mt-4 space-y-2 text-sm text-body">
                {a.points.map((p) => (
                  <li key={p} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest-500" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex flex-wrap gap-3 pt-6">
                <Link to={`/signup?role=${a.role}`} className="inline-flex items-center gap-1 text-sm font-semibold text-forest-700 hover:text-forest-900">
                  Sign up as {a.role === 'owner' ? 'a space owner' : `an ${a.role}`} <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <Link to={`/login?role=${a.role}`} className="inline-flex items-center gap-1 text-sm font-semibold text-body hover:text-forest-900">
                  Log in
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-line bg-surface">
        <div className="container-page py-20">
          <h2 className="text-3xl font-bold tracking-tight">How AdOne Social works</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-2xl border border-line bg-white p-6">
                <p className="text-sm font-bold tracking-widest text-forest-500">{s.n}</p>
                <h3 className="mt-2 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-body">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Categories — only for signed-in visitors; the catalog endpoint is private. */}
      {user && (
        <section className="container-page py-20">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Badge tone="green">Browse by category</Badge>
              <h2 className="mt-3 text-3xl font-bold tracking-tight">Find the right format or audience</h2>
            </div>
            <Link to="/discover" className="text-sm font-semibold text-forest-700 hover:text-forest-900">Open full discover →</Link>
          </div>
          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-mute">Static billboards</h3>
              <div className="mt-4 flex flex-wrap gap-2">
                {catalog.billboard_categories.map((c) => (
                  <Link key={c.value} to={`/discover?type=billboards&category=${c.value}`} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-body shadow-sm transition hover:border-forest-300 hover:bg-forest-50 hover:text-forest-800">
                    {c.label}
                  </Link>
                ))}
              </div>
            </div>
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-mute">Creator categories</h3>
              <div className="mt-4 flex flex-wrap gap-2">
                {catalog.influencer_categories.slice(0, 12).map((c) => (
                  <Link key={c.value} to={`/discover?type=influencers&category=${c.value}`} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-body shadow-sm transition hover:border-forest-300 hover:bg-forest-50 hover:text-forest-800">
                    {c.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="container-page pb-4">
        <div className="relative overflow-hidden rounded-3xl bg-forest-900 px-6 py-14 text-center sm:px-12">
          <div className="bg-grid-dark absolute inset-0 opacity-60" aria-hidden />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-3xl font-bold text-white sm:text-4xl">Ready to be found?</h2>
            <p className="mt-3 text-base text-forest-100/85">
              Create a free account, complete your profile and start connecting with brands, owners and creators on AdOne.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {user ? (
                <>
                  <Link to={user.role === 'admin' ? '/admin' : '/dashboard'}>
                    <Button variant="lime" size="lg">Go to your dashboard</Button>
                  </Link>
                  <Link to="/discover?type=billboards">
                    <Button variant="outline" size="lg" className="border-white/20 bg-white/5 text-white hover:bg-white/10">Browse listings</Button>
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/signup?role=advertiser">
                    <Button variant="lime" size="lg">Sign up as advertiser</Button>
                  </Link>
                  <Link to="/signup?role=influencer">
                    <Button variant="outline" size="lg" className="border-white/20 bg-white/5 text-white hover:bg-white/10">Sign up as influencer</Button>
                  </Link>
                  <Link to="/signup?role=owner">
                    <Button variant="outline" size="lg" className="border-white/20 bg-white/5 text-white hover:bg-white/10">Sign up as owner</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
