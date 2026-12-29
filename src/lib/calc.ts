export interface CartLine {
  itemId: string
  name: string
  qty: number
  price: number
  cost: number
  station?: string
}

export interface Totals {
  subtotal: number
  discount: number
  taxable: number
  vat: number
  total: number
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

export function calcTotals(
  lines: Pick<CartLine, 'qty' | 'price'>[],
  vatRate: number,
  discountValue = 0,
  discountType: 'percent' | 'amount' = 'percent',
): Totals {
  const subtotal = round2(lines.reduce((sum, l) => sum + l.qty * l.price, 0))
  const rawDiscount = discountType === 'percent' ? (subtotal * Math.max(0, discountValue)) / 100 : discountValue
  const discount = round2(Math.min(Math.max(0, rawDiscount), subtotal))
  const taxable = round2(subtotal - discount)
  const vat = round2(taxable * vatRate)
  const total = round2(taxable + vat)
  return { subtotal, discount, taxable, vat, total }
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max)
}
