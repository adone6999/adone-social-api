import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { KeyRound, Mail, ShieldCheck } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { Alert, Button, Card, Field, Input } from '../components/ui'

type Mode = 'password' | 'otp'

export function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { signIn } = useAuth()
  const from = (location.state as { from?: string } | null)?.from || '/dashboard'

  const [mode, setMode] = useState<Mode>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [devCode, setDevCode] = useState('')
  const [info, setInfo] = useState('')
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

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
      const auth = await api.loginPassword(email, password)
      signIn(auth)
      navigate(from, { replace: true })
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
      navigate(from, { replace: true })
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
        <h1 className="mt-2 text-4xl font-bold tracking-tight">Sign in to AdOne Social</h1>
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
        <h2 className="text-xl font-bold">Sign in</h2>
        <p className="mt-1 text-sm text-mute">Use your email and password, or get a one-time code by email.</p>

        <div className="mt-5 inline-flex w-full rounded-xl border border-line bg-surface p-1" role="tablist" aria-label="Sign in method">
          <button
            role="tab"
            aria-selected={mode === 'password'}
            type="button"
            onClick={() => { setMode('password'); setError(''); setFields({}) }}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${mode === 'password' ? 'bg-white text-ink shadow-sm' : 'text-mute hover:text-ink'}`}
          >
            <span className="inline-flex items-center gap-1.5"><KeyRound className="h-4 w-4" aria-hidden /> Password</span>
          </button>
          <button
            role="tab"
            aria-selected={mode === 'otp'}
            type="button"
            onClick={() => { setMode('otp'); setError(''); setFields({}) }}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${mode === 'otp' ? 'bg-white text-ink shadow-sm' : 'text-mute hover:text-ink'}`}
          >
            <span className="inline-flex items-center gap-1.5"><Mail className="h-4 w-4" aria-hidden /> Email code</span>
          </button>
        </div>

        {error && <Alert className="mt-5">{error}</Alert>}
        {info && <Alert tone="success" className="mt-5">{info}</Alert>}
        {devCode && (
          <Alert tone="info" className="mt-3">
            Development mode code: <span className="font-mono text-base font-bold tracking-widest">{devCode}</span>
          </Alert>
        )}

        {mode === 'password' ? (
          <form className="mt-5 space-y-4" onSubmit={submitPassword} noValidate>
            <Field label="Email address" htmlFor="login-email" error={fields.email} required>
              <Input
                id="login-email" type="email" autoComplete="email" value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required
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
              <button type="button" className="font-medium text-forest-700 hover:underline" onClick={() => { setMode('password'); setOtpSent(false); setInfo('') }}>
                Use password instead
              </button>
            </div>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-mute">
          New to AdOne Social? <Link to="/signup" className="font-semibold text-forest-700 hover:underline">Create a free account</Link>
        </p>
      </Card>
    </div>
  )
}
