import { useRef, useState } from 'react'
import { ImagePlus, Loader2, MapPin, Trash2 } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import type { Billboard, BillboardInput, GeoResult } from '../lib/types'
import { useCatalog } from '../context/CatalogContext'
import { Alert, Button, Card, Field, Input, Select, Textarea } from './ui'
import { LocationPicker, placeAddress } from './LocationPicker'

interface Props {
  initial?: Billboard | null
  mode?: 'owner' | 'admin'
  onCancel: () => void
  onSaved: (b: Billboard) => void
}

const MAX_PHOTOS = 8
const MAX_PHOTO_BYTES = 8 * 1024 * 1024
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

interface UploadedPhoto {
  key: string
  url: string
}

function numOrNull(v: string): number | null {
  const t = v.trim()
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

function initialPhotos(initial?: Billboard | null): { uploaded: UploadedPhoto[]; legacy: string[] } {
  if (!initial) return { uploaded: [], legacy: [] }
  const keys = initial.photo_keys || []
  const legacy = initial.legacy_photo_urls ?? (keys.length === 0 ? initial.photo_urls || [] : [])
  // DTO photo_urls = legacy URLs first, then one signed URL per photo key.
  const signed = (initial.photo_urls || []).slice(legacy.length, legacy.length + keys.length)
  const uploaded = keys.map((key, i) => ({ key, url: signed[i] || '' }))
  return { uploaded, legacy: [...legacy] }
}

export function BillboardForm({ initial, mode = 'owner', onCancel, onSaved }: Props) {
  const { catalog } = useCatalog()
  const editing = Boolean(initial)
  const adminMode = mode === 'admin'
  const initialPhotoState = initialPhotos(initial)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [title, setTitle] = useState(initial?.title || '')
  const [category, setCategory] = useState(initial?.category || '')
  const [description, setDescription] = useState(initial?.description || '')
  const [address, setAddress] = useState(initial?.address || '')
  const [city, setCity] = useState(initial?.city || '')
  const [stateName, setStateName] = useState(initial?.state || '')
  const [pincode, setPincode] = useState(initial?.pincode || '')
  const [latitude, setLatitude] = useState(initial?.latitude !== null && initial?.latitude !== undefined ? String(initial.latitude) : '')
  const [longitude, setLongitude] = useState(initial?.longitude !== null && initial?.longitude !== undefined ? String(initial.longitude) : '')
  const [widthFt, setWidthFt] = useState(initial?.width_ft !== null && initial?.width_ft !== undefined ? String(initial.width_ft) : '')
  const [heightFt, setHeightFt] = useState(initial?.height_ft !== null && initial?.height_ft !== undefined ? String(initial.height_ft) : '')
  const [illuminated, setIlluminated] = useState(initial?.illuminated || false)
  const [availability, setAvailability] = useState(initial?.availability || 'available')
  const [availableFrom, setAvailableFrom] = useState(initial?.available_from || '')
  const [priceType, setPriceType] = useState(initial?.price_type || 'none')
  const [priceMin, setPriceMin] = useState(initial?.price_min !== null && initial?.price_min !== undefined ? String(initial.price_min) : '')
  const [priceMax, setPriceMax] = useState(initial?.price_max !== null && initial?.price_max !== undefined ? String(initial.price_max) : '')
  const [priceUnit, setPriceUnit] = useState(initial?.price_unit || 'per month')
  const [uploaded, setUploaded] = useState<UploadedPhoto[]>(initialPhotoState.uploaded)
  const [legacyUrls, setLegacyUrls] = useState<string[]>(initialPhotoState.legacy)
  const [uploading, setUploading] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [isActive, setIsActive] = useState(initial?.is_active ?? true)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})

  const totalPhotos = uploaded.length + legacyUrls.length
  const photoFieldError = photoError || Object.entries(fields).find(([k]) => k.startsWith('photo_urls') || k.startsWith('photo_keys'))?.[1]

  const applyPlace = (place: GeoResult) => {
    const line = placeAddress(place)
    if (line) setAddress(line)
    const placeCity = place.city || place.address.city || place.address.town || place.address.village || ''
    if (placeCity) setCity(placeCity)
    const placeState = place.state || place.address.state || ''
    if (placeState) setStateName(placeState)
    const placePincode = place.postcode || place.address.postcode || ''
    if (placePincode) setPincode(placePincode)
  }

  const onPickFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (files.length === 0) return
    setPhotoError('')
    const remaining = MAX_PHOTOS - totalPhotos
    if (remaining <= 0) {
      setPhotoError(`You already have ${MAX_PHOTOS} photos. Remove one before adding another.`)
      return
    }
    const accepted: File[] = []
    for (const file of files) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        setPhotoError('Photos must be JPEG, PNG or WebP images.')
        continue
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setPhotoError('Each photo must be 8 MB or smaller.')
        continue
      }
      if (accepted.length >= remaining) {
        setPhotoError(`You can add up to ${MAX_PHOTOS} photos in total.`)
        break
      }
      accepted.push(file)
    }
    if (accepted.length === 0) return
    setUploading(true)
    for (const file of accepted) {
      try {
        const res = await api.uploadBillboardPhoto(file)
        setUploaded((prev) => [...prev, { key: res.key, url: res.url }])
      } catch (err) {
        setPhotoError(err instanceof ApiError ? err.message : 'Could not upload that photo. Please try again.')
      }
    }
    setUploading(false)
  }

  const removeUploaded = (key: string) => {
    setUploaded((prev) => prev.filter((p) => p.key !== key))
    setPhotoError('')
  }

  const removeLegacy = (url: string) => {
    setLegacyUrls((prev) => prev.filter((u) => u !== url))
    setPhotoError('')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(''); setFields({}); setPhotoError('')
    const body: BillboardInput = {
      title: title.trim(),
      category,
      description: description.trim(),
      address: address.trim(),
      city: city.trim(),
      state: stateName,
      pincode: pincode.trim(),
      latitude: numOrNull(latitude),
      longitude: numOrNull(longitude),
      width_ft: numOrNull(widthFt),
      height_ft: numOrNull(heightFt),
      illuminated,
      availability,
      available_from: availableFrom,
      price_type: priceType,
      price_min: priceType === 'none' ? null : numOrNull(priceMin),
      price_max: priceType === 'range' ? numOrNull(priceMax) : null,
      price_unit: priceUnit.trim(),
      photo_urls: legacyUrls,
      photo_keys: uploaded.map((p) => p.key),
      is_active: isActive,
    }
    try {
      const saved = adminMode && initial
        ? await api.adminUpdateBillboard(initial.uuid, body)
        : initial
          ? await api.updateBillboard(initial.uuid, body)
          : await api.createBillboard(body)
      onSaved(saved)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
        setFields(err.fields)
      } else {
        setError('Could not save this listing. Please try again.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">{editing ? 'Edit billboard' : 'Add a static billboard'}</h2>
          <p className="mt-0.5 text-sm text-mute">Listings marked active appear in discovery to signed-in advertisers immediately.</p>
        </div>
      </div>

      {error && <Alert className="mt-4">{error}</Alert>}

      <form className="mt-5 space-y-5" onSubmit={submit} noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Title" htmlFor="bb-title" error={fields.title} required className="sm:col-span-2">
            <Input id="bb-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Anna Salai – Mount Road Unipole" required />
          </Field>
          <Field label="Category" htmlFor="bb-category" error={fields.category} required>
            <Select id="bb-category" value={category} onChange={(e) => setCategory(e.target.value)} required>
              <option value="">Choose a category</option>
              {catalog.billboard_categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </Select>
          </Field>
          <Field label="Pincode" htmlFor="bb-pincode" error={fields.pincode}>
            <Input id="bb-pincode" value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder="e.g. 600002" />
          </Field>
        </div>

        <Field label="Description" htmlFor="bb-desc" error={fields.description} hint="Describe the location, audience and visibility.">
          <Textarea id="bb-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Locality / address" htmlFor="bb-address" error={fields.address} className="sm:col-span-2">
            <Input id="bb-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, landmark, area" />
          </Field>
          <Field label="City" htmlFor="bb-city" error={fields.city} required>
            <Input id="bb-city" value={city} onChange={(e) => setCity(e.target.value)} required />
          </Field>
          <Field label="State" htmlFor="bb-state" error={fields.state} required>
            <Select id="bb-state" value={stateName} onChange={(e) => setStateName(e.target.value)} required>
              <option value="">Select state</option>
              {stateName && !catalog.states.includes(stateName) && <option value={stateName}>{stateName}</option>}
              {catalog.states.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
        </div>

        <div className="rounded-xl border border-line p-4">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" aria-hidden />
            <div>
              <h3 className="text-sm font-semibold text-ink">Exact location</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-mute">
                Search an address or click and drag the pin on OpenStreetMap. The exact coordinates are shared with signed-in advertisers.
              </p>
            </div>
          </div>
          <div className="mt-4">
            <LocationPicker
              latitude={latitude}
              longitude={longitude}
              onChange={(lat, lng) => { setLatitude(lat); setLongitude(lng) }}
              onPlace={applyPlace}
            />
          </div>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            <Field label="Latitude" htmlFor="bb-lat" error={fields.latitude} hint="Decimal degrees, e.g. 13.082700">
              <Input id="bb-lat" type="number" step="any" value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="13.082700" />
            </Field>
            <Field label="Longitude" htmlFor="bb-lng" error={fields.longitude} hint="Decimal degrees, e.g. 80.270700">
              <Input id="bb-lng" type="number" step="any" value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="80.270700" />
            </Field>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-4">
          <Field label="Width (ft)" htmlFor="bb-width" error={fields.width_ft}>
            <Input id="bb-width" type="number" min={0} step="any" value={widthFt} onChange={(e) => setWidthFt(e.target.value)} placeholder="e.g. 40" />
          </Field>
          <Field label="Height (ft)" htmlFor="bb-height" error={fields.height_ft}>
            <Input id="bb-height" type="number" min={0} step="any" value={heightFt} onChange={(e) => setHeightFt(e.target.value)} placeholder="e.g. 20" />
          </Field>
          <Field label="Availability" htmlFor="bb-avail" error={fields.availability}>
            <Select id="bb-avail" value={availability} onChange={(e) => setAvailability(e.target.value)}>
              {catalog.availability.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </Select>
          </Field>
          <Field label="Available from" htmlFor="bb-from" error={fields.available_from}>
            <Input id="bb-from" type="date" value={availableFrom} onChange={(e) => setAvailableFrom(e.target.value)} />
          </Field>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
          <input type="checkbox" checked={illuminated} onChange={(e) => setIlluminated(e.target.checked)} className="h-4 w-4 rounded border-line accent-forest-700" />
          This billboard is illuminated / lit
        </label>

        <div className="grid gap-5 sm:grid-cols-4">
          <Field label="Price type" htmlFor="bb-ptype" error={fields.price_type}>
            <Select id="bb-ptype" value={priceType} onChange={(e) => setPriceType(e.target.value)}>
              {catalog.price_types.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </Select>
          </Field>
          <Field label="Min price (₹)" htmlFor="bb-pmin" error={fields.price_min}>
            <Input id="bb-pmin" type="number" min={0} value={priceMin} onChange={(e) => setPriceMin(e.target.value)} disabled={priceType === 'none'} />
          </Field>
          <Field label="Max price (₹)" htmlFor="bb-pmax" error={fields.price_max}>
            <Input id="bb-pmax" type="number" min={0} value={priceMax} onChange={(e) => setPriceMax(e.target.value)} disabled={priceType !== 'range'} />
          </Field>
          <Field label="Price unit" htmlFor="bb-punit" error={fields.price_unit}>
            <Input id="bb-punit" value={priceUnit} onChange={(e) => setPriceUnit(e.target.value)} placeholder="per month" />
          </Field>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-ink">Photos <span className="text-xs font-normal text-mute">({totalPhotos}/{MAX_PHOTOS})</span></p>
              <p className="mt-0.5 text-xs text-mute">JPEG, PNG or WebP, up to 8 MB each. The first photo is the cover.</p>
            </div>
            {!adminMode && (
              <>
                <input
                  ref={fileInputRef}
                  id="bb-photo-input"
                  type="file"
                  accept={ACCEPTED_TYPES.join(',')}
                  multiple
                  className="sr-only"
                  onChange={onPickFiles}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={uploading}
                  disabled={totalPhotos >= MAX_PHOTOS}
                  icon={<ImagePlus className="h-4 w-4" />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Upload photos
                </Button>
              </>
            )}
          </div>
          {adminMode && (
            <p className="mt-2 rounded-lg bg-surface px-3 py-2 text-xs text-mute">
              Billboard photo uploads run from the owner's account. Admins can edit listing details and remove existing photos here.
            </p>
          )}
          {photoFieldError && <p className="mt-2 text-xs font-medium text-red-600">{photoFieldError}</p>}

          {uploading && (
            <p className="mt-3 inline-flex items-center gap-2 text-xs text-mute">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-forest-600" aria-hidden /> Uploading to private storage…
            </p>
          )}

          {totalPhotos > 0 ? (
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {legacyUrls.map((url, i) => (
                <div key={`legacy-${url}`} className="group relative overflow-hidden rounded-xl border border-line bg-surface">
                  <img src={url} alt={`Photo ${i + 1}`} className="aspect-[4/3] w-full object-cover" />
                  {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-forest-900/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">Cover</span>}
                  <button
                    type="button"
                    onClick={() => removeLegacy(url)}
                    className="absolute right-2 top-2 rounded-full bg-white/95 p-1.5 text-red-600 shadow-sm transition hover:bg-red-50"
                    aria-label="Remove photo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {uploaded.map((p, i) => (
                <div key={p.key} className="group relative overflow-hidden rounded-xl border border-line bg-surface">
                  {p.url ? (
                    <img src={p.url} alt={`Uploaded photo ${legacyUrls.length + i + 1}`} className="aspect-[4/3] w-full object-cover" />
                  ) : (
                    <div className="flex aspect-[4/3] w-full items-center justify-center text-xs text-mute">Uploaded</div>
                  )}
                  {legacyUrls.length === 0 && i === 0 && (
                    <span className="absolute left-2 top-2 rounded-full bg-forest-900/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">Cover</span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeUploaded(p.key)}
                    className="absolute right-2 top-2 rounded-full bg-white/95 p-1.5 text-red-600 shadow-sm transition hover:bg-red-50"
                    aria-label="Remove photo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed border-line bg-surface/50 px-4 py-6 text-center text-xs text-mute">
              No photos yet. Upload real photos of the billboard and its surroundings.
            </div>
          )}
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 rounded border-line accent-forest-700" />
          Show this listing in public discovery
        </label>

        <div className="flex flex-wrap gap-3 border-t border-line pt-5">
          <Button type="submit" loading={busy} disabled={uploading}>{editing ? 'Save changes' : 'Publish billboard'}</Button>
          <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>Cancel</Button>
        </div>
      </form>
    </Card>
  )
}
