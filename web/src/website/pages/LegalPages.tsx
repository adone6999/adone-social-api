import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, FileText } from 'lucide-react'
import { policies, policyGroups, type Policy } from '../content/policies'
import { site } from '../config/site'
import { PageHero } from '../components/sections'

/* ── /legal: every policy in one place ─────────────────────────────────── */

export function LegalIndexPage() {
  return (
    <>
      <PageHero
        crumbs={[{ to: '/', label: 'Home' }, { label: 'Legal' }]}
        eyebrow="Legal"
        title="Policies and terms"
        lead="How AdOne works with you, how we handle your data, and the standards we hold everyone on the platform to."
      />
      <section className="py-16 lg:py-24">
        <div className="container-page space-y-14">
          {policyGroups.map((g) => (
            <div key={g.title}>
              <h2 className="text-sm font-semibold tracking-[0.12em] text-mute uppercase">{g.title}</h2>
              <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {g.policies.map((p) => (
                  <li key={p.slug}>
                    <Link to={`/${p.slug}`} className="group flex h-full flex-col rounded-2xl bg-white p-6 ring-1 ring-line transition hover:shadow-card hover:ring-forest-200">
                      <FileText className="h-5 w-5 text-forest-600" strokeWidth={1.8} />
                      <span className="mt-4 font-semibold text-ink">{p.title}</span>
                      <span className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-mute">{p.description}</span>
                      <span className="mt-auto inline-flex items-center gap-1 pt-5 text-sm font-semibold text-forest-700">
                        Read <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}

/* ── A single policy, with an "On this page" sidebar ───────────────────── */

export function PolicyPage({ policy }: { policy: Policy }) {
  const active = useActiveSection(policy)
  const others = policies.filter((p) => p.slug !== policy.slug).slice(0, 6)

  return (
    <>
      <PageHero
        crumbs={[{ to: '/', label: 'Home' }, { to: '/legal', label: 'Legal' }, { label: policy.title }]}
        title={policy.title}
        lead={`Last updated ${policy.updated}`}
      />
      <section className="py-14 lg:py-20">
        <div className="container-page grid gap-12 lg:grid-cols-[15rem_minmax(0,1fr)] xl:gap-20">
          <aside className="hidden lg:block">
            <nav aria-label="On this page" className="sticky top-24">
              <p className="text-xs font-semibold tracking-[0.12em] text-mute uppercase">On this page</p>
              <ul className="mt-4 space-y-0.5 border-l border-line">
                {policy.sections.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      className={`-ml-px block border-l-2 py-1.5 pl-4 text-sm transition-colors ${
                        active === s.id ? 'border-forest-600 font-medium text-forest-800' : 'border-transparent text-mute hover:text-ink'
                      }`}
                    >
                      {s.title.replace(/^\d+\.\s*/, '')}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>

          <article className="min-w-0">
            <div className={prose}>{policy.intro}</div>
            {policy.sections.map((s) => (
              <section key={s.id} id={s.id} className="mt-12 first-of-type:mt-10">
                <h2 className="text-2xl font-semibold tracking-tight">{s.title}</h2>
                <div className={`mt-4 ${prose}`}>{s.body}</div>
              </section>
            ))}

            <div className="mt-16 rounded-2xl bg-surface p-6 ring-1 ring-line sm:p-8">
              <h2 className="text-lg font-semibold">Questions about this policy?</h2>
              <p className="mt-2 text-[0.95rem] text-mute">
                Write to{' '}
                <a href={`mailto:${site.legalEmail}`} className="font-medium text-forest-700 underline underline-offset-2">
                  {site.legalEmail}
                </a>{' '}
                or{' '}
                <Link to="/contact" className="font-medium text-forest-700 underline underline-offset-2">
                  contact our team
                </Link>
                .
              </p>
            </div>

            <div className="mt-12">
              <p className="text-xs font-semibold tracking-[0.12em] text-mute uppercase">Other policies</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {others.map((p) => (
                  <li key={p.slug}>
                    <Link to={`/${p.slug}`} className="inline-block rounded-full px-3.5 py-1.5 text-sm font-medium text-ink ring-1 ring-line hover:bg-surface">
                      {p.title}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link to="/legal" className="inline-block rounded-full px-3.5 py-1.5 text-sm font-semibold text-forest-700 hover:underline">
                    All policies
                  </Link>
                </li>
              </ul>
            </div>
          </article>
        </div>
      </section>
    </>
  )
}

const prose =
  'prose prose-neutral max-w-none prose-p:leading-relaxed prose-p:text-body prose-li:text-body prose-li:my-1 prose-a:font-medium prose-a:text-forest-700 prose-a:underline-offset-2 prose-strong:text-ink prose-h3:text-lg prose-h3:font-semibold prose-table:my-6 prose-table:text-[0.92rem] prose-th:bg-surface prose-th:px-3 prose-th:py-2.5 prose-td:px-3 prose-td:py-2.5 prose-code:rounded prose-code:bg-surface prose-code:px-1 prose-code:py-0.5 prose-code:before:content-none prose-code:after:content-none [&_table]:block [&_table]:overflow-x-auto sm:[&_table]:table'

function useActiveSection(policy: Policy) {
  const [active, setActive] = useState(policy.sections[0]?.id)
  useEffect(() => {
    const els = policy.sections.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e)
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-15% 0px -70% 0px' },
    )
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [policy])
  return active
}
