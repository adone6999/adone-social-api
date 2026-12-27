import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router'
import type { LucideIcon } from 'lucide-react'
import mark from '../assets/adone-mark.png'

/* ── Logo ──────────────────────────────────────────────────────────────── */

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <Link to="/" aria-label="AdOne home" className="flex shrink-0 items-center gap-2">
      <img src={mark} alt="" width={32} height={32} className="h-8 w-8" />
      <span className={`text-[1.2rem] font-bold tracking-tight ${inverted ? 'text-white' : 'text-ink'}`}>AdOne</span>
    </Link>
  )
}

/* ── Buttons ───────────────────────────────────────────────────────────── */

type Variant = 'primary' | 'secondary' | 'inverted' | 'ghost-inverted' | 'lime'
type Size = 'md' | 'lg'

const variants: Record<Variant, string> = {
  primary: 'bg-forest-900 text-white shadow-sm hover:bg-forest-800',
  secondary: 'border border-line bg-white text-ink shadow-sm hover:border-forest-200 hover:bg-forest-50',
  inverted: 'bg-white text-forest-950 hover:bg-forest-50',
  'ghost-inverted': 'border border-white/20 text-white hover:bg-white/10',
  lime: 'bg-lime text-forest-950 hover:bg-[#c8f35a]',
}
const sizes: Record<Size, string> = {
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-[0.95rem]',
}

export const buttonClass = (variant: Variant = 'primary', size: Size = 'lg') =>
  `inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition-colors duration-150 ${variants[variant]} ${sizes[size]}`

type ButtonLinkProps = { to: string; variant?: Variant; size?: Size; children: ReactNode; className?: string }

/** Internal links go through the router; anything with a scheme opens normally. */
export function ButtonLink({ to, variant, size, children, className = '' }: ButtonLinkProps) {
  const cls = `${buttonClass(variant, size)} ${className}`
  if (/^(https?:|mailto:)/.test(to)) {
    return (
      <a href={to} className={cls} {...(to.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {})}>
        {children}
      </a>
    )
  }
  return (
    <Link to={to} className={cls}>
      {children}
    </Link>
  )
}

export function Button({ variant, size, className = '', ...props }: ComponentProps<'button'> & { variant?: Variant; size?: Size }) {
  return <button className={`${buttonClass(variant, size)} disabled:cursor-not-allowed disabled:opacity-50 ${className}`} {...props} />
}

/* ── Google Play button (text, not Google's badge artwork) ─────────────── */

export function PlayStoreButton({ href, app, inverted = false }: { href: string; app: string; inverted?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className={`inline-flex h-14 items-center gap-3 rounded-xl px-5 transition-colors ${
        inverted ? 'bg-white text-ink hover:bg-forest-50' : 'bg-ink text-white hover:bg-forest-950'
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" aria-hidden="true">
        <path d="M5 3.6v16.8a1 1 0 0 0 1.5.86l14.2-8.4a1 1 0 0 0 0-1.72L6.5 2.74A1 1 0 0 0 5 3.6Z" fill="currentColor" />
      </svg>
      <span className="text-left leading-tight">
        <span className="block text-[0.66rem] font-medium tracking-wide uppercase opacity-70">Get it on Google Play</span>
        <span className="block text-[0.95rem] font-semibold">{app}</span>
      </span>
    </a>
  )
}

/** The browser twin of [PlayStoreButton]: the same app, no install. Same
 *  height, so the two sit in one row. */
export function WebAppButton({ href, app, inverted = false }: { href: string; app: string; inverted?: boolean }) {
  return (
    <a
      href={href}
      rel="noopener"
      className={`inline-flex h-14 items-center gap-3 rounded-xl border px-5 transition-colors ${
        inverted
          ? 'border-white/40 text-white hover:bg-white/10'
          : 'border-line bg-white text-ink hover:border-forest-600 hover:bg-forest-50'
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="3" y="4" width="18" height="14" rx="2" />
        <path d="M8 21h8M12 18v3" strokeLinecap="round" />
      </svg>
      <span className="text-left leading-tight">
        <span className="block text-[0.66rem] font-medium tracking-wide uppercase opacity-70">Use it in your browser</span>
        <span className="block text-[0.95rem] font-semibold">{app} on the web</span>
      </span>
    </a>
  )
}

/* ── Section furniture ─────────────────────────────────────────────────── */

export function Eyebrow({ children, inverted = false }: { children: ReactNode; inverted?: boolean }) {
  return (
    <p className={`text-[0.8rem] font-semibold tracking-[0.12em] uppercase ${inverted ? 'text-lime' : 'text-forest-600'}`}>{children}</p>
  )
}

export function SectionHeader({
  eyebrow,
  title,
  lead,
  align = 'left',
  inverted = false,
}: {
  eyebrow?: string
  title: ReactNode
  lead?: ReactNode
  align?: 'left' | 'center'
  inverted?: boolean
}) {
  return (
    <div className={`max-w-2xl ${align === 'center' ? 'mx-auto text-center' : ''}`}>
      {eyebrow && <Eyebrow inverted={inverted}>{eyebrow}</Eyebrow>}
      <h2 className={`mt-3 text-3xl font-semibold tracking-tight sm:text-[2.6rem] sm:leading-[1.12] ${inverted ? 'text-white' : ''}`}>{title}</h2>
      {lead && <p className={`mt-4 text-lg leading-relaxed ${inverted ? 'text-white/70' : 'text-mute'}`}>{lead}</p>}
    </div>
  )
}

export function IconTile({ icon: Icon, inverted = false }: { icon: LucideIcon; inverted?: boolean }) {
  return (
    <span
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${
        inverted ? 'bg-white/10 text-lime ring-1 ring-white/15' : 'bg-forest-50 text-forest-700 ring-1 ring-forest-100'
      }`}
    >
      <Icon className="h-5 w-5" strokeWidth={1.8} />
    </span>
  )
}
