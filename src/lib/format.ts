import NepaliDate from 'nepali-date-converter'
import type { Lang, PaymentMethod } from './types'

const nprFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const nprDecimalFormatter = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function npr(amount: number, decimals = false) {
  const value = decimals ? nprDecimalFormatter.format(amount) : nprFormatter.format(Math.round(amount))
  return `NPR ${value}`
}

export function nprNumber(amount: number) {
  return nprFormatter.format(Math.round(amount))
}

export function nprCompact(amount: number) {
  if (Math.abs(amount) >= 10000000) return `NPR ${(amount / 10000000).toFixed(2)} Cr`
  if (Math.abs(amount) >= 100000) return `NPR ${(amount / 100000).toFixed(2)} L`
  if (Math.abs(amount) >= 1000) return `NPR ${(amount / 1000).toFixed(1)}K`
  return npr(amount)
}

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ')
}

let counter = 0
export function uid(prefix = 'id') {
  counter += 1
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function toISODate(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function formatDate(iso: string | Date, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-GB', opts)
}

export function formatTime(iso: string | Date) {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
}

export function formatDateTime(iso: string) {
  return `${formatDate(iso, { day: 'numeric', month: 'short' })} · ${formatTime(iso)}`
}

const BS_MONTHS_EN = [
  'Baishakh',
  'Jestha',
  'Ashadh',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
]

const BS_MONTHS_NE = [
  'बैशाख',
  'जेठ',
  'असार',
  'साउन',
  'भदौ',
  'असोज',
  'कार्तिक',
  'मंसिर',
  'पुष',
  'माघ',
  'फागुन',
  'चैत',
]

const NE_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९']

export function toNepaliDigits(value: string | number) {
  return String(value).replace(/\d/g, (d) => NE_DIGITS[Number(d)])
}

export function getBS(date: string | Date, lang: Lang = 'en') {
  const d = typeof date === 'string' ? new Date(date) : date
  const bs = new NepaliDate(d)
  const info = bs.getBS()
  const month = (lang === 'ne' ? BS_MONTHS_NE : BS_MONTHS_EN)[info.month]
  const yearText = lang === 'ne' ? toNepaliDigits(info.year) : String(info.year)
  const dayText = lang === 'ne' ? toNepaliDigits(info.date) : String(info.date)
  return {
    year: info.year,
    monthIndex: info.month,
    day: info.date,
    dayText,
    yearText,
    monthName: month,
    short: `${month} ${dayText}, ${yearText}`,
    long: `${month} ${dayText}, ${yearText} BS`,
  }
}

export function formatBS(date: string | Date, lang: Lang = 'en') {
  return getBS(date, lang).short
}

export function bsYear(date: string | Date = new Date()) {
  return getBS(date).year
}

export function fiscalYearLabel(date: string | Date = new Date(), lang: Lang = 'en') {
  const y = getBS(date).year
  const label = `${y}/${String((y + 1) % 100).padStart(2, '0')}`
  return lang === 'ne' ? toNepaliDigits(label) : label
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  fonepay: 'FonePay QR',
  esewa: 'eSewa',
  khalti: 'Khalti',
  card: 'Card',
  credit: 'Udhaaro (Credit)',
}

export const PAYMENT_SHORT: Record<PaymentMethod, string> = {
  cash: 'Cash',
  fonepay: 'FonePay',
  esewa: 'eSewa',
  khalti: 'Khalti',
  card: 'Card',
  credit: 'Credit',
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

export function percentage(part: number, whole: number) {
  if (!whole) return 0
  return Math.round((part / whole) * 1000) / 10
}

export function relativeDayLabel(iso: string) {
  const d = new Date(iso)
  const now = new Date()
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diffDays = Math.round((startOfDay(now) - startOfDay(d)) / 86400000)
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays > 1 && diffDays < 7) return `${diffDays} days ago`
  return formatDate(iso, { day: 'numeric', month: 'short' })
}
