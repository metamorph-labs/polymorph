import { richTextExcerpt } from '@polymorph/engine/rich-text'

import type { AccountId, Arrival, Conversation, Filter, Message, Party, Place } from '../data/types'
import type { Folder, View } from '../router'

/**
 * The mailbox's rules: which conversations a view holds, in what order, what a row says about
 * one, and what each act does to it. Every function is pure and takes the instant it reads the
 * clock at, so a test gives the instant it wants.
 */

/** Which account's mail a view shows. */
export type AccountFilter = AccountId | 'all'

const SNIPPET_LENGTH = 70

/** Whether the person wrote the message. */
export const isMine = (message: Message): boolean => message.state !== 'received'

/** The messages that have left or arrived: everything but one that waits for its time. */
export const delivered = (conversation: Conversation): Message[] =>
  conversation.messages.filter((message) => message.state !== 'scheduled')

/** The message a row is about: the newest delivered one, or the only one when all wait. */
export function latest(conversation: Conversation): Message | undefined {
  const done = delivered(conversation)
  return done[done.length - 1] ?? conversation.messages[conversation.messages.length - 1]
}

/** The instant a conversation sorts by. */
export const latestAt = (conversation: Conversation): string => latest(conversation)?.at ?? ''

export const isUnread = (conversation: Conversation): boolean =>
  conversation.messages.some((message) => message.state === 'received' && !message.read)

export const isSnoozed = (conversation: Conversation, now: string): boolean =>
  conversation.snoozedUntil !== undefined && conversation.snoozedUntil > now

export const hasScheduled = (conversation: Conversation): boolean =>
  conversation.messages.some((message) => message.state === 'scheduled')

export const hasAttachments = (conversation: Conversation): boolean =>
  conversation.messages.some((message) => message.attachments.length > 0)

/** Whether a folder holds a conversation at `now`. Drafts are not conversations. */
export function inFolder(conversation: Conversation, folder: Folder, now: string): boolean {
  const trashed = conversation.place === 'trash'
  switch (folder) {
    case 'inbox':
      return conversation.place === 'inbox' && !isSnoozed(conversation, now)
    case 'starred':
      return conversation.starred && !trashed
    case 'snoozed':
      return isSnoozed(conversation, now) && !trashed
    case 'scheduled':
      return hasScheduled(conversation) && !trashed
    case 'sent':
      return (
        !trashed &&
        conversation.messages.some(
          (message) => message.state === 'sent' || message.state === 'sending',
        )
      )
    case 'archive':
      return conversation.place === 'archive'
    case 'trash':
      return trashed
    case 'all':
      return !trashed
    case 'drafts':
      return false
  }
}

/** The conversations a view holds, newest first. */
export function conversationsIn(
  conversations: readonly Conversation[],
  view: View,
  now: string,
  account: AccountFilter = 'all',
): Conversation[] {
  return conversations
    .filter((conversation) => account === 'all' || conversation.account === account)
    .filter((conversation) =>
      view.kind === 'folder'
        ? inFolder(conversation, view.folder, now)
        : conversation.labels.includes(view.labelId) && conversation.place !== 'trash',
    )
    .sort((a, b) => (latestAt(a) < latestAt(b) ? 1 : latestAt(a) > latestAt(b) ? -1 : 0))
}

/** How many conversations in the inbox hold an unread message. */
export function unreadIn(
  conversations: readonly Conversation[],
  view: View,
  now: string,
  account: AccountFilter = 'all',
): number {
  return conversationsIn(conversations, view, now, account).filter(isUnread).length
}

const firstName = (name: string): string => name.split(' ')[0] ?? name

/** Who a conversation is with: full name for one person, first names for several. */
export function correspondents(conversation: Conversation, me: string): string {
  const names: string[] = []
  for (const message of conversation.messages) {
    const name = isMine(message) ? me : message.from.name
    if (!names.includes(name)) names.push(name)
  }
  const [only] = names
  if (names.length === 1 && only !== undefined) return only === me ? toLine(conversation) : only
  return names.map((name) => (name === me ? 'me' : firstName(name))).join(', ')
}

/** A conversation only the person wrote in is named by who it is to. */
function toLine(conversation: Conversation): string {
  const first = conversation.messages[0]
  const to = first?.to.map((party) => party.name) ?? []
  return to.length === 0 ? 'me' : `To ${to.join(', ')}`
}

/** One line of the newest message's text. */
export function snippet(conversation: Conversation): string {
  const message = latest(conversation)
  return message === undefined ? '' : richTextExcerpt(message.body, SNIPPET_LENGTH)
}

/** The person a row's avatar shows: the newest sender who is not the person, else the first addressee. */
export function face(conversation: Conversation): Party | undefined {
  const received = conversation.messages.findLast((message) => !isMine(message))
  return received?.from ?? conversation.messages[0]?.to[0]
}

/** What one act does to a conversation. */
export type Change =
  | { kind: 'move'; place: Place }
  | { kind: 'read'; read: boolean }
  | { kind: 'star'; starred: boolean }
  | { kind: 'snooze'; until: string | null }
  | { kind: 'label'; labelId: string; on: boolean }

/** A conversation after one act. A move ends a snooze, because the person has dealt with it. */
export function change(conversation: Conversation, act: Change): Conversation {
  switch (act.kind) {
    case 'move': {
      const { snoozedUntil: _ends, returned: _back, ...rest } = conversation
      return { ...rest, place: act.place }
    }
    case 'read':
      return {
        ...conversation,
        returned: act.read ? undefined : conversation.returned,
        messages: markRead(conversation.messages, act.read),
      }
    case 'star':
      return { ...conversation, starred: act.starred }
    case 'snooze': {
      const { snoozedUntil: _ends, returned: _back, ...rest } = conversation
      return act.until === null ? rest : { ...rest, place: 'inbox', snoozedUntil: act.until }
    }
    case 'label': {
      const without = conversation.labels.filter((id) => id !== act.labelId)
      return { ...conversation, labels: act.on ? [...without, act.labelId] : without }
    }
  }
}

/** Read marks every received message. Unread marks the newest received one, which is what a row shows. */
function markRead(messages: Message[], read: boolean): Message[] {
  if (read) return messages.map((message) => (message.read ? message : { ...message, read: true }))
  const last = messages.findLastIndex((message) => message.state === 'received')
  return messages.map((message, at) => (at === last ? { ...message, read: false } : message))
}

/** Whether a filter's condition holds for a message with a subject. */
export function filterMatches(filter: Filter, subject: string, message: Message): boolean {
  const needle = filter.contains.trim().toLowerCase()
  if (!filter.enabled || needle === '') return false
  const hay =
    filter.field === 'from'
      ? `${message.from.name} ${message.from.email}`
      : filter.field === 'subject'
        ? subject
        : richTextExcerpt(message.body, 10_000)
  return hay.toLowerCase().includes(needle)
}

/** A conversation after every filter that matches its newest received message has acted. */
export function applyFilters(conversation: Conversation, filters: readonly Filter[]): Conversation {
  const message = conversation.messages.findLast((held) => held.state === 'received')
  if (message === undefined) return conversation
  return filters
    .filter((filter) => filterMatches(filter, conversation.subject, message))
    .reduce((held, filter) => {
      switch (filter.action) {
        case 'label':
          return filter.labelId === undefined
            ? held
            : change(held, { kind: 'label', labelId: filter.labelId, on: true })
        case 'star':
          return change(held, { kind: 'star', starred: true })
        case 'archive':
          return held.place === 'inbox' ? change(held, { kind: 'move', place: 'archive' }) : held
        case 'read':
          return change(held, { kind: 'read', read: true })
      }
    }, conversation)
}

/**
 * The conversations after a message arrives at `at`: into the conversation it names, which
 * returns to the inbox, or as a new one. The filters act on the result.
 */
export function arrive(
  conversations: readonly Conversation[],
  arrival: Arrival,
  at: string,
  id: string,
  me: Party,
  filters: readonly Filter[],
): Conversation[] {
  const message: Message = {
    id: `m-${id}`,
    from: arrival.from,
    to: [me],
    cc: [],
    at,
    body: arrival.body,
    attachments: arrival.attachments,
    read: false,
    state: 'received',
  }
  const target = conversations.find((held) => held.id === arrival.conversationId)
  if (target === undefined) {
    const made: Conversation = {
      id: `c-${id}`,
      account: arrival.account,
      subject: arrival.subject,
      messages: [message],
      labels: arrival.labels,
      starred: false,
      place: 'inbox',
    }
    return [applyFilters(made, filters), ...conversations]
  }
  const previous = latest(target)
  const quoted =
    previous === undefined
      ? undefined
      : { from: previous.from, at: previous.at, body: previous.body }
  const { snoozedUntil: _ends, ...rest } = target
  const joined: Conversation = {
    ...rest,
    place: target.place === 'trash' ? 'trash' : 'inbox',
    messages: [...target.messages, { ...message, quoted }],
  }
  return conversations.map((held) => (held.id === target.id ? applyFilters(joined, filters) : held))
}

/**
 * The conversations at `now`: a snooze that has ended returns its conversation to the inbox, and
 * a scheduled message whose time has come is sent.
 */
export function settle(conversations: readonly Conversation[], now: string): Conversation[] {
  let changed = false
  const next = conversations.map((conversation) => {
    let held = conversation
    if (held.snoozedUntil !== undefined && held.snoozedUntil <= now) {
      const { snoozedUntil: _ends, ...rest } = held
      held = { ...rest, returned: true }
    }
    if (
      held.messages.some(
        (message) =>
          message.state === 'scheduled' && message.sendAt !== undefined && message.sendAt <= now,
      )
    ) {
      held = {
        ...held,
        messages: held.messages.map((message) =>
          message.state === 'scheduled' && message.sendAt !== undefined && message.sendAt <= now
            ? { ...message, state: 'sent', at: message.sendAt, sendAt: undefined }
            : message,
        ),
      }
    }
    if (held !== conversation) changed = true
    return held
  })
  return changed ? next : (conversations as Conversation[])
}

/** The conversation after the one at `id` in a list, or before it, for moving on after an act. */
export function neighbour(
  ids: readonly string[],
  id: string,
  direction: 'next' | 'previous',
): string | null {
  const at = ids.indexOf(id)
  if (at === -1) return null
  const step = direction === 'next' ? 1 : -1
  return ids[at + step] ?? ids[at - step] ?? null
}
