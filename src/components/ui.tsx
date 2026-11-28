import { AlertTriangle, Settings2 } from 'lucide-react'
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Notice } from '../lib/errors'

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-white md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-white/50">{subtitle}</p>}
      </div>
      {actions}
    </div>
  )
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-8 md:py-8">{children}</div>
}

export function EmptyState({ icon, title, message, action }: { icon?: ReactNode; title: string; message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-14 text-center">
      {icon && <div className="text-violet-400">{icon}</div>}
      <h3 className="font-display text-lg font-semibold text-white">{title}</h3>
      <p className="max-w-md text-sm text-white/50">{message}</p>
      {action}
    </div>
  )
}

export function NoticeList({ notices }: { notices: Notice[] }) {
  if (!notices.length) return null
  const unique = [...new Map(notices.map((n) => [n.title + n.message, n])).values()]
  return (
    <div className="mb-5 flex flex-col gap-2">
      {unique.map((n) => (
        <div
          key={n.title + n.message}
          role="status"
          className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
            n.kind === 'config' ? 'border-blue-500/20 bg-blue-500/[0.07] text-blue-100' : 'border-amber-500/20 bg-amber-500/[0.07] text-amber-100'
          }`}
        >
          {n.kind === 'config' ? <Settings2 size={18} className="mt-0.5 shrink-0" /> : <AlertTriangle size={18} className="mt-0.5 shrink-0" />}
          <div>
            <div className="font-semibold">{n.title}</div>
            <div className="opacity-80">{n.message}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

/** Dispara `onVisible` quando o elemento entra na tela (carregamento progressivo). */
export function LoadMoreSentinel({ onVisible, disabled }: { onVisible: () => void; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const cb = useRef(onVisible)
  cb.current = onVisible
  useEffect(() => {
    const el = ref.current
    if (!el || disabled || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && cb.current(), { rootMargin: '600px' })
    io.observe(el)
    return () => io.disconnect()
  }, [disabled])
  return <div ref={ref} className="h-4" aria-hidden />
}

export function Chip({ active, onClick, children }: { active?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
        active ? 'border-transparent bg-white text-ink-950' : 'border-white/10 bg-white/[0.04] text-white/70 hover:bg-white/[0.08] hover:text-white'
      }`}
    >
      {children}
    </button>
  )
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2.5">
      <span>
        <span className="block text-sm font-medium text-white">{label}</span>
        {description && <span className="block text-xs text-white/45">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'brand-gradient' : 'bg-white/15'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </label>
  )
}

export function Button({
  children,
  variant = 'primary',
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  const styles = {
    primary: 'brand-gradient text-white shadow-lg shadow-violet-900/30 hover:brightness-110',
    ghost: 'border border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]',
    danger: 'border border-red-500/30 bg-red-500/10 text-red-200 hover:bg-red-500/20',
  }[variant]
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
    >
      {children}
    </button>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-white/[0.06] bg-ink-900/70 p-5 ${className}`}>{children}</section>
}

export function SourcesLink() {
  return (
    <Link to="/fontes" className="inline-flex items-center gap-2 rounded-xl brand-gradient px-4 py-2 text-sm font-semibold text-white">
      Gerenciar fontes
    </Link>
  )
}
