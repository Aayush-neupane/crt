import { useMemo } from 'react'

function hashString(input: string) {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function finderValue(x: number, y: number, ox: number, oy: number): boolean | null {
  const dx = x - ox
  const dy = y - oy
  if (dx < -1 || dx > 7 || dy < -1 || dy > 7) return null
  if (dx < 0 || dx > 6 || dy < 0 || dy > 6) return false
  const border = dx === 0 || dx === 6 || dy === 0 || dy === 6
  const core = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4
  return border || core
}

export function QrCode({
  value,
  size = 184,
  className,
  label = 'Demo payment QR',
}: {
  value: string
  size?: number
  className?: string
  label?: string
}) {
  const path = useMemo(() => {
    const n = 25
    const seed = hashString(value)
    const quiet = 2
    let d = ''
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        let on: boolean | null = null
        on = finderValue(x, y, 0, 0)
        if (on === null) on = finderValue(x, y, n - 7, 0)
        if (on === null) on = finderValue(x, y, 0, n - 7)
        if (on === null) {
          const inFinderZone = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9)
          if (inFinderZone) on = false
          else {
            const h = (Math.imul(x + 11, 374761393) ^ Math.imul(y + 17, 668265263) ^ seed) >>> 0
            const mixed = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
            on = ((mixed >>> 8) & 7) < 4
          }
        }
        if (on) d += `M${x + quiet} ${y + quiet}h1v1h-1z`
      }
    }
    return d
  }, [value])

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 29 29"
      role="img"
      aria-label={label}
      className={className}
      shapeRendering="crispEdges"
    >
      <rect width="29" height="29" fill="#ffffff" />
      <path d={path} fill="#111813" />
    </svg>
  )
}
