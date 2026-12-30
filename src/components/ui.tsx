import {
  useEffect,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '../lib/format'
import { useWorkspace } from '../lib/store'
import { AnimatedNumber } from './motion'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'lime' | 'danger' | 'outline'
type ButtonSize = 'sm' | 'md' | 'lg'

const buttonBase =
  'focus-ring inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[11px] font-medium transition duration-150 disabled:pointer-events-none disabled:opacity-45 active:scale-[0.985]'

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'bg-brand text-[#fdfbf6] shadow-[0_1px_2px_rgba(23,24,28,0.22),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-brand-strong dark:text-[#0d0f14]',
  secondary: 'border border-line bg-surface text-ink shadow-[0_1px_2px_rgba(23,24,28,0.04)] hover:border-line-strong hover:bg-surface-2',
  ghost: 'text-ink-soft hover:bg-surface-2 hover:text-ink',
  lime: 'bg-lime text-lime-ink shadow-[0_1px_2px_rgba(23,24,28,0.14)] hover:brightness-95',
  danger: 'bg-danger text-white hover:brightness-95',
  outline: 'border border-line-strong bg-transparent text-ink hover:bg-surface-2',
}

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-[13px]',
  lg: 'h-11 px-5 text-sm',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)} {...rest}>
      {children}
    </button>
  )
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'focus-ring inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] text-ink-soft transition hover:bg-surface-2 hover:text-ink disabled:opacity-40',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'app-card rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(23,24,28,0.035),0_18px_40px_-32px_rgba(23,24,28,0.22)]',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

type BadgeTone = 'neutral' | 'success' | 'warn' | 'danger' | 'info' | 'lime'

const badgeTones: Record<BadgeTone, string> = {
  neutral: 'bg-surface-2 text-muted border-line',
  success: 'bg-ok/10 text-ok border-ok/20',
  warn: 'bg-warn/10 text-warn border-warn/20',
  danger: 'bg-danger/10 text-danger border-danger/20',
  info: 'bg-brand-soft text-brand border-brand/15',
  lime: 'bg-lime text-lime-ink border-lime',
}

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10.5px] font-medium leading-4',
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

const fieldClass =
  'w-full rounded-[11px] border border-line bg-surface px-3 text-sm text-ink outline-none transition placeholder:text-muted/60 hover:border-line-strong focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:cursor-not-allowed disabled:opacity-60'

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label?: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('block', className)}>
      {label && <span className="mb-1.5 block text-xs font-medium tracking-[-0.005em] text-ink-soft">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
    </label>
  )
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldClass, 'h-10', className)} {...rest} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(fieldClass, 'h-10 appearance-none bg-[length:16px] pr-8', className)} {...rest}>
      {children}
    </select>
  )
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldClass, 'min-h-20 py-2.5', className)} {...rest} />
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'focus-ring relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition',
        checked ? 'bg-brand' : 'bg-line-strong',
      )}
    >
      <span
        className={cn(
          'inline-block size-4.5 rounded-full bg-white shadow-sm transition dark:bg-[#0a0c11]',
          checked ? 'translate-x-[22px]' : 'translate-x-[4px]',
        )}
      />
    </button>
  )
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }
  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0b0d12]/60 p-3 backdrop-blur-[4px] sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'app-card modal-in flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_30px_80px_-24px_rgba(13,15,20,0.6)]',
          widths[size],
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-[1.25rem] font-normal leading-tight text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          <IconButton label="Close dialog" onClick={onClose} className="-mr-2 -mt-1">
            <X className="size-4" />
          </IconButton>
        </div>
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-2/50 px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
  size = 'md',
}: {
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (value: T) => void
  className?: string
  size?: 'sm' | 'md'
}) {
  return (
    <div className={cn('inline-flex items-center gap-0.5 rounded-[10px] border border-line bg-surface-2 p-0.5', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            'focus-ring rounded-lg font-medium transition',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm',
            value === o.value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string; count?: number }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="thin-scroll mb-5 flex gap-5 overflow-x-auto border-b border-line">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          onClick={() => onChange(tab.value)}
          className={cn(
            'focus-ring relative -mb-px flex shrink-0 items-center gap-1.5 border-b border-transparent px-0.5 pb-2.5 pt-1 text-[13px] font-medium transition',
            value === tab.value
              ? 'border-brand text-ink'
              : 'text-muted hover:border-line-strong hover:text-ink',
          )}
        >
          {tab.label}
          {typeof tab.count === 'number' && (
            <span
              className={cn(
                'num rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none',
                value === tab.value ? 'bg-brand-soft text-brand' : 'bg-surface-2 text-muted',
              )}
            >
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  eyebrow?: ReactNode
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-2 text-brand">{eyebrow}</div>}
        <h1 className="font-display text-[2.15rem] font-medium leading-[1.02] tracking-[-0.02em] text-ink sm:text-[2.45rem]">
          {title}
        </h1>
        {subtitle && <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function StatCard({
  label,
  value,
  icon,
  delta,
  hint,
  tone = 'default',
  children,
}: {
  label: string
  value: ReactNode
  icon?: ReactNode
  delta?: { text: string; tone?: 'up' | 'down' | 'flat' }
  hint?: string
  tone?: 'default' | 'brand' | 'dark'
  children?: ReactNode
}) {
  return (
    <Card
      className={cn(
        'relative overflow-hidden p-5',
        tone === 'brand' && 'border-brand/20 bg-brand-soft/70',
        tone === 'dark' && 'border-transparent bg-sidebar text-sidebar-ink shadow-none',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            'font-mono text-[10px] font-medium uppercase tracking-[0.12em]',
            tone === 'dark' ? 'text-sidebar-muted' : 'text-muted',
          )}
        >
          {label}
        </span>
        {icon && (
          <span
            className={cn(
              'grid size-8 place-items-center rounded-lg border',
              tone === 'dark'
                ? 'border-white/10 bg-white/[0.06] text-lime'
                : tone === 'brand'
                  ? 'border-brand/15 bg-surface/70 text-brand'
                  : 'border-line bg-surface-2 text-ink-soft',
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div
        className={cn(
          'num mt-3 font-sans text-[1.65rem] font-semibold leading-none tracking-[-0.035em]',
          tone === 'dark' && 'text-sidebar-ink',
        )}
      >
        <AnimatedNumber value={value} />
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {delta && (
          <span
            className={cn(
              'rounded-full px-1.5 py-0.5 text-[10.5px] font-medium',
              delta.tone === 'down'
                ? 'bg-danger/10 text-danger'
                : delta.tone === 'flat'
                  ? 'bg-surface-2 text-muted'
                  : 'bg-ok/10 text-ok',
            )}
          >
            {delta.text}
          </span>
        )}
        {hint && (
          <span className={cn('text-[11px] leading-snug', tone === 'dark' ? 'text-sidebar-muted' : 'text-muted')}>{hint}</span>
        )}
      </div>
      {children}
    </Card>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-line-strong bg-surface-2/40 px-6 py-10 text-center">
      {icon && <div className="mb-3 grid size-10 place-items-center rounded-[10px] border border-line bg-surface text-muted">{icon}</div>}
      <div className="text-sm font-semibold text-ink">{title}</div>
      {description && <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ToastViewport() {
  const { toasts, dismissToast } = useWorkspace()
  if (toasts.length === 0) return null
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[90] flex flex-col items-center gap-2 px-4 sm:items-end sm:px-6">
      {toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => dismissToast(t.id)}
          className={cn(
            'toast-in pointer-events-auto flex max-w-md items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-[13px] shadow-[0_16px_40px_-18px_rgba(13,15,20,0.45)] backdrop-blur',
            t.tone === 'error'
              ? 'border-danger/30 bg-surface text-danger'
              : t.tone === 'info'
                ? 'border-line-strong bg-surface text-ink'
                : 'border-ok/25 bg-surface text-ink',
          )}
        >
          {t.tone === 'error' ? (
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" />
          ) : t.tone === 'info' ? (
            <Info className="mt-0.5 size-4 shrink-0 text-brand" />
          ) : (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" />
          )}
          <span className="leading-snug">{t.message}</span>
        </button>
      ))}
    </div>,
    document.body,
  )
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const init = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
  return (
    <span
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft font-mono text-[10px] font-semibold text-brand ring-1 ring-brand/10',
        className,
      )}
    >
      {init}
    </span>
  )
}
