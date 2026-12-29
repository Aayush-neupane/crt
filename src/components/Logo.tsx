import { cn } from '../lib/format'

export function Logo({
  className,
  markOnly = false,
  tone = 'default',
  showDot = true,
}: {
  className?: string
  markOnly?: boolean
  tone?: 'default' | 'sidebar'
  showDot?: boolean
}) {
  const sidebar = tone === 'sidebar'
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span
        className={cn(
          'relative grid size-8 shrink-0 place-items-center rounded-[9px]',
          sidebar ? 'bg-lime text-lime-ink' : 'bg-brand text-[#F8F7F2]',
        )}
      >
        <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden="true">
          <path d="M5.5 18.5V5.5h2.9l7.2 8.3V5.5h2.9v13h-2.9l-7.2-8.3v8.3z" fill="currentColor" />
        </svg>
        {showDot && <span className="absolute right-[5px] top-[5px] size-1.5 rounded-full bg-lime" />}
      </span>
      {!markOnly && (
        <span
          className={cn(
            'font-sans text-[1.02rem] font-semibold tracking-[-0.035em]',
            sidebar ? 'text-sidebar-ink' : 'text-ink',
          )}
        >
          NepalBiz
          <span className={cn('ml-1 font-mono text-[9px] font-medium uppercase tracking-[0.14em]', sidebar ? 'text-lime' : 'text-muted')}>
            OS
          </span>
        </span>
      )}
    </span>
  )
}
