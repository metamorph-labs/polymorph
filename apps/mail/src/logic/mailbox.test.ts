import { richTextFromText } from '@polymorph/engine/rich-text'
import { describe, expect, it } from 'vitest'

import type { Arrival, Filter } from '../data/types'
import { IDA, ME, OMAR, conversation, message } from '../test/make'
import {
  applyFilters,
  arrive,
  change,
  conversationsIn,
  correspondents,
  inFolder,
  isUnread,
  neighbour,
  settle,
  unreadIn,
} from './mailbox'

const NOW = '2026-03-04T14:30:00.000Z'
const LATER = '2026-03-05T08:00:00.000Z'

describe('folders', () => {
  it('keeps a snoozed conversation out of the inbox until its time', () => {
    const snoozed = conversation('a', { snoozedUntil: LATER })
    expect(inFolder(snoozed, 'inbox', NOW)).toBe(false)
    expect(inFolder(snoozed, 'snoozed', NOW)).toBe(true)
    expect(inFolder(snoozed, 'inbox', LATER)).toBe(true)
  })

  it('holds a trashed conversation in the trash only', () => {
    const trashed = conversation('a', { place: 'trash', starred: true })
    expect(inFolder(trashed, 'trash', NOW)).toBe(true)
    for (const folder of ['inbox', 'starred', 'all', 'sent', 'archive'] as const) {
      expect(inFolder(trashed, folder, NOW)).toBe(false)
    }
  })

  it('lists a view newest first, for one address or both', () => {
    const list = [
      conversation('old', { messages: [message('m1', { at: '2026-02-01T09:00:00.000Z' })] }),
      conversation('new', { messages: [message('m2', { at: '2026-03-03T09:00:00.000Z' })] }),
      conversation('home', { account: 'personal' }),
    ]
    const inbox = { kind: 'folder', folder: 'inbox' } as const
    expect(conversationsIn(list, inbox, NOW).map((held) => held.id)).toEqual(['new', 'home', 'old'])
    expect(conversationsIn(list, inbox, NOW, 'personal').map((held) => held.id)).toEqual(['home'])
  })

  it('lists what carries a label, but not from the trash', () => {
    const list = [
      conversation('a', { labels: ['clients'] }),
      conversation('b', { labels: ['clients'], place: 'trash' }),
      conversation('c'),
    ]
    const view = { kind: 'label', labelId: 'clients' } as const
    expect(conversationsIn(list, view, NOW).map((held) => held.id)).toEqual(['a'])
  })

  it('counts the conversations with an unread message', () => {
    const list = [
      conversation('a', { messages: [message('m1', { read: false })] }),
      conversation('b'),
    ]
    expect(unreadIn(list, { kind: 'folder', folder: 'inbox' }, NOW)).toBe(1)
  })
})

describe('change', () => {
  it('marks every message read, and only the newest received one unread', () => {
    const held = conversation('a', {
      messages: [
        message('m1', { read: false }),
        message('m2', { read: false }),
        message('m3', { state: 'sent', from: ME, to: [IDA] }),
      ],
    })
    const read = change(held, { kind: 'read', read: true })
    expect(isUnread(read)).toBe(false)
    const unread = change(read, { kind: 'read', read: false })
    expect(unread.messages.map((item) => item.read)).toEqual([true, false, true])
  })

  it('ends a snooze when the conversation is moved', () => {
    const moved = change(conversation('a', { snoozedUntil: LATER }), {
      kind: 'move',
      place: 'archive',
    })
    expect(moved.place).toBe('archive')
    expect(moved.snoozedUntil).toBeUndefined()
  })

  it('brings an archived conversation to the inbox to snooze it', () => {
    const snoozed = change(conversation('a', { place: 'archive' }), {
      kind: 'snooze',
      until: LATER,
    })
    expect(snoozed.place).toBe('inbox')
    expect(snoozed.snoozedUntil).toBe(LATER)
  })

  it('adds a label once and takes it off', () => {
    const on = { kind: 'label', labelId: 'clients', on: true } as const
    const twice = change(change(conversation('a'), on), on)
    expect(twice.labels).toEqual(['clients'])
    expect(change(twice, { ...on, on: false }).labels).toEqual([])
  })
})

describe('what happens by itself', () => {
  const arrival: Arrival = {
    conversationId: 'a',
    account: 'work',
    from: OMAR,
    subject: 'Site drawings',
    body: richTextFromText('Invoice for March.'),
    attachments: [],
    labels: [],
  }

  it('returns a snoozed conversation to the inbox, marked as back', () => {
    const [back] = settle([conversation('a', { snoozedUntil: LATER })], LATER)
    expect(back?.snoozedUntil).toBeUndefined()
    expect(back?.returned).toBe(true)
  })

  it('sends a scheduled message when its time comes, and changes nothing before', () => {
    const list = [
      conversation('a', {
        messages: [message('m1', { state: 'scheduled', sendAt: LATER, from: ME, to: [IDA] })],
      }),
    ]
    expect(settle(list, NOW)).toBe(list)
    expect(settle(list, LATER)[0]?.messages[0]).toMatchObject({ state: 'sent', at: LATER })
  })

  it('adds an arriving message to its conversation, unread and back in the inbox', () => {
    const list = [conversation('a', { place: 'archive' })]
    const [joined] = arrive(list, arrival, NOW, 'x1', ME, [])
    expect(joined?.place).toBe('inbox')
    expect(joined?.messages).toHaveLength(2)
    expect(joined?.messages[1]).toMatchObject({ id: 'm-x1', read: false, from: OMAR })
    expect(joined?.messages[1]?.quoted?.from).toEqual(IDA)
  })

  it('starts a conversation for a message that answers none, and runs the filters on it', () => {
    const filters: Filter[] = [
      {
        id: 'f1',
        name: 'Invoices',
        field: 'body',
        contains: 'invoice',
        action: 'label',
        labelId: 'money',
        enabled: true,
      },
      {
        id: 'f2',
        name: 'Omar',
        field: 'from',
        contains: 'omar',
        action: 'archive',
        enabled: false,
      },
    ]
    const [made] = arrive([], { ...arrival, conversationId: undefined }, NOW, 'x2', ME, filters)
    expect(made).toMatchObject({ id: 'c-x2', labels: ['money'], place: 'inbox' })
  })

  it('applies a filter to the newest received message only', () => {
    const filter: Filter = {
      id: 'f',
      name: 'Drawings',
      field: 'subject',
      contains: 'drawings',
      action: 'star',
      enabled: true,
    }
    expect(applyFilters(conversation('a'), [filter]).starred).toBe(true)
    const mine = conversation('b', { messages: [message('m', { state: 'sent', from: ME })] })
    expect(applyFilters(mine, [filter]).starred).toBe(false)
  })
})

describe('rows', () => {
  it('names one correspondent in full and several by first name', () => {
    expect(correspondents(conversation('a'), ME.name)).toBe('Ida Brandt')
    const three = conversation('b', {
      messages: [
        message('m1'),
        message('m2', { from: ME, state: 'sent' }),
        message('m3', { from: OMAR }),
      ],
    })
    expect(correspondents(three, ME.name)).toBe('Ida, me, Omar')
  })

  it('names a conversation only the person wrote in by who it is to', () => {
    const sent = conversation('a', {
      messages: [message('m1', { from: ME, to: [IDA], state: 'sent' })],
    })
    expect(correspondents(sent, ME.name)).toBe('To Ida Brandt')
  })

  it('moves on to the next row, or the one before at the end', () => {
    expect(neighbour(['a', 'b', 'c'], 'b', 'next')).toBe('c')
    expect(neighbour(['a', 'b', 'c'], 'c', 'next')).toBe('b')
    expect(neighbour(['a'], 'a', 'next')).toBeNull()
    expect(neighbour(['a'], 'z', 'next')).toBeNull()
  })
})
