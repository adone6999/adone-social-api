import { ButtonLink } from '../components/ui'

export function NotFoundPage() {
  return (
    <section className="container-page flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
      <p className="font-mono text-sm font-semibold text-forest-600">404</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">This page doesn’t exist</h1>
      <p className="mt-4 max-w-md text-lg text-mute">The link may be old or mistyped. Everything AdOne offers is a click away from the home page.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink to="/">Go to the home page</ButtonLink>
        <ButtonLink to="/contact" variant="secondary">
          Contact us
        </ButtonLink>
      </div>
    </section>
  )
}
