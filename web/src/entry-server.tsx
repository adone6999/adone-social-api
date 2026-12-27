import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import { App } from './App'
import { AuthProvider } from './context/AuthContext'
import { CatalogProvider } from './context/CatalogContext'
import { CompareProvider } from './context/CompareContext'
import { appShellMeta, legacyPaths, notFoundMeta, pageMeta, type PageMeta } from './website/sitemap'

export const appShell = appShellMeta
import { site } from './website/config/site'

export function render(url: string) {
  return renderToString(
    <StrictMode>
      <StaticRouter location={url}>
        <AuthProvider>
          <CatalogProvider>
            <CompareProvider>
              <App />
            </CompareProvider>
          </CatalogProvider>
        </AuthProvider>
      </StaticRouter>
    </StrictMode>,
  )
}

// Every marketing page, and the files it is written to. "/advertisers" becomes
// both advertisers.html and advertisers/index.html so it resolves on any static
// host and through the Go SPA handler. That also covers every URL of the
// original static site (privacy-policy.html, contact.html,
// account/delete.html), which the Play listings still print.
type Output = PageMeta & { files: string[]; canonical?: string }

const filesFor = (path: string) => (path === '/' ? ['index.html'] : [`${path.slice(1)}.html`, `${path.slice(1)}/index.html`])

export const pages: Output[] = [
  ...pageMeta.map((m) => ({ ...m, canonical: site.url + m.path, files: filesFor(m.path) })),
  { ...notFoundMeta, files: ['404.html'] },
]

// Fail the build if a legacy URL would not be written as a file.
const written = new Set(pages.flatMap((p) => p.files.map((f) => '/' + f)))
for (const legacy of Object.keys(legacyPaths)) {
  if (!written.has(legacy)) throw new Error(`legacy URL ${legacy} is not pre-rendered`)
}
