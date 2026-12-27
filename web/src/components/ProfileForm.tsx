import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import type { MeResponse, Profile, Role } from '../lib/types'
import { useCatalog } from '../context/CatalogContext'
import { Alert, Avatar, Button, Card, ChipToggle, Field, Input, Select, Textarea } from './ui'

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_AVATAR_BYTES = 8 * 1024 * 1024

interface Props {
  me: MeResponse
  onSaved: (next: MeResponse) => void
}

export function ProfileForm({ me, onSaved }: Props) {
  const { catalog } = useCatalog()
  const role: Role = me.user.role

  const [fullName, setFullName] = useState(me.user.full_name)
  const [phone, setPhone] = useState(me.user.phone)
  const [displayName, setDisplayName] = useState(me.profile.display_name)
  const [companyName, setCompanyName] = useState(me.profile.company_name)
  const [bio, setBio] = useState(me.profile.bio)
  const [city, setCity] = useState(me.profile.city)
  const [stateName, setStateName] = useState(me.profile.state)
  const [country, setCountry] = useState(me.profile.country || 'India')
  const [website, setWebsite] = useState(me.profile.website)
  const [avatarKey, setAvatarKey] = useState(me.profile.avatar_key || '')
  const [avatarUrl, setAvatarUrl] = useState(me.profile.avatar_key ? '' : me.profile.avatar_url)
  const [avatarPreview, setAvatarPreview] = useState(me.profile.avatar_url)
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [avatarError, setAvatarError] = useState('')
  const avatarInputRef = useRef<HTMLInputElement | null>(null)
  const [industry, setIndustry] = useState(me.profile.industry)
  const [isListed, setIsListed] = useState(me.profile.is_listed)
  const [categories, setCategories] = useState<string[]>(me.profile.content_categories || [])
  const [languages, setLanguages] = useState<string[]>(me.profile.languages || [])
  const [collabs, setCollabs] = useState<string[]>(me.profile.collaboration_types || [])
  const [rateMin, setRateMin] = useState(me.profile.rate_min ? String(me.profile.rate_min) : '')
  const [rateMax, setRateMax] = useState(me.profile.rate_max ? String(me.profile.rate_max) : '')

  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState('')
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})

  // Reset the form when the authenticated user changes (e.g. after sign in).
  useEffect(() => {
    setFullName(me.user.full_name)
    setPhone(me.user.phone)
    const p: Profile = me.profile
    setDisplayName(p.display_name); setCompanyName(p.company_name); setBio(p.bio)
    setCity(p.city); setStateName(p.state); setCountry(p.country || 'India')
    setWebsite(p.website)
    setAvatarKey(p.avatar_key || '')
    setAvatarUrl(p.avatar_key ? '' : p.avatar_url)
    setAvatarPreview(p.avatar_url)
    setAvatarError('')
    setIndustry(p.industry)
    setIsListed(p.is_listed)
    setCategories(p.content_categories || []); setLanguages(p.languages || []); setCollabs(p.collaboration_types || [])
    setRateMin(p.rate_min ? String(p.rate_min) : ''); setRateMax(p.rate_max ? String(p.rate_max) : '')
  }, [me.user.uuid, me.profile.updated_at])

  const toggle = (list: string[], set: (v: string[]) => void, value: string, max: number) => {
    if (list.includes(value)) set(list.filter((v) => v !== value))
    else if (list.length < max) set([...list, value])
  }

  const onPickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setAvatarError('')
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setAvatarError('Use a JPEG, PNG or WebP image.')
      return
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError('Image must be 8 MB or smaller.')
      return
    }
    setAvatarUploading(true)
    try {
      const res = await api.uploadAvatar(file)
      setAvatarKey(res.key)
      setAvatarUrl('')
      setAvatarPreview(res.url)
    } catch (err) {
      setAvatarError(err instanceof ApiError ? err.message : 'Could not upload the image. Please try again.')
    } finally {
      setAvatarUploading(false)
    }
  }

  const removeAvatar = () => {
    setAvatarKey('')
    setAvatarUrl('')
    setAvatarPreview('')
    setAvatarError('')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(''); setSaved(''); setFields({})
    try {
      const body: Record<string, unknown> = {
        full_name: fullName.trim(),
        phone: phone.trim(),
        display_name: displayName.trim(),
        bio: bio.trim(),
        city: city.trim(),
        state: stateName,
        country: country.trim(),
        website: website.trim(),
        avatar_url: avatarUrl.trim(),
        avatar_key: avatarKey,
        is_listed: isListed,
      }
      if (role !== 'influencer') body.company_name = companyName.trim()
      if (role === 'advertiser') body.industry = industry.trim()
      if (role === 'influencer') {
        body.content_categories = categories
        body.languages = languages
        body.collaboration_types = collabs
        body.rate_min = rateMin.trim() ? Number(rateMin) : 0
        body.rate_max = rateMax.trim() ? Number(rateMax) : 0
      }
      const next = await api.updateProfile(body as Partial<Profile> & { full_name?: string; phone?: string })
      onSaved(next)
      setSaved('Profile saved.')
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
        setFields(err.fields)
      } else {
        setError('Could not save your profile. Please try again.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {error && <Alert>{error}</Alert>}
      {saved && <Alert tone="success">{saved}</Alert>}

      <Card className="p-6">
        <h2 className="text-lg font-semibold">Basic details</h2>
        <p className="mt-0.5 text-sm text-mute">Your contact details stay private. Only your public profile fields are shown.</p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field label="Full name" htmlFor="pf-name" error={fields.full_name} required>
            <Input id="pf-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </Field>
          <Field label={role === 'advertiser' ? 'Phone number' : 'Phone number (optional)'} htmlFor="pf-phone" error={fields.phone} required={role === 'advertiser'}>
            <Input id="pf-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required={role === 'advertiser'} />
          </Field>
          <Field label="Username" htmlFor="pf-username" hint="Used to sign in. Contact AdOne to change it.">
            <Input id="pf-username" value={me.user.username || '—'} disabled />
          </Field>
          <Field label="Email address" htmlFor="pf-email" hint="Optional contact email. Contact AdOne to change it.">
            <Input id="pf-email" value={me.user.email || '—'} disabled />
          </Field>
          <Field label="Account role" htmlFor="pf-role" hint="One role per account.">
            <Input id="pf-role" value={role === 'owner' ? 'Space owner' : role === 'influencer' ? 'Influencer / creator' : role === 'admin' ? 'Admin' : 'Advertiser'} disabled />
          </Field>
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="text-lg font-semibold">Public profile</h2>
        <p className="mt-0.5 text-sm text-mute">
          {role === 'owner' ? 'This is shown on your owner page next to your billboard listings.' : role === 'influencer' ? 'This is shown to advertisers on the creator directory and your profile page.' : 'This is shown on your advertiser profile page.'}
        </p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field label="Display name" htmlFor="pf-display" error={fields.display_name} hint="Leave blank to use your full name.">
            <Input id="pf-display" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder={fullName} />
          </Field>
          <Field label={role === 'influencer' ? 'Brand or agency name' : 'Company name'} htmlFor="pf-company" error={fields.company_name}>
            <Input id="pf-company" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          </Field>
          {role === 'advertiser' && (
            <Field label="Industry" htmlFor="pf-industry" error={fields.industry}>
              <Input id="pf-industry" value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="e.g. Retail, FMCG, Real estate" />
            </Field>
          )}
          {(role === 'owner' || role === 'influencer' || role === 'advertiser') && (
            <div className="rounded-xl border border-line p-4 sm:col-span-2">
              <p className="text-sm font-medium text-ink">Profile photo</p>
              <div className="mt-3 flex flex-wrap items-center gap-4">
                <Avatar src={avatarPreview || undefined} name={displayName || fullName || 'User'} className="h-20 w-20 text-2xl" />
                <div className="min-w-0 space-y-2">
                  <input
                    ref={avatarInputRef}
                    id="pf-avatar-upload"
                    type="file"
                    accept={ACCEPTED_TYPES.join(',')}
                    className="sr-only"
                    onChange={onPickAvatar}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      loading={avatarUploading}
                      icon={<ImagePlus className="h-4 w-4" />}
                      onClick={() => avatarInputRef.current?.click()}
                    >
                      Upload photo
                    </Button>
                    {(avatarKey || avatarPreview || avatarUrl) && (
                      <Button type="button" variant="ghost" size="sm" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={removeAvatar}>
                        Remove
                      </Button>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-mute">
                    JPEG, PNG or WebP, up to 8 MB. Stored privately and shown through a short-lived signed link.
                  </p>
                  {avatarError && <p className="text-xs font-medium text-red-600">{avatarError}</p>}
                  {fields.avatar_key && <p className="text-xs font-medium text-red-600">{fields.avatar_key}</p>}
                </div>
              </div>
              <div className="mt-4">
                <Field label="Or use an external image URL" htmlFor="pf-avatar" error={fields.avatar_url} hint="Optional public https:// link to a square photo.">
                  <Input
                    id="pf-avatar"
                    type="url"
                    value={avatarUrl}
                    onChange={(e) => {
                      setAvatarUrl(e.target.value)
                      setAvatarKey('')
                      setAvatarPreview(e.target.value)
                    }}
                    placeholder="https://…"
                  />
                </Field>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 space-y-5">
          <Field label="About" htmlFor="pf-bio" error={fields.bio} hint="Up to 2000 characters.">
            <Textarea id="pf-bio" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell advertisers and partners what you do." rows={5} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="City" htmlFor="pf-city" error={fields.city}>
              <Input id="pf-city" value={city} onChange={(e) => setCity(e.target.value)} />
            </Field>
            <Field label="State" htmlFor="pf-state" error={fields.state}>
              <Select id="pf-state" value={stateName} onChange={(e) => setStateName(e.target.value)}>
                <option value="">Select state</option>
                {stateName && !catalog.states.includes(stateName) && <option value={stateName}>{stateName}</option>}
                {catalog.states.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
            </Field>
            <Field label="Country" htmlFor="pf-country" error={fields.country}>
              <Input id="pf-country" value={country} onChange={(e) => setCountry(e.target.value)} />
            </Field>
          </div>
          <Field label="Website" htmlFor="pf-website" error={fields.website}>
            <Input id="pf-website" type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://your-site.com" />
          </Field>
        </div>
      </Card>

      {role === 'influencer' && (
        <Card className="p-6">
          <h2 className="text-lg font-semibold">Creator details</h2>
          <p className="mt-0.5 text-sm text-mute">Help advertisers find you by category, language and budget.</p>

          <div className="mt-5 space-y-6">
            <div>
              <p className="text-sm font-medium text-ink">Content categories <span className="text-xs font-normal text-mute">(up to 8)</span></p>
              {fields.content_categories && <p className="mt-1 text-xs font-medium text-red-600">{fields.content_categories}</p>}
              <div className="mt-2.5 flex flex-wrap gap-2">
                {catalog.influencer_categories.map((c) => (
                  <ChipToggle key={c.value} active={categories.includes(c.value)} onClick={() => toggle(categories, setCategories, c.value, 8)}>
                    {c.label}
                  </ChipToggle>
                ))}
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-ink">Languages <span className="text-xs font-normal text-mute">(up to 10)</span></p>
              {fields.languages && <p className="mt-1 text-xs font-medium text-red-600">{fields.languages}</p>}
              <div className="mt-2.5 flex flex-wrap gap-2">
                {catalog.languages.map((l) => (
                  <ChipToggle key={l.value} active={languages.includes(l.value)} onClick={() => toggle(languages, setLanguages, l.value, 10)}>
                    {l.label}
                  </ChipToggle>
                ))}
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-ink">Collaboration formats <span className="text-xs font-normal text-mute">(up to 8)</span></p>
              {fields.collaboration_types && <p className="mt-1 text-xs font-medium text-red-600">{fields.collaboration_types}</p>}
              <div className="mt-2.5 flex flex-wrap gap-2">
                {catalog.collaboration_types.map((c) => (
                  <ChipToggle key={c.value} active={collabs.includes(c.value)} onClick={() => toggle(collabs, setCollabs, c.value, 8)}>
                    {c.label}
                  </ChipToggle>
                ))}
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Minimum rate (₹)" htmlFor="pf-rate-min" error={fields.rate_min} hint="Leave blank if you prefer not to list a rate.">
                <Input id="pf-rate-min" type="number" min={0} value={rateMin} onChange={(e) => setRateMin(e.target.value)} placeholder="e.g. 5000" />
              </Field>
              <Field label="Maximum rate (₹)" htmlFor="pf-rate-max" error={fields.rate_max}>
                <Input id="pf-rate-max" type="number" min={0} value={rateMax} onChange={(e) => setRateMax(e.target.value)} placeholder="e.g. 25000" />
              </Field>
            </div>
          </div>
        </Card>
      )}

      <Card className="p-6">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={isListed}
            onChange={(e) => setIsListed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-line accent-forest-700"
          />
          <span>
            <span className="block text-sm font-medium text-ink">Show my profile in public discovery</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-mute">
              {role === 'influencer'
                ? 'Listed creator profiles appear in the creator directory with your verified social metrics.'
                : role === 'owner'
                  ? 'Your public owner page shows your company details and active billboard listings.'
                  : 'Advertiser profiles are visible by link when discovery is on.'}
            </span>
          </span>
        </label>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" loading={busy}>Save profile</Button>
        {role !== 'advertiser' && me.user.role && (
          <a href={`/profile/${me.user.uuid}`} target="_blank" rel="noreferrer" className="text-sm font-medium text-forest-700 hover:underline">
            View public profile →
          </a>
        )}
      </div>
    </form>
  )
}
