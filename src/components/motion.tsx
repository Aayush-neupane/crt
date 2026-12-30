import { useEffect, useRef, useState, type ReactNode } from 'react'

function prefersReducedMotion() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

function parseNumericValue(value: ReactNode) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { prefix: '', target: value, suffix: '', decimals: 0, grouped: true }
  }
  if (typeof value !== 'string') return null
  const match = value.match(/^(\D*?)(-?[\d,]+(?:\.\d+)?)(.*)$/s)
  if (!match) return null
  const [, prefix, raw, suffix] = match
  const target = Number(raw.replace(/,/g, ''))
  if (!Number.isFinite(target)) return null
  const decimals = raw.includes('.') ? raw.split('.')[1].length : 0
  return { prefix, target, suffix, decimals, grouped: raw.includes(',') }
}

const groupCache = new Map<string, Intl.NumberFormat>()
function formatter(decimals: number) {
  const key = String(decimals)
  let f = groupCache.get(key)
  if (!f) {
    f = new Intl.NumberFormat('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    groupCache.set(key, f)
  }
  return f
}

/**
 * Smoothly counts any display string such as "NPR 6,979", "13%" or "2.15 L"
 * from its previous value to the new one. Falls back to plain rendering for
 * non-numeric content and respects prefers-reduced-motion.
 */
export function AnimatedNumber({
  value,
  duration = 900,
  className,
}: {
  value: ReactNode
  duration?: number
  className?: string
}) {
  const parsed = parseNumericValue(value)
  const target = parsed?.target ?? 0
  const [display, setDisplay] = useState(() => (parsed && prefersReducedMotion() ? parsed.target : 0))
  const currentRef = useRef(parsed && prefersReducedMotion() ? parsed.target : 0)

  const prefix = parsed?.prefix ?? ''
  const suffix = parsed?.suffix ?? ''
  const decimals = parsed?.decimals ?? 0
  const grouped = parsed?.grouped ?? true

  useEffect(() => {
    if (!parsed) return
    if (prefersReducedMotion()) {
      currentRef.current = target
      setDisplay(target)
      return
    }
    const from = currentRef.current
    if (Math.abs(from - target) < 0.0001) return
    const started = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - started) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      const next = from + (target - from) * eased
      currentRef.current = next
      setDisplay(next)
      if (p < 1) raf = requestAnimationFrame(tick)
      else {
        currentRef.current = target
        setDisplay(target)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration, prefix, suffix, decimals, grouped])

  if (!parsed) return <>{value}</>
  const formatted = grouped ? formatter(decimals).format(display) : display.toFixed(decimals)
  return (
    <span className={className}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  )
}
