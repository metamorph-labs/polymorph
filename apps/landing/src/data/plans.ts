import type { Period, PlanId } from './types'

/** The three plans and what each costs a month, in euros, on each billing period. */
export interface Plan {
  id: PlanId
  name: string
  /** The price of one month when billed monthly. */
  monthly: number
  /** The price of one month when billed for a year at once. */
  yearly: number
  /** Invoices a month, or null for no limit. */
  invoiceLimit: number | null
  seats: number
}

export const PLANS: readonly Plan[] = [
  { id: 'free', name: 'Starter', monthly: 0, yearly: 0, invoiceLimit: 5, seats: 1 },
  { id: 'solo', name: 'Solo', monthly: 12, yearly: 10, invoiceLimit: null, seats: 1 },
  { id: 'studio', name: 'Studio', monthly: 29, yearly: 24, invoiceLimit: null, seats: 10 },
]

export function planOf(id: PlanId): Plan {
  return PLANS.find((plan) => plan.id === id) ?? PLANS[0]!
}

/** What one month costs on a period. */
export const monthlyPrice = (plan: Plan, period: Period): number =>
  period === 'yearly' ? plan.yearly : plan.monthly

/** What is charged at once: a month, or twelve of the yearly month. */
export const chargeFor = (plan: Plan, period: Period): number =>
  period === 'yearly' ? plan.yearly * 12 : plan.monthly

/** What a year on the yearly period saves against twelve monthly charges. */
export const yearlySaving = (plan: Plan): number => (plan.monthly - plan.yearly) * 12

/** Whether moving from one plan to another is a step up. */
export const isUpgrade = (from: PlanId, to: PlanId): boolean =>
  PLANS.findIndex((plan) => plan.id === to) > PLANS.findIndex((plan) => plan.id === from)

export type Cell = boolean | string

export interface CompareRow {
  feature: string
  /** What the feature is, for the person who asks. */
  about?: string
  cells: Record<PlanId, Cell>
}

export interface CompareGroup {
  title: string
  rows: CompareRow[]
}

const all = (value: Cell): Record<PlanId, Cell> => ({ free: value, solo: value, studio: value })
const paid = (value: Cell = true): Record<PlanId, Cell> => ({
  free: false,
  solo: value,
  studio: value,
})
const studio: Record<PlanId, Cell> = { free: false, solo: false, studio: true }

/** Every feature by plan, as the pricing page's comparison draws it. */
export const COMPARISON: readonly CompareGroup[] = [
  {
    title: 'Invoicing',
    rows: [
      { feature: 'Invoices a month', cells: { free: '5', solo: 'No limit', studio: 'No limit' } },
      { feature: 'Clients', cells: { free: '3', solo: 'No limit', studio: 'No limit' } },
      { feature: 'Quotes that become invoices', cells: all(true) },
      {
        feature: 'Recurring invoices',
        about: 'A retainer or a subscription is drawn up and sent on the day you choose.',
        cells: paid(),
      },
      { feature: 'Your logo and colours', cells: paid() },
      { feature: 'Invoice in 28 currencies', cells: paid() },
      {
        feature: 'Credit notes',
        about: 'The document that corrects an invoice you have already sent.',
        cells: paid(),
      },
      { feature: 'Line items from a saved list', cells: all(true) },
    ],
  },
  {
    title: 'Getting paid',
    rows: [
      { feature: 'Pay by card or bank transfer', cells: all(true) },
      {
        feature: 'Card fee',
        about: 'What the payment partner keeps of a card payment. A bank transfer has no fee.',
        cells: { free: '1.9%', solo: '1.4%', studio: '1.2%' },
      },
      {
        feature: 'Automatic reminders',
        about: 'A polite note three days before the due day, on it, and a week after.',
        cells: paid(),
      },
      { feature: 'Late fees', cells: paid() },
      { feature: 'Part payments and deposits', cells: paid() },
      {
        feature: 'Client page',
        about: 'One address where a client sees every invoice you sent them and pays any of them.',
        cells: studio,
      },
      {
        feature: 'Payout to your bank',
        cells: { free: '5 days', solo: '2 days', studio: 'Next day' },
      },
    ],
  },
  {
    title: 'Time and expenses',
    rows: [
      { feature: 'Timer and timesheets', cells: paid() },
      { feature: 'Bill hours to an invoice', cells: paid() },
      { feature: 'Expenses with receipts', cells: paid('50 a month') },
      { feature: 'Mileage', cells: studio },
    ],
  },
  {
    title: 'Tax and reports',
    rows: [
      { feature: 'VAT and sales tax on each line', cells: all(true) },
      { feature: 'Income by month and by client', cells: all(true) },
      {
        feature: 'Quarterly tax summary',
        about: 'What you invoiced, what you were paid and the tax in each, for the return.',
        cells: paid(),
      },
      {
        feature: 'Export for your accountant',
        cells: { free: 'CSV', solo: 'CSV, PDF', studio: 'CSV, PDF, API' },
      },
      { feature: 'Accountant seat, free', cells: paid() },
    ],
  },
  {
    title: 'Team',
    rows: [
      { feature: 'Seats', cells: { free: '1', solo: '1', studio: 'Up to 10' } },
      { feature: 'Roles: owner, member, read only', cells: studio },
      { feature: 'Approval before an invoice is sent', cells: studio },
      { feature: 'Activity log', cells: { free: false, solo: '90 days', studio: 'Forever' } },
    ],
  },
  {
    title: 'Support',
    rows: [
      { feature: 'Help centre', cells: all(true) },
      {
        feature: 'Email support',
        cells: { free: 'In 2 working days', solo: 'In 1 working day', studio: 'In 4 hours' },
      },
      { feature: 'Help moving from another tool', cells: studio },
      { feature: 'Uptime promise', cells: { free: false, solo: false, studio: '99.9%' } },
    ],
  },
]
