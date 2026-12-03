/** What Fennel holds. Every instant is an ISO string, and every day a `YYYY-MM-DD` string. */

export type PlanId = 'free' | 'solo' | 'studio'
export type Period = 'monthly' | 'yearly'
export type Currency = 'EUR' | 'GBP' | 'USD'
export type BusinessKind = 'freelancer' | 'studio' | 'agency'
export type InvoiceStatus = 'draft' | 'sent' | 'paid'
/** What a list shows: a sent invoice past its due day is overdue. */
export type InvoiceState = InvoiceStatus | 'overdue'
export type Density = 'compact' | 'standard' | 'comfortable'

export interface Line {
  description: string
  quantity: number
  /** The price of one, in the account's currency. */
  rate: number
}

export interface InvoiceEvent {
  at: string
  kind: 'created' | 'edited' | 'sent' | 'reminded' | 'paid' | 'reopened'
}

export interface Invoice {
  id: string
  /** The number on the document, such as `2026-014`. */
  number: string
  clientId: string
  issued: string
  due: string
  lines: Line[]
  note: string
  status: InvoiceStatus
  sentAt: string | null
  paidAt: string | null
  events: InvoiceEvent[]
}

export interface Client {
  id: string
  name: string
  contact: string
  email: string
  city: string
}

export interface Business {
  name: string
  kind: BusinessKind
  /** An ISO 3166 code. */
  country: string
  currency: Currency
  /** Days a client has to pay. */
  terms: number
}

export interface Receipt {
  id: string
  at: string
  plan: PlanId
  period: Period
  amount: number
}

export interface Preferences {
  /** The design system the account wears, or null for the site's own. */
  system: string | null
  density: Density | null
  reminders: boolean
  weeklySummary: boolean
}

export interface Setup {
  /** The step the person reached, counted from 0. */
  step: number
  finished: boolean
  /** The plan picked in the last step and not yet started. */
  pendingPlan: PlanId | null
}

export interface Account {
  id: string
  name: string
  email: string
  role: string
  /** A digest of the password. A provider account has none. */
  secret: string | null
  provider: 'google' | null
  verified: boolean
  createdAt: string
  business: Business
  setup: Setup
  plan: PlanId
  period: Period
  receipts: Receipt[]
  invites: string[]
  tour: 'new' | 'skipped' | 'finished'
  preferences: Preferences
  clients: Client[]
  invoices: Invoice[]
}

export interface ContactMessage {
  id: string
  at: string
  name: string
  email: string
  topic: string
  message: string
}

export interface Site {
  /** The announcements a visitor has closed, by id. */
  dismissed: string[]
  period: Period
  /** How a visitor marked a help article. */
  helpful: Record<string, 'yes' | 'no'>
  messages: ContactMessage[]
}

/** A code on its way to an address, for a new account or a new password. */
export interface Pending {
  purpose: 'verify' | 'reset'
  accountId: string
  code: string
  sentAt: string
}

export interface Stored {
  version: 1
  accounts: Account[]
  session: string | null
  site: Site
  pending: Pending | null
}
