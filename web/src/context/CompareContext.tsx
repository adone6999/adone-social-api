import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type CompareKind = 'billboard' | 'influencer'

export interface CompareItem {
  kind: CompareKind
  uuid: string
  label: string
}

const KEY = 'adone_compare_v1'
const MAX_PER_KIND = 4

interface CompareContextValue {
  items: CompareItem[]
  has: (kind: CompareKind, uuid: string) => boolean
  toggle: (item: CompareItem) => void
  remove: (kind: CompareKind, uuid: string) => void
  clear: () => void
  count: number
}

const CompareContext = createContext<CompareContextValue | null>(null)

function load(): CompareItem[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as CompareItem[]
    return Array.isArray(parsed) ? parsed.filter((i) => i && (i.kind === 'billboard' || i.kind === 'influencer') && i.uuid) : []
  } catch {
    return []
  }
}

export function CompareProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CompareItem[]>(load)

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* ignore quota */ }
  }, [items])

  const has = useCallback((kind: CompareKind, uuid: string) => items.some((i) => i.kind === kind && i.uuid === uuid), [items])

  const toggle = useCallback((item: CompareItem) => {
    setItems((prev) => {
      if (prev.some((i) => i.kind === item.kind && i.uuid === item.uuid)) {
        return prev.filter((i) => !(i.kind === item.kind && i.uuid === item.uuid))
      }
      const sameKind = prev.filter((i) => i.kind === item.kind)
      const others = prev.filter((i) => i.kind !== item.kind)
      // Keep the newest four of this kind so the table stays readable.
      return [...others, ...sameKind.slice(-(MAX_PER_KIND - 1)), item]
    })
  }, [])

  const remove = useCallback((kind: CompareKind, uuid: string) => {
    setItems((prev) => prev.filter((i) => !(i.kind === kind && i.uuid === uuid)))
  }, [])

  const clear = useCallback(() => setItems([]), [])

  const value = useMemo(() => ({ items, has, toggle, remove, clear, count: items.length }), [items, has, toggle, remove, clear])
  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext)
  if (!ctx) throw new Error('useCompare must be used inside CompareProvider')
  return ctx
}
