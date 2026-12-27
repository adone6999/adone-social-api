import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { KeyRound, Mail, ShieldCheck } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { Alert, Button, Card, Field, Input } from '../components/ui'

type Mode = 'password' | 'otp'
type LoginRole = 'advertiser' | 'owner' | 'influencer' | 'admin'

const ROLE_LABEL: Record<LoginRole, string> = {
  advertiser: 'Advertiser',
  owner: 'Space owner',
  influencer: 'Influencer',
  admin: 'Admin',
}

export function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { signIn } = useAuth()
  const from = (location.state as { from?: string } | null)?.from || '/dashboard'

  const roleParam = searchParams.get('role') as LoginRole | null
  const role = roleParam && ['advertiser', 'owner', 'influencer', 'admin'].includes(roleParam) ? roleParam : null

  // Advertisers sign in with an email one-time code only; owners, influencers
  // and admins sign in with username + password only. Without a role hint both
  // methods are offered.
  const forcedMode: Mode | null = role === 'advertiser' ? 'otp' : role ? 'password' : null
  const [mode, setMode] = useState<Mode>(forcedMode || 'password')
  const [identifier, setIdentifier] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [devCode, setDevCode] = useState('')
  const [info, setInfo] = useState('')
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (forcedMode) setMode(forcedMode)
    setError(''); setFields({}); setInfo(''); setDevCode(''); setOtpSent(false); setCode('')
  }, [forcedMode])

  const activeMode = forcedMode || mode
  const roleLabel = useMemo(() => (role ? ROLE_LABEL[role] : ''), [role])

  const handleError = (err: unknown) => {
    if (err instanceof ApiError) {
      setError(err.message)
      setFields(err.fields)
    } else {
      setError('Something went wrong. Please try again.')
    }
  }

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setFields({}); setBusy(true)
    try {
      const auth = await api.loginPassword(identifier, password)
      signIn(auth)
      navigate(auth.user.role === 'admin' ? '/admin' : from, { replace: true })
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
    }
  }

  const requestOTP = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setFields({}); setInfo(''); setBusy(true)
    try {
      const res = await api.loginRequestOTP(email)
      setOtpSent(true)
      setInfo(res.message || 'We sent a 6-digit code to your email.')
      setDevCode(res.dev_code || '')
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
    }
  }

  const verifyOTP = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setFields({}); setBusy(true)
    try {
      const auth = await api.loginVerify(email, code)
      signIn(auth)
      navigate(auth.user.role === 'admin' ? '/admin' : from, { replace: true })
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="container-page grid gap-10 py-12 lg:grid-cols-[1fr_420px] lg:items-center lg:py-20">
      <div className="hidden lg:block">
        <p className="text-xs font-semibold uppercase tracking-wider text-forest-600">Welcome back</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight">
          {role ? `Sign in as ${roleLabel.toLowerCase()}` : 'Sign in to AdOne Social'}
        </h1>
        <p className="mt-3 max-w-lg text-base leading-relaxed text-body">
          Manage your billboard listings, keep your creator profile fresh, or compare verified options as an advertiser.
        </p>
        <ul className="mt-8 space-y-3 text-sm text-body">
          <li className="flex items-start gap-2.5"><ShieldCheck className="mt-0.5 h-4 w-4 text-forest-600" aria-hidden /> Contact details stay private — AdOne connects both sides.</li>
          <li className="flex items-start gap-2.5"><ShieldCheck className="mt-0.5 h-4 w-4 text-forest-600" aria-hidden /> Social metrics come directly from Instagram and YouTube.</li>
          <li className="flex items-start gap-2.5"><ShieldCheck className="mt-0.5 h-4 w-4 text-forest-600" aria-hidden /> One account, tailored to your role.</li>
        </ul>
      </div>

      <Card className="p-6 sm:p-8">
        <h2 className="text-xl font-bold">Sign in{role ? ` · ${roleLabel}` : ''}</h2>
        <p className="mt-1 text-sm text-mute">
          {role === 'advertiser'
            ? 'Advertisers sign in with an email one-time code — no password needed.'
            : role === 'owner' || role === 'influencer'
              ? 'Space owners and influencers sign in with their username and password.'
              : role === 'admin'
                ? 'Admins sign in with their username and password.'
                : 'Admins, owners and influencers sign in with a username and password. Advertisers use an email one-time code.'}
        </p>

        {!forcedMode && (
          <div className="mt-5 inline-flex w-full rounded-xl border border-line bg-surface p-1" role="tablist" aria-label="Sign in method">
            <button
              role="tab"
              aria-selected={activeMode === 'password'}
              type="button"
              onClick={() => { setMode('password'); setError(''); setFields({}) }}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${activeMode === 'password' ? 'bg-white text-ink shadow-sm' : 'text-mute hover:text-ink'}`}
            >
              <span className="inline-flex items-center gap-1.5"><KeyRound className="h-4 w-4" aria-hidden /> Username</span>
            </button>
            <button
              role="tab"
              aria-selected={activeMode === 'otp'}
              type="button"
              onClick={() => { setMode('otp'); setError(''); setFields({}) }}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${activeMode === 'otp' ? 'bg-white text-ink shadow-sm' : 'text-mute hover:text-ink'}`}
            >
              <span className="inline-flex items-center gap-1.5"><Mail className="h-4 w-4" aria-hidden /> Email</span>
            </button>
          </div>
        )}

        {error && <Alert className="mt-5">{error}</Alert>}
        {info && <Alert tone="success" className="mt-5">{info}</Alert>}
        {devCode && (
          <Alert tone="info" className="mt-3">
            Development mode code: <span className="font-mono text-base font-bold tracking-widest">{devCode}</span>
          </Alert>
        )}

        {activeMode === 'password' ? (
          <form className="mt-5 space-y-4" onSubmit={submitPassword} noValidate>
            <Field
              label={role === 'owner' || role === 'influencer' || role === 'admin' ? 'Username' : 'Username or email'}
              htmlFor="login-identifier"
              error={fields.identifier || fields.username || fields.email}
              hint={role === 'owner' || role === 'influencer' || role === 'admin' ? 'Your account username.' : 'Admins, owners and influencers use their username.'}
              required
            >
              <Input
                id="login-identifier" type="text" autoComplete="username" value={identifier}
                onChange={(e) => setIdentifier(e.target.value)} placeholder="username" required
              />
            </Field>
            <Field label="Password" htmlFor="login-password" error={fields.password} required>
              <Input
                id="login-password" type="password" autoComplete="current-password" value={password}
                onChange={(e) => setPassword(e.target.value)} placeholder="Your password" required
              />
            </Field>
            <Button type="submit" className="w-full" loading={busy}>Sign in</Button>
          </form>
        ) : !otpSent ? (
          <form className="mt-5 space-y-4" onSubmit={requestOTP} noValidate>
            <Field label="Email address" htmlFor="login-otp-email" error={fields.email} required>
              <Input
                id="login-otp-email" type="email" autoComplete="email" value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required
              />
            </Field>
            <Button type="submit" className="w-full" loading={busy}>Send one-time code</Button>
          </form>
        ) : (
          <form className="mt-5 space-y-4" onSubmit={verifyOTP} noValidate>
            <Field label="6-digit code" htmlFor="login-otp-code" error={fields.code} hint={`Sent to ${email}`} required>
              <Input
                id="login-otp-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000" className="text-center text-lg tracking-[0.4em]" required
              />
            </Field>
            <Button type="submit" className="w-full" loading={busy} disabled={code.length !== 6}>Verify and sign in</Button>
            <div className="flex items-center justify-between text-xs">
              <button type="button" className="font-medium text-forest-700 hover:underline" onClick={() => { setOtpSent(false); setCode(''); setInfo(''); setDevCode('') }}>
                Use a different email
              </button>
              {!forcedMode && (
                <button type="button" className="font-medium text-forest-700 hover:underline" onClick={() => { setMode('password'); setOtpSent(false); setInfo('') }}>
                  Use password instead
                </button>
              )}
            </div>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-mute">
          New to AdOne Social?{' '}
          <Link to={role ? `/signup?role=${role === 'admin' ? 'advertiser' : role}` : '/signup'} className="font-semibold text-forest-700 hover:underline">
            Create a free account
          </Link>
        </p>
        {role && (
          <p className="mt-2 text-center text-xs text-mute">
            Wrong role?{' '}
            <Link to="/login" className="font-medium text-forest-700 hover:underline">See all sign-in options</Link>
          </p>
        )}
      </Card>
    </div>
  )
}
