import { CONTACTS, MAYA, MAYA_CONTACT, THEO, partyOf, type Handle } from './cast'
import {
  ARRIVALS,
  DRAFTS,
  REPLIES,
  SIGNATURES,
  TEMPLATES,
  THEO_ARRIVALS,
  THEO_THREADS,
  THREADS,
  body,
  longDay,
  plusDays,
  type ArrivalScript,
  type AttachmentScript,
  type DraftScript,
  type LabelId,
  type Schedule,
  type Template,
  type ThreadScript,
  type When,
} from './threads'
import type {
  Account,
  AccountId,
  Arrival,
  Attachment,
  Contact,
  Conversation,
  Draft,
  Filter,
  Label,
  Message,
  OutOfOffice,
  Party,
  Persona,
  Preferences,
  Seed,
} from './types'

/**
 * The seed: everything the app starts from, resolved against one instant.
 *
 * The written threads and the templates in `threads.ts` become conversations here. Every time is
 * an offset back from the instant, so the mail is always as fresh as the visit. The same instant
 * and persona always give the same seed: the random choices come from a generator seeded by the
 * persona, never from the clock.
 */

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** How far back the seeded mail reaches, in days. */
const WINDOW = 150
/** The last three weeks, which hold more of the mail than the weeks before. */
const RECENT = 21
/** The share of a counted template's instances that fall in the last three weeks. */
const RECENT_SHARE = 0.4

/** What the first persona's mailbox aims for. */
const TARGETS = { inbox: 60, unread: 18, trash: 6 }

/** Where a template's mail goes when it names no one. */
const TO_OWNER: readonly Handle[] = ['me']

export const PRODUCT = { name: 'Sorrel', tagline: 'Work and home mail, in one calm place.' }

export const LABELS: readonly (Label & { id: LabelId })[] = [
  { id: 'clients', name: 'Clients', tone: 'accent' },
  { id: 'suppliers', name: 'Suppliers', tone: 'info' },
  { id: 'finance', name: 'Finance', tone: 'success' },
  { id: 'planning', name: 'Planning', tone: 'warning' },
  { id: 'site', name: 'Site', tone: 'neutral' },
  { id: 'family', name: 'Family', tone: 'accent' },
  { id: 'running', name: 'Running', tone: 'success' },
  { id: 'receipts', name: 'Receipts', tone: 'neutral' },
]

interface Owner {
  name: string
  role: string
  work: string
  personal: string
}

function accountsOf(owner: Owner): Record<AccountId, Account> {
  return {
    work: { id: 'work', label: 'Work', email: owner.work },
    personal: { id: 'personal', label: 'Personal', email: owner.personal },
  }
}

/** The stand-in accounts the sign-in page offers. */
export const PERSONAS: readonly Persona[] = [
  { id: 'maya', name: MAYA.name, role: MAYA.role, accounts: accountsOf(MAYA) },
  { id: 'theo', name: THEO.name, role: THEO.role, accounts: accountsOf(THEO) },
]

/** The first persona's rules for incoming mail. Each matches mail the seed holds. */
const FILTERS: readonly Filter[] = [
  {
    id: 'f-payroll',
    name: 'Payroll goes to Finance',
    field: 'from',
    contains: 'ledgerline.example',
    action: 'label',
    labelId: 'finance',
    enabled: true,
  },
  {
    id: 'f-site-reports',
    name: 'Site reports go to Site',
    field: 'subject',
    contains: 'site report',
    action: 'label',
    labelId: 'site',
    enabled: true,
  },
  {
    id: 'f-rail',
    name: 'Train tickets go to Receipts',
    field: 'from',
    contains: 'westmarkrail.example',
    action: 'label',
    labelId: 'receipts',
    enabled: true,
  },
  {
    id: 'f-newsletters',
    name: 'Newsletters arrive read',
    field: 'subject',
    contains: 'newsletter',
    action: 'read',
    enabled: true,
  },
]

/* -------------------------------------------------------------------------- */
/* Randomness and time                                                        */
/* -------------------------------------------------------------------------- */

/** A generator of numbers in [0, 1) that gives the same run for the same key. */
function randomFrom(key: string): () => number {
  let state = 2_166_136_261
  for (let index = 0; index < key.length; index += 1) {
    state = Math.imul(state ^ key.charCodeAt(index), 16_777_619)
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
  }
}

const intFrom =
  (random: () => number) =>
  (min: number, max: number): number =>
    min + Math.floor(random() * (max - min + 1))

const pickFrom =
  (random: () => number) =>
  <T>(items: readonly T[]): T => {
    const item = items[Math.floor(random() * items.length)]
    if (item === undefined) throw new Error('seed: pick from an empty list')
    return item
  }

/** The items in an order drawn from `random`. */
function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items]
  for (let index = out.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1))
    const item = out[index] as T
    out[index] = out[other] as T
    out[other] = item
  }
  return out
}

interface Clock {
  /** The instant, in milliseconds. */
  now: number
  /** Midnight UTC at the start of the instant's day. */
  today: number
}

const iso = (time: number): string => new Date(time).toISOString()
const isoDate = (time: number): string => iso(time).slice(0, 10)
const isWeekend = (time: number): boolean => [0, 6].includes(new Date(time).getUTCDay())

function instantOf(when: When, clock: Clock): number {
  return 'minutes' in when
    ? clock.now - when.minutes * MINUTE
    : clock.today - when.days * DAY + when.hour * HOUR
}

/** The instants of a template's instances, oldest first. Every one is before the clock's instant. */
function instantsOf(schedule: Schedule, clock: Clock, random: () => number): number[] {
  const latest = clock.now - 30 * MINUTE
  const jitter = (): number => Math.floor(random() * 50) * MINUTE
  const out: number[] = []
  if ('count' in schedule) {
    const [early, late] = schedule.hours
    for (let index = 0; index < schedule.count; index += 1) {
      const age =
        random() < RECENT_SHARE
          ? 1 + Math.floor(random() * (RECENT - 1))
          : RECENT + Math.floor(random() * (WINDOW - RECENT))
      let day = clock.today - age * DAY
      if (schedule.weekdays === true) {
        const step = age + 2 > WINDOW ? DAY : -DAY
        while (isWeekend(day)) day += step
      }
      out.push(day + (early + Math.floor(random() * (late - early + 1))) * HOUR + jitter())
    }
    return out.sort((a, b) => a - b)
  }
  if (schedule.every === 'week') {
    const from = Math.min(schedule.from ?? WINDOW, WINDOW)
    const step = schedule.step ?? 1
    let matched = 0
    for (let age = schedule.to ?? 0; age <= from; age += 1) {
      const day = clock.today - age * DAY
      if (new Date(day).getUTCDay() !== schedule.weekday) continue
      const at = day + schedule.hour * HOUR + jitter()
      if (at > latest) continue
      if (matched % step === 0) out.push(at)
      matched += 1
    }
    return out.reverse()
  }
  const now = new Date(clock.now)
  for (let back = 6; back >= 0; back -= 1) {
    const at =
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, schedule.day, schedule.hour) +
      jitter()
    if (at <= latest && at >= clock.today - WINDOW * DAY) out.push(at)
  }
  return out
}

/* -------------------------------------------------------------------------- */
/* Conversations                                                              */
/* -------------------------------------------------------------------------- */

function partyFor(handle: Handle, account: AccountId, owner: Owner): Party {
  return handle === 'me' ? { name: owner.name, email: owner[account] } : partyOf(handle)
}

function attachmentsOf(
  scripts: readonly AttachmentScript[] | undefined,
  owner: string,
): Attachment[] {
  return (scripts ?? []).map((script, index) => ({
    id: `a-${owner}-${index + 1}`,
    ...script,
  }))
}

/** A written thread as a conversation, its last message at the time the script names. */
function writtenConversation(
  script: ThreadScript,
  clock: Clock,
  owner: Owner,
  tomorrowAtEight: string,
): Conversation {
  const last = instantOf(script.last, clock)
  const lastHours = script.messages.at(-1)?.h ?? 0
  const unread = script.unread ?? 0
  const key = script.id.replace(/^c-/, '')
  const messages: Message[] = []
  script.messages.forEach((written, index) => {
    const id = `m-${key}-${index + 1}`
    const mine = written.from === 'me'
    const previous = messages[index - 1]
    const message: Message = {
      id,
      from: partyFor(written.from, script.account, owner),
      to: written.to.map((handle) => partyFor(handle, script.account, owner)),
      cc: (written.cc ?? []).map((handle) => partyFor(handle, script.account, owner)),
      at: iso(last - (lastHours - written.h) * HOUR),
      body: body(written.text),
      attachments: attachmentsOf(written.attachments, id.slice(2)),
      read: mine || index < script.messages.length - unread,
      state: written.scheduled === true ? 'scheduled' : mine ? 'sent' : 'received',
    }
    if (previous !== undefined) {
      message.quoted = { from: previous.from, at: previous.at, body: previous.body }
    }
    if (written.scheduled === true) message.sendAt = tomorrowAtEight
    messages.push(message)
  })
  const conversation: Conversation = {
    id: script.id,
    account: script.account,
    subject: script.subject,
    messages,
    labels: [...script.labels],
    starred: script.starred === true,
    place: script.place,
  }
  if (script.snooze !== undefined) conversation.snoozedUntil = iso(clock.now + script.snooze * DAY)
  if (script.fails === true) conversation.fails = true
  return conversation
}

/** One conversation of the seed, with what the placement needs to know about it. */
interface Entry {
  conversation: Conversation
  /** When its last message was written. */
  at: number
  written: boolean
  disposable: boolean
}

/** Every instance of every template, as single-message conversations numbered oldest first. */
function templateEntries(templates: readonly Template[], clock: Clock, owner: Owner): Entry[] {
  const instances: {
    template: Template
    at: number
    n: number
    of: number
    random: () => number
  }[] = []
  for (const template of templates) {
    const random = randomFrom(`template:${template.id}`)
    const instants = instantsOf(template.schedule, clock, random)
    instants.forEach((at, n) => instances.push({ template, at, n, of: instants.length, random }))
  }
  instances.sort((a, b) => a.at - b.at || a.template.id.localeCompare(b.template.id))
  return instances.map(({ template, at, n, of, random }, index) => {
    const number = String(index + 1).padStart(4, '0')
    const mail = template.write({
      n,
      of,
      at: new Date(at),
      int: intFrom(random),
      pick: pickFrom(random),
    })
    const id = `m-${number}-1`
    const mine = template.from === 'me'
    const party = (handle: Handle): Party => partyFor(handle, template.account, owner)
    const message: Message = {
      id,
      from: party(template.from),
      to: (mail.to ?? template.to ?? TO_OWNER).map(party),
      cc: (mail.cc ?? template.cc ?? []).map(party),
      at: iso(at),
      body: body(mail.text),
      attachments: attachmentsOf(mail.attachments, id.slice(2)),
      read: true,
      state: mine ? 'sent' : 'received',
    }
    return {
      conversation: {
        id: `c-${number}`,
        account: template.account,
        subject: mail.subject,
        messages: [message],
        labels: [...template.labels],
        starred: false,
        place: 'archive',
      },
      at,
      written: false,
      disposable: template.disposable === true,
    }
  })
}

const lastOf = (conversation: Conversation): Message | undefined => conversation.messages.at(-1)

function matches(filter: Filter, conversation: Conversation): boolean {
  const needle = filter.contains.toLowerCase()
  if (filter.field === 'subject') return conversation.subject.toLowerCase().includes(needle)
  return conversation.messages.some((message) => {
    if (message.state !== 'received') return false
    if (filter.field === 'from') return message.from.email.toLowerCase().includes(needle)
    return JSON.stringify(message.body).toLowerCase().includes(needle)
  })
}

/**
 * Decides where the template instances rest. The written threads already say where they are.
 * The trash takes old mail of the disposable kind, the inbox takes mostly recent mail, and the
 * newest of it is unread. The owner's own sent mail stays out of the inbox, and so does mail a
 * filter marks read.
 */
function place(
  entries: Entry[],
  clock: Clock,
  filters: readonly Filter[],
  random: () => number,
): void {
  const templates = entries.filter((entry) => !entry.written)
  const trash = shuffled(
    templates.filter((entry) => {
      const age = (clock.now - entry.at) / DAY
      return entry.disposable && age > 3 && age < 60
    }),
    random,
  ).slice(0, TARGETS.trash)
  for (const entry of trash) entry.conversation.place = 'trash'

  const inInbox = (): number =>
    entries.filter((entry) => entry.conversation.place === 'inbox').length
  const candidates = templates
    .filter(
      (entry) =>
        entry.conversation.place === 'archive' && lastOf(entry.conversation)?.state === 'received',
    )
    .sort((a, b) => b.at - a.at)
  let wanted = TARGETS.inbox - inInbox()
  for (const entry of candidates) {
    if (wanted <= 0) break
    const age = (clock.now - entry.at) / DAY
    const chance = age < 2 ? 0.9 : age < 7 ? 0.55 : age < RECENT ? 0.25 : 0.04
    if (random() < chance) {
      entry.conversation.place = 'inbox'
      wanted -= 1
    }
  }
  for (const entry of candidates) {
    if (wanted <= 0) break
    if (entry.conversation.place !== 'archive') continue
    entry.conversation.place = 'inbox'
    wanted -= 1
  }

  const reads = filters.filter((filter) => filter.enabled && filter.action === 'read')
  const isUnread = (entry: Entry): boolean => lastOf(entry.conversation)?.read === false
  let unread = TARGETS.unread - entries.filter(isUnread).length
  for (const entry of candidates) {
    if (unread <= 0) break
    if (entry.conversation.place !== 'inbox') continue
    if (reads.some((filter) => matches(filter, entry.conversation))) continue
    if (random() < 0.75) {
      const message = lastOf(entry.conversation)
      if (message !== undefined) message.read = false
      unread -= 1
    }
  }

  for (const filter of filters) {
    if (!filter.enabled || filter.action !== 'label' || filter.labelId === undefined) continue
    for (const entry of templates) {
      const labels = entry.conversation.labels
      if (matches(filter, entry.conversation) && !labels.includes(filter.labelId)) {
        labels.push(filter.labelId)
      }
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Drafts, arrivals and preferences                                           */
/* -------------------------------------------------------------------------- */

function draftOf(
  script: DraftScript,
  conversations: readonly Conversation[],
  clock: Clock,
  owner: Owner,
): Draft {
  const party = (handle: Handle): Party => partyFor(handle, script.account, owner)
  const draft: Draft = {
    id: script.id,
    mode: script.mode,
    account: script.account,
    to: script.to.map(party),
    cc: (script.cc ?? []).map(party),
    subject: script.subject,
    body: body(script.text),
    attachments: [],
    savedAt: iso(clock.now - script.saved * MINUTE),
  }
  if (script.conversationId === undefined) return draft
  const conversation = conversations.find((each) => each.id === script.conversationId)
  const message = conversation === undefined ? undefined : lastOf(conversation)
  if (message === undefined) throw new Error(`seed: draft ${script.id} answers nothing`)
  draft.conversationId = script.conversationId
  draft.messageId = message.id
  if (script.forwardsAttachments === true) {
    draft.attachments = message.attachments.map((attachment, index) => ({
      ...attachment,
      id: `a-${script.id}-${index + 1}`,
    }))
  }
  return draft
}

function arrivalOf(script: ArrivalScript, index: number): Arrival {
  const arrival: Arrival = {
    account: script.account,
    subject: script.subject,
    from: partyOf(script.from),
    body: body(script.text),
    attachments: attachmentsOf(script.attachments, `arrival-${index + 1}`),
    labels: [...script.labels],
  }
  if (script.conversationId !== undefined) arrival.conversationId = script.conversationId
  return arrival
}

/** The out-of-office reply, written for the working week after the instant's week, and off. */
function outOfOfficeOf(clock: Clock, personaId: string): OutOfOffice {
  const weekday = new Date(clock.today).getUTCDay()
  const start = clock.today + ((8 - weekday) % 7 || 7) * DAY
  const end = start + 4 * DAY
  const back = longDay(plusDays(new Date(start), 7))
  const away = `${longDay(new Date(start))} to ${longDay(new Date(end))}`
  const cover =
    personaId === 'theo'
      ? 'For anything on Alder Road, Olu Adeyemi can help on +44 20 7946 0121.'
      : 'For anything on site, please call Aisha Bello on +44 7700 900214. For invoices and payroll, Hannah Price can help on +44 20 7946 0105.'
  return {
    on: false,
    start: isoDate(start),
    end: isoDate(end),
    subject: `Away until ${back}`,
    message: [
      `Thank you for your email. I am away from ${away} and reading mail only now and then.`,
      cover,
      `I will reply when I am back on ${back}.`,
    ].join('\n\n'),
  }
}

function preferencesOf(clock: Clock, owner: Owner, personaId: string): Preferences {
  const signatures = personaId === 'theo' ? SIGNATURES.theo : SIGNATURES.maya
  return {
    name: owner.name,
    undoSeconds: 10,
    markReadOnOpen: true,
    afterArchive: 'next',
    liveReplies: true,
    density: 'system',
    signatures: { work: body(signatures.work), personal: body(signatures.personal) },
    outOfOffice: outOfOfficeOf(clock, personaId),
  }
}

/* -------------------------------------------------------------------------- */
/* The seed                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Everything the app starts from for one persona, resolved against `now` (an ISO instant). The
 * first persona's mailbox is full. The second persona's is nearly empty, so a visitor can see
 * the app's empty states.
 */
export function buildSeed(now: string, personaId: string): Seed {
  const instant = Date.parse(now)
  if (Number.isNaN(instant)) throw new Error(`seed: ${now} is not an instant`)
  const date = new Date(instant)
  const clock: Clock = {
    now: instant,
    today: Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  }
  const tomorrowAtEight = iso(clock.today + DAY + 8 * HOUR)
  const theo = personaId === 'theo'
  const owner: Owner = theo ? THEO : MAYA
  const firstName = owner.name.split(' ')[0] ?? owner.name

  const written = (theo ? THEO_THREADS : THREADS).map((script): Entry => ({
    conversation: writtenConversation(script, clock, owner, tomorrowAtEight),
    at: instantOf(script.last, clock),
    written: true,
    disposable: false,
  }))
  const entries = theo ? written : [...written, ...templateEntries(TEMPLATES, clock, owner)]
  const filters = theo ? [] : FILTERS
  if (!theo) place(entries, clock, filters, randomFrom(`placement:${personaId}`))
  const conversations = entries.sort((a, b) => b.at - a.at).map((entry) => entry.conversation)

  const contacts: Contact[] = theo
    ? [MAYA_CONTACT, ...CONTACTS.filter((contact) => contact.email !== THEO.work)]
    : CONTACTS
  return {
    product: { ...PRODUCT },
    personas: PERSONAS.map((persona) => ({ ...persona, accounts: { ...persona.accounts } })),
    labels: LABELS.map((label) => ({ ...label })),
    contacts: contacts.map((contact) => ({ ...contact })),
    conversations,
    drafts: theo ? [] : DRAFTS.map((script) => draftOf(script, conversations, clock, owner)),
    filters: filters.map((filter) => ({ ...filter })),
    preferences: preferencesOf(clock, owner, theo ? 'theo' : 'maya'),
    arrivals: (theo ? THEO_ARRIVALS : ARRIVALS).map(arrivalOf),
    replies: REPLIES.map((line) => line.replaceAll('Maya', firstName)),
    now: iso(instant),
  }
}
