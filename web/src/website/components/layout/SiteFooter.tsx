import { Link } from 'react-router'
import { Mail } from 'lucide-react'
import { apps, site } from '../../config/site'
import { Logo, PlayStoreButton } from '../ui'

type FooterLink = { label: string } & ({ to: string } | { href: string; newTab?: boolean })

const columns: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Platform',
    links: [
      { to: '/advertisers', label: 'For advertisers' },
      { to: '/site-owners', label: 'For site owners' },
      { to: '/social', label: 'AdOne Social' },
      { to: '/#how-it-works', label: 'How it works' },
      { to: '/#formats', label: 'Ad formats' },
    ],
  },
  {
    // The web apps open in this tab: that is where the visitor is going.
    // Google Play opens in a new one.
    title: 'AdOne apps',
    links: [
      { href: apps.center.web, label: 'Center on the web' },
      { href: apps.fielder.web, label: 'Fielder on the web' },
      { href: apps.center.url, label: 'Center for Android', newTab: true },
      { href: apps.fielder.url, label: 'Fielder for Android', newTab: true },
    ],
  },
  {
    title: 'Company',
    links: [
      { to: '/about', label: 'About' },
      { to: '/contact', label: 'Contact' },
      { to: '/security', label: 'Security' },
      { to: '/compliance', label: 'Compliance' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { to: '/terms-of-service', label: 'Terms of Service' },
      { to: '/privacy-policy', label: 'Privacy Policy' },
      { to: '/cookie-policy', label: 'Cookie Policy' },
      { to: '/data-deletion', label: 'Data Deletion' },
      { to: '/legal', label: 'All policies' },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="container-page py-14 lg:py-16">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_2fr]">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-[0.95rem] leading-relaxed text-mute">
              The outdoor advertising marketplace that handles the details: verified sites, one team coordinating every
              booking, and no platform fee.
            </p>
            <a href={`mailto:${site.supportEmail}`} className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-forest-700 hover:underline">
              <Mail className="h-4 w-4" /> {site.supportEmail}
            </a>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {columns.map((c) => (
              <div key={c.title}>
                <h2 className="text-sm font-semibold text-ink">{c.title}</h2>
                <ul className="mt-4 space-y-3">
                  {c.links.map((l) => (
                    <li key={l.label}>
                      {'to' in l ? (
                        <Link to={l.to} className="text-sm text-mute transition-colors hover:text-ink">
                          {l.label}
                        </Link>
                      ) : (
                        <a
                          href={l.href}
                          {...(l.newTab ? { target: '_blank', rel: 'noopener' } : {})}
                          className="text-sm text-mute transition-colors hover:text-ink"
                        >
                          {l.label}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-6 border-t border-line pt-8 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-3">
            <PlayStoreButton href={apps.center.url} app={apps.center.name} />
            <PlayStoreButton href={apps.fielder.url} app={apps.fielder.name} />
          </div>
          <p className="text-sm text-mute">
            © {new Date().getFullYear()} {site.name}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}
