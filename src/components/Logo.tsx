import { cn } from '../lib/format'

export function LogoMark({
  className,
  tone = 'default',
  showDot = true,
}: {
  className?: string
  tone?: 'default' | 'sidebar' | 'light'
  showDot?: boolean
}) {
  const tile = tone === 'sidebar' ? '#F1B53F' : tone === 'light' ? '#FDFBF6' : 'var(--brand)'
  const ink = tone === 'sidebar' ? '#17181C' : tone === 'light' ? '#213E75' : 'var(--surface)'
  const dot = tone === 'sidebar' ? '#213E75' : '#F1B53F'
  return (
    <svg viewBox="0 0 40 40" className={cn('size-8 shrink-0', className)} aria-hidden="true">
      <rect width="40" height="40" rx="10" fill={tile} />
      <path
        d="M9.6 18.1 20 9.4l10.4 8.7"
        fill="none"
        stroke={ink}
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M11.1 21.7c3.1-1.15 6-.75 8.9 1v9.1c-2.9-1.75-5.8-2.15-8.9-1z" fill={ink} />
      <path d="M28.9 21.7c-3.1-1.15-6-.75-8.9 1v9.1c2.9-1.75 5.8-2.15 8.9-1z" fill={ink} fillOpacity="0.78" />
      {showDot && <circle cx="20" cy="18.2" r="1.9" fill={dot} />}
    </svg>
  )
}

export function Logo({
  className,
  markOnly = false,
  tone = 'default',
  showDot = true,
}: {
  className?: string
  markOnly?: boolean
  tone?: 'default' | 'sidebar' | 'light'
  showDot?: boolean
}) {
  const sidebar = tone === 'sidebar'
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark tone={tone} showDot={showDot} />
      {!markOnly && (
        <span
          className={cn(
            'font-display text-[1.32rem] font-medium leading-none tracking-[-0.025em]',
            sidebar ? 'text-sidebar-ink' : tone === 'light' ? 'text-[#FBFAF6]' : 'text-ink',
          )}
        >
          Khatalaya
        </span>
      )}
    </span>
  )
}
