import { policies } from './content/policies'

// One list of every marketing page: its title and description, read by the
// pre-renderer (into <head>) and by the client on navigation (document.title).
// Add a page here and in App.tsx.

export type PageMeta = { path: string; title: string; description: string; noindex?: boolean }

const suffix = ' · AdOne'

export const pageMeta: PageMeta[] = [
  {
    path: '/',
    title: 'AdOne · Outdoor advertising, managed end to end',
    description:
      'Book hoardings, digital screens, transit and cinema advertising across India. AdOne reviews every site and coordinates every booking with the owner. No platform fee.',
  },
  {
    path: '/advertisers',
    title: 'For advertisers' + suffix,
    description:
      'Find outdoor ad sites by area and format, send free enquiries, and let the AdOne team confirm price, dates and artwork with the site owner.',
  },
  {
    path: '/social',
    title: 'AdOne Social · Billboards, creators and advertisers' + suffix,
    description:
      'AdOne Social connects advertisers with static billboard owners and verified Instagram and YouTube creators. Sign in to discover, filter and compare.',
  },
  {
    path: '/site-owners',
    title: 'For site owners' + suffix,
    description:
      'List hoardings, screens and vehicles on AdOne for free. Every listing is reviewed, your exact location stays private, and our team brings you the enquiries.',
  },
  {
    path: '/about',
    title: 'About' + suffix,
    description: 'Why AdOne exists and how we work: one team between advertisers and site owners, with no platform fee.',
  },
  {
    path: '/contact',
    title: 'Contact' + suffix,
    description: 'Talk to the AdOne team about advertising, listing your ad space, privacy, legal matters or a grievance.',
  },
  {
    path: '/legal',
    title: 'Legal' + suffix,
    description: 'AdOne’s terms, privacy policy and trust & safety policies in one place.',
  },
  ...policies.map((p) => ({ path: `/${p.slug}`, title: p.title + suffix, description: p.description })),
  {
    path: '/account/delete',
    title: 'Delete your account' + suffix,
    description: 'Securely delete your AdOne account.',
    noindex: true,
  },
]

export const notFoundMeta: PageMeta = {
  path: '/404',
  title: 'Page not found' + suffix,
  description: 'The page you were looking for does not exist.',
  noindex: true,
}

// Shell for routes that are rendered on the client (AdOne Social app pages,
// dynamic billboard/profile URLs and unknown paths). It has no pre-rendered
// body and no canonical URL, so /login never points search engines at "/".
export const appShellMeta: PageMeta = {
  path: '/app-shell',
  title: 'AdOne · Outdoor advertising, managed end to end',
  description:
    'Book hoardings, digital screens, transit and cinema advertising across India with AdOne, and discover billboards and creators on AdOne Social.',
  noindex: true,
}

// Private app routes are not pre-rendered or included in the sitemap, but they
// still get a sensible document title when navigated to on the client.
const appMeta: Record<string, PageMeta> = {
  '/login': { path: '/login', title: 'Sign in · AdOne Social', description: 'Sign in to AdOne Social.', noindex: true },
  '/signup': { path: '/signup', title: 'Create an account · AdOne Social', description: 'Create a free AdOne Social account.', noindex: true },
  '/discover': { path: '/discover', title: 'Discover · AdOne Social', description: 'Find billboards and creators on AdOne Social.', noindex: true },
  '/dashboard': { path: '/dashboard', title: 'Dashboard · AdOne Social', description: 'Your AdOne Social dashboard.', noindex: true },
  '/admin': { path: '/admin', title: 'Admin · AdOne Social', description: 'AdOne Social administration.', noindex: true },
}

/** URLs of the original static site, still printed in Play listings and emails. */
export const legacyPaths: Record<string, string> = {
  '/index.html': '/',
  '/contact.html': '/contact',
  '/account/delete.html': '/account/delete',
  ...Object.fromEntries(policies.map((p) => [`/${p.slug}.html`, `/${p.slug}`])),
}

export function canonicalPath(pathname: string) {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return legacyPaths[clean] ?? clean
}

export function metaFor(pathname: string): PageMeta {
  const path = canonicalPath(pathname)
  const marketing = pageMeta.find((m) => m.path === path)
  if (marketing) return marketing
  if (appMeta[path]) return appMeta[path]
  if (path.startsWith('/billboard/')) {
    return { path, title: 'Billboard details · AdOne Social', description: 'View billboard details on AdOne Social.', noindex: true }
  }
  if (path.startsWith('/profile/')) {
    return { path, title: 'Profile · AdOne Social', description: 'View a profile on AdOne Social.', noindex: true }
  }
  return notFoundMeta
}
