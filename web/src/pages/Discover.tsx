import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Filter, Search, X } from 'lucide-react'
import { api } from '../lib/api'
import type { Billboard, InfluencerCard, PageMeta } from '../lib/types'
import { useCatalog } from '../context/CatalogContext'
import { BillboardCard, InfluencerCard as CreatorCard } from '../components/Cards'
import { Button, Card, EmptyState, Field, Input, Select, Spinner, cx } from '../components/ui'

type Tab = 'billboards' | 'influencers'

export function Discover() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { catalog } = useCatalog()
  const tab = (searchParams.get('type') === 'influencers' ? 'influencers' : 'billboards') as Tab

  const [q, setQ] = useState(searchParams.get('q') || '')
  const [category, setCategory] = useState(searchParams.get('category') || '')
  const [city, setCity] = useState(searchParams.get('city') || '')
  const [state, setState] = useState(searchParams.get('state') || '')
  const [availability, setAvailability] = useState(searchParams.get('availability') || '')
  const [priceType, setPriceType] = useState(searchParams.get('price_type') || '')
  const [minPrice, setMinPrice] = useState(searchParams.get('min_price') || '')
  const [maxPrice, setMaxPrice] = useState(searchParams.get('max_price') || '')
  const [sort, setSort] = useState(searchParams.get('sort') || '')
  // influencer-only
  const [platform, setPlatform] = useState(searchParams.get('platform') || '')
  const [language, setLanguage] = useState(searchParams.get('language') || '')
  const [minFollowers, setMinFollowers] = useState(searchParams.get('min_followers') || '')
  const [maxFollowers, setMaxFollowers] = useState(searchParams.get('max_followers') || '')
  const [openFilters, setOpenFilters] = useState(false)

  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1)

  const [billboards, setBillboards] = useState<Billboard[]>([])
  const [influencers, setInfluencers] = useState<InfluencerCard[]>([])
  const [meta, setMeta] = useState<PageMeta>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const setTab = (next: Tab) => {
    const sp = new URLSearchParams(searchParams)
    sp.set('type', next)
    sp.delete('page')
    sp.delete('category')
    sp.delete('availability')
    sp.delete('price_type')
    sp.delete('min_price')
    sp.delete('max_price')
    sp.delete('platform')
    sp.delete('language')
    sp.delete('min_followers')
    sp.delete('max_followers')
    setCategory('')
    setAvailability('')
    setPriceType('')
    setMinPrice('')
    setMaxPrice('')
    setPlatform('')
    setLanguage('')
    setMinFollowers('')
    setMaxFollowers('')
    setSearchParams(sp)
  }

  const applyFilters = (e?: React.FormEvent) => {
    e?.preventDefault()
    const sp = new URLSearchParams()
    sp.set('type', tab)
    const add = (k: string, v: string) => { if (v.trim()) sp.set(k, v.trim()) }
    add('q', q); add('category', category); add('city', city); add('state', state)
    if (tab === 'billboards') {
      add('availability', availability); add('price_type', priceType)
      add('min_price', minPrice); add('max_price', maxPrice)
    } else {
      add('platform', platform); add('language', language)
      add('min_followers', minFollowers); add('max_followers', maxFollowers)
    }
    add('sort', sort)
    setSearchParams(sp)
    setOpenFilters(false)
  }

  const clearFilters = () => {
    setQ(''); setCategory(''); setCity(''); setState(''); setAvailability(''); setPriceType('')
    setMinPrice(''); setMaxPrice(''); setPlatform(''); setLanguage(''); setMinFollowers(''); setMaxFollowers('')
    setSort('')
    setSearchParams({ type: tab })
  }

  const setPage = useCallback((p: number) => {
    const sp = new URLSearchParams(searchParams)
    if (p <= 1) sp.delete('page'); else sp.set('page', String(p))
    setSearchParams(sp)
  }, [searchParams, setSearchParams])

  // Keep local fields in sync when the URL changes from navigation (e.g. Home category link).
  useEffect(() => {
    setQ(searchParams.get('q') || '')
    setCategory(searchParams.get('category') || '')
    setCity(searchParams.get('city') || '')
    setState(searchParams.get('state') || '')
    setAvailability(searchParams.get('availability') || '')
    setPriceType(searchParams.get('price_type') || '')
    setMinPrice(searchParams.get('min_price') || '')
    setMaxPrice(searchParams.get('max_price') || '')
    setSort(searchParams.get('sort') || '')
    setPlatform(searchParams.get('platform') || '')
    setLanguage(searchParams.get('language') || '')
    setMinFollowers(searchParams.get('min_followers') || '')
    setMaxFollowers(searchParams.get('max_followers') || '')
  }, [searchParams])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    const base = Object.fromEntries(searchParams.entries()) as Record<string, string>
    const req = tab === 'billboards'
      ? api.billboards({ ...base, per_page: 12 }).then((res) => {
          if (!alive) return
          setBillboards(res.items)
          setInfluencers([])
          setMeta(res.meta)
        })
      : api.influencers({ ...base, per_page: 12 }).then((res) => {
          if (!alive) return
          setInfluencers(res.items)
          setBillboards([])
          setMeta(res.meta)
        })
    req.catch((err: unknown) => {
      if (!alive) return
      setError(err instanceof Error ? err.message : 'Could not load results.')
    }).finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [searchParams, tab])

  const activeFilterCount = useMemo(() => {
    const keys = tab === 'billboards'
      ? ['q', 'category', 'city', 'state', 'availability', 'price_type', 'min_price', 'max_price']
      : ['q', 'category', 'city', 'state', 'platform', 'language', 'min_followers', 'max_followers']
    return keys.filter((k) => (searchParams.get(k) || '').trim() !== '').length
  }, [searchParams, tab])

  const categories = tab === 'billboards' ? catalog.billboard_categories : catalog.influencer_categories
  const total = meta.total ?? 0
  const totalPages = meta.total_pages || (meta.per_page && total ? Math.ceil(total / meta.per_page) : 1)

  return (
    <div>
      <section className="border-b border-line bg-surface bg-grid-light">
        <div className="container-page py-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-forest-600">Discover</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Find billboards and creators</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-body">
            Filter verified static OOH inventory and influencer profiles by location, category, budget or audience.
          </p>
          <div className="mt-6 inline-flex rounded-xl border border-line bg-white p-1 shadow-sm" role="tablist" aria-label="Result type">
            <button
              role="tab" aria-selected={tab === 'billboards'} onClick={() => setTab('billboards')}
              className={cx('rounded-lg px-5 py-2 text-sm font-medium transition', tab === 'billboards' ? 'bg-forest-700 text-white shadow-sm' : 'text-body hover:text-ink')}
            >
              Static billboards
            </button>
            <button
              role="tab" aria-selected={tab === 'influencers'} onClick={() => setTab('influencers')}
              className={cx('rounded-lg px-5 py-2 text-sm font-medium transition', tab === 'influencers' ? 'bg-forest-700 text-white shadow-sm' : 'text-body hover:text-ink')}
            >
              Influencers & creators
            </button>
          </div>
        </div>
      </section>

      <div className="container-page grid gap-8 py-8 lg:grid-cols-[280px_1fr]">
        {/* Filters */}
        <aside>
          <div className="flex items-center justify-between lg:hidden">
            <Button variant="outline" icon={<Filter className="h-4 w-4" />} onClick={() => setOpenFilters((v) => !v)}>
              Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
            </Button>
            {activeFilterCount > 0 && (
              <button type="button" onClick={clearFilters} className="text-xs font-medium text-forest-700">Clear all</button>
            )}
          </div>
          <form onSubmit={applyFilters} className={cx('mt-4 space-y-5 rounded-2xl border border-line bg-white p-5 shadow-card', openFilters ? 'block' : 'hidden lg:block')}>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><Filter className="h-4 w-4" aria-hidden /> Filters</h2>
              {activeFilterCount > 0 && (
                <button type="button" onClick={clearFilters} className="text-xs font-medium text-forest-700 hover:text-forest-900">Clear all</button>
              )}
            </div>
            <Field label="Search">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'billboards' ? 'Title, area, city…' : 'Name, bio, city…'} className="pl-9" aria-label="Search" />
              </div>
            </Field>
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="City">
                <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Chennai" />
              </Field>
              <Field label="State">
                <Select value={state} onChange={(e) => setState(e.target.value)}>
                  <option value="">Any</option>
                  {catalog.states.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </Field>
            </div>

            {tab === 'billboards' ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Availability">
                    <Select value={availability} onChange={(e) => setAvailability(e.target.value)}>
                      <option value="">Any</option>
                      {catalog.availability.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                    </Select>
                  </Field>
                  <Field label="Price">
                    <Select value={priceType} onChange={(e) => setPriceType(e.target.value)}>
                      <option value="">Any</option>
                      {catalog.price_types.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                    </Select>
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Min price (₹)">
                    <Input type="number" min={0} value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="0" />
                  </Field>
                  <Field label="Max price (₹)">
                    <Input type="number" min={0} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Any" />
                  </Field>
                </div>
                <Field label="Sort by">
                  <Select value={sort} onChange={(e) => setSort(e.target.value)}>
                    <option value="">Newest first</option>
                    <option value="price_asc">Price: low to high</option>
                    <option value="price_desc">Price: high to low</option>
                    <option value="oldest">Oldest first</option>
                  </Select>
                </Field>
              </>
            ) : (
              <>
                <Field label="Platform">
                  <Select value={platform} onChange={(e) => setPlatform(e.target.value)}>
                    <option value="">Any platform</option>
                    <option value="instagram">Instagram connected</option>
                    <option value="youtube">YouTube connected</option>
                  </Select>
                </Field>
                <Field label="Language">
                  <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
                    <option value="">Any language</option>
                    {catalog.languages.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                  </Select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Min followers">
                    <Input type="number" min={0} value={minFollowers} onChange={(e) => setMinFollowers(e.target.value)} placeholder="0" />
                  </Field>
                  <Field label="Max followers">
                    <Input type="number" min={0} value={maxFollowers} onChange={(e) => setMaxFollowers(e.target.value)} placeholder="Any" />
                  </Field>
                </div>
                <Field label="Sort by">
                  <Select value={sort} onChange={(e) => setSort(e.target.value)}>
                    <option value="">Largest audience</option>
                    <option value="newest">Newest members</option>
                    <option value="name">Name A–Z</option>
                    <option value="rate_asc">Lowest rate</option>
                  </Select>
                </Field>
              </>
            )}
            <Button type="submit" className="w-full">Apply filters</Button>
          </form>
        </aside>

        {/* Results */}
        <section aria-live="polite">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-mute">
              {loading ? 'Loading…' : `${total.toLocaleString('en-IN')} ${tab === 'billboards' ? 'billboard' : 'creator'}${total === 1 ? '' : 's'} found`}
            </p>
            {activeFilterCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {Array.from(searchParams.entries()).filter(([k]) => !['type', 'page', 'per_page'].includes(k)).map(([k, v]) => (
                  <span key={k + v} className="inline-flex items-center gap-1 rounded-full border border-forest-200 bg-forest-50 px-2.5 py-1 text-xs text-forest-800">
                    {k.replace(/_/g, ' ')}: {v}
                    <button
                      type="button"
                      aria-label={`Remove ${k} filter`}
                      onClick={() => {
                        const sp = new URLSearchParams(searchParams)
                        sp.delete(k); sp.delete('page'); setSearchParams(sp)
                      }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {error && <Card className="p-6 text-sm text-red-700">{error}</Card>}
          {loading ? (
            <Spinner label="Finding matches…" />
          ) : !error && tab === 'billboards' && billboards.length === 0 ? (
            <EmptyState
              title="No billboards match these filters"
              description="Try removing a filter or searching a nearby city."
              action={<Button variant="outline" onClick={clearFilters}>Clear filters</Button>}
            />
          ) : !error && tab === 'influencers' && influencers.length === 0 ? (
            <EmptyState
              title="No creators match these filters"
              description="Try a broader category or clear the follower range."
              action={<Button variant="outline" onClick={clearFilters}>Clear filters</Button>}
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {tab === 'billboards'
                ? billboards.map((b) => <BillboardCard key={b.uuid} billboard={b} />)
                : influencers.map((i) => <CreatorCard key={i.uuid} influencer={i} />)}
            </div>
          )}

          {totalPages > 1 && !loading && (
            <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Pagination">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="text-sm text-mute">Page {page} of {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
            </nav>
          )}
        </section>
      </div>
    </div>
  )
}
