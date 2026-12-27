// Site-wide facts. Change them here and every page updates, the policies included.

const playUrl = (pkg: string) =>
  `https://play.google.com/store/apps/details?id=${pkg}&referrer=${encodeURIComponent(
    'utm_source=website&utm_medium=site&utm_campaign=adone_web',
  )}`

export const site = {
  name: 'AdOne',
  // Apex is canonical: www.adoneads.in redirects to adoneads.in.
  url: 'https://adoneads.in',
  // TODO before launch: your registered company name and address.
  legalEntity: 'AdOne (operated by your registered company name)',
  addressLine: 'Bengaluru, Karnataka, India',
  jurisdiction: 'Bengaluru, Karnataka, India',

  supportEmail: 'info@adoneads.in',
  privacyEmail: 'info@adoneads.in',
  legalEmail: 'info@adoneads.in',
  securityEmail: 'info@adoneads.in',
  abuseEmail: 'info@adoneads.in',
  iprEmail: 'info@adoneads.in',
  grievanceOfficer: 'Grievance Officer',
  grievanceEmail: 'info@adoneads.in',
} as const

export type SiteKey = keyof typeof site

export const apps = {
  center: {
    name: 'AdOne Center',
    audience: 'For advertisers',
    url: playUrl('com.adone.adone_center'),
    // The same app in a browser. build_1.sh derives both from DOMAIN.
    web: import.meta.env.VITE_CENTER_WEB_URL ?? 'https://app.adoneads.in',
  },
  fielder: {
    name: 'AdOne Fielder',
    audience: 'For site owners',
    url: playUrl('com.adone.adone_fielders'),
    web: import.meta.env.VITE_FIELDER_WEB_URL ?? 'https://fielders.adoneads.in',
  },
} as const

// The account-deletion page talks to the two app backends directly. Set these
// per environment in .env.local / the host's build settings; they must include
// /api/v1, and each backend's CORS_ALLOWED_ORIGINS must list this site.
export const api = {
  fielders: import.meta.env.VITE_FIELDERS_API_BASE ?? 'https://fielders-api.adoneads.in/api/v1',
  center: import.meta.env.VITE_CENTER_API_BASE ?? 'https://center-api.adoneads.in/api/v1',
}
