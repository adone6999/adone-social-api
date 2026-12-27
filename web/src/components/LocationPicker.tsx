import { useCallback, useEffect, useRef, useState } from 'react'
import type * as L from 'leaflet'
import { LocateFixed, MapPin, Search } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import type { GeoResult } from '../lib/types'
import { Alert, Button, Input } from './ui'

// Leaflet touches `window` at import time, which breaks server-side pre-rendering
// of the marketing pages. It is loaded on demand in the browser instead; along
// with its stylesheet it becomes a separate lazy chunk.
type LeafletApi = typeof import('leaflet')
let leafletPromise: Promise<LeafletApi> | null = null
function loadLeaflet(): Promise<LeafletApi> {
  if (!leafletPromise) {
    leafletPromise = Promise.all([
      import('leaflet'),
      import('leaflet/dist/leaflet.css'),
    ]).then(([mod]) => ((mod as unknown as { default?: LeafletApi }).default ?? mod) as LeafletApi)
  }
  return leafletPromise
}

// Tile configuration is build-time only. App code never falls back to a public
// tile server; unset means a marker-only picker with no basemap.
const TILE_URL = (import.meta.env.VITE_MAP_TILE_URL || '').trim()
const TILE_ATTRIBUTION = (import.meta.env.VITE_MAP_ATTRIBUTION || '© OpenStreetMap contributors').trim()

const DEFAULT_CENTER: [number, number] = [21.1466, 79.0882] // India
const DEFAULT_ZOOM = 5

function pinIcon(L: LeafletApi): L.DivIcon {
  return L.divIcon({
    className: 'adone-pin',
    html: '<div style="width:20px;height:20px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:#155833;border:2px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35)"></div>',
    iconSize: [20, 20],
    iconAnchor: [10, 20],
  })
}

function parseCoord(lat: string, lng: string): [number, number] | null {
  if (!lat.trim() || !lng.trim()) return null
  const la = Number(lat)
  const ln = Number(lng)
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null
  if (la < -90 || la > 90 || ln < -180 || ln > 180) return null
  return [la, ln]
}

function attachTiles(L: LeafletApi, map: L.Map) {
  if (!TILE_URL) return
  L.tileLayer(TILE_URL, {
    maxZoom: 19,
    attribution: TILE_ATTRIBUTION,
  }).addTo(map)
}

export interface LocationPickerProps {
  latitude: string
  longitude: string
  onChange: (lat: string, lng: string) => void
  onPlace?: (place: GeoResult) => void
}

function placeAddress(place: GeoResult): string {
  const a = place.address
  const parts = [a.road, a.neighbourhood, a.suburb].filter((v) => Boolean(v && v.trim()))
  if (parts.length > 0) return parts.join(', ')
  return place.display_name || ''
}

export { placeAddress }

export function LocationPicker({ latitude, longitude, onChange, onPlace }: LocationPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const leafletRef = useRef<LeafletApi | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const onChangeRef = useRef(onChange)
  const onPlaceRef = useRef(onPlace)
  const reverseSeq = useRef(0)

  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [results, setResults] = useState<GeoResult[]>([])
  const [searchError, setSearchError] = useState('')
  const [lookingUp, setLookingUp] = useState(false)

  useEffect(() => { onChangeRef.current = onChange }, [onChange])
  useEffect(() => { onPlaceRef.current = onPlace }, [onPlace])

  const reverseLookup = useCallback((lat: number, lng: number) => {
    const seq = ++reverseSeq.current
    setLookingUp(true)
    api.geoReverse(lat, lng)
      .then((place) => {
        if (reverseSeq.current === seq) onPlaceRef.current?.(place)
      })
      .catch(() => { /* reverse lookup is best-effort */ })
      .finally(() => { if (reverseSeq.current === seq) setLookingUp(false) })
  }, [])

  const placeMarker = useCallback((lat: number, lng: number, opts: { pan?: boolean; lookup?: boolean } = {}) => {
    const map = mapRef.current
    const L = leafletRef.current
    if (!map || !L) return
    if (!markerRef.current) {
      const marker = L.marker([lat, lng], { icon: pinIcon(L), draggable: true })
        .addTo(map)
      marker.on('dragend', () => {
        const pos = marker.getLatLng()
        onChangeRef.current(pos.lat.toFixed(6), pos.lng.toFixed(6))
        reverseLookup(pos.lat, pos.lng)
      })
      markerRef.current = marker
    } else {
      markerRef.current.setLatLng([lat, lng])
    }
    if (opts.pan) map.setView([lat, lng], Math.max(map.getZoom(), 16))
    if (opts.lookup) reverseLookup(lat, lng)
  }, [reverseLookup])

  // Initialise the Leaflet map once per mount.
  useEffect(() => {
    let cancelled = false
    const el = containerRef.current
    if (!el) return
    let map: L.Map | null = null
    loadLeaflet()
      .then((L) => {
        if (cancelled) return
        leafletRef.current = L
        const initial = parseCoord(latitude, longitude)
        map = L.map(el, {
          center: initial || DEFAULT_CENTER,
          zoom: initial ? 16 : DEFAULT_ZOOM,
          zoomControl: true,
          scrollWheelZoom: true,
        })
        mapRef.current = map
        attachTiles(L, map)
        map.on('click', (e: L.LeafletMouseEvent) => {
          const lat = e.latlng.lat
          const lng = e.latlng.lng
          placeMarker(lat, lng, { lookup: true })
          onChangeRef.current(lat.toFixed(6), lng.toFixed(6))
        })
        if (initial) {
          placeMarker(initial[0], initial[1])
        }
        // Leaflet needs a size recalculation after the container lays out.
        window.setTimeout(() => map?.invalidateSize(), 0)
      })
      .catch(() => { /* map unavailable */ })
    return () => {
      cancelled = true
      reverseSeq.current++
      markerRef.current = null
      mapRef.current = null
      leafletRef.current = null
      if (map) map.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sync external latitude/longitude edits (typed inputs) onto the map.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const parsed = parseCoord(latitude, longitude)
    if (!parsed) return
    const cur = markerRef.current?.getLatLng()
    if (cur && Math.abs(cur.lat - parsed[0]) < 1e-6 && Math.abs(cur.lng - parsed[1]) < 1e-6) return
    placeMarker(parsed[0], parsed[1])
    map.setView(parsed, Math.max(map.getZoom(), 14))
  }, [latitude, longitude, placeMarker])

  const runSearch = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const q = query.trim()
    setSearchError('')
    if (q.length < 2) {
      setSearchError('Enter at least 2 characters to search.')
      return
    }
    setSearching(true)
    try {
      const found = await api.geoSearch(q)
      setResults(found.slice(0, 6))
      if (found.length === 0) setSearchError('No matching places found. Try a landmark or pincode.')
    } catch (err) {
      setSearchError(err instanceof ApiError ? err.message : 'Address search is unavailable right now.')
      setResults([])
    } finally {
      setSearching(false)
    }
  }

  const chooseResult = (r: GeoResult) => {
    setResults([])
    setSearchError('')
    const lat = r.lat.toFixed(6)
    const lng = r.lon.toFixed(6)
    onChange(lat, lng)
    placeMarker(r.lat, r.lon, { pan: true })
    mapRef.current?.setView([r.lat, r.lon], 16)
    onPlace?.(r)
  }

  return (
    <div className="space-y-3">
      <form onSubmit={runSearch} className="flex flex-col gap-2 sm:flex-row" noValidate>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
          <Input
            aria-label="Search address on OpenStreetMap"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search an address, landmark or pincode on OpenStreetMap"
            className="pl-9"
          />
        </div>
        <Button type="submit" variant="outline" loading={searching} icon={<Search className="h-4 w-4" />}>
          Search
        </Button>
      </form>

      {searchError && <p className="text-xs font-medium text-red-600">{searchError}</p>}

      {results.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
          {results.map((r, i) => (
            <li key={`${r.place_id}-${i}`}>
              <button
                type="button"
                onClick={() => chooseResult(r)}
                className="flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm transition hover:bg-forest-50"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink">{placeAddress(r) || r.display_name}</span>
                  <span className="mt-0.5 block truncate text-xs text-mute">{r.display_name}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative overflow-hidden rounded-xl border border-line">
        <div
          ref={containerRef}
          className="h-72 w-full bg-forest-50"
          style={{ backgroundImage: 'radial-gradient(#cfe0d4 1px, transparent 1px)', backgroundSize: '18px 18px' }}
          aria-label="Map picker — click or drag the pin to set the exact billboard location"
        />
        {lookingUp && (
          <span className="absolute left-3 top-3 z-[500] inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-body shadow-sm">
            <LocateFixed className="h-3.5 w-3.5 text-forest-600" aria-hidden /> Looking up address…
          </span>
        )}
      </div>

      {!TILE_URL && (
        <p className="rounded-lg bg-surface px-3 py-2 text-xs leading-relaxed text-mute">
          Map tiles are not configured on this build. Click or drag the pin on the canvas, search an address, or type latitude and longitude below.
        </p>
      )}
      <p className="text-xs text-mute">
        Click the map, drag the pin, or pick a search result to set the exact location. The chosen point is shown to advertisers after they sign in.
      </p>
    </div>
  )
}

export interface LocationMapProps {
  latitude: number
  longitude: number
  title?: string
  className?: string
}

// Read-only exact-location map for listing and profile detail pages.
export function LocationMap({ latitude, longitude, title, className = 'h-64' }: LocationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let cancelled = false
    const el = containerRef.current
    if (!el) return
    let map: L.Map | null = null
    loadLeaflet()
      .then((L) => {
        if (cancelled) return
        map = L.map(el, {
          center: [latitude, longitude],
          zoom: 16,
          zoomControl: true,
          scrollWheelZoom: false,
        })
        attachTiles(L, map)
        L.marker([latitude, longitude], { icon: pinIcon(L), title }).addTo(map)
        window.setTimeout(() => map?.invalidateSize(), 0)
      })
      .catch(() => { /* map unavailable */ })
    return () => {
      cancelled = true
      if (map) map.remove()
    }
  }, [latitude, longitude, title])

  return (
    <div className={`relative overflow-hidden rounded-xl border border-line bg-forest-50 ${className}`}>
      <div
        ref={containerRef}
        className="h-full w-full"
        style={{ backgroundImage: 'radial-gradient(#cfe0d4 1px, transparent 1px)', backgroundSize: '18px 18px' }}
        aria-label={title ? `Map showing exact location of ${title}` : 'Map showing exact location'}
      />
    </div>
  )
}

export function GeoNotice({ className = '' }: { className?: string }) {
  return (
    <Alert tone="info" className={className}>
      Exact pin is available, but map tiles are not configured on this build.
    </Alert>
  )
}

export { TILE_URL }
