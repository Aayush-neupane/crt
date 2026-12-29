import type { Role } from './types'

export type Area =
  | 'sales'
  | 'operations'
  | 'inventory'
  | 'purchases'
  | 'customers'
  | 'accounting'
  | 'hr'
  | 'catalogue'
  | 'settings'
  | 'team'
  | 'reports'
  | 'export'

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Admin',
  manager: 'Manager',
  cashier: 'Cashier',
  accountant: 'Accountant',
  hr: 'HR officer',
  warehouse: 'Warehouse',
  auditor: 'Auditor',
}

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  owner: 'Full access including billing, team and workspace deletion.',
  admin: 'Manage settings, team, branches and all daily operations.',
  manager: 'Run POS, operations, inventory, staff and reports.',
  cashier: 'Take orders, settle bills, manage guests and bookings.',
  accountant: 'Accounting, VAT, expenses, reports and exports.',
  hr: 'Staff records, attendance and payroll preview.',
  warehouse: 'Catalogue, stock counts, purchases and suppliers.',
  auditor: 'Read-only access to reports and financial records.',
}

export const ROLE_ORDER: Role[] = ['owner', 'admin', 'manager', 'cashier', 'accountant', 'hr', 'warehouse', 'auditor']

const MATRIX: Record<Area, Role[]> = {
  sales: ['owner', 'admin', 'manager', 'cashier'],
  operations: ['owner', 'admin', 'manager', 'cashier'],
  inventory: ['owner', 'admin', 'manager', 'warehouse'],
  purchases: ['owner', 'admin', 'manager', 'warehouse'],
  customers: ['owner', 'admin', 'manager', 'cashier'],
  accounting: ['owner', 'admin', 'manager', 'accountant'],
  hr: ['owner', 'admin', 'manager', 'hr'],
  catalogue: ['owner', 'admin', 'manager', 'warehouse'],
  settings: ['owner', 'admin'],
  team: ['owner', 'admin'],
  reports: ['owner', 'admin', 'manager', 'cashier', 'accountant', 'hr', 'warehouse', 'auditor'],
  export: ['owner', 'admin', 'accountant', 'auditor'],
}

export function can(role: Role | null | undefined, area: Area): boolean {
  if (!role) return false
  return MATRIX[area].includes(role)
}

export function isReadOnly(role: Role | null | undefined) {
  return role === 'auditor'
}
