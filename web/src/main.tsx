import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/inter'
import './index.css'
import { App } from './App'
import { AuthProvider } from './context/AuthContext'
import { CatalogProvider } from './context/CatalogContext'
import { CompareProvider } from './context/CompareContext'
import { getStoredAuth } from './lib/api'
import { canonicalPath } from './website/sitemap'

const container = document.getElementById('root')!
const app = (
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <CatalogProvider>
          <CompareProvider>
            <App />
          </CompareProvider>
        </CatalogProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
)

// Pre-rendered marketing pages are hydrated when they match the route. A
// signed-in visitor gets a fresh render so the header's auth state matches the
// client immediately, and any SPA fallback (social routes) renders fresh too.
const rendered = container.dataset.rendered
if (rendered && rendered === canonicalPath(location.pathname) && !getStoredAuth()) {
  hydrateRoot(container, app)
} else {
  container.textContent = ''
  createRoot(container).render(app)
}
