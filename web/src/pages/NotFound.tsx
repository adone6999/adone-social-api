import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Button } from '../components/ui'

export function NotFound() {
  return (
    <div className="container-page flex flex-col items-center py-24 text-center">
      <p className="text-sm font-bold tracking-widest text-forest-600">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">This page could not be found</h1>
      <p className="mt-2 max-w-md text-sm text-mute">
        The link may be old or mistyped. Head back to discovery to browse billboards and creators.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/"><Button icon={<Compass className="h-4 w-4" />}>Go to homepage</Button></Link>
        <Link to="/discover"><Button variant="outline">Open discover</Button></Link>
      </div>
    </div>
  )
}
