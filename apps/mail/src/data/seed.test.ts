import { parseRichText, type RichTextDocument } from '@polymorph/engine/rich-text'
import { describe, expect, it } from 'vitest'

import { MAYA, THEO } from './cast'
import { buildSeed, PERSONAS } from './seed'
import { FIRST_MINUTE_ID } from './threads'
import type { Conversation, Filter, Message, Party, Seed } from './types'

/** A Wednesday morning. */
const NOW = '2026-03-11T09:30:00.000Z'
/** A Sunday just after dawn, when few of the day's hours have passed. */
const EARLY = '2026-07-05T06:10:00.000Z'

const seed = buildSeed(NOW, 'maya')
const at = Date.parse(NOW)
const DAY = 86_400_000

const lastOf = (conversation: Conversation): Message => {
  const message = conversation.messages.at(-1)
  if (message === undefined) throw new Error(`${conversation.id} has no messages`)
  return message
}
const isOwner = (party: Party): boolean =>
  party.email === MAYA.work || party.email === MAYA.personal
const messagesOf = (from: Seed): Message[] => from.conversations.flatMap((each) => each.messages)
const inbox = seed.conversations.filter((conversation) => conversation.place === 'inbox')

/** A filter's test, as the app runs it on a message that arrives. */
function matches(filter: Filter, subject: string, from: Party): boolean {
  const needle = filter.contains.toLowerCase()
  if (filter.field === 'subject') return subject.toLowerCase().includes(needle)
  return filter.field === 'from' && from.email.toLowerCase().includes(needle)
}

describe('building the seed', () => {
  it('gives the same seed for the same instant and persona', () => {
    expect(buildSeed(NOW, 'maya')).toEqual(seed)
    expect(JSON.stringify(buildSeed(EARLY, 'theo'))).toBe(JSON.stringify(buildSeed(EARLY, 'theo')))
  })

  it('resolves every time against the instant it is given', () => {
    expect(seed.now).toBe(NOW)
    const newest = Math.max(...seed.conversations.map((each) => Date.parse(lastOf(each).at)))
    expect(at - newest).toBeGreaterThan(0)
    expect(at - newest).toBeLessThan(60 * 60_000)
    const oldest = Math.min(...messagesOf(seed).map((message) => Date.parse(message.at)))
    expect(at - oldest).toBeLessThanOrEqual(152 * DAY)
  })

  it('refuses an instant it cannot read', () => {
    expect(() => buildSeed('yesterday', 'maya')).toThrow()
  })

  it('offers both stand-in accounts, each with a work and a personal address', () => {
    expect(PERSONAS.map((persona) => persona.id)).toEqual(['maya', 'theo'])
    expect(seed.personas[0]?.accounts.work.email).toBe(MAYA.work)
    expect(seed.personas[1]?.accounts.personal.email).toBe(THEO.personal)
  })
})

describe('the first persona’s mailbox', () => {
  it('holds about 320 conversations, about 70% of them work', () => {
    expect(seed.conversations.length).toBeGreaterThanOrEqual(290)
    expect(seed.conversations.length).toBeLessThanOrEqual(350)
    const work = seed.conversations.filter((each) => each.account === 'work').length
    expect(work / seed.conversations.length).toBeGreaterThan(0.6)
    expect(work / seed.conversations.length).toBeLessThan(0.78)
  })

  it('puts more of its mail in the last three weeks than an even spread would', () => {
    const recent = seed.conversations.filter((each) => at - Date.parse(lastOf(each).at) < 21 * DAY)
    expect(recent.length / seed.conversations.length).toBeGreaterThan(0.25)
  })

  it('has about 60 conversations in the inbox, about 18 of them unread', () => {
    expect(inbox.length).toBeGreaterThanOrEqual(50)
    expect(inbox.length).toBeLessThanOrEqual(70)
    const unread = inbox.filter((each) => !lastOf(each).read)
    expect(unread.length).toBeGreaterThanOrEqual(14)
    expect(unread.length).toBeLessThanOrEqual(22)
    const unreadElsewhere = seed.conversations.filter(
      (each) => each.place !== 'inbox' && each.messages.some((message) => !message.read),
    )
    expect(unreadElsewhere).toEqual([])
  })

  it('keeps most of the rest in the archive and six in the trash', () => {
    const archive = seed.conversations.filter((each) => each.place === 'archive')
    expect(archive.length).toBeGreaterThan(seed.conversations.length / 2)
    expect(seed.conversations.filter((each) => each.place === 'trash')).toHaveLength(6)
  })

  it('has about 45 conversations where the owner wrote the last message', () => {
    const sent = seed.conversations.filter((each) => {
      const last = lastOf(each)
      return isOwner(last.from) && last.state === 'sent'
    })
    expect(sent.length).toBeGreaterThanOrEqual(38)
    expect(sent.length).toBeLessThanOrEqual(52)
  })

  it('marks the owner’s own messages as read and sent, and everyone else’s as received', () => {
    for (const message of messagesOf(seed)) {
      if (isOwner(message.from)) {
        expect(message.read, message.id).toBe(true)
        expect(['sent', 'scheduled'], message.id).toContain(message.state)
      } else {
        expect(message.state, message.id).toBe('received')
      }
    }
  })

  it('stars nine conversations and snoozes two, one and three days ahead', () => {
    expect(seed.conversations.filter((each) => each.starred)).toHaveLength(9)
    const snoozed = seed.conversations.filter((each) => each.snoozedUntil !== undefined)
    expect(snoozed.map((each) => each.place)).toEqual(['inbox', 'inbox'])
    const days = snoozed
      .map((each) => (Date.parse(each.snoozedUntil ?? '') - at) / DAY)
      .sort((a, b) => a - b)
    expect(days).toEqual([1, 3])
  })

  it('holds one message scheduled for 08:00 UTC tomorrow', () => {
    const scheduled = messagesOf(seed).filter((message) => message.state === 'scheduled')
    expect(scheduled).toHaveLength(1)
    expect(scheduled[0]?.sendAt).toBe('2026-03-12T08:00:00.000Z')
    const conversation = seed.conversations.find((each) => lastOf(each).state === 'scheduled')
    expect(conversation && isOwner(lastOf(conversation).from)).toBe(true)
  })

  it('has one inbox conversation that fails to load', () => {
    const failing = seed.conversations.filter((each) => each.fails === true)
    expect(failing.map((each) => [each.subject, each.place])).toEqual([
      ['Site survey notes: Alder Road', 'inbox'],
    ])
  })

  it('carries attachments on about 50 conversations, pictures on 8', () => {
    const withFiles = seed.conversations.filter((each) =>
      each.messages.some((message) => message.attachments.length > 0),
    )
    expect(withFiles.length).toBeGreaterThanOrEqual(42)
    expect(withFiles.length).toBeLessThanOrEqual(60)
    const withPictures = seed.conversations.filter((each) =>
      each.messages.some((message) => message.attachments.some((file) => file.kind === 'picture')),
    )
    expect(withPictures).toHaveLength(8)
  })

  it('has at least 45 written threads, a dozen of them five to eleven messages long', () => {
    const written = seed.conversations.filter((each) => !/^c-\d{4}$/.test(each.id))
    expect(written.length).toBeGreaterThanOrEqual(45)
    const long = written.filter((each) => each.messages.length >= 5)
    expect(long.length).toBeGreaterThanOrEqual(12)
    for (const conversation of long) expect(conversation.messages.length).toBeLessThanOrEqual(11)
  })

  it('has three drafts: a new message, a reply in the inbox and a forward', () => {
    expect(seed.drafts.map((draft) => draft.mode)).toEqual(['new', 'reply', 'forward'])
    for (const draft of seed.drafts.filter((each) => each.mode !== 'new')) {
      const conversation = seed.conversations.find((each) => each.id === draft.conversationId)
      expect(conversation, draft.id).toBeDefined()
      expect(conversation?.messages.map((message) => message.id)).toContain(draft.messageId)
    }
    const reply = seed.drafts.find((draft) => draft.mode === 'reply')
    expect(seed.conversations.find((each) => each.id === reply?.conversationId)?.place).toBe(
      'inbox',
    )
    for (const draft of seed.drafts) expect(Date.parse(draft.savedAt)).toBeLessThan(at)
  })

  it('has eight arrivals, the first two answering inbox conversations', () => {
    expect(seed.arrivals).toHaveLength(8)
    const [first, second, ...rest] = seed.arrivals
    for (const arrival of [first, second]) {
      const conversation = seed.conversations.find((each) => each.id === arrival?.conversationId)
      expect(conversation?.place).toBe('inbox')
      expect(conversation?.subject).toBe(arrival?.subject)
    }
    for (const arrival of rest) expect(arrival.conversationId).toBeUndefined()
  })

  it('has arrivals that two of its filters act on', () => {
    const acted = seed.filters.filter((filter) =>
      seed.arrivals.some((arrival) => matches(filter, arrival.subject, arrival.from)),
    )
    expect(acted.length).toBeGreaterThanOrEqual(2)
  })

  it('has seeded mail that already agrees with its filters', () => {
    for (const filter of seed.filters) {
      for (const conversation of seed.conversations) {
        const last = lastOf(conversation)
        if (last.state !== 'received' || !matches(filter, conversation.subject, last.from)) continue
        if (filter.action === 'label') expect(conversation.labels).toContain(filter.labelId)
        if (filter.action === 'read') expect(last.read, conversation.id).toBe(true)
      }
    }
  })

  it('has twelve reply lines and preferences with a signature for each address', () => {
    expect(seed.replies).toHaveLength(12)
    expect(seed.preferences.undoSeconds).toBe(10)
    expect(seed.preferences.outOfOffice.on).toBe(false)
    expect(Date.parse(seed.preferences.outOfOffice.start)).toBeGreaterThan(at)
    expect(seed.preferences.outOfOffice.end > seed.preferences.outOfOffice.start).toBe(true)
  })
})

describe('the first-minute thread', () => {
  const thread = seed.conversations.find((each) => each.id === FIRST_MINUTE_ID)

  it('is the kitchen extension’s revised drawings, in the work inbox, unread', () => {
    expect(thread?.subject).toBe('Kitchen extension: revised drawings')
    expect(thread?.account).toBe('work')
    expect(thread?.place).toBe('inbox')
    expect(thread?.messages).toHaveLength(7)
    const last = thread === undefined ? undefined : lastOf(thread)
    expect(last?.read).toBe(false)
    expect(last?.from.name).toBe('Dana Whitfield')
  })

  it('is between the client, the architect and the owner, with replies quoting what they answer', () => {
    const names = new Set(thread?.messages.map((message) => message.from.name))
    expect([...names].sort()).toEqual(['Dana Whitfield', 'Maya Okafor', 'Tomasz Wierzbicki'])
    thread?.messages.slice(1).forEach((message, index) => {
      expect(message.quoted?.at).toBe(thread?.messages[index]?.at)
    })
  })

  it('carries the revised plan as a picture and as a PDF', () => {
    const files = thread?.messages.flatMap((message) => message.attachments) ?? []
    expect(files.some((file) => file.kind === 'picture' && file.art === 'kitchen-plan')).toBe(true)
    expect(files.some((file) => file.kind === 'pdf')).toBe(true)
  })
})

describe('what the app relies on in every seed', () => {
  const seeds = [seed, buildSeed(EARLY, 'maya'), buildSeed(NOW, 'theo')]
  const drawings = new Set(
    Object.keys(import.meta.glob('../art/*.svg')).map((path) =>
      path.replace('../art/', '').replace('.svg', ''),
    ),
  )

  it('dates every message before the instant, except when a scheduled one leaves', () => {
    for (const each of seeds) {
      const instant = Date.parse(each.now)
      for (const message of messagesOf(each)) {
        expect(Date.parse(message.at), message.id).toBeLessThan(instant)
        if (message.state === 'scheduled') {
          expect(Date.parse(message.sendAt ?? ''), message.id).toBeGreaterThan(instant)
        }
      }
    }
  })

  it('keeps the messages of a conversation in time order', () => {
    for (const each of seeds) {
      for (const conversation of each.conversations) {
        const times = conversation.messages.map((message) => Date.parse(message.at))
        expect(times, conversation.id).toEqual([...times].sort((a, b) => a - b))
      }
    }
  })

  it('gives every conversation, message and attachment its own id', () => {
    for (const each of seeds) {
      const conversations = each.conversations.map((conversation) => conversation.id)
      const messages = messagesOf(each).map((message) => message.id)
      const files = messagesOf(each).flatMap((message) => message.attachments.map((a) => a.id))
      for (const ids of [conversations, messages, files]) expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it('names only labels that exist', () => {
    for (const each of seeds) {
      const labels = new Set(each.labels.map((label) => label.id))
      expect(each.labels.map((label) => label.name)).toEqual([
        'Clients',
        'Suppliers',
        'Finance',
        'Planning',
        'Site',
        'Family',
        'Running',
        'Receipts',
      ])
      const named = [
        ...each.conversations.flatMap((conversation) => conversation.labels),
        ...each.arrivals.flatMap((arrival) => arrival.labels),
        ...each.filters.flatMap((filter) => (filter.labelId === undefined ? [] : [filter.labelId])),
      ]
      for (const id of named) expect(labels.has(id), id).toBe(true)
    }
  })

  it('draws every picture from a drawing in src/art, and says what it shows', () => {
    const files = seeds.flatMap((each) => [
      ...messagesOf(each).flatMap((message) => message.attachments),
      ...each.drafts.flatMap((draft) => draft.attachments),
      ...each.arrivals.flatMap((arrival) => arrival.attachments),
    ])
    for (const file of files) {
      if (file.kind === 'picture') {
        expect(drawings.has(file.art ?? ''), file.name).toBe(true)
        expect(file.alt?.length ?? 0, file.name).toBeGreaterThan(20)
      } else {
        expect(file.art, file.name).toBeUndefined()
      }
      expect(file.size).toBeGreaterThan(0)
    }
  })

  it('uses only addresses that end in .example', () => {
    for (const each of seeds) {
      const parties: { email: string }[] = [
        ...each.contacts,
        ...each.personas.flatMap((persona) => Object.values(persona.accounts)),
        ...messagesOf(each).flatMap((message) => [
          message.from,
          ...message.to,
          ...message.cc,
          ...(message.quoted === undefined ? [] : [message.quoted.from]),
        ]),
        ...each.drafts.flatMap((draft) => [...draft.to, ...draft.cc]),
        ...each.arrivals.map((arrival) => arrival.from),
      ]
      for (const party of parties) expect(party.email).toMatch(/^[^@\s]+@[^@\s]+\.example$/)
    }
  })

  it('writes every body as a document the reader accepts without repair', () => {
    for (const each of seeds) {
      const documents: RichTextDocument[] = [
        ...messagesOf(each).flatMap((message) => [
          message.body,
          ...(message.quoted === undefined ? [] : [message.quoted.body]),
        ]),
        ...each.drafts.map((draft) => draft.body),
        ...each.arrivals.map((arrival) => arrival.body),
        each.preferences.signatures.work,
        each.preferences.signatures.personal,
      ]
      for (const document of documents) expect(parseRichText(document).faults).toEqual([])
    }
  })

  it('fits in the browser’s storage: under 900 KB as JSON', () => {
    for (const each of seeds) expect(JSON.stringify(each).length).toBeLessThan(900_000)
  })
})

describe('the second persona', () => {
  const theo = buildSeed(NOW, 'theo')

  it('is nearly empty: three inbox conversations, no drafts, no filters, two arrivals', () => {
    expect(theo.conversations).toHaveLength(3)
    expect(theo.conversations.every((each) => each.place === 'inbox')).toBe(true)
    expect(theo.drafts).toEqual([])
    expect(theo.filters).toEqual([])
    expect(theo.arrivals).toHaveLength(2)
    expect(theo.conversations.some((each) => each.starred || each.snoozedUntil)).toBe(false)
  })

  it('has the same labels, and an address book with Maya in it and not himself', () => {
    expect(theo.labels).toEqual(seed.labels)
    const emails = theo.contacts.map((contact) => contact.email)
    expect(emails).toContain(MAYA.work)
    expect(emails).not.toContain(THEO.work)
  })

  it('writes as Theo', () => {
    expect(theo.preferences.name).toBe(THEO.name)
    const sent = messagesOf(theo).filter((message) => message.state !== 'received')
    expect(sent).toEqual([])
    expect(theo.replies.join(' ')).not.toContain('Maya')
  })
})
