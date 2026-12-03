import type { Account, Client, Invoice, InvoiceState, Line } from '../data/types'
import { planOf } from '../data/plans'
import { addMonths, dayOf, daysBetween, monthOf } from '../format'

/** What an invoice comes to. */
export const totalOf = (invoice: { lines: Line[] }): number =>
  Math.round(invoice.lines.reduce((sum, line) => sum + line.quantity * line.rate, 0) * 100) / 100

/** A sent invoice past its due day is overdue. */
export function stateOf(invoice: Invoice, today: string): InvoiceState {
  if (invoice.status === 'sent' && daysBetween(invoice.due, today) > 0) return 'overdue'
  return invoice.status
}

export const clientOf = (account: Account, id: string): Client | undefined =>
  account.clients.find((client) => client.id === id)

/** The next number in the year's run: `2026-015` after `2026-014`. */
export function nextNumber(invoices: readonly Invoice[], today: string): string {
  const year = today.slice(0, 4)
  const taken = invoices
    .filter((invoice) => invoice.number.startsWith(`${year}-`))
    .map((invoice) => Number(invoice.number.slice(5)))
    .filter((value) => Number.isFinite(value))
  const next = taken.length === 0 ? 1 : Math.max(...taken) + 1
  return `${year}-${String(next).padStart(3, '0')}`
}

export interface Summary {
  /** Sent and not paid, overdue included. */
  outstanding: number
  outstandingCount: number
  overdue: number
  overdueCount: number
  /** Paid in the month of `today`. */
  paidThisMonth: number
  paidLastMonth: number
  /** Mean days from sent to paid over the last 90 days, or null with none paid. */
  daysToPay: number | null
  /** Issued in the month of `today`, drafts included. */
  issuedThisMonth: number
}

export function summarise(invoices: readonly Invoice[], now: string): Summary {
  const today = dayOf(now)
  const month = monthOf(today)
  const last = addMonths(month, -1)
  let outstanding = 0
  let outstandingCount = 0
  let overdue = 0
  let overdueCount = 0
  let paidThisMonth = 0
  let paidLastMonth = 0
  let issuedThisMonth = 0
  const waits: number[] = []
  for (const invoice of invoices) {
    const total = totalOf(invoice)
    if (monthOf(invoice.issued) === month) issuedThisMonth += 1
    if (invoice.status === 'sent') {
      outstanding += total
      outstandingCount += 1
      if (stateOf(invoice, today) === 'overdue') {
        overdue += total
        overdueCount += 1
      }
    }
    if (invoice.status === 'paid' && invoice.paidAt !== null) {
      if (monthOf(invoice.paidAt) === month) paidThisMonth += total
      if (monthOf(invoice.paidAt) === last) paidLastMonth += total
      if (invoice.sentAt !== null && daysBetween(invoice.paidAt, today) <= 90) {
        waits.push(Math.max(0, daysBetween(invoice.sentAt, invoice.paidAt)))
      }
    }
  }
  return {
    outstanding,
    outstandingCount,
    overdue,
    overdueCount,
    paidThisMonth,
    paidLastMonth,
    issuedThisMonth,
    daysToPay:
      waits.length === 0
        ? null
        : Math.round(waits.reduce((sum, wait) => sum + wait, 0) / waits.length),
  }
}

export interface MonthIncome {
  /** `YYYY-MM`. */
  month: string
  paid: number
  /** Sent in the month and still unpaid. */
  waiting: number
}

/** Income for each of the last `count` months, the oldest first. */
export function incomeByMonth(
  invoices: readonly Invoice[],
  now: string,
  count: number,
): MonthIncome[] {
  const end = monthOf(now)
  const months = Array.from({ length: count }, (_, index) => addMonths(end, index - count + 1))
  return months.map((month) => {
    let paid = 0
    let waiting = 0
    for (const invoice of invoices) {
      if (invoice.status === 'paid' && invoice.paidAt !== null && monthOf(invoice.paidAt) === month)
        paid += totalOf(invoice)
      if (invoice.status === 'sent' && monthOf(invoice.issued) === month)
        waiting += totalOf(invoice)
    }
    return { month, paid: Math.round(paid), waiting: Math.round(waiting) }
  })
}

/** How many more invoices the plan allows this month, or null when it has no limit. */
export function allowance(account: Account, now: string): { used: number; limit: number } | null {
  const limit = planOf(account.plan).invoiceLimit
  if (limit === null) return null
  return { used: summarise(account.invoices, now).issuedThisMonth, limit }
}

export interface ClientTotals {
  client: Client
  invoiced: number
  outstanding: number
  count: number
  lastIssued: string | null
}

export function clientTotals(account: Account): ClientTotals[] {
  return account.clients.map((client) => {
    const theirs = account.invoices.filter((invoice) => invoice.clientId === client.id)
    return {
      client,
      count: theirs.length,
      invoiced: theirs
        .filter((invoice) => invoice.status !== 'draft')
        .reduce((sum, invoice) => sum + totalOf(invoice), 0),
      outstanding: theirs
        .filter((invoice) => invoice.status === 'sent')
        .reduce((sum, invoice) => sum + totalOf(invoice), 0),
      lastIssued:
        theirs
          .map((invoice) => invoice.issued)
          .sort()
          .at(-1) ?? null,
    }
  })
}
