import { round2 } from './calc'

/** Nepal FY 2082/83 individual income-tax slabs (annual taxable income, NPR). */
export const SSF_EMPLOYEE_RATE = 0.11
export const SSF_EMPLOYER_RATE = 0.2

const SLABS_SSF: [number, number][] = [
  [500_000, 0],
  [200_000, 0.1],
  [300_000, 0.2],
  [1_000_000, 0.3],
  [3_000_000, 0.36],
  [Infinity, 0.39],
]

const SLABS_NO_SSF: [number, number][] = [
  [500_000, 0.01],
  [200_000, 0.1],
  [300_000, 0.2],
  [1_000_000, 0.3],
  [3_000_000, 0.36],
  [Infinity, 0.39],
]

export function annualIncomeTax(taxableAnnual: number, ssfEnrolled = true): number {
  const income = Math.max(0, taxableAnnual)
  const slabs = ssfEnrolled ? SLABS_SSF : SLABS_NO_SSF
  let remaining = income
  let tax = 0
  for (const [width, rate] of slabs) {
    if (remaining <= 0) break
    const slice = Math.min(remaining, width)
    tax += slice * rate
    remaining -= slice
  }
  return round2(tax)
}

export interface PayrollBreakdown {
  gross: number
  ssfEmployee: number
  ssfEmployer: number
  taxableAnnual: number
  annualTax: number
  monthlyTax: number
  net: number
  employerCost: number
  presentDays: number
  workingDays: number
}

/**
 * Estimate one month's salary for a staff member.
 * SSF contribution (11% employee, 20% employer) is deducted from gross before
 * annualising for income tax. SSF members get the 1% social-security band waived.
 */
export function calcPayroll(
  monthlyBasic: number,
  presentDays: number,
  workingDays = 26,
  ssfEnrolled = true,
): PayrollBreakdown {
  const basic = Math.max(0, monthlyBasic)
  const days = Math.max(0, workingDays)
  const ratio = days > 0 ? Math.max(0, Math.min(1, presentDays / days)) : 1
  const gross = round2(basic * ratio)
  const ssfEmployee = round2(ssfEnrolled ? gross * SSF_EMPLOYEE_RATE : 0)
  const ssfEmployer = round2(ssfEnrolled ? gross * SSF_EMPLOYER_RATE : 0)
  const taxableMonthly = Math.max(0, gross - ssfEmployee)
  const taxableAnnual = round2(taxableMonthly * 12)
  const annualTax = annualIncomeTax(taxableAnnual, ssfEnrolled)
  const monthlyTax = round2(annualTax / 12)
  const net = round2(gross - ssfEmployee - monthlyTax)
  return {
    gross,
    ssfEmployee,
    ssfEmployer,
    taxableAnnual,
    annualTax,
    monthlyTax,
    net,
    employerCost: round2(gross + ssfEmployer),
    presentDays,
    workingDays: days,
  }
}
