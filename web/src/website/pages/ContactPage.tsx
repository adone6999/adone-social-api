import { useState, type FormEvent } from 'react'
import { ArrowUpRight, Gavel, LifeBuoy, Scale, ShieldAlert, ShieldCheck, Stamp, type LucideIcon } from 'lucide-react'
import { site } from '../config/site'
import { PageHero } from '../components/sections'
import { Button } from '../components/ui'

const channels: { icon: LucideIcon; title: string; text: string; email: string; who?: string }[] = [
  { icon: LifeBuoy, title: 'Advertising & listings', text: 'Planning a campaign or listing a site.', email: site.supportEmail },
  { icon: ShieldCheck, title: 'Privacy & data requests', text: 'Access, correction or deletion of your data.', email: site.privacyEmail },
  { icon: Gavel, title: 'Legal & compliance', text: 'Terms, contracts and regulatory matters.', email: site.legalEmail },
  { icon: ShieldAlert, title: 'Trust & safety', text: 'Report abuse, spam or a policy violation.', email: site.abuseEmail },
  { icon: Stamp, title: 'Intellectual property', text: 'Copyright and trademark complaints.', email: site.iprEmail },
  { icon: Scale, title: 'Grievance officer (India)', text: 'Grievance redressal under Indian law.', email: site.grievanceEmail, who: site.grievanceOfficer },
]

const topics = ['Advertising on AdOne', 'Listing my ad space', 'Privacy & data', 'Legal', 'Report abuse', 'Something else']

const field =
  'mt-1.5 w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-[0.95rem] text-ink outline-none transition placeholder:text-mute/70 focus:border-forest-400 focus:ring-4 focus:ring-forest-100'

export function ContactPage() {
  const [opened, setOpened] = useState(false)

  // Nothing is sent to AdOne from this page: it composes an email in the
  // visitor's own mail app, so there is no backend and nothing is stored.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    if (!form.reportValidity()) return
    const f = new FormData(form)
    const subject = `${f.get('topic')}: ${f.get('name')}`
    const body = [f.get('message'), '', f.get('name'), f.get('email'), f.get('company')].filter((l) => l !== null && l !== '').join('\n')
    window.location.href = `mailto:${site.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    setOpened(true)
  }

  return (
    <>
      <PageHero
        crumbs={[{ to: '/', label: 'Home' }, { label: 'Contact' }]}
        eyebrow="Contact"
        title="Talk to the AdOne team"
        lead="Whether you are planning a campaign, listing a site or have a question about your data, we will route you to the right person."
      />

      <section className="py-16 lg:py-24">
        <div className="container-page grid gap-12 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <h2 className="text-xl font-semibold">Write to the right team</h2>
            <ul className="mt-6 divide-y divide-line rounded-2xl ring-1 ring-line">
              {channels.map((c) => (
                <li key={c.title}>
                  <a href={`mailto:${c.email}`} className="group flex items-start gap-4 p-5 transition-colors hover:bg-surface">
                    <c.icon className="mt-0.5 h-5 w-5 shrink-0 text-forest-600" strokeWidth={1.8} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-ink">{c.title}</span>
                      <span className="mt-0.5 block text-sm text-mute">{c.text}</span>
                      <span className="mt-2 block text-sm font-medium break-all text-forest-700">
                        {c.who ? `${c.who} · ` : ''}
                        {c.email}
                      </span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-mute transition group-hover:text-ink" />
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm leading-relaxed text-mute">
              Postal address: {site.legalEntity}, {site.addressLine}.
            </p>
          </div>

          <div className="h-fit rounded-2xl bg-white p-6 shadow-card ring-1 ring-line sm:p-8 lg:sticky lg:top-24">
            <h2 className="text-xl font-semibold">Send a message</h2>
            <p className="mt-1.5 text-sm text-mute">Your email app opens with this message ready to send.</p>
            <form onSubmit={submit} noValidate className="mt-7 grid gap-5 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-ink">Full name</span>
                <input name="name" required autoComplete="name" className={field} />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-ink">Work email</span>
                <input name="email" type="email" required autoComplete="email" className={field} />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-ink">
                  Company <span className="font-normal text-mute">(optional)</span>
                </span>
                <input name="company" autoComplete="organization" className={field} />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-ink">Topic</span>
                <select name="topic" className={field}>
                  {topics.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm font-medium text-ink">How can we help?</span>
                <textarea name="message" required rows={6} className={`${field} resize-y`} />
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" className="w-full">
                  Compose email
                </Button>
                <p className="mt-3 text-xs text-mute" role="status">
                  {opened
                    ? `If your email app did not open, write to ${site.supportEmail}.`
                    : 'Nothing is sent from this page; it only prepares an email in your own mail app.'}
                </p>
              </div>
            </form>
          </div>
        </div>
      </section>
    </>
  )
}
