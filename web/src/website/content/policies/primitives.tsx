import type { ReactNode } from 'react'
import { Info, TriangleAlert } from 'lucide-react'
import { site, type SiteKey } from '../../config/site'

/** A value from config/site.ts, e.g. the legal entity name. */
export function Cfg({ k }: { k: SiteKey }) {
  return <>{site[k]}</>
}

/** An email address from config/site.ts, as a mailto link. */
export function Email({ k }: { k: SiteKey }) {
  return <a href={`mailto:${site[k]}`}>{site[k]}</a>
}

export function Callout({ tone = 'info', children }: { tone?: 'info' | 'warn'; children: ReactNode }) {
  const warn = tone === 'warn'
  const Icon = warn ? TriangleAlert : Info
  return (
    <div
      className={`not-prose my-6 flex gap-3 rounded-xl border p-4 text-[0.95rem] leading-relaxed [&_a]:font-medium [&_a]:underline [&_p]:m-0 ${
        warn ? 'border-amber-200 bg-amber-50 text-amber-950' : 'border-forest-100 bg-forest-50 text-forest-950'
      }`}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${warn ? 'text-amber-600' : 'text-forest-600'}`} aria-hidden />
      <div className="space-y-2">{children}</div>
    </div>
  )
}

export function CardGrid({ cols, children }: { cols: 2 | 3; children: ReactNode }) {
  return <div className={`not-prose my-6 grid gap-4 ${cols === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>{children}</div>
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-white p-5 text-[0.95rem] leading-relaxed text-body [&_a]:font-medium [&_a]:text-forest-700 [&_a]:underline [&_h3]:mb-1.5 [&_h3]:font-semibold [&_h3]:text-ink [&_p]:mb-2">
      {children}
    </div>
  )
}
