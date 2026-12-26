import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react'

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export const inputCls =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-mute/70 shadow-sm transition focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20 disabled:cursor-not-allowed disabled:bg-surface disabled:text-mute'

export const selectCls = inputCls + ' appearance-none pr-8'
export const textareaCls = inputCls + ' min-h-[96px] resize-y leading-relaxed'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'lime' | 'danger' | 'outline'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: ReactNode
}

const variantCls: Record<ButtonVariant, string> = {
  primary: 'bg-forest-700 text-white hover:bg-forest-800 shadow-sm',
  secondary: 'bg-forest-50 text-forest-800 hover:bg-forest-100 border border-forest-100',
  ghost: 'text-body hover:bg-surface hover:text-ink',
  lime: 'bg-lime text-forest-950 hover:brightness-95 shadow-sm font-semibold',
  danger: 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100',
  outline: 'border border-line bg-white text-ink hover:bg-surface',
}

const sizeCls = {
  sm: 'px-2.5 py-1.5 text-xs gap-1.5',
  md: 'px-4 py-2 text-sm gap-2',
  lg: 'px-5 py-2.5 text-sm gap-2',
}

export function Button({ variant = 'primary', size = 'md', loading, icon, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center rounded-lg font-medium transition disabled:cursor-not-allowed disabled:opacity-60',
        variantCls[variant], sizeCls[size], className,
      )}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
}

interface FieldProps {
  label: string
  htmlFor?: string
  error?: string
  hint?: string
  required?: boolean
  children: ReactNode
  className?: string
}

export function Field({ label, htmlFor, error, hint, required, children, className }: FieldProps) {
  return (
    <div className={cx('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
        {label} {required && <span className="text-red-600" aria-hidden>*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-mute">{hint}</p>}
      {error && <p className="flex items-start gap-1 text-xs font-medium text-red-600"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{error}</p>}
    </div>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputCls, props.className)} />
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(selectCls, props.className)} />
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx(textareaCls, props.className)} />
}

export function Badge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'green' | 'lime' | 'amber' | 'red' | 'blue'; className?: string }) {
  const tones = {
    neutral: 'bg-surface text-body border-line',
    green: 'bg-forest-50 text-forest-700 border-forest-100',
    lime: 'bg-lime-soft text-forest-900 border-lime/60',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    blue: 'bg-sky-50 text-sky-800 border-sky-200',
  }
  return <span className={cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium', tones[tone], className)}>{children}</span>
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-2xl border border-line bg-white shadow-card', className)}>{children}</div>
}

export function Alert({ tone = 'error', children, className }: { tone?: 'error' | 'success' | 'info'; children: ReactNode; className?: string }) {
  const tones = {
    error: 'border-red-200 bg-red-50 text-red-800',
    success: 'border-forest-200 bg-forest-50 text-forest-800',
    info: 'border-sky-200 bg-sky-50 text-sky-900',
  }
  const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cx('flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm', tones[tone], className)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-mute">
      <Loader2 className="h-5 w-5 animate-spin text-forest-600" aria-hidden />
      {label}
    </div>
  )
}

export function EmptyState({ title, description, action, className }: { title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-12 text-center', className)}>
      <p className="text-base font-semibold text-ink">{title}</p>
      {description && <p className="mx-auto mt-1 max-w-md text-sm text-mute">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}

export function Avatar({ src, name, className }: { src?: string; name: string; className?: string }) {
  const initial = (name || '?').trim().charAt(0).toUpperCase()
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        className={cx('h-12 w-12 rounded-full border border-line object-cover bg-forest-50', className)}
        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
      />
    )
  }
  return (
    <div className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-forest-100 text-base font-semibold text-forest-800', className)} aria-hidden>
      {initial}
    </div>
  )
}

export function ChipToggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'rounded-full border px-3 py-1.5 text-xs font-medium transition',
        active ? 'border-forest-600 bg-forest-700 text-white' : 'border-line bg-white text-body hover:border-forest-300 hover:bg-forest-50',
      )}
    >
      {children}
    </button>
  )
}
