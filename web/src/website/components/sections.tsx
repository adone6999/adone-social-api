import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronRight, Minus, Plus } from 'lucide-react'
import type { Faq } from '../content/marketing'
import { apps } from '../config/site'
import { ButtonLink, Eyebrow, PlayStoreButton } from './ui'

/* ── Page hero for inner pages ─────────────────────────────────────────── */

export function PageHero({
  crumbs,
  eyebrow,
  title,
  lead,
  children,
}: {
  crumbs?: { to?: string; label: string }[]
  eyebrow?: string
  title: ReactNode
  lead?: ReactNode
  children?: ReactNode
}) {
  return (
    <section className="relative overflow-hidden border-b border-line bg-surface">
      <div aria-hidden className="absolute inset-0 bg-grid-light [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="container-page relative py-14 lg:py-20">
        {crumbs && (
          <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1 text-sm text-mute">
            {crumbs.map((c, i) => (
              <span key={c.label} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="h-3.5 w-3.5" />}
                {c.to ? (
                  <Link to={c.to} className="hover:text-ink">
                    {c.label}
                  </Link>
                ) : (
                  <span className="text-ink">{c.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl sm:leading-[1.08]">{title}</h1>
        {lead && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-mute">{lead}</p>}
        {children}
      </div>
    </section>
  )
}

/* ── Numbered process ──────────────────────────────────────────────────── */

export function Steps({ steps }: { steps: { title: string; text: string }[] }) {
  const cols = steps.length === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
  return (
    <ol className={`grid gap-px overflow-hidden rounded-2xl bg-line ring-1 ring-line sm:grid-cols-2 ${cols}`}>
      {steps.map((s, i) => (
        <li key={s.title} className="relative bg-white p-6 lg:p-7">
          <span className="font-mono text-xs font-semibold tracking-wider text-forest-600">{String(i + 1).padStart(2, '0')}</span>
          <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
          <p className="mt-2 text-[0.95rem] leading-relaxed text-mute">{s.text}</p>
        </li>
      ))}
    </ol>
  )
}

/* ── FAQ accordion ─────────────────────────────────────────────────────── */

export function FaqList({ faqs }: { faqs: Faq[] }) {
  const [open, setOpen] = useState<number | null>(0)
  const id = useId()
  return (
    <div className="divide-y divide-line rounded-2xl bg-white ring-1 ring-line">
      {faqs.map((f, i) => {
        const isOpen = open === i
        return (
          <div key={f.q} className="px-5 sm:px-6">
            <h3>
              <button
                type="button"
                id={`${id}-q${i}`}
                aria-expanded={isOpen}
                aria-controls={`${id}-a${i}`}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-6 py-5 text-left text-base font-semibold text-ink"
              >
                {f.q}
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface text-ink ring-1 ring-line">
                  {isOpen ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                </span>
              </button>
            </h3>
            <div
              id={`${id}-a${i}`}
              role="region"
              aria-labelledby={`${id}-q${i}`}
              className={`grid transition-[grid-template-rows] duration-300 ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
            >
              <p className="overflow-hidden pr-10 text-[0.95rem] leading-relaxed text-mute">
                <span className="block pb-5">{f.a}</span>
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ── Closing call to action ────────────────────────────────────────────── */

export function CtaBand({
  title = 'Plan your next outdoor campaign with AdOne.',
  lead = 'Download the app for your side of the deal, or talk to our team first.',
}: {
  title?: string
  lead?: string
}) {
  return (
    <section className="py-16 lg:py-24">
      <div className="container-page">
        <div data-surface="dark" className="relative overflow-hidden rounded-3xl bg-forest-950 px-6 py-14 sm:px-12 lg:px-16 lg:py-16">
          <div aria-hidden className="absolute inset-0 bg-grid-dark [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" />
          <div aria-hidden className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-forest-500/30 blur-3xl" />
          <div className="relative grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">{title}</h2>
              <p className="mt-4 max-w-lg text-lg text-white/70">{lead}</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:justify-end">
              <PlayStoreButton href={apps.center.url} app={apps.center.name} inverted />
              <PlayStoreButton href={apps.fielder.url} app={apps.fielder.name} inverted />
              <ButtonLink to="/contact" variant="ghost-inverted" className="h-14 rounded-xl px-6">
                Talk to our team
              </ButtonLink>
              <p className="basis-full text-sm text-white/70 lg:text-right">
                Prefer the browser? Open{' '}
                <a href={apps.center.web} className="font-semibold text-white underline-offset-4 hover:underline">
                  {apps.center.name}
                </a>{' '}
                or{' '}
                <a href={apps.fielder.web} className="font-semibold text-white underline-offset-4 hover:underline">
                  {apps.fielder.name}
                </a>
                .
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
