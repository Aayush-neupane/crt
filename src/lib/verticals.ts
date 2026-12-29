import {
  BedDouble,
  Dumbbell,
  Pill,
  ShoppingBasket,
  Sparkles,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'
import type { VerticalId } from './types'
import { VERTICAL_META, type VerticalMeta, type VerticalModules } from './verticalMeta'

export type { VerticalMeta, VerticalModules }

export interface VerticalConfig extends VerticalMeta {
  icon: LucideIcon
}

const ICONS: Record<VerticalId, LucideIcon> = {
  restaurant: UtensilsCrossed,
  retail: ShoppingBasket,
  pharmacy: Pill,
  salon: Sparkles,
  gym: Dumbbell,
  hotel: BedDouble,
}

export const VERTICALS: Record<VerticalId, VerticalConfig> = Object.fromEntries(
  Object.entries(VERTICAL_META).map(([id, meta]) => [id, { ...meta, icon: ICONS[id as VerticalId] }]),
) as Record<VerticalId, VerticalConfig>

export const VERTICAL_LIST = Object.values(VERTICALS)

export const EXTRA_INDUSTRIES = [
  'Warehouse & Logistics',
  'Manufacturing',
  'Education & Training',
  'Real Estate',
  'Agriculture',
  'Ecommerce',
  'Cinema',
  'Service Providers',
]

export const PAYMENT_OPTIONS: { id: 'cash' | 'fonepay' | 'esewa' | 'khalti' | 'card' | 'credit'; label: string; hint: string }[] = [
  { id: 'cash', label: 'Cash', hint: 'Drawer' },
  { id: 'fonepay', label: 'FonePay QR', hint: 'eSewa · Khalti · Bank' },
  { id: 'esewa', label: 'eSewa', hint: 'Wallet' },
  { id: 'khalti', label: 'Khalti', hint: 'Wallet' },
  { id: 'card', label: 'Card', hint: 'POS terminal' },
  { id: 'credit', label: 'Udhaaro', hint: 'Credit khata' },
]
