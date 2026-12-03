import { digest } from '../logic/password'
import { addDays, addMonths, dayOf, daysBetween, monthOf } from '../format'
import { chargeFor, planOf } from './plans'
import type {
  Account,
  Client,
  Invoice,
  InvoiceEvent,
  Line,
  Preferences,
  Receipt,
  Stored,
} from './types'

/**
 * The document a first visit starts from: one lived-in account and an untouched site. Every date
 * is placed relative to the instant given, so the account is current whenever it is opened.
 */

export const DEMO_EMAIL = 'marta@osei.studio'
export const DEMO_PASSWORD = 'fig-Harbour-27'
export const DEMO_ID = 'acct-marta'

export const DEFAULT_PREFERENCES: Preferences = {
  system: null,
  density: null,
  reminders: true,
  weeklySummary: true,
}

/** A repeatable stream of numbers between 0 and 1, so the seed is the same for the same day. */
function stream(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 0x1_0000_0000
  }
}

const CLIENTS: readonly Client[] = [
  {
    id: 'cl-alder',
    name: 'Alder & Finch Books',
    contact: 'Rosalind Achterberg',
    email: 'rosalind@alderfinch.example',
    city: 'Amsterdam',
  },
  {
    id: 'cl-tidewater',
    name: 'Tidewater Coffee',
    contact: 'Jonas Lindqvist',
    email: 'jonas@tidewater.example',
    city: 'Gothenburg',
  },
  {
    id: 'cl-quince',
    name: 'Quince Magazine',
    contact: 'Amara Nwosu',
    email: 'amara@quincemag.example',
    city: 'London',
  },
  {
    id: 'cl-saltmarsh',
    name: 'Saltmarsh Brewing',
    contact: 'Callum Reyes',
    email: 'callum@saltmarsh.example',
    city: 'Bristol',
  },
  {
    id: 'cl-estrela',
    name: 'Museu da Estrela',
    contact: 'Inês Carvalho',
    email: 'ines@museuestrela.example',
    city: 'Lisbon',
  },
  {
    id: 'cl-northlight',
    name: 'Northlight Theatre',
    contact: 'Sigrid Halvorsen',
    email: 'sigrid@northlight.example',
    city: 'Oslo',
  },
  {
    id: 'cl-pomelo',
    name: 'Pomelo Kids',
    contact: 'Daniela Russo',
    email: 'daniela@pomelokids.example',
    city: 'Milan',
  },
  {
    id: 'cl-wren',
    name: 'Wren Street Bakery',
    contact: 'Tobias Meier',
    email: 'tobias@wrenstreet.example',
    city: 'Berlin',
  },
  {
    id: 'cl-harbour',
    name: 'Harbour Records',
    contact: 'Niamh Gallagher',
    email: 'niamh@harbourrecords.example',
    city: 'Dublin',
  },
  {
    id: 'cl-oakfield',
    name: 'Oakfield School',
    contact: 'Priyanka Rao',
    email: 'priyanka@oakfield.example',
    city: 'Manchester',
  },
  {
    id: 'cl-lumen',
    name: 'Lumen Editions',
    contact: 'Étienne Morel',
    email: 'etienne@lumen-editions.example',
    city: 'Lyon',
  },
  {
    id: 'cl-fern',
    name: 'Fern & Field',
    contact: 'Hanna Kowalska',
    email: 'hanna@fernfield.example',
    city: 'Kraków',
  },
  {
    id: 'cl-atlas',
    name: 'Atlas Cycles',
    contact: 'Mateo Fernández',
    email: 'mateo@atlascycles.example',
    city: 'Valencia',
  },
  {
    id: 'cl-juniper',
    name: 'Juniper Health',
    contact: 'Leila Haddad',
    email: 'leila@juniperhealth.example',
    city: 'Brussels',
  },
]

const WORK: readonly { description: string; rate: number; max: number }[] = [
  { description: 'Cover illustration', rate: 950, max: 1 },
  { description: 'Spot illustrations', rate: 140, max: 8 },
  { description: 'Editorial illustration, full page', rate: 620, max: 2 },
  { description: 'Packaging artwork', rate: 1400, max: 1 },
  { description: 'Poster design', rate: 780, max: 1 },
  { description: 'Mural sketch and scale drawing', rate: 1150, max: 1 },
  { description: 'Pattern for print, repeat', rate: 480, max: 3 },
  { description: 'Revisions, per hour', rate: 65, max: 6 },
  { description: 'Licence, one year, print and web', rate: 350, max: 1 },
  { description: 'Workshop, half day', rate: 540, max: 2 },
  { description: 'Map illustration', rate: 890, max: 1 },
  { description: 'Lettering', rate: 260, max: 3 },
]

const NOTES = [
  'Thank you. Files are in the shared folder.',
  'Licence terms are on the second page of the quote.',
  'Print files as agreed, with 3 mm bleed.',
  '',
  '',
  '',
]

function linesFrom(next: () => number): Line[] {
  const count = 1 + Math.floor(next() * 3)
  const picked = new Set<number>()
  const lines: Line[] = []
  while (lines.length < count) {
    const index = Math.floor(next() * WORK.length)
    if (picked.has(index)) continue
    picked.add(index)
    const work = WORK[index]!
    lines.push({
      description: work.description,
      quantity: 1 + Math.floor(next() * work.max),
      rate: work.rate,
    })
  }
  return lines
}

const at = (day: string, hour: number): string =>
  `${day}T${String(hour).padStart(2, '0')}:15:00.000Z`

/** Marta's invoices: about five a month for eighteen months, the newest still open. */
function demoInvoices(now: string): Invoice[] {
  const today = dayOf(now)
  const next = stream(20_260_417)
  const invoices: Invoice[] = []
  const counters = new Map<string, number>()
  for (let back = 17; back >= 0; back -= 1) {
    const month = addMonths(monthOf(today), -back)
    const inMonth = 4 + Math.floor(next() * 3)
    const days = Array.from({ length: inMonth }, () => 1 + Math.floor(next() * 27)).sort(
      (a, b) => a - b,
    )
    for (const dayNumber of days) {
      const issued = `${month}-${String(dayNumber).padStart(2, '0')}`
      if (daysBetween(issued, today) < 0) continue
      const year = issued.slice(0, 4)
      const run = (counters.get(year) ?? 0) + 1
      counters.set(year, run)
      const client = CLIENTS[Math.floor(next() * next() * CLIENTS.length)]!
      const due = addDays(issued, 30)
      const age = daysBetween(issued, today)
      const wait = 6 + Math.floor(next() * 34)
      const events: InvoiceEvent[] = [{ at: at(issued, 9), kind: 'created' }]
      let status: Invoice['status'] = 'sent'
      let sentAt: string | null = at(issued, 10)
      let paidAt: string | null = null
      const roll = next()
      if (age <= 3 && roll < 0.5) {
        status = 'draft'
        sentAt = null
      } else {
        events.push({ at: at(issued, 10), kind: 'sent' })
        const lateRun = roll > 0.93
        if (age > wait && !(lateRun && age < 75)) {
          status = 'paid'
          if (wait > 30) events.push({ at: at(addDays(issued, 31), 8), kind: 'reminded' })
          paidAt = at(addDays(issued, Math.min(wait, age)), 14)
          events.push({ at: paidAt, kind: 'paid' })
        } else if (age > 31) {
          events.push({ at: at(addDays(issued, 31), 8), kind: 'reminded' })
        }
      }
      invoices.push({
        id: `inv-${year}-${String(run).padStart(3, '0')}`,
        number: `${year}-${String(run).padStart(3, '0')}`,
        clientId: client.id,
        issued,
        due,
        lines: linesFrom(next),
        note: NOTES[Math.floor(next() * NOTES.length)]!,
        status,
        sentAt,
        paidAt,
        events,
      })
    }
  }
  return settled(invoices, today)
}

/**
 * The same invoices with the states a visitor should always find: the newest is a draft, the one
 * before it is sent and not yet due, and two from one to two months back are late. The run above
 * leaves these to chance, and a list with no late invoice shows less of the product.
 */
function settled(invoices: Invoice[], today: string): Invoice[] {
  const unpaid = (invoice: Invoice, late: boolean): Invoice => ({
    ...invoice,
    status: 'sent',
    sentAt: at(invoice.issued, 10),
    paidAt: null,
    events: [
      { at: at(invoice.issued, 9), kind: 'created' },
      { at: at(invoice.issued, 10), kind: 'sent' },
      ...(late ? [{ at: at(addDays(invoice.issued, 31), 8), kind: 'reminded' as const }] : []),
    ],
  })
  const newest = invoices.length - 1
  const late = invoices
    .map((invoice, index) => ({ index, age: daysBetween(invoice.issued, today) }))
    .filter(({ age }) => age >= 33 && age <= 70)
    .map(({ index }) => index)
  const chosen = new Set([late[0], late[Math.floor(late.length / 2)]])
  // One invoice of the last month was paid yesterday, so the month's income is seldom nothing.
  const yesterday = addDays(today, -1)
  const recent = invoices.findLastIndex((invoice, index) => {
    const age = daysBetween(invoice.issued, today)
    return index < newest - 1 && age >= 8 && age <= 31
  })
  return invoices.map((invoice, index) => {
    if (index === recent) {
      const paidAt = at(yesterday, 14)
      return {
        ...unpaid(invoice, false),
        status: 'paid',
        paidAt,
        events: [...unpaid(invoice, false).events, { at: paidAt, kind: 'paid' }],
      }
    }
    if (index === newest) {
      return {
        ...invoice,
        status: 'draft',
        sentAt: null,
        paidAt: null,
        events: [{ at: at(invoice.issued, 9), kind: 'created' }],
      }
    }
    if (index === newest - 1 && daysBetween(invoice.issued, today) < 30)
      return unpaid(invoice, false)
    if (chosen.has(index)) return unpaid(invoice, true)
    return invoice
  })
}

function demoReceipts(now: string): Receipt[] {
  const today = dayOf(now)
  const amount = chargeFor(planOf('solo'), 'monthly')
  return Array.from({ length: 14 }, (_, index) => {
    const day = addDays(today, -(13 - index) * 30 - 6)
    return {
      id: `rc-${day}`,
      at: at(day, 6),
      plan: 'solo' as const,
      period: 'monthly' as const,
      amount,
    }
  })
}

export function demoAccount(now: string): Account {
  return {
    id: DEMO_ID,
    name: 'Marta Osei',
    email: DEMO_EMAIL,
    role: 'Illustrator',
    secret: digest(DEMO_PASSWORD),
    provider: null,
    verified: true,
    createdAt: at(addDays(dayOf(now), -548), 11),
    business: {
      name: 'Osei Studio',
      kind: 'freelancer',
      country: 'PT',
      currency: 'EUR',
      terms: 30,
    },
    setup: { step: 4, finished: true, pendingPlan: null },
    plan: 'solo',
    period: 'monthly',
    receipts: demoReceipts(now),
    invites: ['rui@osei.studio'],
    tour: 'new',
    preferences: DEFAULT_PREFERENCES,
    clients: [...CLIENTS],
    invoices: demoInvoices(now),
  }
}

/** Twelve sample clients' worth of work for an account that asks for it: six invoices. */
export function sampleFor(account: Account, now: string): Pick<Account, 'clients' | 'invoices'> {
  const demo = demoAccount(now)
  const clients = demo.clients
    .slice(0, 4)
    .filter((client) => !account.clients.some((held) => held.id === client.id))
  const ids = new Set(demo.clients.slice(0, 4).map((client) => client.id))
  const taken = new Set(account.invoices.map((invoice) => invoice.number))
  const invoices = demo.invoices
    .filter((invoice) => ids.has(invoice.clientId) && !taken.has(invoice.number))
    .slice(-8)
    .map((invoice) => ({ ...invoice, id: `${invoice.id}-s` }))
  // A sample always holds one invoice somebody still owes, so the dashboard's list has a row.
  const waiting = invoices.some((invoice) => invoice.status === 'sent')
  const owed = invoices.findLastIndex((invoice) => invoice.status === 'paid')
  const sample = invoices.map((invoice, index): Invoice =>
    !waiting && index === owed
      ? {
          ...invoice,
          status: 'sent',
          paidAt: null,
          events: invoice.events.filter((event) => event.kind !== 'paid'),
        }
      : invoice,
  )
  return { clients: [...account.clients, ...clients], invoices: [...account.invoices, ...sample] }
}

export function buildSeed(now: string): Stored {
  return {
    version: 1,
    accounts: [demoAccount(now)],
    session: null,
    site: { dismissed: [], period: 'yearly', helpful: {}, messages: [] },
    pending: null,
  }
}
