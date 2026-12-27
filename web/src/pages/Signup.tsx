import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Building2, Megaphone, Sparkles, Check } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useCatalog } from '../context/CatalogContext'
import { Alert, Button, Card, Field, Input, Select, cx } from '../components/ui'
import type { Role } from '../lib/types'

const ROLES: Array<{ value: Role; title: string; text: string; icon: typeof Megaphone }> = [
  { value: 'advertiser', title: 'Advertiser', text: 'Find billboards and creators, compare and shortlist.', icon: Megaphone },
  { value: 'owner', title: 'Space owner', text: 'List static billboards and manage availability.', icon: Building2 },
  { value: 'influencer', title: 'Influencer / creator', text: 'Showcase verified Instagram and YouTube stats.', icon: Sparkles },
]

export function Signup() {
  const navigate = useNavigate()
  const { signIn } = useAuth()
  const { catalog } = useCatalog()
  const [searchParams] = useSearchParams()
  const roleParam = searchParams.get('role') as Role | null

  const [role, setRole] = useState<Role>(roleParam && ['advertiser', 'owner', 'influencer'].includes(roleParam) ? roleParam : 'advertiser')
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [city, setCity] = useState('')
  const [stateName, setStateName] = useState('')

  const [step, setStep] = useState<'form' | 'verify'>('form')
  const [code, setCode] = useState('')
  const [devCode, setDevCode] = useState('')
  const [info, setInfo] = useState('')
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (roleParam && ['advertiser', 'owner', 'influencer'].includes(roleParam)) setRole(roleParam as Role)
  }, [roleParam])

  const roleInfo = useMemo(() => ROLES.find((r) => r.value === role) || ROLES[0], [role])

  const handleError = (err: unknown) => {
    if (err instanceof ApiError) {
      setError(err.message)
      setFields(err.fields)
    } else {
      setError('Something went wrong. Please try again.')
    }
  }

  const requestOTP = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setFields({}); setBusy(true)
    try {
      // Advertisers are email-OTP only: never send a password.
      const res = await api.signupRequestOTP({
        email: email.trim(), full_name: fullName.trim(), phone: phone.trim(), role: 'advertiser',
        city: city.trim() || undefined, state: stateName || undefined,
      })
      setStep('verify')
      setCode('')
      setDevCode(res.dev_code || '')
      setInfo(res.message || 'We sent a 6-digit verification code to your email.')
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
    }
  }

  const createWithPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setFields({}); setBusy(true)
    try {
      const auth = await api.signupPassword({
        username: username.trim(), password, full_name: fullName.trim(),
        phone: phone.trim() || undefined, role: role as 'owner' | 'influencer',
        email: email.trim() || undefined, city: city.trim() || undefined, state: stateName || undefined,
      })
      signIn(auth)
      navigate('/dashboard?welcome=1', { replace: true })
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
    }
  }

  const verify = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setFields({}); setBusy(true)
    try {
      const auth = await api.signupVerify(email.trim(), code)
      signIn(auth)
      navigate('/dashboard?welcome=1', { replace: true })
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="container-page py-10 lg:py-14">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-forest-600">Join AdOne Social</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Create your free account</h1>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-body">
            Advertisers create an account with an email one-time code. Space owners and influencers create a username and password, then add their listings or profile.
          </p>
        </div>

        {step === 'form' ? (
          <Card className="mt-8 p-6 sm:p-8">
            <fieldset>
              <legend className="text-sm font-semibold text-ink">I am joining as</legend>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {ROLES.map((r) => {
                  const active = role === r.value
                  return (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setRole(r.value)}
                      aria-pressed={active}
                      className={cx(
                        'relative rounded-xl border p-4 text-left transition',
                        active ? 'border-forest-600 bg-forest-50 shadow-sm' : 'border-line bg-white hover:border-forest-300 hover:bg-surface',
                      )}
                    >
                      {active && (
                        <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-forest-700 text-white">
                          <Check className="h-3 w-3" aria-hidden />
                        </span>
                      )}
                      <r.icon className={cx('h-5 w-5', active ? 'text-forest-700' : 'text-mute')} aria-hidden />
                      <p className="mt-2 text-sm font-semibold text-ink">{r.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-mute">{r.text}</p>
                    </button>
                  )
                })}
              </div>
              {fields.role && <p className="mt-2 text-xs font-medium text-red-600">{fields.role}</p>}
            </fieldset>

            {error && <Alert className="mt-5">{error}</Alert>}

            <form className="mt-6 space-y-5" onSubmit={role === 'advertiser' ? requestOTP : createWithPassword} noValidate>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Full name" htmlFor="signup-name" error={fields.full_name} required>
                  <Input id="signup-name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" required />
                </Field>
                <Field label={role === 'advertiser' ? 'Phone number' : 'Phone number (optional)'} htmlFor="signup-phone" error={fields.phone} hint="With country code if outside India." required={role === 'advertiser'}>
                  <Input id="signup-phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" required={role === 'advertiser'} />
                </Field>
              </div>
              {role !== 'advertiser' && (
                <Field label="Username" htmlFor="signup-username" error={fields.username} hint="3–30 lowercase letters, numbers, dot, dash or underscore. Used to sign in." required>
                  <Input id="signup-username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. chennai.owner" required />
                </Field>
              )}
              <Field
                label={role === 'advertiser' ? 'Email address' : 'Email address (optional)'}
                htmlFor="signup-email" error={fields.email}
                hint={role === 'advertiser' ? 'We will email a 6-digit verification code.' : 'Optional — used for contact only; you sign in with your username.'}
                required={role === 'advertiser'}
              >
                <Input id="signup-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required={role === 'advertiser'} />
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="City" htmlFor="signup-city" error={fields.city}>
                  <Input id="signup-city" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Chennai" />
                </Field>
                <Field label="State" htmlFor="signup-state" error={fields.state}>
                  <Select id="signup-state" value={stateName} onChange={(e) => setStateName(e.target.value)}>
                    <option value="">Select state</option>
                    {catalog.states.map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                </Field>
              </div>
              {role !== 'advertiser' && (
                <Field
                  label="Password"
                  htmlFor="signup-password" error={fields.password}
                  hint="At least 8 characters. You will sign in with your username and this password."
                  required
                >
                  <Input id="signup-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create a password" required />
                </Field>
              )}

              <div className="rounded-xl bg-surface px-4 py-3 text-xs leading-relaxed text-mute">
                By creating an account you agree to AdOne's{' '}
                <a href="https://adoneads.in/terms-of-service" target="_blank" rel="noreferrer" className="font-medium text-forest-700 underline">Terms of Service</a>{' '}
                and{' '}
                <a href="https://adoneads.in/privacy-policy" target="_blank" rel="noreferrer" className="font-medium text-forest-700 underline">Privacy Policy</a>.
              </div>

              <Button type="submit" size="lg" className="w-full" loading={busy}>
                {role === 'advertiser' ? 'Send verification code' : 'Create account'}
              </Button>
              <p className="text-center text-xs text-mute">
                Joining as {roleInfo.title.toLowerCase()}. You can only have one role per account.
              </p>
            </form>
          </Card>
        ) : (
          <Card className="mx-auto mt-8 max-w-lg p-6 sm:p-8">
            <h2 className="text-xl font-bold">Check your inbox</h2>
            <p className="mt-1 text-sm text-body">
              Enter the 6-digit code we sent to <span className="font-medium text-ink">{email}</span> to activate your account.
            </p>
            {info && <Alert tone="success" className="mt-4">{info}</Alert>}
            {devCode && (
              <Alert tone="info" className="mt-3">
                Development mode code: <span className="font-mono text-base font-bold tracking-widest">{devCode}</span>
              </Alert>
            )}
            {error && <Alert className="mt-4">{error}</Alert>}
            <form className="mt-5 space-y-4" onSubmit={verify} noValidate>
              <Field label="Verification code" htmlFor="signup-code" error={fields.code} required>
                <Input
                  id="signup-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                  value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000" className="text-center text-lg tracking-[0.4em]" required
                />
              </Field>
              <Button type="submit" className="w-full" loading={busy} disabled={code.length !== 6}>Verify email and create account</Button>
              <button
                type="button"
                className="w-full text-center text-xs font-medium text-forest-700 hover:underline"
                onClick={() => { setStep('form'); setError(''); setCode(''); setDevCode(''); setInfo('') }}
              >
                Change details or resend code
              </button>
            </form>
          </Card>
        )}

        <p className="mt-6 text-center text-sm text-mute">
          Already have an account?{' '}
          <Link to={roleParam && ['advertiser', 'owner', 'influencer'].includes(roleParam) ? `/login?role=${roleParam}` : '/login'} className="font-semibold text-forest-700 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
