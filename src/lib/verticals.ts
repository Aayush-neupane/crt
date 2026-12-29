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

export interface VerticalModules {
  tables: boolean
  kds: boolean
  appointments: boolean
  rooms: boolean
  memberships: boolean
  expiry: boolean
  recipes: boolean
}

export interface VerticalConfig {
  id: VerticalId
  name: string
  shortName: string
  eyebrow: string
  tagline: string
  description: string
  icon: LucideIcon
  tint: string
  catalogLabel: string
  customerLabel: string
  staffLabel: string
  operationsLabel: string
  inventoryLabel: string
  posTitle: string
  posOrderTypes: string[]
  modules: VerticalModules
  highlights: { title: string; desc: string }[]
  defaultOrgName: string
  defaultBranch: string
  defaultAddress: string
  defaultPhone: string
  defaultPanVat: string
  defaultBranch2: string
}

export const VERTICALS: Record<VerticalId, VerticalConfig> = {
  restaurant: {
    id: 'restaurant',
    name: 'Restaurant & Cafe',
    shortName: 'Restaurant',
    eyebrow: 'Food & hospitality',
    tagline: 'From table to kitchen to bill — even offline.',
    description: 'Touch POS, tables, KDS, recipes, delivery and udhaaro in one flow built for the lunch rush.',
    icon: UtensilsCrossed,
    tint: '#D97706',
    catalogLabel: 'Menu',
    customerLabel: 'Guests',
    staffLabel: 'Team',
    operationsLabel: 'Kitchen & Tables',
    inventoryLabel: 'Inventory',
    posTitle: 'New order',
    posOrderTypes: ['Dine-in', 'Takeaway', 'Delivery'],
    modules: { tables: true, kds: true, appointments: false, rooms: false, memberships: false, expiry: false, recipes: true },
    highlights: [
      { title: 'Smart table floor', desc: 'Live table states, reservations and seat transfer in a tap.' },
      { title: 'Kitchen display (KDS)', desc: 'Station-routed tickets with ticket age — no paper KOTs.' },
      { title: 'Recipe-level costing', desc: 'Every sale deducts ingredients and shows true margin.' },
    ],
    defaultOrgName: 'Momo Ghar Cafe',
    defaultBranch: 'Lazimpat',
    defaultAddress: 'Lazimpat, Kathmandu',
    defaultPhone: '+977 01-4422110',
    defaultPanVat: '301234567',
    defaultBranch2: 'Jhamsikhel, Lalitpur',
  },
  retail: {
    id: 'retail',
    name: 'Retail & Grocery',
    shortName: 'Retail',
    eyebrow: 'Shops & supermarkets',
    tagline: 'Fast billing, honest stock, reorder on autopilot.',
    description: 'Barcode-ready checkout, low-stock alerts, supplier ledger and daily cash reconciliation for any shop.',
    icon: ShoppingBasket,
    tint: '#0F766E',
    catalogLabel: 'Products',
    customerLabel: 'Customers',
    staffLabel: 'Team',
    operationsLabel: 'Sales & Reorders',
    inventoryLabel: 'Stock',
    posTitle: 'Counter sale',
    posOrderTypes: ['Walk-in', 'Pickup', 'Delivery'],
    modules: { tables: false, kds: false, appointments: false, rooms: false, memberships: false, expiry: false, recipes: false },
    highlights: [
      { title: 'Barcode-fast POS', desc: 'Search, scan and settle in seconds with NPR pricing and 13% VAT.' },
      { title: 'Reorder alerts', desc: 'See what is below reorder level and raise a supplier PO instantly.' },
      { title: 'Daily cash close', desc: 'Shift totals, payment mix and low-stock summary in one view.' },
    ],
    defaultOrgName: 'Mitho Mart Kirana',
    defaultBranch: 'New Road',
    defaultAddress: 'New Road, Kathmandu',
    defaultPhone: '+977 01-4255123',
    defaultPanVat: '302345678',
    defaultBranch2: 'Lakeside, Pokhara',
  },
  pharmacy: {
    id: 'pharmacy',
    name: 'Pharmacy & Clinic',
    shortName: 'Pharmacy',
    eyebrow: 'Health & wellbeing',
    tagline: 'Batch, expiry and prescription control made simple.',
    description: 'Track batches and expiries, flag Rx items, reorder fast-movers and keep VAT-ready bills.',
    icon: Pill,
    tint: '#0E7490',
    catalogLabel: 'Medicines',
    customerLabel: 'Patients',
    staffLabel: 'Team',
    operationsLabel: 'Dispensary',
    inventoryLabel: 'Batches & Stock',
    posTitle: 'Dispense & bill',
    posOrderTypes: ['Walk-in', 'Clinic', 'Home delivery'],
    modules: { tables: false, kds: false, appointments: false, rooms: false, memberships: false, expiry: true, recipes: false },
    highlights: [
      { title: 'Expiry radar', desc: 'See batches expiring in 30/60 days before they become a write-off.' },
      { title: 'Rx flag on items', desc: 'Prescription-only medicines are clearly marked on the billing screen.' },
      { title: 'Batch-wise stock', desc: 'Batch, quantity and supplier maintained per medicine strip.' },
    ],
    defaultOrgName: 'Sagarmatha Pharmacy',
    defaultBranch: 'Itahari Chowk',
    defaultAddress: 'Itahari Chowk, Sunsari',
    defaultPhone: '+977 025-581234',
    defaultPanVat: '303456789',
    defaultBranch2: 'Main Road, Biratnagar',
  },
  salon: {
    id: 'salon',
    name: 'Salon & Spa',
    shortName: 'Salon',
    eyebrow: 'Beauty & wellness',
    tagline: 'Appointments, stylists and retail in one calendar.',
    description: 'Book services by staff, track today’s chair schedule and sell take-home products from the same bill.',
    icon: Sparkles,
    tint: '#BE123C',
    catalogLabel: 'Services',
    customerLabel: 'Clients',
    staffLabel: 'Stylists',
    operationsLabel: 'Appointments',
    inventoryLabel: 'Backbar & Retail',
    posTitle: 'New bill',
    posOrderTypes: ['Walk-in', 'Appointment', 'Home service'],
    modules: { tables: false, kds: false, appointments: true, rooms: false, memberships: false, expiry: false, recipes: false },
    highlights: [
      { title: 'Chair-wise schedule', desc: 'Appointments by stylist with duration, status and one-tap billing.' },
      { title: 'Service + retail bill', desc: 'Mix hair, skin, nails and take-home products on a single invoice.' },
      { title: 'Client notes & loyalty', desc: 'Keep preferences, visit history, points and udhaaro together.' },
    ],
    defaultOrgName: 'Glow Studio Salon',
    defaultBranch: 'Jhamsikhel',
    defaultAddress: 'Jhamsikhel, Lalitpur',
    defaultPhone: '+977 01-5523344',
    defaultPanVat: '304567890',
    defaultBranch2: 'Baluwatar, Kathmandu',
  },
  gym: {
    id: 'gym',
    name: 'Gym & Fitness',
    shortName: 'Gym',
    eyebrow: 'Fitness studios',
    tagline: 'Memberships, renewals and classes under one roof.',
    description: 'Track membership expiries, class schedules, member check-ins and supplement sales without spreadsheets.',
    icon: Dumbbell,
    tint: '#4338CA',
    catalogLabel: 'Plans & Products',
    customerLabel: 'Members',
    staffLabel: 'Trainers',
    operationsLabel: 'Memberships & Classes',
    inventoryLabel: 'Supplements & Gear',
    posTitle: 'New sale',
    posOrderTypes: ['Walk-in', 'Member', 'Online'],
    modules: { tables: false, kds: false, appointments: false, rooms: false, memberships: true, expiry: false, recipes: false },
    highlights: [
      { title: 'Renewal pipeline', desc: 'Spot members expiring this week and collect renewals before they lapse.' },
      { title: 'Class board', desc: 'Today’s classes with trainer, capacity and completion status.' },
      { title: 'Membership billing', desc: 'Sell plans, personal training and supplements on one receipt.' },
    ],
    defaultOrgName: 'Iron Peak Fitness',
    defaultBranch: 'New Baneshwor',
    defaultAddress: 'New Baneshwor, Kathmandu',
    defaultPhone: '+977 01-4789012',
    defaultPanVat: '305678901',
    defaultBranch2: 'Patan Dhoka, Lalitpur',
  },
  hotel: {
    id: 'hotel',
    name: 'Hotel & Lodge',
    shortName: 'Hotel',
    eyebrow: 'Stay & hospitality',
    tagline: 'Rooms, guests and room-service billing in sync.',
    description: 'Front-desk room board, check-ins, housekeeping status and extra services billed without leaving the desk.',
    icon: BedDouble,
    tint: '#7C3AED',
    catalogLabel: 'Services & Minibar',
    customerLabel: 'Guests',
    staffLabel: 'Team',
    operationsLabel: 'Front Desk',
    inventoryLabel: 'Housekeeping & Stock',
    posTitle: 'New charge',
    posOrderTypes: ['Room service', 'Restaurant', 'Walk-in'],
    modules: { tables: false, kds: false, appointments: false, rooms: true, memberships: false, expiry: false, recipes: false },
    highlights: [
      { title: 'Live room board', desc: 'Available, occupied, cleaning and reserved rooms at a glance.' },
      { title: 'Arrivals & departures', desc: 'Check guests in or out and update housekeeping automatically.' },
      { title: 'Extra services', desc: 'Bill breakfast, laundry, airport pickup and minibar from one screen.' },
    ],
    defaultOrgName: 'Rara Lodge & Hotel',
    defaultBranch: 'Lakeside',
    defaultAddress: 'Lakeside, Pokhara',
    defaultPhone: '+977 061-462345',
    defaultPanVat: '306789012',
    defaultBranch2: 'Sauraha, Chitwan',
  },
}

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
