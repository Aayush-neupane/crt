import { AnimatedNumber } from './motion'
import { cn } from '../lib/format'

export function Sparkline({
  values,
  width = 120,
  height = 38,
  stroke = 'var(--brand)',
  fill = 'color-mix(in srgb, var(--brand) 12%, transparent)',
  className,
}: {
  values: number[]
  width?: number
  height?: number
  stroke?: string
  fill?: string
  className?: string
}) {
  if (values.length < 2) return null
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const span = max - min || 1
  const pad = 3
  const points = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (width - pad * 2)
    const y = height - pad - ((v - min) / span) * (height - pad * 2)
    return [x, y] as const
  })
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const area = `${line} L${width - pad} ${height - pad} L${pad} ${height - pad} Z`
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d={area} fill={fill} className="spark-area" />
      <path d={line} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="spark-line" />
    </svg>
  )
}

export function BarChart({
  data,
  height = 150,
  formatValue,
  className,
  highlightLast = true,
}: {
  data: { label: string; value: number }[]
  height?: number
  formatValue?: (value: number) => string
  className?: string
  highlightLast?: boolean
}) {
  const max = Math.max(...data.map((d) => d.value), 1)
  return (
    <div className={cn('w-full', className)}>
      <div className="relative flex items-end gap-1.5 sm:gap-2" style={{ height }}>
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <div
            key={g}
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line"
            style={{ bottom: `${g * 100}%` }}
          />
        ))}
        {data.map((d, i) => {
          const pct = (d.value / max) * 100
          const isLast = i === data.length - 1
          return (
            <div key={`${d.label}-${i}`} className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1">
              <div
                className={cn(
                  'bar-grow w-full max-w-9 rounded-t-md transition-all duration-300 group-hover:opacity-80',
                  isLast && highlightLast ? 'bg-lime' : 'bg-brand/75 dark:bg-brand/60',
                )}
                style={{ height: `${Math.max(d.value > 0 ? 4 : 1.5, pct)}%`, animationDelay: `${Math.min(i, 16) * 32}ms` }}
                title={`${d.label}: ${formatValue ? formatValue(d.value) : d.value}`}
              />
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2">
        {data.map((d, i) => (
          <div key={`${d.label}-${i}`} className="min-w-0 flex-1 truncate text-center text-[10px] leading-tight text-muted">
            {d.label}
          </div>
        ))}
      </div>
    </div>
  )
}

export function Donut({
  segments,
  size = 148,
  thickness = 18,
  centerTop,
  centerBottom,
}: {
  segments: { label: string; value: number; color: string }[]
  size?: number
  thickness?: number
  centerTop?: string
  centerBottom?: string
}) {
  const total = segments.reduce((s, x) => s + x.value, 0)
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  let offset = 0
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="donut-in -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={thickness} />
        {total > 0 &&
          segments.map((s) => {
            const frac = s.value / total
            const dash = frac * c
            const el = (
              <circle
                key={s.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={thickness}
                strokeDasharray={`${Math.max(0, dash - 2)} ${c}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            )
            offset += dash
            return el
          })}
      </svg>
      {(centerTop || centerBottom) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {centerTop && (
            <span className="num font-display text-lg font-semibold leading-tight text-ink">
              <AnimatedNumber value={centerTop} />
            </span>
          )}
          {centerBottom && <span className="text-[10px] text-muted">{centerBottom}</span>}
        </div>
      )}
    </div>
  )
}

export function HBarList({
  items,
  className,
}: {
  items: { label: string; value: number; display?: string; color?: string }[]
  className?: string
}) {
  const max = Math.max(...items.map((i) => i.value), 1)
  return (
    <div className={cn('space-y-3', className)}>
      {items.map((item, i) => (
        <div key={item.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-xs">
            <span className="truncate font-medium text-ink">{item.label}</span>
            <span className="num shrink-0 text-muted">{item.display ?? item.value}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
            <div
              className="hbar-grow h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.max(2, (item.value / max) * 100)}%`, background: item.color ?? 'var(--brand)', animationDelay: `${Math.min(i, 8) * 55}ms` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
