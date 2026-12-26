import { useState } from 'react'
import { api, ApiError } from '../lib/api'
import type { Billboard, BillboardInput } from '../lib/types'
import { useCatalog } from '../context/CatalogContext'
import { Alert, Button, Card, Field, Input, Select, Textarea } from './ui'

interface Props {
  initial?: Billboard | null
  onCancel: () => void
  onSaved: (b: Billboard) => void
}

function numOrNull(v: string): number | null {
  const t = v.trim()
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

export function BillboardForm({ initial, onCancel, onSaved }: Props) {
  const { catalog } = useCatalog()
  const editing = Boolean(initial)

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
  const [photos, setPhotos] = useState((initial?.photo_urls || []).join('\n'))
  const [isActive, setIsActive] = useState(initial?.is_active ?? true)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(''); setFields({})
    const photoList = photos.split('\n').map((s) => s.trim()).filter(Boolean)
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
      photo_urls: photoList,
      is_active: isActive,
    }
    try {
      const saved = initial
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

  const photoFieldError = Object.entries(fields).find(([k]) => k.startsWith('photo_urls'))?.[1]

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">{editing ? 'Edit billboard' : 'Add a static billboard'}</h2>
          <p className="mt-0.5 text-sm text-mute">Listings marked active appear in public discovery immediately.</p>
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
          <Field label="Latitude" htmlFor="bb-lat" error={fields.latitude} hint="Optional — provide both latitude and longitude.">
            <Input id="bb-lat" type="number" step="any" value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="13.0827" />
          </Field>
          <Field label="Longitude" htmlFor="bb-lng" error={fields.longitude}>
            <Input id="bb-lng" type="number" step="any" value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="80.2707" />
          </Field>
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

        <Field
          label="Photo URLs"
          htmlFor="bb-photos"
          error={fields.photo_urls || photoFieldError}
          hint="One public https:// image link per line, up to 8. The first photo is the cover."
        >
          <Textarea id="bb-photos" value={photos} onChange={(e) => setPhotos(e.target.value)} rows={4} placeholder={'https://example.com/board-1.jpg\nhttps://example.com/board-2.jpg'} />
        </Field>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 rounded border-line accent-forest-700" />
          Show this listing in public discovery
        </label>

        <div className="flex flex-wrap gap-3 border-t border-line pt-5">
          <Button type="submit" loading={busy}>{editing ? 'Save changes' : 'Publish billboard'}</Button>
          <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>Cancel</Button>
        </div>
      </form>
    </Card>
  )
}
