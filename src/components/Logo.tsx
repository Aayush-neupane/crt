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
          'relative grid size-9 shrink-0 place-items-center rounded-[11px] shadow-sm',
          sidebar ? 'bg-lime text-lime-ink' : 'bg-sidebar text-[#F6F5EF]',
        )}
      >
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
          <path d="M6 18V6h3l6 7.2V6h3v12h-3l-6-7.2V18z" fill="currentColor" />
        </svg>
        {showDot && <span className="absolute right-1 top-1 size-1.5 rounded-full bg-lime" />}
      </span>
      {!markOnly && (
        <span
          className={cn(
            'font-display text-[1.06rem] font-semibold tracking-[-0.025em]',
            sidebar ? 'text-sidebar-ink' : 'text-ink',
          )}
        >
          NepalBiz
          <span className={sidebar ? 'text-lime' : 'text-brand dark:text-lime'}> OS</span>
        </span>
      )}
    </span>
  )
}
