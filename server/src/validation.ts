import { z } from 'zod'
import { ROLES } from './auth'

export const VERTICAL_IDS = ['restaurant', 'retail', 'pharmacy', 'salon', 'gym', 'hotel'] as const
export const verticalSchema = z.enum(VERTICAL_IDS)

const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(200)
const password = z.string().min(8, 'Password must be at least 8 characters.').max(200)
const phone = z.string().trim().min(5, 'Enter a valid phone number.').max(30)

export const signupSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(80),
  email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(200)
    .regex(/[a-zA-Z]/, 'Password needs at least one letter.')
    .regex(/\d/, 'Password needs at least one number.'),
})

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required.').max(200),
})

export const demoLoginSchema = z.object({
  vertical: verticalSchema.optional(),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(200)
    .regex(/[a-zA-Z]/, 'Password needs at least one letter.')
    .regex(/\d/, 'Password needs at least one number.'),
})

export const createWorkspaceSchema = z.object({
  vertical: verticalSchema,
  orgName: z.string().trim().max(80).optional(),
  branchName: z.string().trim().max(60).optional(),
})

export const resetWorkspaceSchema = z.object({
  vertical: verticalSchema.optional(),
})

export const orgUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  panVat: z.string().trim().min(1).max(30).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().max(120).optional(),
  address: z.string().trim().max(160).optional(),
})

export const settingsUpdateSchema = z.object({
  vatRate: z.number().min(0).max(1).optional(),
  invoicePrefix: z.string().trim().min(1).max(10).optional(),
  theme: z.enum(['light', 'dark']).optional(),
  lang: z.enum(['en', 'ne']).optional(),
  lowStockAlerts: z.boolean().optional(),
  receiptFooter: z.string().max(200).optional(),
  paymentMethods: z
    .object({
      cash: z.boolean().optional(),
      fonepay: z.boolean().optional(),
      esewa: z.boolean().optional(),
      khalti: z.boolean().optional(),
      card: z.boolean().optional(),
      credit: z.boolean().optional(),
    })
    .optional(),
})

export const branchCreateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  address: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(30).optional(),
})

export const saleLineSchema = z.object({
  itemId: z.string().min(1),
  qty: z.number().positive().max(100000),
})

export const tenderSchema = z.object({
  method: z.enum(['cash', 'fonepay', 'esewa', 'khalti', 'card', 'credit']),
  amount: z.number().positive().max(100000000),
  ref: z.string().max(80).optional(),
})

export const saleSchema = z.object({
  clientUuid: z.string().max(80).optional(),
  lines: z.array(saleLineSchema).min(1, 'Add at least one item.').max(200),
  discount: z.number().min(0).max(10000000).default(0),
  discountType: z.enum(['percent', 'amount']).default('percent'),
  paymentMethod: z.enum(['cash', 'fonepay', 'esewa', 'khalti', 'card', 'credit']),
  tenders: z.array(tenderSchema).min(1).max(6).optional(),
  customerId: z.string().optional(),
  orderType: z.string().max(40).optional(),
  tableId: z.string().max(60).optional(),
  note: z.string().max(240).optional(),
  branchId: z.string().max(80).optional(),
  staffName: z.string().max(80).optional(),
  paymentRef: z.string().max(80).optional(),
})

export const saleSyncSchema = z.object({
  sales: z.array(saleSchema).max(100),
})

export const returnSchema = z.object({
  lines: z
    .array(z.object({ itemId: z.string().min(1), qty: z.number().positive().max(100000) }))
    .min(1, 'Select at least one item to return.')
    .max(100),
  restock: z.boolean().default(true),
  reason: z.string().trim().max(160).optional(),
})

export const kdsSchema = z.object({
  status: z.enum(['new', 'preparing', 'ready', 'served']),
})

export const passwordIntentMethod = z.enum(['fonepay', 'esewa', 'khalti'])
export const paymentIntentSchema = z.object({
  amount: z.number().positive().max(10000000),
  method: passwordIntentMethod,
  branchId: z.string().optional(),
})

export const webhookSchema = z.object({
  reference: z.string().min(1).max(80),
  status: z.enum(['paid', 'failed']),
  amount: z.number().nonnegative(),
})

export const heldOrderSchema = z.object({
  lines: z
    .array(
      z.object({
        itemId: z.string().min(1),
        name: z.string().min(1),
        qty: z.number().positive(),
        price: z.number().nonnegative(),
        cost: z.number().nonnegative(),
        station: z.string().optional(),
      }),
    )
    .min(1),
  discount: z.number().nonnegative().default(0),
  discountType: z.enum(['percent', 'amount']).default('percent'),
  orderType: z.string().optional(),
  tableId: z.string().optional(),
  customerId: z.string().optional(),
  customerName: z.string().optional(),
  note: z.string().optional(),
})

export const tableStatusSchema = z.object({
  status: z.enum(['free', 'occupied', 'reserved']),
})

export const roomStatusSchema = z.object({
  status: z.enum(['available', 'occupied', 'cleaning', 'reserved']),
})

export const bookingSchema = z.object({
  kind: z.enum(['appointment', 'stay', 'class']),
  customerId: z.string().optional(),
  customerName: z.string().trim().min(1).max(80),
  serviceName: z.string().trim().min(1).max(120),
  staffId: z.string().optional(),
  staffName: z.string().optional(),
  roomId: z.string().optional(),
  roomName: z.string().optional(),
  date: z.string().min(4).max(20),
  time: z.string().min(1).max(10),
  nights: z.number().int().positive().max(90).optional(),
  amount: z.number().min(0).max(10000000),
  notes: z.string().max(240).optional(),
})

export const bookingStatusSchema = z.object({
  status: z.enum(['upcoming', 'in-progress', 'completed', 'cancelled', 'checked-in']),
})

export const customerCreateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(80),
  phone,
  email: z.string().trim().email().max(120).optional().or(z.literal('')),
  address: z.string().trim().max(160).optional(),
  creditLimit: z.number().min(0).max(100000000).optional(),
  tags: z.array(z.string().max(30)).max(10).optional(),
})

export const customerPaymentSchema = z.object({
  amount: z.number().positive().max(100000000),
  method: z.enum(['cash', 'fonepay', 'bank']),
})

export const membershipRenewSchema = z.object({
  days: z.number().int().min(1).max(365).optional(),
})

export const stockAdjustSchema = z.object({
  delta: z.number().refine((n) => n !== 0, 'Enter a non-zero adjustment.').refine((n) => Math.abs(n) < 1000000),
  type: z.enum(['adjustment', 'waste']),
  note: z.string().max(160).optional(),
})

export const purchaseSchema = z.object({
  supplierId: z.string().min(1),
  lines: z
    .array(
      z.object({
        refId: z.string().min(1),
        qty: z.number().positive().max(100000),
        cost: z.number().min(0).max(100000000),
      }),
    )
    .min(1)
    .max(100),
  paymentStatus: z.enum(['paid', 'credit']),
  branchId: z.string().optional(),
})

export const supplierPaySchema = z.object({
  amount: z.number().positive().max(100000000),
  method: z.enum(['cash', 'bank', 'fonepay']),
})

export const itemRecipeSchema = z.object({
  inventoryId: z.string().min(1),
  qty: z.number().positive().max(10000),
})

export const itemSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(120),
  category: z.string().trim().max(60).default('General'),
  kind: z.enum(['product', 'dish', 'service', 'medicine', 'membership']),
  price: z.number().min(0).max(100000000),
  cost: z.number().min(0).max(100000000),
  sku: z.string().trim().max(40).optional(),
  barcode: z.string().trim().max(60).optional(),
  unit: z.string().trim().max(20).optional(),
  trackStock: z.boolean().optional(),
  stock: z.number().min(-1000000).max(100000000).optional(),
  reorderLevel: z.number().min(0).max(100000000).optional(),
  expiryDate: z.string().max(20).optional(),
  batch: z.string().max(40).optional(),
  supplierId: z.string().max(80).optional(),
  prescriptionRequired: z.boolean().optional(),
  durationMin: z.number().int().min(0).max(1440).optional(),
  station: z.string().max(60).optional(),
  recipe: z.array(itemRecipeSchema).max(30).optional(),
  description: z.string().max(240).optional(),
  active: z.boolean().optional(),
})

export const itemUpdateSchema = itemSchema.partial()

export const staffCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  role: z.string().trim().min(1).max(60),
  phone: z.string().trim().max(30).default(''),
  salary: z.number().min(0).max(100000000),
  shift: z.enum(['Morning', 'Evening', 'Full day']),
  branchId: z.string().optional(),
})

export const leaveCreateSchema = z
  .object({
    staffId: z.string().min(1),
    type: z.enum(['sick', 'annual', 'unpaid', 'other']).default('annual'),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD.'),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD.'),
    reason: z.string().trim().max(160).optional(),
  })
  .refine((v) => v.endDate >= v.startDate, { message: 'End date must be on or after the start date.', path: ['endDate'] })

export const leaveStatusSchema = z.object({
  status: z.enum(['approved', 'rejected', 'pending']),
})

export const payrollRunSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM.'),
  workingDays: z.number().int().min(1).max(31).optional(),
  prorate: z.boolean().optional(),
})

export const expenseSchema = z.object({
  category: z.string().trim().min(1).max(40).default('General'),
  description: z.string().trim().min(1, 'Description is required.').max(120),
  amount: z.number().positive().max(100000000),
  paymentMethod: z.enum(['cash', 'bank', 'fonepay']),
  branchId: z.string().optional(),
})

export const teamCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email,
  password: z.string().min(8).max(200).optional(),
  role: z.enum(ROLES),
})

export const teamUpdateSchema = z.object({
  role: z.enum(ROLES),
})

export const reportQuerySchema = z.object({
  period: z.enum(['today', '7d', '30d']).default('30d'),
  branch: z.string().default('all'),
})

export const adminOrgQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  filter: z.enum(['all', 'demo', 'live', 'suspended']).optional(),
})

export const adminOrgUpdateSchema = z.object({
  suspended: z.boolean(),
})

export const forgotPasswordSchema = z.object({
  email,
})

export const tokenSchema = z.object({
  token: z.string().min(10).max(300),
  purpose: z.enum(['reset', 'invite']).optional(),
})

export const resetPasswordSchema = z.object({
  token: z.string().min(10).max(300),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(200)
    .regex(/[a-zA-Z]/, 'Password needs at least one letter.')
    .regex(/\d/, 'Password needs at least one number.'),
})

export const acceptInviteSchema = z.object({
  token: z.string().min(10).max(300),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(200)
    .regex(/[a-zA-Z]/, 'Password needs at least one letter.')
    .regex(/\d/, 'Password needs at least one number.'),
})

export const reminderSchema = z.object({
  channel: z.enum(['email', 'sms', 'whatsapp']).optional(),
})
