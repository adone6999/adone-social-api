import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import {
  ArrowRight, ArrowUpRight, ChevronDown, LayoutDashboard, LogIn, LogOut, Menu, UserPlus, X,
} from 'lucide-react'
import { apps } from '../../config/site'
import { Logo, buttonClass } from '../ui'
import { useAuth } from '../../../context/AuthContext'
import { ROLE_LABELS } from '../../../lib/format'
import type { User } from '../../../lib/types'
import centerIcon from '../../assets/center-icon.png'
import fielderIcon from '../../assets/fielders-icon.png'

const nav = [
  { to: '/advertisers', label: 'Advertisers' },
  { to: '/site-owners', label: 'Site owners' },
  { to: '/social', label: 'AdOne Social' },
  { to: '/#how-it-works', label: 'How it works' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
]

const appLinks = [
  { ...apps.center, icon: centerIcon, who: 'I advertise' },
  { ...apps.fielder, icon: fielderIcon, who: 'I own ad space' },
]

const SOCIAL_ROOTS = ['/social', '/login', '/signup', '/discover', '/billboard', '/profile', '/dashboard', '/admin']

function isSocialArea(pathname: string) {
  return SOCIAL_ROOTS.some((root) => pathname === root || pathname.startsWith(`${root}/`))
}

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const { user, signOut } = useAuth()
  const inSocial = isSocialArea(location.pathname)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close the mobile menu whenever the route changes.
  useEffect(() => setMenuOpen(false), [location.pathname, location.hash])

  useEffect(() => {
    document.documentElement.style.overflow = menuOpen ? 'hidden' : ''
  }, [menuOpen])

  const onSignOut = () => { void signOut() }

  return (
    <header
      className={`sticky top-0 z-50 border-b bg-white/90 backdrop-blur-xl transition-[border-color,box-shadow] ${
        scrolled ? 'border-line shadow-[0_1px_12px_-6px_rgb(12_23_18/0.12)]' : 'border-transparent'
      }`}
    >
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {nav.map((item) =>
            item.to.includes('#') ? (
              <Link key={item.to} to={item.to} className="rounded-lg px-3 py-2 text-sm font-medium text-body transition-colors hover:bg-surface hover:text-ink">
                {item.label}
              </Link>
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => {
                  const active = isActive || (item.to === '/social' && inSocial)
                  return `rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-surface hover:text-ink ${active ? 'text-forest-700' : 'text-body'}`
                }}
              >
                {item.label}
              </NavLink>
            ),
          )}
        </nav>

        <div className="flex items-center gap-2">
          {user ? <AccountMenu user={user} onSignOut={onSignOut} /> : <SignIn />}
          {!user && <GetTheApp />}
          <button
            type="button"
            className="grid h-10 w-10 place-items-center rounded-lg text-ink hover:bg-surface lg:hidden"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {inSocial && user && <SocialNav pathname={location.pathname} search={location.search} role={user.role} />}

      {menuOpen && (
        <div id="mobile-menu" className="h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-white lg:hidden">
          <nav aria-label="Mobile" className="container-page flex flex-col py-4">
            {nav.map((item) => (
              <Link key={item.to} to={item.to} className="border-b border-line py-4 text-base font-medium text-ink">
                {item.label}
              </Link>
            ))}
          </nav>
          {user ? (
            <div className="container-page border-b border-line py-5">
              <p className="text-xs font-semibold tracking-[0.12em] text-mute uppercase">Signed in</p>
              <p className="mt-1 text-sm font-semibold text-ink">{user.full_name}</p>
              <p className="text-xs text-mute">{ROLE_LABELS[user.role] || user.role}</p>
              <div className="mt-3 grid gap-2">
                <Link to={user.role === 'admin' ? '/admin' : '/dashboard'} className="rounded-xl bg-forest-700 px-4 py-2.5 text-center text-sm font-semibold text-white">
                  {user.role === 'admin' ? 'Open admin dashboard' : 'Open dashboard'}
                </Link>
                <div className="grid grid-cols-2 gap-2">
                  <Link to="/discover?type=billboards" className="rounded-xl border border-line px-3 py-2 text-center text-sm font-medium text-ink">
                    Billboards
                  </Link>
                  <Link to="/discover?type=influencers" className="rounded-xl border border-line px-3 py-2 text-center text-sm font-medium text-ink">
                    Creators
                  </Link>
                </div>
                <button type="button" onClick={onSignOut} className="inline-flex items-center justify-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-body">
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </div>
            </div>
          ) : (
            <div className="container-page border-b border-line py-5">
              <p className="text-xs font-semibold tracking-[0.12em] text-mute uppercase">AdOne Social</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link to="/login" className="rounded-xl border border-line px-4 py-2.5 text-center text-sm font-semibold text-ink">
                  Sign in
                </Link>
                <Link to="/signup?role=advertiser" className="rounded-xl bg-forest-700 px-4 py-2.5 text-center text-sm font-semibold text-white">
                  Join as advertiser
                </Link>
              </div>
            </div>
          )}
          <div className="container-page space-y-3 pb-4 pt-4">
            <p className="text-xs font-semibold tracking-[0.12em] text-mute uppercase">Use AdOne in your browser</p>
            {appLinks.map((a) => (
              <AppRow key={a.name} {...a} kind="web" />
            ))}
          </div>
          <div className="container-page space-y-3 pb-10">
            <p className="text-xs font-semibold tracking-[0.12em] text-mute uppercase">Get the app</p>
            {appLinks.map((a) => (
              <AppRow key={a.name} {...a} kind="play" />
            ))}
          </div>
        </div>
      )}
    </header>
  )
}

/**
 * Secondary navigation shown on AdOne Social pages, inside the same header
 * shell as the marketing site, so the merged frontend feels like one product.
 */
function SocialNav({ pathname, search, role }: { pathname: string; search: string; role: string }) {
  const type = new URLSearchParams(search).get('type')
  const onDiscover = pathname.startsWith('/discover')
  const tabs = [
    { to: '/discover?type=billboards', label: 'Billboards', match: 'billboards' },
    { to: '/discover?type=influencers', label: 'Creators', match: 'influencers' },
    { to: '/discover', label: 'Discover', match: 'all' },
  ]
  const home = role === 'admin' ? '/admin' : '/dashboard'
  return (
    <div className="hidden border-t border-line bg-surface/70 lg:block">
      <div className="container-page flex h-11 items-center justify-between gap-4">
        <nav aria-label="AdOne Social" className="flex items-center gap-1">
          <span className="mr-2 text-xs font-semibold tracking-[0.12em] text-mute uppercase">AdOne Social</span>
          {tabs.map((tab) => {
            const active = onDiscover && (tab.match === 'all' ? !type : type === tab.match)
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={`rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                  active ? 'bg-forest-50 text-forest-800' : 'text-body hover:bg-white hover:text-ink'
                }`}
              >
                {tab.label}
              </Link>
            )
          })}
        </nav>
        <Link
          to={home}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
            pathname.startsWith(home) ? 'bg-forest-50 text-forest-800' : 'text-body hover:bg-white hover:text-ink'
          }`}
        >
          <LayoutDashboard className="h-3.5 w-3.5" aria-hidden /> {role === 'admin' ? 'Admin' : 'Dashboard'}
        </Link>
      </div>
    </div>
  )
}

/**
 * The way back in for someone who already uses AdOne: AdOne Social sign-in,
 * plus the web apps for the two managed sides of the deal, in the same tab.
 */
function SignIn() {
  return (
    <Dropdown label={<><LogIn className="h-4 w-4" /> Sign in</>} variant="secondary" className="">
      <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-[0.12em] text-mute uppercase">AdOne Social</p>
      <MenuLink to="/login" icon={<LogIn className="h-4 w-4" />}>Sign in to AdOne Social</MenuLink>
      <MenuLink to="/signup?role=advertiser" icon={<UserPlus className="h-4 w-4" />}>Create an advertiser account</MenuLink>
      <div className="my-1 border-t border-line" />
      <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-[0.12em] text-mute uppercase">Open AdOne in your browser</p>
      {appLinks.map((a) => (
        <AppRow key={a.name} {...a} kind="web" compact />
      ))}
    </Dropdown>
  )
}

function AccountMenu({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const home = user.role === 'admin' ? '/admin' : '/dashboard'
  const first = user.full_name.split(' ')[0] || 'Account'
  return (
    <Dropdown
      label={
        <>
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest-700 text-xs font-semibold text-white">
            {first.charAt(0).toUpperCase()}
          </span>
          <span className="max-w-[7rem] truncate">{first}</span>
        </>
      }
      variant="secondary"
      className=""
    >
      <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-[0.12em] text-mute uppercase">Signed in</p>
      <p className="px-3 text-sm font-semibold text-ink">{user.full_name}</p>
      <p className="px-3 pb-2 text-xs text-mute">{ROLE_LABELS[user.role] || user.role}</p>
      <MenuLink to={home} icon={<LayoutDashboard className="h-4 w-4" />}>
        {user.role === 'admin' ? 'Admin dashboard' : 'Dashboard'}
      </MenuLink>
      <MenuLink to="/discover?type=billboards" icon={<ArrowRight className="h-4 w-4" />}>Browse billboards</MenuLink>
      <MenuLink to="/discover?type=influencers" icon={<ArrowRight className="h-4 w-4" />}>Find creators</MenuLink>
      <div className="my-1 border-t border-line" />
      <button
        type="button"
        onClick={onSignOut}
        className="flex w-full items-center gap-3 rounded-xl p-3 text-left text-sm font-medium text-body transition-colors hover:bg-surface hover:text-ink"
      >
        <LogOut className="h-4 w-4 text-mute" /> Sign out
      </button>
    </Dropdown>
  )
}

function MenuLink({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link to={to} className="group flex items-center gap-3 rounded-xl p-3 text-sm font-medium text-body transition-colors hover:bg-surface hover:text-ink">
      <span className="text-mute transition-colors group-hover:text-ink">{icon}</span>
      {children}
    </Link>
  )
}

function GetTheApp() {
  return (
    <Dropdown label="Get the app" variant="primary" className="hidden xl:block">
      {appLinks.map((a) => (
        <AppRow key={a.name} {...a} kind="play" compact />
      ))}
    </Dropdown>
  )
}

/** A header button with a menu under it. Closes on an outside click or Escape. */
function Dropdown({ label, variant, className, children }: { label: ReactNode; variant: 'primary' | 'secondary'; className: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)} className={buttonClass(variant, 'md')}>
        {label} <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        // On a phone the panel spans the screen under the header (a 20rem panel
        // anchored to a button that is not at the edge would hang off the left);
        // from sm it sits under its button.
        <div className="fixed inset-x-4 top-16 z-50 rounded-2xl border border-line bg-white p-2 shadow-lift sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[23rem]">
          {children}
        </div>
      )}
    </div>
  )
}

/**
 * One app, one way to get it. `web` opens the web app in this tab — it is
 * where the visitor is going; `play` opens Google Play in a new one.
 */
function AppRow({
  name,
  audience,
  who,
  url,
  web,
  icon,
  kind,
  compact = false,
}: {
  name: string
  audience: string
  who: string
  url: string
  web: string
  icon: string
  kind: 'web' | 'play'
  compact?: boolean
}) {
  const isWeb = kind === 'web'
  return (
    <a
      href={isWeb ? web : url}
      {...(isWeb ? {} : { target: '_blank', rel: 'noopener' })}
      className={`group flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-surface ${compact ? '' : 'border border-line'}`}
    >
      <img src={icon} alt="" width={44} height={44} className="h-11 w-11 rounded-[0.7rem] ring-1 ring-line" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{isWeb ? `${who} · ${name}` : name}</span>
        <span className="block text-[0.8rem] text-mute">{isWeb ? 'Opens in your browser' : `${audience} · Google Play`}</span>
      </span>
      {isWeb ? (
        <ArrowRight className="h-4 w-4 text-mute transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
      ) : (
        <ArrowUpRight className="h-4 w-4 text-mute transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
      )}
    </a>
  )
}
