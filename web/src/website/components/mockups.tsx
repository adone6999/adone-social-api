import type { ReactNode } from 'react'
import { Bell, CalendarDays, Camera, CheckCircle2, CircleAlert, Clock3, MapPin, Search, SlidersHorizontal } from 'lucide-react'
import centerIcon from '../assets/center-icon.png'
import fielderIcon from '../assets/fielders-icon.png'

// Illustrations of the two apps, drawn in code rather than screenshots. They show
// only what the real apps show: an AREA rather than an exact address, the dates a
// site is free, "price on enquiry" instead of a price, and a listing's review
// status. Keep them honest when the apps change.

export function Phone({ children, className = '' }: { children: ReactNode; className?: string }) {
  // One fixed size for every phone, so the two apps always look like the same device.
  return (
    <div className={`relative h-[34rem] w-[16.5rem] rounded-[2.6rem] bg-ink p-[0.55rem] shadow-lift ring-1 ring-black/10 ${className}`} aria-hidden="true">
      <div className="relative flex h-full flex-col overflow-hidden rounded-[2.1rem] bg-surface">
        <div className="flex shrink-0 items-center justify-between bg-white px-6 pt-3 pb-1 text-[0.6rem] font-semibold text-ink">
          <span>9:41</span>
          <span className="h-[1.1rem] w-[4.5rem] rounded-full bg-ink" />
          <span className="flex items-center gap-1">
            <span className="h-2 w-3 rounded-[2px] bg-ink" />
          </span>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      </div>
    </div>
  )
}

function AppBar({ icon, title, subtitle, action }: { icon: string; title: string; subtitle: string; action?: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 px-4 pt-3 pb-3">
      <img src={icon} alt="" className="h-8 w-8 rounded-[0.55rem] ring-1 ring-line" />
      <div className="min-w-0 flex-1">
        <p className="text-[0.58rem] font-medium text-mute">{subtitle}</p>
        <p className="truncate text-[0.82rem] font-semibold text-ink">{title}</p>
      </div>
      {action}
    </div>
  )
}

/* ── AdOne Center: discovering sites ───────────────────────────────────── */

const sites = [
  { name: 'Roadside hoarding', area: 'Adyar', size: '40 × 20 ft', free: 'Free from 14 Nov', tone: 'from-forest-700 to-forest-400' },
  { name: 'Digital screen', area: 'T. Nagar', size: '1920 × 1080 px', free: 'Available now', tone: 'from-slate-700 to-slate-500' },
  { name: 'Bus side panel', area: 'Anna Nagar', size: 'Route 27C', free: 'Free from 2 Dec', tone: 'from-amber-600 to-amber-400' },
]

export function CenterScreen() {
  return (
    <div className="bg-surface pb-4">
      <div className="bg-white">
        <AppBar icon={centerIcon} subtitle="Explore sites in" title="Chennai" action={<Bell className="h-4 w-4 text-mute" />} />
        <div className="flex gap-2 px-4 pb-3">
          <div className="flex h-8 flex-1 items-center gap-1.5 rounded-lg bg-surface px-2.5 text-[0.62rem] text-mute ring-1 ring-line">
            <Search className="h-3 w-3" /> Search an area
          </div>
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-surface ring-1 ring-line">
            <SlidersHorizontal className="h-3 w-3 text-ink" />
          </div>
        </div>
        <div className="flex gap-1.5 overflow-hidden px-4 pb-3">
          {['All', 'Hoardings', 'Screens', 'Bus', 'Metro'].map((c, i) => (
            <span
              key={c}
              className={`rounded-full px-2.5 py-1 text-[0.58rem] font-semibold whitespace-nowrap ${
                i === 1 ? 'bg-forest-900 text-white' : 'bg-white text-body ring-1 ring-line'
              }`}
            >
              {c}
            </span>
          ))}
        </div>
      </div>
      <div className="space-y-2.5 px-3 pt-3">
        {sites.map((s, i) => (
          <div key={s.name} className="rounded-xl bg-white p-2.5 shadow-card ring-1 ring-line">
            <div className="flex gap-2.5">
              <div className={`relative h-[3.6rem] w-[4.4rem] shrink-0 overflow-hidden rounded-lg bg-linear-to-br ${s.tone}`}>
                <div className="absolute inset-x-2 top-2 h-5 rounded-[3px] bg-white/85" />
                <div className="absolute bottom-1 left-1/2 h-4 w-[3px] -translate-x-1/2 bg-black/30" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[0.7rem] font-semibold text-ink">{s.name}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[0.58rem] text-mute">
                  <MapPin className="h-2.5 w-2.5" /> {s.area} area · {s.size}
                </p>
                <p className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-forest-50 px-1.5 py-0.5 text-[0.55rem] font-semibold text-forest-700">
                  <CalendarDays className="h-2.5 w-2.5" /> {s.free}
                </p>
              </div>
            </div>
            {i === 0 && (
              <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2">
                <span className="text-[0.56rem] text-mute">Price on enquiry</span>
                <span className="rounded-md bg-forest-900 px-2.5 py-1 text-[0.58rem] font-semibold text-white">Send enquiry</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── AdOne Fielder: managing listings ──────────────────────────────────── */

const listings = [
  { name: 'Hoarding, OMR junction', status: 'Live', icon: CheckCircle2, cls: 'bg-forest-50 text-forest-700' },
  { name: 'Rooftop board, Velachery', status: 'In review', icon: Clock3, cls: 'bg-sky-50 text-sky-700' },
  { name: 'Wall panel, Guindy', status: 'Needs a fix', icon: CircleAlert, cls: 'bg-amber-50 text-amber-700' },
]

export function FielderScreen() {
  return (
    <div className="bg-surface pb-4">
      <div className="bg-white">
        <AppBar icon={fielderIcon} subtitle="Welcome back" title="My ad spaces" action={<Bell className="h-4 w-4 text-mute" />} />
        <div className="grid grid-cols-3 gap-2 px-4 pb-4">
          {[
            ['Live', '1'],
            ['In review', '1'],
            ['Enquiries', '2'],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-surface px-2 py-2 ring-1 ring-line">
              <p className="text-[0.95rem] leading-none font-semibold text-ink">{v}</p>
              <p className="mt-1 text-[0.55rem] text-mute">{k}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-2 px-3 pt-3">
        <div className="rounded-xl bg-forest-900 p-3 text-white">
          <p className="flex items-center gap-1.5 text-[0.62rem] font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-lime" /> New enquiry
          </p>
          <p className="mt-1 text-[0.66rem] font-semibold">Hoarding, OMR junction</p>
          <p className="mt-0.5 text-[0.56rem] text-white/70">An advertiser is interested. Our team will call you to confirm.</p>
        </div>
        {listings.map((l) => (
          <div key={l.name} className="flex items-center gap-2.5 rounded-xl bg-white p-2.5 ring-1 ring-line">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-forest-100 text-forest-700">
              <Camera className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.66rem] font-semibold text-ink">{l.name}</p>
              <span className={`mt-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[0.54rem] font-semibold ${l.cls}`}>
                <l.icon className="h-2.5 w-2.5" /> {l.status}
              </span>
            </div>
          </div>
        ))}
        <div className="rounded-xl border border-dashed border-forest-300 bg-forest-50/60 p-2.5 text-center text-[0.62rem] font-semibold text-forest-700">
          + List a new ad space
        </div>
      </div>
    </div>
  )
}

/* ── Artwork check (the validation the server runs on every upload) ────── */

export function ArtworkCheck() {
  const rows = [
    { label: 'File type', value: 'JPEG, accepted', ok: true },
    { label: 'Print resolution', value: '34 DPI at 40 × 20 ft', ok: true },
    { label: 'Shape', value: 'Matches the 2 : 1 board', ok: true },
    { label: 'Colour mode', value: 'RGB, printer will convert', ok: false },
  ]
  return (
    <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-lift ring-1 ring-line" aria-hidden="true">
      <div className="flex items-center gap-3">
        <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-linear-to-br from-forest-800 to-forest-500">
          <div className="absolute inset-2 rounded bg-lime/90" />
          <div className="absolute top-4 left-4 h-1.5 w-10 rounded bg-forest-900/70" />
          <div className="absolute top-7 left-4 h-1.5 w-6 rounded bg-forest-900/40" />
        </div>
        <div>
          <p className="text-sm font-semibold text-ink">festive-campaign-final.jpg</p>
          <p className="text-xs text-mute">Roadside hoarding · Adyar area</p>
        </div>
      </div>
      <ul className="mt-5 divide-y divide-line rounded-xl ring-1 ring-line">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
            <span className="text-mute">{r.label}</span>
            <span className={`flex items-center gap-1.5 font-medium ${r.ok ? 'text-ink' : 'text-amber-700'}`}>
              {r.ok ? <CheckCircle2 className="h-4 w-4 text-forest-600" /> : <CircleAlert className="h-4 w-4" />}
              {r.value}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 rounded-lg bg-forest-50 px-3 py-2 text-xs font-medium text-forest-800">Ready for review. Advisory notes are shared with our team.</p>
    </div>
  )
}
