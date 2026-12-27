import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight, Menu, Scale, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useCompare } from '../context/CompareContext'
import { cx } from './ui'
import { ROLE_LABELS } from '../lib/format'

const NAV = [
  { to: '/discover?type=billboards', label: 'Billboards', match: 'billboards' },
  { to: '/discover?type=influencers', label: 'Creators', match: 'influencers' },
  { to: '/discover', label: 'Discover', match: 'all' },
]

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="AdOne Social home">
      <span className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-forest-800">
        <span className="h-2.5 w-2.5 rounded-full bg-lime" />
        <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-forest-300" />
      </span>
      <span className="flex items-baseline gap-1.5">
        <span className="text-lg font-bold tracking-tight text-ink">AdOne</span>
        <span className="rounded-full bg-forest-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-forest-700">Social</span>
      </span>
    </Link>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { count } = useCompare()
  const location = useLocation()
  const [open, setOpen] = useState(false)

  useEffect(() => { setOpen(false); window.scrollTo({ top: 0 }) }, [location.pathname, location.search])

  const isActive = (match: string) => {
    if (!location.pathname.startsWith('/discover')) return false
    const type = new URLSearchParams(location.search).get('type') || 'billboards'
    return match === 'all' || match === type
  }

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:shadow-lift">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-line/80 bg-white/90 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Logo />
          {user && (
            <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
              {NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cx(
                    'rounded-lg px-3 py-2 text-sm font-medium transition',
                    isActive(item.match) ? 'bg-forest-50 text-forest-800' : 'text-body hover:bg-surface hover:text-ink',
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                <Link to={user.role === 'admin' ? '/admin' : '/dashboard'} className="rounded-lg px-3 py-2 text-sm font-medium text-body hover:bg-surface hover:text-ink">
                  {user.role === 'admin' ? 'Admin' : 'Dashboard'}
                </Link>
                <Link to={user.role === 'admin' ? '/admin' : '/dashboard'} className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-sm hover:border-forest-300">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-forest-700 text-xs font-semibold text-white">
                    {user.full_name.charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[120px] truncate font-medium text-ink">{user.username || user.full_name.split(' ')[0]}</span>
                </Link>
              </>
            ) : (
              <>
                <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-body hover:bg-surface hover:text-ink">Sign in</Link>
                <Link to="/signup" className="inline-flex items-center gap-1.5 rounded-lg bg-forest-700 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-forest-800">
                  Join free <ArrowUpRight className="h-4 w-4" aria-hidden />
                </Link>
              </>
            )}
          </div>
          <button
            type="button"
            className="rounded-lg p-2 text-ink hover:bg-surface md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {open && (
          <div className="border-t border-line bg-white md:hidden">
            <div className="container-page flex flex-col gap-1 py-3">
              {user && NAV.map((item) => (
                <Link key={item.to} to={item.to} className="rounded-lg px-3 py-2 text-sm font-medium text-body hover:bg-surface">{item.label}</Link>
              ))}
              {user && <div className="my-2 border-t border-line" />}
              {user ? (
                <>
                  <p className="px-3 pb-1 text-xs text-mute">Signed in as {user.full_name} · {ROLE_LABELS[user.role] || user.role}</p>
                  <Link to={user.role === 'admin' ? '/admin' : '/dashboard'} className="rounded-lg bg-forest-700 px-3 py-2 text-center text-sm font-medium text-white">
                    {user.role === 'admin' ? 'Open admin dashboard' : 'Open dashboard'}
                  </Link>
                </>
              ) : (
                <div className="flex gap-2">
                  <Link to="/login" className="flex-1 rounded-lg border border-line px-3 py-2 text-center text-sm font-medium text-ink">Sign in</Link>
                  <Link to="/signup" className="flex-1 rounded-lg bg-forest-700 px-3 py-2 text-center text-sm font-medium text-white">Join free</Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="main" className="flex-1">{children}</main>

      {user && count > 0 && (
        <Link
          to={user.role === 'advertiser' ? '/dashboard?tab=compare' : '/dashboard'}
          className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full bg-forest-900 px-4 py-3 text-sm font-medium text-white shadow-lift transition hover:bg-forest-800"
        >
          <Scale className="h-4 w-4 text-lime" aria-hidden />
          Compare ({count})
        </Link>
      )}

      <footer className="mt-16 border-t border-line bg-surface">
        <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-mute">
              AdOne brings advertisers, static billboard owners and verified creators together in one marketplace — with location privacy and verified social metrics built in.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-mute">Explore</p>
            <ul className="mt-3 space-y-2 text-sm">
              {user ? (
                <>
                  <li><Link to="/discover?type=billboards" className="text-body hover:text-forest-700">Static billboards</Link></li>
                  <li><Link to="/discover?type=influencers" className="text-body hover:text-forest-700">Influencers & creators</Link></li>
                </>
              ) : (
                <li><Link to="/login" className="text-body hover:text-forest-700">Sign in to explore</Link></li>
              )}
              <li><Link to="/signup" className="text-body hover:text-forest-700">Create an account</Link></li>
              <li><Link to="/login" className="text-body hover:text-forest-700">Sign in</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-mute">AdOne</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><a href="https://adoneads.in" className="text-body hover:text-forest-700" target="_blank" rel="noreferrer">adoneads.in</a></li>
              <li><a href="https://adoneads.in/privacy-policy" className="text-body hover:text-forest-700" target="_blank" rel="noreferrer">Privacy policy</a></li>
              <li><a href="https://adoneads.in/terms-of-service" className="text-body hover:text-forest-700" target="_blank" rel="noreferrer">Terms of service</a></li>
              <li><a href="https://adoneads.in/data-deletion" className="text-body hover:text-forest-700" target="_blank" rel="noreferrer">Data deletion</a></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-line">
          <div className="container-page flex flex-col items-start justify-between gap-2 py-5 text-xs text-mute sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} AdOne. All rights reserved.</p>
            <p>Advertisers and owners never contact each other directly — AdOne connects them.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
