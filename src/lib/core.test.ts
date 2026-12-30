import { describe, expect, it } from 'vitest'
import { calcTotals } from './calc'
import { formatBS, getBS, npr } from './format'
import {
  adjustStock,
  makeSale,
  receivePurchase,
  recordCreditPayment,
  syncCbms,
  syncOffline,
} from './operations'
import { buildSeed, defaultSettings } from './seed'
import { annualIncomeTax, calcPayroll } from './payroll'
import { lowStockRows, membershipCounts, pnlSummary, stockRows, vatSummary } from './selectors'
import { VERTICAL_LIST } from './verticals'
import type { VerticalId } from './types'

describe('money & VAT math', () => {
  it('computes exclusive 13% VAT with percent discount', () => {
    const t = calcTotals([{ qty: 2, price: 220 }, { qty: 1, price: 60 }], 0.13, 10, 'percent')
    expect(t.subtotal).toBe(500)
    expect(t.discount).toBe(50)
    expect(t.taxable).toBe(450)
    expect(t.vat).toBe(58.5)
    expect(t.total).toBe(508.5)
  })

  it('handles fixed discounts and clamps oversize discounts', () => {
    const t = calcTotals([{ qty: 1, price: 100 }], 0.13, 250, 'amount')
    expect(t.discount).toBe(100)
    expect(t.taxable).toBe(0)
    expect(t.total).toBe(0)
  })

  it('formats NPR with Nepali grouping', () => {
    expect(npr(1234567)).toBe('NPR 12,34,567')
    expect(npr(0)).toBe('NPR 0')
  })
})

describe('Bikram Sambat dates', () => {
  it('converts a known AD date to BS', () => {
    const bs = getBS(new Date(2026, 11, 29, 12))
    expect(bs.year).toBe(2083)
    expect(bs.monthIndex).toBe(8)
    expect(bs.day).toBe(14)
    expect(bs.monthName).toBe('Poush')
    expect(formatBS(new Date(2026, 11, 29, 12))).toBe('Poush 14, 2083')
  })

  it('renders Nepali month names and digits', () => {
    const bs = getBS(new Date(2026, 11, 29, 12), 'ne')
    expect(bs.monthName).toBe('पुष')
    expect(bs.day).toBe(14)
    expect(bs.dayText).toBe('१४')
  })
})

describe('vertical seed templates', () => {
  const ids: VerticalId[] = VERTICAL_LIST.map((v) => v.id)

  it.each(ids)('seeds a complete %s workspace', (verticalId) => {
    const now = new Date(2026, 11, 29, 10, 0)
    const s = buildSeed(verticalId, { now })
    expect(s.verticalId).toBe(verticalId)
    expect(s.items.length).toBeGreaterThanOrEqual(9)
    expect(s.customers.length).toBeGreaterThanOrEqual(5)
    expect(s.staff.length).toBeGreaterThanOrEqual(4)
    expect(s.invoices.length).toBeGreaterThan(100)
    expect(s.branches).toHaveLength(2)
    expect(new Set(s.invoices.map((i) => i.number)).size).toBe(s.invoices.length)
    for (const inv of s.invoices) {
      expect(inv.total).toBeCloseTo(inv.subtotal - inv.discount + inv.vat, 2)
      expect(inv.cbmsSynced !== undefined).toBe(true)
    }
    const todayKey = '2026-12-29'
    expect(s.invoices.some((i) => new Date(i.date).toDateString() === new Date(now).toDateString())).toBe(true)
    expect(s.invoices.some((i) => new Date(i.date).getDate() === 29)).toBe(true)
    expect(s.attendance.every((a) => a.date === todayKey)).toBe(true)
    for (const c of s.customers) expect(c.creditBalance).toBeGreaterThanOrEqual(0)
    expect(stockRows(s).length).toBeGreaterThan(0)
  })

  it('gives each vertical its own domain objects', () => {
    const now = new Date(2026, 11, 29, 10, 0)
    const restaurant = buildSeed('restaurant', { now })
    expect(restaurant.tables.length).toBeGreaterThan(0)
    expect(restaurant.items.some((i) => i.recipe && i.recipe.length > 0)).toBe(true)
    expect(restaurant.inventory.length).toBeGreaterThan(0)

    const pharmacy = buildSeed('pharmacy', { now })
    expect(pharmacy.items.some((i) => i.prescriptionRequired)).toBe(true)
    expect(pharmacy.items.some((i) => Boolean(i.expiryDate))).toBe(true)

    const salon = buildSeed('salon', { now })
    expect(salon.bookings.some((b) => b.kind === 'appointment')).toBe(true)

    const gym = buildSeed('gym', { now })
    const members = membershipCounts(gym.customers)
    expect(members.total).toBeGreaterThan(0)
    expect(members.expiring).toBeGreaterThan(0)
    expect(gym.bookings.some((b) => b.kind === 'class')).toBe(true)

    const hotel = buildSeed('hotel', { now })
    expect(hotel.rooms.length).toBeGreaterThan(0)
    expect(hotel.bookings.some((b) => b.kind === 'stay')).toBe(true)
  })
})

describe('sales, stock and credit operations', () => {
  const now = new Date(2026, 11, 29, 12, 0)

  it('creates a VAT invoice and deducts tracked stock', () => {
    const s = buildSeed('retail', { now })
    const item = s.items.find((i) => i.trackStock)!
    const before = item.stock!
    const result = makeSale(s, {
      lines: [{ itemId: item.id, name: item.name, qty: 2, price: item.price, cost: item.cost }],
      discount: 10,
      discountType: 'percent',
      paymentMethod: 'cash',
      branchId: 'br-main',
      offline: false,
      now,
    })
    const inv = result.invoice
    expect(inv.number).toMatch(/^INV-2083-\d{4}$/)
    expect(inv.vat).toBeCloseTo((item.price * 2 * 0.9) * 0.13, 2)
    expect(inv.cbmsSynced).toBe(false)
    expect(result.state.items.find((i) => i.id === item.id)!.stock).toBeCloseTo(before - 2, 3)
    expect(result.state.invoiceSeq).toBe(s.invoiceSeq + 1)
    expect(result.state.movements[result.state.movements.length - 1].qty).toBe(-2)
  })

  it('deducts recipe ingredients for restaurant dishes', () => {
    const s = buildSeed('restaurant', { now })
    const dish = s.items.find((i) => i.recipe && i.recipe.length > 0)!
    const ing = s.inventory.find((i) => i.id === dish.recipe![0].inventoryId)!
    const before = ing.stock
    const qty = dish.recipe![0].qty
    const result = makeSale(s, {
      lines: [{ itemId: dish.id, name: dish.name, qty: 2, price: dish.price, cost: dish.cost }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'fonepay',
      branchId: 'br-main',
      offline: false,
      now,
    })
    expect(result.state.inventory.find((i) => i.id === ing.id)!.stock).toBeCloseTo(before - qty * 2, 3)
    expect(result.invoice.kdsStatus).toBe('new')
  })

  it('enforces credit limits and tracks udhaaro', () => {
    const s = buildSeed('retail', { now })
    const customer = s.customers.find((c) => c.creditLimit >= 4000)!
    const item = s.items[0]
    const ok = makeSale(s, {
      lines: [{ itemId: item.id, name: item.name, qty: 1, price: item.price, cost: item.cost }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'credit',
      customerId: customer.id,
      branchId: 'br-main',
      offline: false,
      now,
    })
    expect(ok.invoice.status).toBe('credit')
    expect(ok.state.customers.find((c) => c.id === customer.id)!.creditBalance).toBeGreaterThan(customer.creditBalance)

    expect(() =>
      makeSale(s, {
        lines: [{ itemId: item.id, name: item.name, qty: 99, price: item.price, cost: item.cost }],
        discount: 0,
        discountType: 'percent',
        paymentMethod: 'credit',
        customerId: customer.id,
        branchId: 'br-main',
        offline: false,
        now,
      }),
    ).toThrow(/Credit limit/)
  })

  it('queues offline sales and syncs them later', () => {
    const s = buildSeed('salon', { now })
    const service = s.items.find((i) => i.kind === 'service')!
    const result = makeSale(s, {
      lines: [{ itemId: service.id, name: service.name, qty: 1, price: service.price, cost: service.cost }],
      discount: 0,
      discountType: 'percent',
      paymentMethod: 'cash',
      branchId: 'br-main',
      offline: true,
      now,
    })
    expect(result.invoice.pendingSync).toBe(true)
    const synced = syncOffline(result.state)
    expect(synced.invoices.every((i) => !i.pendingSync)).toBe(true)
  })

  it('rejects empty bills and disabled payment methods', () => {
    const s = buildSeed('retail', { now })
    expect(() =>
      makeSale(s, { lines: [], discount: 0, discountType: 'percent', paymentMethod: 'cash', branchId: 'br-main', offline: false }),
    ).toThrow(/at least one/i)
    const noCash = { ...s, settings: { ...s.settings, paymentMethods: { ...s.settings.paymentMethods, cash: false } } }
    const item = s.items[0]
    expect(() =>
      makeSale(noCash, {
        lines: [{ itemId: item.id, name: item.name, qty: 1, price: item.price, cost: item.cost }],
        discount: 0,
        discountType: 'percent',
        paymentMethod: 'cash',
        branchId: 'br-main',
        offline: false,
      }),
    ).toThrow(/turned off/i)
  })

  it('adjusts stock, receives purchases and records credit payments', () => {
    const s = buildSeed('pharmacy', { now })
    const row = stockRows(s)[0]
    const adjusted = adjustStock(s, row.id, 5, 'adjustment', 'Count correction')
    expect(stockRows(adjusted).find((r) => r.id === row.id)!.stock).toBeCloseTo(row.stock + 5, 3)
    expect(() => adjustStock(s, row.id, -99999, 'waste')).toThrow(/Waste/)
    expect(lowStockRows(stockRows(s)).length).toBeGreaterThan(0)

    const supplier = s.suppliers[0]
    const beforeStock = stockRows(s).find((r) => r.kind === 'item')!
    const purchased = receivePurchase(s, {
      supplierId: supplier.id,
      lines: [{ refId: beforeStock.id, name: beforeStock.name, qty: 3, cost: beforeStock.cost + 10 }],
      paymentStatus: 'credit',
      branchId: 'br-main',
      now,
    })
    expect(purchased.purchase.total).toBeCloseTo(purchased.purchase.subtotal * 1.13, 2)
    expect(purchased.state.suppliers.find((x) => x.id === supplier.id)!.balance).toBeCloseTo(supplier.balance + purchased.purchase.total, 2)

    const debtor = { ...s, customers: s.customers.map((c, i) => (i === 0 ? { ...c, creditBalance: 500 } : c)) }
    const paid = recordCreditPayment(debtor, { customerId: debtor.customers[0].id, amount: 200, method: 'cash' })
    expect(paid.customers[0].creditBalance).toBe(300)
    expect(paid.payments[0].amount).toBe(200)
    expect(() => recordCreditPayment(debtor, { customerId: debtor.customers[0].id, amount: 9999, method: 'cash' })).toThrow(/exceed/)
  })

  it('marks all invoices synced to CBMS', () => {
    const s = buildSeed('restaurant', { now })
    const pending = s.invoices.filter((i) => !i.cbmsSynced).length
    expect(pending).toBeGreaterThan(0)
    expect(syncCbms(s).invoices.every((i) => i.cbmsSynced)).toBe(true)
  })
})


describe('Nepal payroll estimate', () => {
  it('deducts SSF 11% and applies FY 2082/83 slabs with the SSF first-band waiver', () => {
    const pay = calcPayroll(50000, 26, 26, true)
    expect(pay.gross).toBe(50000)
    expect(pay.ssfEmployee).toBe(5500)
    expect(pay.ssfEmployer).toBe(10000)
    expect(pay.taxableAnnual).toBe(534000)
    expect(pay.annualTax).toBe(3400)
    expect(pay.monthlyTax).toBeCloseTo(283.33, 2)
    expect(pay.net).toBeCloseTo(44216.67, 2)
    expect(pay.employerCost).toBe(60000)
  })

  it('prorates by present days and handles higher slabs', () => {
    const half = calcPayroll(50000, 13, 26, true)
    expect(half.gross).toBe(25000)
    expect(half.ssfEmployee).toBe(2750)
    expect(half.monthlyTax).toBe(0)
    expect(half.net).toBe(22250)
    // 1,50,000/month -> annual taxable 16,02,000: 0 + 20k + 60k + 6.02L*30% = 2,60,600
    const senior = calcPayroll(150000, 26, 26, true)
    expect(senior.taxableAnnual).toBe(1602000)
    expect(senior.annualTax).toBe(260600)
    // Without SSF the first 5L is taxed at 1%
    expect(annualIncomeTax(600000, false)).toBe(15000)
    expect(annualIncomeTax(600000, true)).toBe(10000)
  })
})


describe('returns in reports', () => {
  it('subtracts credit notes from net sales, output VAT and P&L', () => {
    const state = buildSeed('retail')
    const before = pnlSummary(state, '30d', 'all')
    const beforeVat = vatSummary(state, '30d', 'all')
    const now = new Date().toISOString()
    const withReturn = {
      ...state,
      creditNotes: [
        {
          id: 'cn-1',
          number: 'CN-2083-0001',
          invoiceId: state.invoices[0].id,
          invoiceNumber: state.invoices[0].number,
          date: now,
          branchId: state.invoices[0].branchId,
          lines: [{ itemId: state.invoices[0].lines[0].itemId, name: state.invoices[0].lines[0].name, qty: 1, price: 100, cost: 40 }],
          subtotal: 100,
          vat: 13,
          total: 113,
          restock: true,
        },
      ],
    }
    const after = pnlSummary(withReturn, '30d', 'all')
    const afterVat = vatSummary(withReturn, '30d', 'all')
    expect(after.netSales).toBeCloseTo(before.netSales - 100, 2)
    expect(after.vatCollected).toBeCloseTo(before.vatCollected - 13, 2)
    expect(after.cogs).toBeCloseTo(before.cogs - 40, 2)
    expect(after.grossProfit).toBeCloseTo(before.grossProfit - 60, 2)
    expect(afterVat.outputVat).toBeCloseTo(beforeVat.outputVat - 13, 2)
    expect(afterVat.returnCount).toBe(1)
  })
})


describe('workspace defaults', () => {
  it('starts new workspaces in premium dark mode', () => {
    expect(defaultSettings().theme).toBe('dark')
    expect(buildSeed('restaurant').settings.theme).toBe('dark')
  })
})
