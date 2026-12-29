import { calcTotals, round2 } from './calc'
import { addDays, bsYear, toISODate } from './format'
import type {
  Attendance,
  Booking,
  Branch,
  CreditPayment,
  Customer,
  Expense,
  InventoryItem,
  Invoice,
  Item,
  Organization,
  PaymentMethod,
  Purchase,
  Room,
  Settings,
  Staff,
  StockMovement,
  Supplier,
  TableDef,
  VerticalId,
  WorkspaceState,
} from './types'
import { VERTICAL_META as VERTICALS } from './verticalMeta'

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function defaultSettings(): Settings {
  return {
    vatRate: 0.13,
    invoicePrefix: 'INV',
    theme: 'light',
    lang: 'en',
    lowStockAlerts: true,
    receiptFooter: 'Dhanyabad! Thank you for your business.',
    paymentMethods: { cash: true, fonepay: true, esewa: true, khalti: true, card: true, credit: true },
  }
}

export function makeOrganization(verticalId: VerticalId, name?: string, branchName?: string): { org: Organization; branches: Branch[] } {
  const v = VERTICALS[verticalId]
  const now = new Date()
  const org: Organization = {
    name: name?.trim() || v.defaultOrgName,
    panVat: v.defaultPanVat,
    address: v.defaultAddress,
    phone: v.defaultPhone,
    email: `hello@${v.defaultOrgName.toLowerCase().replace(/[^a-z0-9]+/g, '')}.com.np`,
    fiscalYear: `${bsYear(now)}/${String((bsYear(now) + 1) % 100).padStart(2, '0')}`,
    currency: 'NPR',
  }
  const branches: Branch[] = [
    {
      id: 'br-main',
      name: branchName?.trim() || v.defaultBranch,
      address: v.defaultAddress,
      phone: v.defaultPhone,
      isMain: true,
    },
    {
      id: 'br-2',
      name: v.defaultBranch2,
      address: v.defaultBranch2,
      phone: v.defaultPhone.replace(/\d{4}$/, '8899'),
    },
  ]
  return { org, branches }
}

interface ExpenseSeed {
  category: string
  description: string
  amount: number
  daysAgo: number
}

interface SeedBundle {
  items: Item[]
  inventory: InventoryItem[]
  customers: Customer[]
  suppliers: Supplier[]
  staff: Staff[]
  expenses: ExpenseSeed[]
  tables: TableDef[]
  rooms: Room[]
  bookings: Booking[]
}

function buildBundle(verticalId: VerticalId, base: Date, rng: () => number): SeedBundle {
  const day = (offset: number) => toISODate(addDays(base, offset))
  const phone = (i: number) => `+977 98${String(41000000 + i * 137911).slice(0, 8)}`
  const cust = (i: number, name: string, extra: Partial<Customer> = {}): Customer => ({
    id: `cus-${i}`,
    name,
    phone: phone(i),
    joinedAt: day(-180 + i * 7),
    points: 40 + Math.floor(rng() * 280),
    creditBalance: 0,
    creditLimit: 5000,
    ...extra,
  })
  const supplier = (i: number, name: string, category: string, extra: Partial<Supplier> = {}): Supplier => ({
    id: `sup-${i}`,
    name,
    phone: `+977 01-${410000 + i * 1111}`,
    category,
    balance: 0,
    ...extra,
  })
  const staff = (i: number, name: string, role: string, salary: number, shift: Staff['shift'], branchId = 'br-main'): Staff => ({
    id: `stf-${i}`,
    name,
    role,
    phone: phone(40 + i),
    salary,
    branchId,
    joinedAt: day(-400 + i * 21),
    shift,
  })

  switch (verticalId) {
    case 'restaurant': {
      const inventory: InventoryItem[] = [
        { id: 'inv-chicken', name: 'Chicken', sku: 'ING-001', category: 'Protein', unit: 'kg', stock: 12, reorderLevel: 5, cost: 420, supplierId: 'sup-1' },
        { id: 'inv-buff', name: 'Buff', sku: 'ING-002', category: 'Protein', unit: 'kg', stock: 8, reorderLevel: 4, cost: 380, supplierId: 'sup-1' },
        { id: 'inv-paneer', name: 'Paneer', sku: 'ING-003', category: 'Dairy', unit: 'kg', stock: 2.4, reorderLevel: 3, cost: 520, supplierId: 'sup-2' },
        { id: 'inv-flour', name: 'Flour (Maida)', sku: 'ING-004', category: 'Dry goods', unit: 'kg', stock: 25, reorderLevel: 10, cost: 90, supplierId: 'sup-3' },
        { id: 'inv-rice', name: 'Basmati Rice', sku: 'ING-005', category: 'Dry goods', unit: 'kg', stock: 30, reorderLevel: 12, cost: 110, supplierId: 'sup-3' },
        { id: 'inv-noodles', name: 'Noodles', sku: 'ING-006', category: 'Dry goods', unit: 'kg', stock: 14, reorderLevel: 6, cost: 120, supplierId: 'sup-3' },
        { id: 'inv-dal', name: 'Lentils (Dal)', sku: 'ING-007', category: 'Dry goods', unit: 'kg', stock: 10, reorderLevel: 4, cost: 140, supplierId: 'sup-3' },
        { id: 'inv-oil', name: 'Cooking Oil', sku: 'ING-008', category: 'Dry goods', unit: 'ltr', stock: 18, reorderLevel: 8, cost: 240, supplierId: 'sup-3' },
        { id: 'inv-veg', name: 'Mixed Vegetables', sku: 'ING-009', category: 'Produce', unit: 'kg', stock: 15, reorderLevel: 8, cost: 80, supplierId: 'sup-2' },
        { id: 'inv-milk', name: 'Milk', sku: 'ING-010', category: 'Dairy', unit: 'ltr', stock: 10, reorderLevel: 6, cost: 100, supplierId: 'sup-2' },
        { id: 'inv-tea', name: 'Tea Leaves', sku: 'ING-011', category: 'Beverages', unit: 'kg', stock: 2, reorderLevel: 1, cost: 850, supplierId: 'sup-3' },
        { id: 'inv-coffee', name: 'Coffee Powder', sku: 'ING-012', category: 'Beverages', unit: 'kg', stock: 0.8, reorderLevel: 1, cost: 1200, supplierId: 'sup-3' },
      ]
      const items: Item[] = [
        { id: 'itm-1', name: 'Chicken Momo', category: 'Momo', kind: 'dish', price: 220, cost: 95, station: 'Momo station', active: true, recipe: [{ inventoryId: 'inv-chicken', qty: 0.12 }, { inventoryId: 'inv-flour', qty: 0.15 }, { inventoryId: 'inv-veg', qty: 0.05 }] },
        { id: 'itm-2', name: 'Buff Momo', category: 'Momo', kind: 'dish', price: 180, cost: 80, station: 'Momo station', active: true, recipe: [{ inventoryId: 'inv-buff', qty: 0.12 }, { inventoryId: 'inv-flour', qty: 0.15 }, { inventoryId: 'inv-veg', qty: 0.05 }] },
        { id: 'itm-3', name: 'Veg Momo', category: 'Momo', kind: 'dish', price: 160, cost: 60, station: 'Momo station', active: true, recipe: [{ inventoryId: 'inv-flour', qty: 0.15 }, { inventoryId: 'inv-veg', qty: 0.12 }] },
        { id: 'itm-4', name: 'Chicken Thukpa', category: 'Mains', kind: 'dish', price: 240, cost: 92, station: 'Main kitchen', active: true, recipe: [{ inventoryId: 'inv-chicken', qty: 0.08 }, { inventoryId: 'inv-noodles', qty: 0.1 }, { inventoryId: 'inv-veg', qty: 0.08 }] },
        { id: 'itm-5', name: 'Chicken Chowmein', category: 'Mains', kind: 'dish', price: 220, cost: 78, station: 'Main kitchen', active: true, recipe: [{ inventoryId: 'inv-noodles', qty: 0.15 }, { inventoryId: 'inv-chicken', qty: 0.06 }, { inventoryId: 'inv-veg', qty: 0.08 }] },
        { id: 'itm-6', name: 'Chicken Sekuwa', category: 'Grill', kind: 'dish', price: 380, cost: 165, station: 'Grill', active: true, recipe: [{ inventoryId: 'inv-chicken', qty: 0.25 }] },
        { id: 'itm-7', name: 'Paneer Tikka', category: 'Grill', kind: 'dish', price: 320, cost: 142, station: 'Grill', active: true, recipe: [{ inventoryId: 'inv-paneer', qty: 0.18 }, { inventoryId: 'inv-veg', qty: 0.06 }] },
        { id: 'itm-8', name: 'Dal Bhat Thali', category: 'Mains', kind: 'dish', price: 380, cost: 132, station: 'Main kitchen', active: true, recipe: [{ inventoryId: 'inv-rice', qty: 0.2 }, { inventoryId: 'inv-dal', qty: 0.08 }, { inventoryId: 'inv-veg', qty: 0.1 }, { inventoryId: 'inv-oil', qty: 0.02 }] },
        { id: 'itm-9', name: 'Chicken Biryani', category: 'Mains', kind: 'dish', price: 350, cost: 142, station: 'Main kitchen', active: true, recipe: [{ inventoryId: 'inv-rice', qty: 0.2 }, { inventoryId: 'inv-chicken', qty: 0.15 }, { inventoryId: 'inv-oil', qty: 0.03 }] },
        { id: 'itm-10', name: 'Butter Naan', category: 'Breads', kind: 'dish', price: 90, cost: 26, station: 'Tandoor', active: true, recipe: [{ inventoryId: 'inv-flour', qty: 0.1 }] },
        { id: 'itm-11', name: 'Gundruk Sadeko', category: 'Snacks', kind: 'dish', price: 150, cost: 45, station: 'Cold section', active: true, recipe: [{ inventoryId: 'inv-veg', qty: 0.1 }, { inventoryId: 'inv-oil', qty: 0.01 }] },
        { id: 'itm-12', name: 'Masala Tea', category: 'Bar', kind: 'dish', price: 60, cost: 15, station: 'Bar', active: true, recipe: [{ inventoryId: 'inv-milk', qty: 0.1 }, { inventoryId: 'inv-tea', qty: 0.01 }] },
        { id: 'itm-13', name: 'Sweet Lassi', category: 'Bar', kind: 'dish', price: 120, cost: 40, station: 'Bar', active: true, recipe: [{ inventoryId: 'inv-milk', qty: 0.15 }] },
        { id: 'itm-14', name: 'Cold Coffee', category: 'Bar', kind: 'dish', price: 180, cost: 65, station: 'Bar', active: true, recipe: [{ inventoryId: 'inv-milk', qty: 0.15 }, { inventoryId: 'inv-coffee', qty: 0.02 }] },
        { id: 'itm-15', name: 'Coca-Cola 500ml', category: 'Bar', kind: 'product', price: 100, cost: 68, sku: 'BEV-001', trackStock: true, stock: 48, reorderLevel: 12, unit: 'bottle', station: 'Bar', active: true },
      ]
      const customers = [
        cust(1, 'Rajan Shrestha', { tags: ['Regular'], creditLimit: 8000 }),
        cust(2, 'Priya Maharjan', { tags: ['Loyal'] }),
        cust(3, 'Suman Lama', { tags: ['Office lunch'], creditLimit: 12000 }),
        cust(4, 'Anisha Karki', { tags: ['Weekend diner'] }),
        cust(5, 'Bikash Thapa', { tags: ['Delivery regular'] }),
        cust(6, 'Sunita Rai', { creditLimit: 6000 }),
        cust(7, 'Kiran Gurung', { tags: ['Regular'] }),
        cust(8, 'Nabin Joshi', { tags: ['New'] }),
      ]
      const suppliers = [
        supplier(1, 'Fresh Meat Suppliers', 'Meat & poultry', { balance: 4200 }),
        supplier(2, 'Himalayan Dairy & Veg', 'Dairy & produce', { balance: 1800 }),
        supplier(3, 'Kathmandu Grocery Wholesale', 'Dry goods & beverages', { balance: 6500 }),
      ]
      const team = [
        staff(1, 'Aayush Shrestha', 'Owner', 80000, 'Morning'),
        staff(2, 'Sita Gurung', 'Manager', 45000, 'Full day'),
        staff(3, 'Kiran Thapa', 'Cashier', 28000, 'Morning'),
        staff(4, 'Ramesh Bista', 'Head Chef', 42000, 'Full day'),
        staff(5, 'Maya Tamang', 'Waiter', 22000, 'Evening'),
        staff(6, 'Bikash Rai', 'Barista', 24000, 'Morning'),
      ]
      const tables: TableDef[] = [
        { id: 't-1', name: 'T1', seats: 2, zone: 'Ground floor', status: 'free' },
        { id: 't-2', name: 'T2', seats: 4, zone: 'Ground floor', status: 'occupied' },
        { id: 't-3', name: 'T3', seats: 4, zone: 'Ground floor', status: 'free' },
        { id: 't-4', name: 'T4', seats: 6, zone: 'Ground floor', status: 'occupied' },
        { id: 't-5', name: 'T5', seats: 2, zone: 'Rooftop', status: 'free' },
        { id: 't-6', name: 'T6', seats: 4, zone: 'Rooftop', status: 'reserved' },
        { id: 't-7', name: 'T7', seats: 4, zone: 'Rooftop', status: 'free' },
        { id: 't-8', name: 'T8', seats: 8, zone: 'Private room', status: 'reserved' },
        { id: 't-9', name: 'T9', seats: 6, zone: 'Private room', status: 'free' },
        { id: 't-10', name: 'T10', seats: 4, zone: 'Ground floor', status: 'free' },
      ]
      const expenses: ExpenseSeed[] = [
        { category: 'Rent', description: 'Shop rent — Lazimpat', amount: 85000, daysAgo: 5 },
        { category: 'Salaries', description: 'Staff salary advance', amount: 40000, daysAgo: 8 },
        { category: 'Utilities', description: 'NEA electricity bill', amount: 14200, daysAgo: 3 },
        { category: 'Supplies', description: 'Fresh vegetables and meat', amount: 18600, daysAgo: 1 },
        { category: 'Supplies', description: 'Dry goods restock', amount: 12300, daysAgo: 2 },
        { category: 'Marketing', description: 'Instagram boost — weekend offer', amount: 3500, daysAgo: 6 },
        { category: 'Maintenance', description: 'Gas cylinder refill', amount: 4800, daysAgo: 4 },
        { category: 'Utilities', description: 'Water tanker', amount: 2200, daysAgo: 10 },
        { category: 'Utilities', description: 'Internet & cable', amount: 2800, daysAgo: 12 },
        { category: 'Supplies', description: 'Packaging and tissues', amount: 3100, daysAgo: 15 },
      ]
      return { items, inventory, customers, suppliers, staff: team, expenses, tables, rooms: [], bookings: [] }
    }

    case 'retail': {
      const p = (id: string, name: string, category: string, price: number, cost: number, stock: number, reorderLevel: number, sku: string, unit = 'pcs'): Item => ({
        id,
        name,
        category,
        kind: 'product',
        price,
        cost,
        sku,
        barcode: `890${sku.replace(/\D/g, '').padStart(10, '0')}`,
        unit,
        trackStock: true,
        stock,
        reorderLevel,
        active: true,
      })
      const items: Item[] = [
        p('itm-r1', 'Basmati Rice 5kg', 'Staples', 1250, 960, 18, 6, 'GRO-001', 'bag'),
        p('itm-r2', 'Sunflower Oil 1L', 'Staples', 320, 242, 24, 8, 'GRO-002', 'bottle'),
        p('itm-r3', 'Toor Dal 1kg', 'Staples', 210, 158, 16, 6, 'GRO-003', 'kg'),
        p('itm-r4', 'Sugar 1kg', 'Staples', 110, 84, 30, 10, 'GRO-004', 'kg'),
        p('itm-r5', 'Salt 1kg', 'Staples', 30, 22, 40, 12, 'GRO-005', 'pack'),
        p('itm-r6', 'Wai Wai Noodles 75g', 'Snacks', 25, 18, 120, 40, 'SNK-001'),
        p('itm-r7', 'Glucose Biscuits', 'Snacks', 60, 44, 45, 15, 'SNK-002'),
        p('itm-r8', 'Coca-Cola 1.25L', 'Beverages', 150, 112, 28, 10, 'BEV-001', 'bottle'),
        p('itm-r9', 'Tea Leaves 250g', 'Beverages', 280, 210, 14, 5, 'BEV-002', 'pack'),
        p('itm-r10', 'Milk 1L', 'Dairy', 105, 78, 7, 10, 'DRY-001', 'carton'),
        p('itm-r11', 'Eggs (10 pcs)', 'Dairy', 180, 136, 9, 5, 'DRY-002', 'tray'),
        p('itm-r12', 'Bread 400g', 'Dairy', 70, 52, 10, 6, 'DRY-003', 'pack'),
        p('itm-r13', 'Surf Excel 1kg', 'Household', 340, 254, 8, 3, 'HH-001', 'pack'),
        p('itm-r14', 'Colgate 100g', 'Personal Care', 130, 96, 20, 8, 'PC-001', 'tube'),
      ]
      const customers = [
        cust(1, 'Mina Tamang', { tags: ['Regular'], creditLimit: 4000 }),
        cust(2, 'Hari Bahadur', { tags: ['Monthly khata'], creditLimit: 10000 }),
        cust(3, 'Sabina Shrestha', { tags: ['Regular'] }),
        cust(4, 'Ramesh Yadav', { creditLimit: 6000 }),
        cust(5, 'Laxmi Maharjan', { tags: ['Loyal'] }),
        cust(6, 'Deepak Rai', { creditLimit: 5000 }),
        cust(7, 'Anjali Gupta', { tags: ['New'] }),
      ]
      const suppliers = [
        supplier(1, 'Kathmandu FMCG Distributors', 'Packaged food', { balance: 12400 }),
        supplier(2, 'Dairy Fresh Nepal', 'Dairy & bakery', { balance: 3200 }),
        supplier(3, 'Himalayan Wholesale Store', 'Staples & household', { balance: 8900 }),
      ]
      const team = [
        staff(1, 'Sunita Karki', 'Owner', 60000, 'Full day'),
        staff(2, 'Dipesh Shrestha', 'Store Manager', 38000, 'Full day'),
        staff(3, 'Anjali Maharjan', 'Cashier', 25000, 'Morning'),
        staff(4, 'Prakash Basnet', 'Stockkeeper', 24000, 'Morning'),
        staff(5, 'Rita Magar', 'Cashier', 24000, 'Evening', 'br-2'),
      ]
      const expenses: ExpenseSeed[] = [
        { category: 'Rent', description: 'Shop rent — New Road', amount: 70000, daysAgo: 5 },
        { category: 'Utilities', description: 'Electricity bill', amount: 9800, daysAgo: 4 },
        { category: 'Supplies', description: 'FMCG distributor payment', amount: 32000, daysAgo: 2 },
        { category: 'Salaries', description: 'Staff salary advance', amount: 18000, daysAgo: 7 },
        { category: 'Marketing', description: 'Dashain hamper flyers', amount: 4200, daysAgo: 9 },
        { category: 'Maintenance', description: 'Freezer repair', amount: 3800, daysAgo: 12 },
        { category: 'Supplies', description: 'Carry bags and packaging', amount: 1600, daysAgo: 6 },
        { category: 'Utilities', description: 'Internet bill', amount: 1800, daysAgo: 14 },
      ]
      return { items, inventory: [], customers, suppliers, staff: team, expenses, tables: [], rooms: [], bookings: [] }
    }

    case 'pharmacy': {
      const med = (id: string, name: string, category: string, price: number, cost: number, stock: number, reorderLevel: number, batch: string, expiryDays: number, extra: Partial<Item> = {}): Item => ({
        id,
        name,
        category,
        kind: 'medicine',
        price,
        cost,
        sku: `MED-${id.replace('itm-p', '')}`,
        unit: 'strip',
        trackStock: true,
        stock,
        reorderLevel,
        batch,
        expiryDate: day(expiryDays),
        supplierId: 'sup-1',
        active: true,
        ...extra,
      })
      const items: Item[] = [
        med('itm-p1', 'Paracetamol 500mg', 'Pain & Fever', 35, 24, 80, 25, 'PCM-2401', 420),
        med('itm-p2', 'Cetirizine 10mg', 'Respiratory', 45, 30, 42, 15, 'CTZ-2402', 300),
        med('itm-p3', 'Ibuprofen 400mg', 'Pain & Fever', 60, 42, 8, 15, 'IBU-2312', 82),
        med('itm-p4', 'Amoxicillin 500mg', 'Antibiotics', 140, 105, 26, 10, 'AMX-2403', 210, { prescriptionRequired: true }),
        med('itm-p5', 'Azithromycin 500mg', 'Antibiotics', 280, 220, 6, 10, 'AZI-2401', 240, { prescriptionRequired: true, supplierId: 'sup-2' }),
        med('itm-p6', 'Metformin 500mg', 'Diabetes', 85, 62, 55, 20, 'MET-2402', 365, { prescriptionRequired: true }),
        med('itm-p7', 'Omeprazole 20mg', 'Gastro', 110, 82, 34, 12, 'OMP-2401', 320),
        med('itm-p8', 'ORS Sachet', 'First Aid', 25, 17, 60, 20, 'ORS-2402', 500, { unit: 'sachet' }),
        med('itm-p9', 'Cough Syrup 100ml', 'Respiratory', 180, 140, 12, 6, 'CGH-2311', 44, { unit: 'bottle', supplierId: 'sup-2' }),
        med('itm-p10', 'Vitamin C Chewable', 'Vitamins', 140, 100, 22, 8, 'VTC-2312', 18, { unit: 'bottle' }),
        med('itm-p11', 'Hand Sanitizer 100ml', 'Personal Care', 150, 105, 18, 6, 'SAN-2402', 600, { unit: 'bottle' }),
        med('itm-p12', 'Digital Thermometer', 'Devices', 450, 320, 4, 2, 'THM-2401', 900, { unit: 'pcs' }),
        med('itm-p13', 'BP Monitor', 'Devices', 3200, 2500, 2, 1, 'BPM-2401', 900, { unit: 'pcs', supplierId: 'sup-3' }),
        med('itm-p14', 'First Aid Kit', 'First Aid', 650, 480, 3, 2, 'FAK-2401', 540, { unit: 'box' }),
      ]
      const customers = [
        cust(1, 'Ram Prasad Sharma', { tags: ['Diabetes'], creditLimit: 5000 }),
        cust(2, 'Gita Koirala', { tags: ['Regular'] }),
        cust(3, 'Suresh Chaudhary', { tags: ['Monthly khata'], creditLimit: 8000 }),
        cust(4, 'Puja Yadav', { tags: ['Regular'] }),
        cust(5, 'Krishna Bahadur', { creditLimit: 4000 }),
        cust(6, 'Sarita Devi', { tags: ['Regular'] }),
        cust(7, 'Clinic — Sunsari Health Post', { tags: ['Institution'], creditLimit: 25000 }),
      ]
      const suppliers = [
        supplier(1, 'Nepal Pharma Distributors', 'Pharmaceuticals', { balance: 16500 }),
        supplier(2, 'Sunsari Medical Supplies', 'Pharmaceuticals & devices', { balance: 6400 }),
        supplier(3, 'Himalayan Healthcare', 'Devices & first aid', { balance: 2800 }),
      ]
      const team = [
        staff(1, 'Nabin Adhikari', 'Pharmacist', 48000, 'Full day'),
        staff(2, 'Sabina Koirala', 'Pharmacist', 45000, 'Morning'),
        staff(3, 'Manoj Sah', 'Cashier', 25000, 'Morning'),
        staff(4, 'Puja Yadav', 'Sales Assistant', 23000, 'Evening'),
        staff(5, 'Ramesh Chaudhary', 'Owner', 65000, 'Full day'),
      ]
      const expenses: ExpenseSeed[] = [
        { category: 'Rent', description: 'Pharmacy rent — Itahari Chowk', amount: 55000, daysAgo: 5 },
        { category: 'Supplies', description: 'Nepal Pharma Distributors invoice', amount: 42000, daysAgo: 2 },
        { category: 'Utilities', description: 'Electricity & refrigeration', amount: 11200, daysAgo: 4 },
        { category: 'Salaries', description: 'Staff salary advance', amount: 15000, daysAgo: 8 },
        { category: 'Maintenance', description: 'Cold chain maintenance', amount: 5200, daysAgo: 11 },
        { category: 'Utilities', description: 'Internet & billing software', amount: 2200, daysAgo: 9 },
        { category: 'Marketing', description: 'Free health camp banner', amount: 3000, daysAgo: 13 },
      ]
      return { items, inventory: [], customers, suppliers, staff: team, expenses, tables: [], rooms: [], bookings: [] }
    }

    case 'salon': {
      const svc = (id: string, name: string, category: string, price: number, cost: number, durationMin: number): Item => ({
        id,
        name,
        category,
        kind: 'service',
        price,
        cost,
        durationMin,
        active: true,
      })
      const items: Item[] = [
        svc('itm-s1', 'Haircut — Women', 'Hair', 800, 80, 45),
        svc('itm-s2', 'Haircut — Men', 'Hair', 400, 40, 30),
        svc('itm-s3', 'Beard Trim', 'Hair', 250, 30, 20),
        svc('itm-s4', 'Hair Color', 'Hair', 3500, 900, 120),
        svc('itm-s5', 'Blow Dry', 'Hair', 700, 120, 40),
        svc('itm-s6', 'Glow Facial', 'Skin', 1500, 380, 60),
        svc('itm-s7', 'Gold Facial', 'Skin', 2500, 650, 75),
        svc('itm-s8', 'Manicure', 'Nails', 600, 120, 35),
        svc('itm-s9', 'Pedicure', 'Nails', 800, 160, 45),
        svc('itm-s10', 'Head Massage', 'Spa', 900, 100, 30),
        svc('itm-s11', 'Full Body Massage', 'Spa', 3000, 500, 90),
        svc('itm-s12', 'Bridal Makeup', 'Bridal', 8000, 1800, 150),
        { id: 'itm-s13', name: 'Argan Shampoo', category: 'Retail', kind: 'product', price: 850, cost: 560, sku: 'RET-001', unit: 'bottle', trackStock: true, stock: 8, reorderLevel: 3, active: true },
        { id: 'itm-s14', name: 'Hair Serum', category: 'Retail', kind: 'product', price: 1450, cost: 980, sku: 'RET-002', unit: 'bottle', trackStock: true, stock: 4, reorderLevel: 2, active: true },
        { id: 'itm-s15', name: 'Nail Polish', category: 'Retail', kind: 'product', price: 450, cost: 280, sku: 'RET-003', unit: 'pcs', trackStock: true, stock: 6, reorderLevel: 3, active: true },
      ]
      const inventory: InventoryItem[] = [
        { id: 'inv-haircolor', name: 'Hair Color Tubes', sku: 'BB-001', category: 'Backbar', unit: 'tube', stock: 12, reorderLevel: 5, cost: 420, supplierId: 'sup-1' },
        { id: 'inv-facialkit', name: 'Facial Kit', sku: 'BB-002', category: 'Backbar', unit: 'kit', stock: 3, reorderLevel: 2, cost: 900, supplierId: 'sup-1' },
        { id: 'inv-oil', name: 'Massage Oil', sku: 'BB-003', category: 'Backbar', unit: 'ltr', stock: 5, reorderLevel: 2, cost: 650, supplierId: 'sup-2' },
        { id: 'inv-cotton', name: 'Cotton Pads', sku: 'BB-004', category: 'Backbar', unit: 'pack', stock: 2, reorderLevel: 4, cost: 120, supplierId: 'sup-2' },
      ]
      const customers = [
        cust(1, 'Aashika Tamrakar', { tags: ['VIP', 'Bridal'], creditLimit: 15000 }),
        cust(2, 'Rojina Shrestha', { tags: ['Regular'] }),
        cust(3, 'Sneha Basnet', { tags: ['Loyal'] }),
        cust(4, 'Pooja Khadka', { tags: ['Regular'] }),
        cust(5, 'Anjali Gurung', { tags: ['Bridal'], creditLimit: 10000 }),
        cust(6, 'Manisha Lama', { tags: ['New'] }),
        cust(7, 'Sabina Maharjan', { creditLimit: 6000 }),
      ]
      const suppliers = [
        supplier(1, 'Beauty Pro Nepal', 'Professional hair & skin', { balance: 7600 }),
        supplier(2, 'Spa Essentials Kathmandu', 'Spa & nails', { balance: 2400 }),
      ]
      const team = [
        staff(1, 'Sneha Shrestha', 'Senior Stylist', 45000, 'Full day'),
        staff(2, 'Priya Tamang', 'Beautician', 32000, 'Morning'),
        staff(3, 'Anil BK', 'Barber', 28000, 'Evening'),
        staff(4, 'Sunita Rai', 'Spa Therapist', 30000, 'Full day'),
        staff(5, 'Rojina KC', 'Receptionist', 22000, 'Morning'),
        staff(6, 'Maya Thapa', 'Owner', 60000, 'Full day'),
      ]
      const today = toISODate(base)
      const bookings: Booking[] = [
        { id: 'bk-1', kind: 'appointment', customerId: 'cus-1', customerName: 'Aashika Tamrakar', serviceName: 'Bridal Makeup', staffId: 'stf-1', staffName: 'Sneha Shrestha', date: today, time: '09:30', status: 'in-progress', amount: 8000, notes: 'Trial approved, bring veil' },
        { id: 'bk-2', kind: 'appointment', customerId: 'cus-2', customerName: 'Rojina Shrestha', serviceName: 'Haircut — Women', staffId: 'stf-1', staffName: 'Sneha Shrestha', date: today, time: '11:30', status: 'upcoming', amount: 800 },
        { id: 'bk-3', kind: 'appointment', customerId: 'cus-3', customerName: 'Sneha Basnet', serviceName: 'Glow Facial', staffId: 'stf-2', staffName: 'Priya Tamang', date: today, time: '12:00', status: 'upcoming', amount: 1500 },
        { id: 'bk-4', kind: 'appointment', customerId: 'cus-4', customerName: 'Pooja Khadka', serviceName: 'Hair Color', staffId: 'stf-2', staffName: 'Priya Tamang', date: today, time: '14:00', status: 'upcoming', amount: 3500 },
        { id: 'bk-5', kind: 'appointment', customerId: 'cus-5', customerName: 'Anjali Gurung', serviceName: 'Full Body Massage', staffId: 'stf-4', staffName: 'Sunita Rai', date: today, time: '15:30', status: 'upcoming', amount: 3000 },
        { id: 'bk-6', kind: 'appointment', customerName: 'Walk-in — Ramesh', serviceName: 'Haircut — Men', staffId: 'stf-3', staffName: 'Anil BK', date: today, time: '16:00', status: 'upcoming', amount: 400 },
        { id: 'bk-7', kind: 'appointment', customerId: 'cus-6', customerName: 'Manisha Lama', serviceName: 'Manicure + Pedicure', staffId: 'stf-2', staffName: 'Priya Tamang', date: today, time: '10:00', status: 'completed', amount: 1400 },
      ]
      const expenses: ExpenseSeed[] = [
        { category: 'Rent', description: 'Studio rent — Jhamsikhel', amount: 65000, daysAgo: 5 },
        { category: 'Supplies', description: 'Beauty Pro Nepal restock', amount: 22000, daysAgo: 2 },
        { category: 'Utilities', description: 'Electricity & salon equipment', amount: 8600, daysAgo: 4 },
        { category: 'Salaries', description: 'Stylist salary advance', amount: 20000, daysAgo: 7 },
        { category: 'Marketing', description: 'Bridal package photoshoot', amount: 6500, daysAgo: 9 },
        { category: 'Utilities', description: 'Water & internet', amount: 2400, daysAgo: 11 },
        { category: 'Maintenance', description: 'Steamer service', amount: 2800, daysAgo: 13 },
      ]
      return { items, inventory, customers, suppliers, staff: team, expenses, tables: [], rooms: [], bookings }
    }

    case 'gym': {
      const items: Item[] = [
        { id: 'itm-g1', name: 'Monthly Membership', category: 'Memberships', kind: 'membership', price: 3000, cost: 300, active: true },
        { id: 'itm-g2', name: 'Quarterly Membership', category: 'Memberships', kind: 'membership', price: 8000, cost: 700, active: true },
        { id: 'itm-g3', name: 'Half-Yearly Membership', category: 'Memberships', kind: 'membership', price: 14000, cost: 1200, active: true },
        { id: 'itm-g4', name: 'Annual Membership', category: 'Memberships', kind: 'membership', price: 25000, cost: 2000, active: true },
        { id: 'itm-g5', name: 'Day Pass', category: 'Day Pass', kind: 'membership', price: 500, cost: 80, active: true },
        { id: 'itm-g6', name: 'Personal Training (10 sessions)', category: 'Training', kind: 'service', price: 12000, cost: 4500, active: true },
        { id: 'itm-g7', name: 'Zumba Monthly', category: 'Classes', kind: 'membership', price: 2000, cost: 500, active: true },
        { id: 'itm-g8', name: 'Yoga Monthly', category: 'Classes', kind: 'membership', price: 1800, cost: 400, active: true },
        { id: 'itm-g9', name: 'Locker Rental Monthly', category: 'Add-ons', kind: 'service', price: 1000, cost: 100, active: true },
        { id: 'itm-g10', name: 'Whey Protein 1kg', category: 'Supplements', kind: 'product', price: 6500, cost: 5200, sku: 'SUP-001', unit: 'tub', trackStock: true, stock: 6, reorderLevel: 2, active: true },
        { id: 'itm-g11', name: 'Protein Shake', category: 'Supplements', kind: 'product', price: 350, cost: 140, sku: 'SUP-002', unit: 'cup', trackStock: true, stock: 28, reorderLevel: 10, active: true },
        { id: 'itm-g12', name: 'Gym Gloves', category: 'Gear', kind: 'product', price: 900, cost: 620, sku: 'GEAR-001', unit: 'pair', trackStock: true, stock: 10, reorderLevel: 3, active: true },
        { id: 'itm-g13', name: 'Iron Peak T-Shirt', category: 'Gear', kind: 'product', price: 1200, cost: 700, sku: 'GEAR-002', unit: 'pcs', trackStock: true, stock: 14, reorderLevel: 4, active: true },
      ]
      const customers = [
        cust(1, 'Sagar Giri', { tags: ['Annual member'], membership: { plan: 'Annual Membership', expiresAt: day(145), status: 'active' }, creditLimit: 8000 }),
        cust(2, 'Nisha Adhikari', { tags: ['Monthly member'], membership: { plan: 'Monthly Membership', expiresAt: day(5), status: 'expiring' } }),
        cust(3, 'Roshan Thapa', { tags: ['Lapsed'], membership: { plan: 'Monthly Membership', expiresAt: day(-9), status: 'expired' } }),
        cust(4, 'Sneha Bhandari', { tags: ['Quarterly member'], membership: { plan: 'Quarterly Membership', expiresAt: day(48), status: 'active' } }),
        cust(5, 'Kiran KC', { tags: ['Personal training'], membership: { plan: 'Personal Training (10 sessions)', expiresAt: day(30), status: 'active' }, creditLimit: 10000 }),
        cust(6, 'Rabina Shrestha', { tags: ['Zumba'], membership: { plan: 'Zumba Monthly', expiresAt: day(3), status: 'expiring' } }),
        cust(7, 'Manoj Tamang', { tags: ['Annual member'], membership: { plan: 'Annual Membership', expiresAt: day(220), status: 'active' } }),
        cust(8, 'Subina Lama', { tags: ['New'], membership: { plan: 'Yoga Monthly', expiresAt: day(27), status: 'active' } }),
      ]
      const suppliers = [
        supplier(1, 'Muscle Nepal Supplements', 'Supplements', { balance: 9200 }),
        supplier(2, 'Active Gear Wholesale', 'Gear & apparel', { balance: 3400 }),
      ]
      const team = [
        staff(1, 'Rojina Shrestha', 'Head Trainer', 50000, 'Morning'),
        staff(2, 'Sandesh Thapa', 'Fitness Coach', 38000, 'Evening'),
        staff(3, 'Bikram Gurung', 'Trainer', 35000, 'Full day'),
        staff(4, 'Anisha Rai', 'Yoga Instructor', 30000, 'Morning'),
        staff(5, 'Dipak Karki', 'Reception', 22000, 'Morning'),
        staff(6, 'Prakash Shrestha', 'Owner', 70000, 'Full day'),
      ]
      const today = toISODate(base)
      const bookings: Booking[] = [
        { id: 'bk-g1', kind: 'class', customerName: 'Morning HIIT', serviceName: 'Studio A', staffName: 'Rojina Shrestha', date: today, time: '06:30', status: 'completed', amount: 0, notes: '12 / 16 booked' },
        { id: 'bk-g2', kind: 'class', customerName: 'Yoga Flow', serviceName: 'Studio B', staffName: 'Anisha Rai', date: today, time: '07:00', status: 'completed', amount: 0, notes: '8 / 12 booked' },
        { id: 'bk-g3', kind: 'class', customerName: 'Strength Basics', serviceName: 'Weight Floor', staffName: 'Sandesh Thapa', date: today, time: '17:30', status: 'upcoming', amount: 0, notes: '10 / 14 booked' },
        { id: 'bk-g4', kind: 'class', customerName: 'Zumba Evening', serviceName: 'Studio A', staffName: 'Rojina Shrestha', date: today, time: '18:30', status: 'upcoming', amount: 0, notes: '15 / 20 booked' },
      ]
      const expenses: ExpenseSeed[] = [
        { category: 'Rent', description: 'Gym hall rent — New Baneshwor', amount: 95000, daysAgo: 5 },
        { category: 'Utilities', description: 'Electricity & AC load', amount: 18500, daysAgo: 3 },
        { category: 'Supplies', description: 'Supplement restock', amount: 28000, daysAgo: 2 },
        { category: 'Salaries', description: 'Trainer salary advance', amount: 25000, daysAgo: 8 },
        { category: 'Maintenance', description: 'Treadmill servicing', amount: 7500, daysAgo: 10 },
        { category: 'Marketing', description: 'New year membership campaign', amount: 5500, daysAgo: 12 },
        { category: 'Utilities', description: 'Water & internet', amount: 2600, daysAgo: 6 },
      ]
      return { items, inventory: [], customers, suppliers, staff: team, expenses, tables: [], rooms: [], bookings }
    }

    case 'hotel': {
      const items: Item[] = [
        { id: 'itm-h1', name: 'Breakfast Buffet', category: 'Food', kind: 'service', price: 900, cost: 320, active: true },
        { id: 'itm-h2', name: 'Room Service', category: 'Food', kind: 'service', price: 200, cost: 60, active: true },
        { id: 'itm-h3', name: 'Laundry Service', category: 'Services', kind: 'service', price: 500, cost: 180, active: true },
        { id: 'itm-h4', name: 'Airport Pickup', category: 'Services', kind: 'service', price: 2500, cost: 1400, active: true },
        { id: 'itm-h5', name: 'Extra Bed', category: 'Services', kind: 'service', price: 1500, cost: 300, active: true },
        { id: 'itm-h6', name: 'Spa Session', category: 'Services', kind: 'service', price: 3500, cost: 900, active: true },
        { id: 'itm-h7', name: 'Mineral Water 1L', category: 'Minibar', kind: 'product', price: 100, cost: 55, sku: 'MIN-001', unit: 'bottle', trackStock: true, stock: 48, reorderLevel: 12, active: true },
        { id: 'itm-h8', name: 'Local Beer', category: 'Minibar', kind: 'product', price: 350, cost: 240, sku: 'MIN-002', unit: 'bottle', trackStock: true, stock: 36, reorderLevel: 12, active: true },
        { id: 'itm-h9', name: 'Packet Snacks', category: 'Minibar', kind: 'product', price: 150, cost: 95, sku: 'MIN-003', unit: 'pack', trackStock: true, stock: 20, reorderLevel: 8, active: true },
      ]
      const inventory: InventoryItem[] = [
        { id: 'inv-bedsheet', name: 'Bed Sheets', sku: 'HK-001', category: 'Linen', unit: 'set', stock: 14, reorderLevel: 6, cost: 1800, supplierId: 'sup-1' },
        { id: 'inv-toiletries', name: 'Toiletries Kit', sku: 'HK-002', category: 'Amenities', unit: 'kit', stock: 22, reorderLevel: 10, cost: 180, supplierId: 'sup-1' },
        { id: 'inv-coffee', name: 'Coffee Sachets', sku: 'HK-003', category: 'Amenities', unit: 'box', stock: 4, reorderLevel: 6, cost: 520, supplierId: 'sup-2' },
        { id: 'inv-cleaner', name: 'Cleaning Supplies', sku: 'HK-004', category: 'Housekeeping', unit: 'ltr', stock: 9, reorderLevel: 4, cost: 350, supplierId: 'sup-2' },
      ]
      const customers = [
        cust(1, 'Ramesh Poudel', { tags: ['Repeat guest'], creditLimit: 10000 }),
        cust(2, 'Sarah Mitchell', { tags: ['International'] }),
        cust(3, 'Deepak Bhandari', { tags: ['Corporate'], creditLimit: 20000 }),
        cust(4, 'Laxmi Shrestha', { tags: ['Family'] }),
        cust(5, 'Jean-Luc Moreau', { tags: ['International'] }),
        cust(6, 'Prakash Adhikari', { tags: ['Corporate'], creditLimit: 15000 }),
      ]
      const suppliers = [
        supplier(1, 'Pokhara Hospitality Supplies', 'Linen & amenities', { balance: 6800 }),
        supplier(2, 'Lakeside Grocery & Cleaning', 'Housekeeping', { balance: 2400 }),
      ]
      const team = [
        staff(1, 'Bishal Gurung', 'General Manager', 75000, 'Full day'),
        staff(2, 'Sarita Poudel', 'Front Desk', 30000, 'Morning'),
        staff(3, 'Ram Bahadur Thapa', 'Housekeeping Lead', 24000, 'Morning'),
        staff(4, 'Suman Lama', 'Chef', 38000, 'Full day'),
        staff(5, 'Mina Gurung', 'Front Desk', 28000, 'Evening', 'br-2'),
        staff(6, 'Hari Bahadur', 'Owner', 80000, 'Full day'),
      ]
      const rooms: Room[] = [
        { id: 'rm-101', number: '101', name: 'Standard Twin', type: 'Standard', rate: 3000, floor: 1, beds: 2, status: 'occupied' },
        { id: 'rm-102', number: '102', name: 'Standard Double', type: 'Standard', rate: 3000, floor: 1, beds: 1, status: 'available' },
        { id: 'rm-103', number: '103', name: 'Deluxe Garden', type: 'Deluxe', rate: 4500, floor: 1, beds: 1, status: 'cleaning' },
        { id: 'rm-201', number: '201', name: 'Deluxe Lake View', type: 'Deluxe', rate: 4500, floor: 2, beds: 1, status: 'occupied' },
        { id: 'rm-202', number: '202', name: 'Super Deluxe', type: 'Super Deluxe', rate: 6500, floor: 2, beds: 2, status: 'reserved' },
        { id: 'rm-203', number: '203', name: 'Family Suite', type: 'Suite', rate: 9500, floor: 2, beds: 3, status: 'available' },
        { id: 'rm-301', number: '301', name: 'Rara Suite', type: 'Suite', rate: 12000, floor: 3, beds: 2, status: 'occupied' },
        { id: 'rm-302', number: '302', name: 'Penthouse Suite', type: 'Suite', rate: 18000, floor: 3, beds: 2, status: 'available' },
      ]
      const today = toISODate(base)
      const bookings: Booking[] = [
        { id: 'bk-h1', kind: 'stay', customerId: 'cus-1', customerName: 'Ramesh Poudel', serviceName: 'Room 101', roomId: 'rm-101', roomName: '101', date: today, time: '14:00', nights: 3, status: 'checked-in', amount: 9000, notes: 'Arrived from Butwal' },
        { id: 'bk-h2', kind: 'stay', customerId: 'cus-2', customerName: 'Sarah Mitchell', serviceName: 'Room 201', roomId: 'rm-201', roomName: '201', date: today, time: '12:00', nights: 2, status: 'checked-in', amount: 9000, notes: 'Late breakfast' },
        { id: 'bk-h3', kind: 'stay', customerId: 'cus-3', customerName: 'Deepak Bhandari', serviceName: 'Room 202', roomId: 'rm-202', roomName: '202', date: today, time: '15:00', nights: 2, status: 'upcoming', amount: 13000, notes: 'Corporate booking' },
        { id: 'bk-h4', kind: 'stay', customerId: 'cus-4', customerName: 'Laxmi Shrestha', serviceName: 'Room 203', roomId: 'rm-203', roomName: '203', date: today, time: '17:00', nights: 1, status: 'upcoming', amount: 9500, notes: 'Extra bed requested' },
        { id: 'bk-h5', kind: 'stay', customerId: 'cus-5', customerName: 'Jean-Luc Moreau', serviceName: 'Room 301', roomId: 'rm-301', roomName: '301', date: today, time: '13:00', nights: 4, status: 'checked-in', amount: 48000, notes: 'Anniversary cake' },
        { id: 'bk-h6', kind: 'stay', customerId: 'cus-6', customerName: 'Prakash Adhikari', serviceName: 'Room 103', roomId: 'rm-103', roomName: '103', date: today, time: '11:00', nights: 1, status: 'completed', amount: 4500, notes: 'Checked out this morning' },
      ]
      const expenses: ExpenseSeed[] = [
        { category: 'Rent', description: 'Hotel lease — Lakeside', amount: 150000, daysAgo: 5 },
        { category: 'Utilities', description: 'Electricity & generator fuel', amount: 36500, daysAgo: 3 },
        { category: 'Supplies', description: 'Linen and amenities restock', amount: 32000, daysAgo: 2 },
        { category: 'Salaries', description: 'Staff salary advance', amount: 45000, daysAgo: 8 },
        { category: 'Maintenance', description: 'Room AC servicing', amount: 8500, daysAgo: 9 },
        { category: 'Marketing', description: 'Booking.com & social ads', amount: 12000, daysAgo: 11 },
        { category: 'Utilities', description: 'Internet & cable TV', amount: 6200, daysAgo: 6 },
        { category: 'Maintenance', description: 'Laundry machine repair', amount: 5400, daysAgo: 14 },
      ]
      return { items, inventory, customers, suppliers, staff: team, expenses, tables: [], rooms, bookings }
    }
  }
}

export function buildSeed(
  verticalId: VerticalId,
  opts: { orgName?: string; branchName?: string; now?: Date; seed?: number } = {},
): WorkspaceState {
  const now = opts.now ?? new Date()
  const vIndex = Object.keys(VERTICALS).indexOf(verticalId)
  const rng = mulberry32(opts.seed ?? 202600 + vIndex * 97)
  const config = VERTICALS[verticalId]
  const { org, branches } = makeOrganization(verticalId, opts.orgName, opts.branchName)
  const bundle = buildBundle(verticalId, now, rng)
  const settings = defaultSettings()

  // Keep demo overheads in proportion to each template's seeded sales volume.
  const expenseScale: Record<VerticalId, number> = {
    restaurant: 0.46,
    retail: 0.2,
    pharmacy: 0.27,
    salon: 0.6,
    gym: 0.52,
    hotel: 0.42,
  }
  const expenses: Expense[] = bundle.expenses.map((e, i) => ({
    id: `exp-${i + 1}`,
    date: addDays(now, -e.daysAgo).toISOString(),
    branchId: 'br-main',
    category: e.category,
    description: e.description,
    amount: Math.round((e.amount * expenseScale[verticalId]) / 100) * 100,
    paymentMethod: i % 3 === 0 ? 'bank' : i % 3 === 1 ? 'fonepay' : 'cash',
  }))

  const attendance: Attendance[] = bundle.staff.map((s, i) => {
    const date = toISODate(now)
    const absent = i === bundle.staff.length - 1 && verticalId === 'retail'
    return {
      id: `att-${s.id}`,
      staffId: s.id,
      date,
      clockIn: absent ? null : i % 4 === 0 ? '08:55' : i % 4 === 1 ? '09:03' : i % 4 === 2 ? '09:12' : '10:40',
      clockOut: null,
    }
  })

  const invoices: Invoice[] = []
  const payments: CreditPayment[] = []
  const movements: StockMovement[] = []
  const customers = bundle.customers.map((c) => ({ ...c }))
  let seq = 0

  const pick = <T,>(arr: T[]) => arr[Math.floor(rng() * arr.length)]
  const items = bundle.items.filter((i) => i.active)
  const pickItem = () => {
    const weighted = items.map((it) => ({ it, w: 1 / Math.pow(1 + it.price / 500, 1.3) }))
    const total = weighted.reduce((s, x) => s + x.w, 0)
    let ticket = rng() * total
    for (const x of weighted) {
      ticket -= x.w
      if (ticket <= 0) return x.it
    }
    return items[items.length - 1]
  }

  const creditMethods: PaymentMethod[] = ['cash', 'cash', 'cash', 'fonepay', 'fonepay', 'fonepay', 'esewa', 'esewa', 'khalti', 'card', 'credit']

  for (let daysAgo = 30; daysAgo >= 0; daysAgo--) {
    const count = daysAgo === 0 ? 8 : 8 + Math.floor(rng() * 5)
    for (let k = 0; k < count; k++) {
      const dateObj = addDays(now, -daysAgo)
      let hour: number
      if (daysAgo === 0) {
        hour = [9, 10, 11, 12, 13, 14, 16, 18][k % 8]
      } else {
        hour = 9 + Math.floor(rng() * 12)
      }
      dateObj.setHours(hour, Math.floor(rng() * 55), 0, 0)
      if (verticalId === 'restaurant' && daysAgo === 0 && k < 3) {
        dateObj.setTime(now.getTime() - (16 - k * 6) * 60000)
      }
      const iso = dateObj.toISOString()

      const lineCount = 2 + Math.floor(rng() * 2)
      const chosen: Item[] = []
      while (chosen.length < Math.min(lineCount, items.length)) {
        const candidate = pickItem()
        if (!chosen.includes(candidate)) chosen.push(candidate)
      }
      const lines = chosen.map((it) => ({
        itemId: it.id,
        name: it.name,
        qty: rng() < 0.68 ? 1 : 2,
        price: it.price,
        cost: it.cost,
        station: it.station,
      }))

      const discountPct = rng() < 0.18 ? (rng() < 0.6 ? 5 : 10) : 0
      const totals = calcTotals(lines, settings.vatRate, discountPct, 'percent')

      let method = pick(creditMethods)
      let customer = rng() < 0.62 ? pick(customers) : undefined

      if (method === 'credit') {
        const eligible = customers.filter((c) => c.creditBalance + totals.total <= c.creditLimit * 0.75)
        if (eligible.length === 0) {
          method = 'cash'
        } else {
          customer = pick(eligible)
        }
      }

      const branchId = rng() < 0.82 ? 'br-main' : 'br-2'
      const orderType = pick(config.posOrderTypes)
      const isToday = daysAgo === 0
      const todayIdx = isToday ? k : -1
      const dineInTable = verticalId === 'restaurant' && orderType === 'Dine-in' ? pick(bundle.tables) : undefined

      seq += 1
      const invoice: Invoice = {
        id: `inv-${seq}`,
        number: `${settings.invoicePrefix}-${bsYear(dateObj)}-${String(seq).padStart(4, '0')}`,
        branchId,
        date: iso,
        customerId: customer?.id,
        customerName: customer?.name,
        lines,
        subtotal: totals.subtotal,
        discount: totals.discount,
        vat: totals.vat,
        total: totals.total,
        paymentMethod: method,
        status: method === 'credit' ? 'credit' : 'paid',
        cbmsSynced: !isToday || todayIdx < count - 2,
        orderType,
      }
      if (verticalId === 'restaurant') {
        invoice.tableId = dineInTable?.id
        invoice.kdsStatus = isToday && todayIdx < 3 ? (['new', 'preparing', 'ready'] as const)[todayIdx] : 'served'
      }
      invoices.push(invoice)

      if (customer) {
        customer.points += Math.floor(totals.total / 100)
        if (method === 'credit') customer.creditBalance = round2(customer.creditBalance + totals.total)
      }
    }
  }

  const purchases: Purchase[] = []
  for (let i = 0; i < 3; i++) {
    const supplier = bundle.suppliers[i % bundle.suppliers.length]
    const refs =
      bundle.inventory.length > 0
        ? bundle.inventory.slice(i * 2, i * 2 + 2).map((x) => ({ refId: x.id, name: x.name, qty: 4 + i * 2, cost: x.cost }))
        : bundle.items
            .filter((x) => x.trackStock)
            .slice(i * 2, i * 2 + 2)
            .map((x) => ({ refId: x.id, name: x.name, qty: 6 + i * 2, cost: x.cost }))
    if (refs.length === 0) continue
    const subtotal = round2(refs.reduce((sum, l) => sum + l.qty * l.cost, 0))
    const vat = round2(subtotal * settings.vatRate)
    const pDate = addDays(now, -(3 + i * 5))
    const purchase: Purchase = {
      id: `pur-${i + 1}`,
      number: `PO-${bsYear(pDate)}-${String(i + 1).padStart(4, '0')}`,
      branchId: 'br-main',
      date: pDate.toISOString(),
      supplierId: supplier.id,
      supplierName: supplier.name,
      lines: refs,
      subtotal,
      vat,
      total: round2(subtotal + vat),
      paymentStatus: i === 0 ? 'credit' : 'paid',
    }
    purchases.push(purchase)
    refs.forEach((r, j) => {
      const isInv = bundle.inventory.some((x) => x.id === r.refId)
      movements.push({
        id: `mov-pur-${i}-${j}`,
        date: pDate.toISOString(),
        refId: r.refId,
        name: r.name,
        kind: isInv ? 'inventory' : 'item',
        type: 'purchase',
        qty: r.qty,
        note: purchase.number,
      })
    })
  }

  // A couple of historical credit repayments so khata ledgers look lived-in
  customers.slice(0, 3).forEach((c, i) => {
    if (c.creditBalance > 1500) {
      const amount = 500 + i * 250
      c.creditBalance = Math.max(0, round2(c.creditBalance - amount))
      payments.push({
        id: `pay-${i + 1}`,
        customerId: c.id,
        amount,
        date: addDays(now, -(i + 2)).toISOString(),
        method: i % 2 === 0 ? 'cash' : 'fonepay',
      })
    }
  })

  return {
    version: 1,
    verticalId,
    offline: false,
    org,
    branches,
    currentBranchId: 'all',
    items: bundle.items,
    inventory: bundle.inventory,
    customers,
    suppliers: bundle.suppliers,
    supplierPayments: [],
    staff: bundle.staff,
    attendance,
    leaveRequests: [],
    payslips: [],
    invoices,
    creditNotes: [],
    purchases,
    expenses,
    payments,
    movements,
    heldOrders: [],
    tables: bundle.tables,
    bookings: bundle.bookings,
    rooms: bundle.rooms,
    settings,
    audit: [
      { id: 'aud-1', at: addDays(now, -1).toISOString(), user: bundle.staff[0]?.name ?? 'Owner', action: 'Closed day book', entity: 'Shift' },
      { id: 'aud-2', at: addDays(now, -2).toISOString(), user: bundle.staff[1]?.name ?? 'Manager', action: 'Synced 18 invoices to CBMS', entity: 'VAT' },
      { id: 'aud-3', at: addDays(now, -3).toISOString(), user: bundle.staff[0]?.name ?? 'Owner', action: 'Updated menu prices', entity: 'Catalogue' },
    ],
    invoiceSeq: seq,
    purchaseSeq: purchases.length,
  }
}
