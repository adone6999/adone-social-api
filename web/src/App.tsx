import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { policies } from './website/content/policies'
import { FocusLayout, Layout } from './website/components/layout/Layout'
import { HomePage } from './website/pages/HomePage'
import { AdvertisersPage } from './website/pages/AdvertisersPage'
import { SiteOwnersPage } from './website/pages/SiteOwnersPage'
import { AboutPage } from './website/pages/AboutPage'
import { ContactPage } from './website/pages/ContactPage'
import { LegalIndexPage, PolicyPage } from './website/pages/LegalPages'
import { NotFoundPage } from './website/pages/NotFoundPage'
import { DeleteAccountPage } from './website/features/account-deletion/DeleteAccountPage'
import { useAuth } from './context/AuthContext'
import { Home as SocialHome } from './pages/Home'
import { Discover } from './pages/Discover'
import { BillboardDetail } from './pages/BillboardDetail'
import { Profile } from './pages/Profile'
import { Login } from './pages/Login'
import { Signup } from './pages/Signup'
import { Dashboard } from './pages/Dashboard'
import { Admin } from './pages/Admin'

// Marketing pages are public. Every AdOne Social data surface requires a
// signed-in session; unauthenticated visitors are sent to /login and returned
// to the page they asked for after signing in.
function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  return <>{children}</>
}

// The ".html" paths are the original static site's URLs. They are still printed
// in the Play listings, so they render the same page rather than redirecting.
export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Marketing website */}
        <Route index element={<HomePage />} />
        <Route path="index.html" element={<HomePage />} />
        <Route path="advertisers" element={<AdvertisersPage />} />
        <Route path="site-owners" element={<SiteOwnersPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="contact.html" element={<ContactPage />} />
        <Route path="legal" element={<LegalIndexPage />} />
        {policies.flatMap((p) => [
          <Route key={p.slug} path={p.slug} element={<PolicyPage policy={p} />} />,
          <Route key={`${p.slug}.html`} path={`${p.slug}.html`} element={<PolicyPage policy={p} />} />,
        ])}

        {/* AdOne Social */}
        <Route path="social" element={<SocialHome />} />
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Signup />} />
        <Route path="discover" element={<RequireAuth><Discover /></RequireAuth>} />
        <Route path="billboard/:uuid" element={<RequireAuth><BillboardDetail /></RequireAuth>} />
        <Route path="profile/:uuid" element={<RequireAuth><Profile /></RequireAuth>} />
        <Route path="dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="admin" element={<RequireAuth><Admin /></RequireAuth>} />

        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route element={<FocusLayout />}>
        <Route path="account/delete" element={<DeleteAccountPage />} />
        <Route path="account/delete.html" element={<DeleteAccountPage />} />
      </Route>
    </Routes>
  )
}
