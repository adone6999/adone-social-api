import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { Scale } from 'lucide-react'
import { metaFor } from '../../sitemap'
import { SiteHeader } from './SiteHeader'
import { SiteFooter } from './SiteFooter'
import { CursorFollower } from './CursorFollower'
import { useAuth } from '../../../context/AuthContext'
import { useCompare } from '../../../context/CompareContext'

export function Layout() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <RouteEffects />
      <SiteHeader />
      <main id="main">
        <Outlet />
      </main>
      <SiteFooter />
      <CompareDock />
      <CookieNotice />
      <CursorFollower />
    </>
  )
}

/** Floating shortcut for advertiser compare selections made in AdOne Social. */
function CompareDock() {
  const { user } = useAuth()
  const { count } = useCompare()
  if (!user || count === 0) return null
  return (
    <Link
      to={user.role === 'advertiser' ? '/dashboard?tab=compare' : '/dashboard'}
      className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full bg-forest-900 px-4 py-3 text-sm font-medium text-white shadow-lift transition hover:bg-forest-800"
    >
      <Scale className="h-4 w-4 text-lime" aria-hidden />
      Compare ({count})
    </Link>
  )
}

/** Bare layout for the account-deletion page: no navigation to wander off into. */
export function FocusLayout() {
  return (
    <>
      <RouteEffects />
      <main id="main">
        <Outlet />
      </main>
      <CursorFollower />
    </>
  )
}

// Keeps <title> and the description in step on client-side navigation (the
// pre-renderer writes them for the first load), and scrolls like a normal site:
// to the top on a new page, to the target on a #link.
function RouteEffects() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    const meta = metaFor(pathname)
    document.title = meta.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description)
  }, [pathname])

  useEffect(() => {
    if (hash) {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)))
      if (el) {
        el.scrollIntoView({ behavior: 'instant' as ScrollBehavior })
        return
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname, hash])

  return null
}

// Same storage key as the original site, so anyone who already answered is not
// asked again. Rendered only after mount, so the pre-rendered page never has it.
const CONSENT_KEY = 'adone_cookie_consent'

function CookieNotice() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    try {
      if (!localStorage.getItem(CONSENT_KEY)) setShow(true)
    } catch {
      /* storage unavailable: never show */
    }
  }, [])

  const answer = (value: string) => {
    try {
      localStorage.setItem(CONSENT_KEY, value)
    } catch {
      /* ignore */
    }
    setShow(false)
  }

  if (!show) return null
  return (
    <div
      role="dialog"
      aria-label="Cookie notice"
      className="fixed right-4 bottom-4 left-4 z-50 flex animate-rise flex-col gap-4 rounded-2xl border border-line bg-white p-5 shadow-lift sm:right-auto sm:max-w-md"
    >
      <p className="text-sm leading-relaxed text-body">
        We use a few essential cookies to keep AdOne secure and remember your preferences.{' '}
        <Link to="/cookie-policy" className="font-medium text-forest-700 underline underline-offset-2">
          Cookie Policy
        </Link>
      </p>
      <div className="flex gap-2">
        <button type="button" onClick={() => answer('accepted')} className="h-9 rounded-lg bg-forest-900 px-4 text-sm font-semibold text-white hover:bg-forest-800">
          Accept
        </button>
        <button type="button" onClick={() => answer('declined')} className="h-9 rounded-lg border border-line px-4 text-sm font-semibold text-ink hover:bg-surface">
          Decline
        </button>
      </div>
    </div>
  )
}
