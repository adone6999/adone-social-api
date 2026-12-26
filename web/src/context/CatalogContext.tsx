import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../lib/api'
import type { Catalog, Option } from '../lib/types'

const EMPTY: Catalog = {
  roles: [], billboard_categories: [], influencer_categories: [], collaboration_types: [],
  languages: [], availability: [], price_types: [], states: [],
}

interface CatalogContextValue {
  catalog: Catalog
  loading: boolean
  optionLabel: (list: Option[], value: string) => string
}

const CatalogContext = createContext<CatalogContextValue | null>(null)

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<Catalog>(EMPTY)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    api.catalog()
      .then((c) => { if (alive) setCatalog(c) })
      .catch(() => { /* filters degrade to free text */ })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  const optionLabel = (list: Option[], value: string) => list.find((o) => o.value === value)?.label || value.replace(/_/g, ' ')

  const value = useMemo(() => ({ catalog, loading, optionLabel }), [catalog, loading])
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext)
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider')
  return ctx
}
