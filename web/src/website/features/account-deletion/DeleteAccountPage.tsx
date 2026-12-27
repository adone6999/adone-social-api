import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, Building2, Check, CheckCircle2, Loader2, Megaphone, TriangleAlert } from 'lucide-react'
import { Button, Logo } from '../../components/ui'
import { APPS, ApiError, call, type AppKey, type VerifyResponse } from './api'

// The hidden account-deletion dashboard (linked from the Play listings, not from
// any nav; noindex). Choose account → verify by one-time code → confirm → done.

type Step = 'choose' | 'contact' | 'code' | 'confirm' | 'done'
type Session = { access: string; refresh: string; user: { full_name?: string; roles?: string[] } }

const field =
  'mt-1.5 w-full rounded-lg border border-line bg-white px-3.5 py-3 text-base text-ink outline-none transition focus:border-forest-400 focus:ring-4 focus:ring-forest-100'

export function DeleteAccountPage() {
  const [step, setStep] = useState<Step>('choose')
  const [app, setApp] = useState<AppKey | null>(null)
  const [contact, setContact] = useState('')
  const [session, setSession] = useState<Session | null>(null)
  const [alert, setAlert] = useState<{ kind: 'err' | 'ok'; text: string } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [doneMsg, setDoneMsg] = useState('')

  const cfg = app ? APPS[app] : null
  const method = cfg?.verify ?? 'phone' // TEMP(email-otp)

  const go = (s: Step) => {
    setAlert(null)
    setStep(s)
  }
  const fail = (e: unknown) => setAlert({ kind: 'err', text: e instanceof Error ? e.message : 'Something went wrong.' })

  async function sendCode(resend = false) {
    if (!app) return
    // TEMP(email-otp): email apps use /auth/email/send-otp, otherwise the phone path.
    let value: string
    let path: string
    let body: Record<string, string>
    if (method === 'email') {
      value = contact.trim().toLowerCase()
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) return setAlert({ kind: 'err', text: 'Enter a valid email address, e.g. you@example.com.' })
      path = '/auth/email/send-otp'
      body = { email: value }
    } else {
      value = contact.replace(/[\s-]/g, '')
      if (!/^\+[1-9]\d{6,14}$/.test(value)) return setAlert({ kind: 'err', text: 'Enter a valid phone number in international format, e.g. +919876543210.' })
      path = '/auth/send-otp'
      body = { phone: value }
    }
    setContact(value)
    setBusy(resend ? 'resend' : 'send')
    try {
      await call(app, 'POST', path, { body })
      if (resend) setAlert({ kind: 'ok', text: 'A new code is on its way.' })
      else go('code')
    } catch (e) {
      fail(e)
    } finally {
      setBusy(null)
    }
  }

  async function verify(code: string) {
    if (!app) return
    if (!/^\d{6}$/.test(code)) return setAlert({ kind: 'err', text: 'Enter the 6-digit code we sent you.' })
    setBusy('verify')
    // TEMP(email-otp): verify against email or phone.
    const path = method === 'email' ? '/auth/email/verify-otp' : '/auth/verify-otp'
    const body = method === 'email' ? { email: contact, code } : { phone: contact, code }
    try {
      const json = await call<VerifyResponse>(app, 'POST', path, { body })
      const d = json.data ?? {}
      if (d.is_new_user || !d.access_token) {
        setAlert({ kind: 'err', text: 'We couldn’t find an AdOne account for these details. There’s nothing to delete.' })
        return
      }
      setSession({ access: d.access_token, refresh: d.refresh_token ?? '', user: d.user ?? {} })
      go('confirm')
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setAlert({ kind: 'err', text: 'That code is invalid or expired. Request a new one.' })
      else if (e instanceof ApiError && e.status === 403) setAlert({ kind: 'err', text: 'This account has been suspended. Contact support for help.' })
      else fail(e)
    } finally {
      setBusy(null)
    }
  }

  async function remove() {
    if (!app || !session) return
    setBusy('delete')
    try {
      const json = await call<{ data?: { message?: string } }>(app, 'POST', '/me/delete', { token: session.access, body: { confirm: true } })
      // Best effort: revoke the refresh token too.
      if (session.refresh) call(app, 'POST', '/auth/logout', { body: { refresh_token: session.refresh } }).catch(() => {})
      setDoneMsg(json.data?.message || 'Your account and personal details have been removed.')
      setSession(null) // wipe tokens
      go('done')
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setAlert({ kind: 'err', text: 'Your session expired. Please start again.' })
      else fail(e)
    } finally {
      setBusy(null)
    }
  }

  const progress = ['choose', 'contact', 'code', 'confirm'].indexOf(step)

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <div className="container-page flex h-16 items-center">
        <Logo />
      </div>
      <div className="flex flex-1 items-start justify-center px-4 pt-6 pb-16 sm:pt-12">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-card ring-1 ring-line sm:p-8">
          {step !== 'done' && (
            <div className="mb-7 flex gap-1.5" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`h-1 flex-1 rounded-full ${i <= progress ? 'bg-forest-600' : 'bg-line'}`} />
              ))}
            </div>
          )}

          {alert && (
            <div
              role="alert"
              className={`mb-5 rounded-lg px-4 py-3 text-sm ${alert.kind === 'ok' ? 'bg-forest-50 text-forest-800' : 'bg-red-50 text-red-800'}`}
            >
              {alert.text}
            </div>
          )}

          {step === 'choose' && (
            <>
              <h1 className="text-2xl font-semibold tracking-tight">Delete your account</h1>
              <p className="mt-2 text-[0.95rem] text-mute">Which AdOne account do you want to delete? You’ll verify it’s you first.</p>
              <div className="mt-6 grid gap-3">
                {(
                  [
                    ['fielders', 'Space owner', 'You list advertising space in AdOne Fielder', Building2],
                    ['center', 'Advertiser', 'You run campaigns with AdOne Center', Megaphone],
                  ] as const
                ).map(([key, title, sub, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setApp(key)
                      setContact('')
                      go('contact')
                    }}
                    className="flex items-center gap-4 rounded-xl p-4 text-left ring-1 ring-line transition hover:bg-surface hover:ring-forest-200"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-forest-50 text-forest-700">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span>
                      <span className="block font-semibold text-ink">{title}</span>
                      <span className="block text-sm text-mute">{sub}</span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-6 text-center text-sm text-mute">
                Wrong place?{' '}
                <Link to="/" className="font-medium text-forest-700 hover:underline">
                  Back to AdOne
                </Link>
              </p>
            </>
          )}

          {step === 'contact' && cfg && (
            <form
              noValidate
              onSubmit={(e: FormEvent) => {
                e.preventDefault()
                sendCode()
              }}
            >
              <Back onClick={() => go('choose')} />
              <h1 className="text-2xl font-semibold tracking-tight">Verify it’s you</h1>
              <p className="mt-2 text-[0.95rem] text-mute">
                {/* TEMP(email-otp): copy follows the app's verification method. */}
                Deleting your {cfg.label} account. Enter the {method === 'email' ? 'email address' : 'phone number'} on the account and
                we’ll send a 6-digit code.
              </p>
              <label className="mt-6 block">
                <span className="text-sm font-medium text-ink">{method === 'email' ? 'Email address' : 'Phone number'}</span>
                <input
                  autoFocus
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  type={method === 'email' ? 'email' : 'tel'}
                  inputMode={method === 'email' ? 'email' : 'tel'}
                  autoComplete={method === 'email' ? 'email' : 'tel'}
                  placeholder={method === 'email' ? 'you@example.com' : '+91 98765 43210'}
                  className={field}
                />
                <span className="mt-1.5 block text-xs text-mute">
                  {method === 'email' ? 'Use the email address on your account.' : 'Include your country code, e.g. +91 for India.'}
                </span>
              </label>
              <Button type="submit" className="mt-6 w-full" disabled={busy === 'send'}>
                {busy === 'send' ? <Spinner label="Sending…" /> : 'Send code'}
              </Button>
            </form>
          )}

          {step === 'code' && <CodeStep contact={contact} busy={busy} onBack={() => go('contact')} onVerify={verify} onResend={() => sendCode(true)} />}

          {step === 'confirm' && cfg && app && session && (
            <ConfirmStep app={app} contact={contact} method={method} session={session} busy={busy === 'delete'} onDelete={remove} onCancel={() => go('choose')} />
          )}

          {step === 'done' && (
            <div className="text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-forest-600" strokeWidth={1.6} />
              <h1 className="mt-5 text-2xl font-semibold tracking-tight">Account deleted</h1>
              <p className="mt-2 text-[0.95rem] text-mute">{doneMsg}</p>
              <Link to="/" className="mt-7 inline-flex h-11 items-center rounded-lg bg-forest-900 px-5 text-sm font-semibold text-white hover:bg-forest-800">
                Back to AdOne
              </Link>
            </div>
          )}
        </div>
      </div>
      <p className="pb-8 text-center text-sm text-mute">
        Need help? <Link to="/contact" className="font-medium text-forest-700 hover:underline">Contact us</Link> ·{' '}
        <Link to="/privacy-policy" className="font-medium text-forest-700 hover:underline">Privacy</Link> ·{' '}
        <Link to="/gdpr-compliance#erasure" className="font-medium text-forest-700 hover:underline">How deletion works</Link>
      </p>
    </div>
  )
}

function CodeStep({
  contact,
  busy,
  onBack,
  onVerify,
  onResend,
}: {
  contact: string
  busy: string | null
  onBack: () => void
  onVerify: (code: string) => void
  onResend: () => void
}) {
  const [code, setCode] = useState('')
  const [left, setLeft] = useState(30)
  const timer = useRef<number | undefined>(undefined)

  const restart = () => {
    setLeft(30)
    window.clearInterval(timer.current)
    timer.current = window.setInterval(() => setLeft((s) => (s <= 1 ? (window.clearInterval(timer.current), 0) : s - 1)), 1000)
  }
  useEffect(() => {
    restart()
    return () => window.clearInterval(timer.current)
  }, [])

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        onVerify(code.trim())
      }}
    >
      <Back onClick={onBack} />
      <h1 className="text-2xl font-semibold tracking-tight">Enter the code</h1>
      <p className="mt-2 text-[0.95rem] text-mute">
        We sent a 6-digit code to <strong className="font-semibold text-ink">{contact}</strong>.
      </p>
      <label className="mt-6 block">
        <span className="text-sm font-medium text-ink">6-digit code</span>
        <input
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="••••••"
          className={`${field} text-center font-mono text-2xl tracking-[0.5em]`}
        />
      </label>
      <Button type="submit" className="mt-6 w-full" disabled={busy === 'verify'}>
        {busy === 'verify' ? <Spinner label="Verifying…" /> : 'Verify'}
      </Button>
      <p className="mt-4 text-center text-sm text-mute">
        Didn’t get it?{' '}
        <button
          type="button"
          disabled={left > 0 || busy === 'resend'}
          onClick={() => {
            onResend()
            restart()
          }}
          className="font-semibold text-forest-700 hover:underline disabled:cursor-not-allowed disabled:text-mute disabled:no-underline"
        >
          Resend code{left > 0 ? ` (${left}s)` : ''}
        </button>
      </p>
    </form>
  )
}

function ConfirmStep({
  app,
  contact,
  method,
  session,
  busy,
  onDelete,
  onCancel,
}: {
  app: AppKey
  contact: string
  method: 'email' | 'phone'
  session: Session
  busy: boolean
  onDelete: () => void
  onCancel: () => void
}) {
  const [typed, setTyped] = useState('')
  const cfg = APPS[app]
  const hasOther = (session.user.roles ?? []).includes(cfg.other)
  const ready = typed.trim().toUpperCase() === 'DELETE'

  const items = [
    app === 'fielders' ? 'Remove all your ad-space listings from the marketplace' : 'Close all your open enquiries',
    `Erase your ${app === 'fielders' ? 'owner' : 'advertiser'} profile and business details`,
    'Sign you out on all your devices',
    ...(hasOther
      ? [`Keep your ${cfg.otherLabel} account active; only this side is removed`]
      : [
          'Erase your name, email and contact details',
          // TEMP(email-otp): matches the method used to verify.
          method === 'email' ? 'Free your email so you can register fresh later' : 'Free your phone number so you can register fresh later',
        ]),
  ]

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Confirm deletion</h1>
      <dl className="mt-5 divide-y divide-line rounded-xl text-sm ring-1 ring-line">
        <Row k="Name" v={session.user.full_name || '—'} />
        <Row k={method === 'email' ? 'Email' : 'Phone'} v={contact} />
        <Row k="Deleting" v={`${cfg.label} account`} />
      </dl>
      <p className="mt-6 text-sm font-semibold text-ink">This will permanently:</p>
      <ul className="mt-3 space-y-2">
        {items.map((t) => (
          <li key={t} className="flex gap-2.5 text-sm text-body">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" /> {t}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex gap-3 rounded-lg bg-amber-50 p-4 text-sm text-amber-950">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p>
          <strong>This cannot be undone.</strong> De-identified records of completed deals may be retained for legal and tax
          purposes, as described in our{' '}
          <Link to="/gdpr-compliance#erasure" className="font-medium underline">
            erasure policy
          </Link>
          .
        </p>
      </div>
      <label className="mt-6 block">
        <span className="text-sm font-medium text-ink">
          Type <strong>DELETE</strong> to confirm
        </span>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" placeholder="DELETE" className={field} />
      </label>
      <button
        type="button"
        disabled={!ready || busy}
        onClick={onDelete}
        className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-lg bg-red-600 text-[0.95rem] font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? <Spinner label="Deleting…" /> : 'Permanently delete my account'}
      </button>
      <button type="button" onClick={onCancel} className="mt-2 h-11 w-full rounded-lg text-sm font-semibold text-ink hover:bg-surface">
        Cancel
      </button>
    </>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-3">
      <dt className="text-mute">{k}</dt>
      <dd className="truncate font-medium text-ink">{v}</dd>
    </div>
  )
}

function Back({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-mute hover:text-ink">
      <ArrowLeft className="h-4 w-4" /> Back
    </button>
  )
}

function Spinner({ label }: { label: ReactNode }) {
  return (
    <>
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </>
  )
}
