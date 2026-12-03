import type { Conversation, Message } from '../data/types'

/**
 * A conversation is a tree. Editing an earlier message, retrying and regenerating each add a
 * message beside an older one, under the same parent, and both stay. The thread a person reads is
 * the path from the first message to the conversation's leaf.
 */

const byId = (conversation: Conversation, id: string | null): Message | undefined =>
  id === null ? undefined : conversation.messages.find((message) => message.id === id)

/** The messages of the branch being read, first to last. */
export function thread(conversation: Conversation): Message[] {
  const out: Message[] = []
  let at = byId(conversation, conversation.leafId)
  // The bound stops a tree that names itself as its own parent.
  for (let guard = conversation.messages.length; at !== undefined && guard > 0; guard -= 1) {
    out.push(at)
    at = byId(conversation, at.parentId)
  }
  return out.reverse()
}

/** The messages that share a parent with one, in the order they were written, itself included. */
export function siblings(conversation: Conversation, message: Message): Message[] {
  return conversation.messages.filter((other) => other.parentId === message.parentId)
}

/** The last message of the branch under one: at each step, the child written last. */
export function leafUnder(conversation: Conversation, id: string): string {
  let at = id
  for (let guard = conversation.messages.length; guard > 0; guard -= 1) {
    const children = conversation.messages.filter((message) => message.parentId === at)
    const last = children[children.length - 1]
    if (last === undefined) return at
    at = last.id
  }
  return at
}

/** The conversation reading the branch that holds a message. */
export function showBranch(conversation: Conversation, id: string): Conversation {
  if (byId(conversation, id) === undefined) return conversation
  return { ...conversation, leafId: leafUnder(conversation, id) }
}

/** The conversation with a message added under a parent, and read to it. */
export function append(conversation: Conversation, message: Message): Conversation {
  return {
    ...conversation,
    messages: [...conversation.messages, message],
    leafId: message.id,
    updatedAt: message.at,
  }
}

/** The conversation with one message replaced by what `change` makes of it. */
export function amend(
  conversation: Conversation,
  id: string,
  change: (message: Message) => Message,
): Conversation {
  let changed = false
  const messages = conversation.messages.map((message) => {
    if (message.id !== id) return message
    changed = true
    return change(message)
  })
  return changed ? { ...conversation, messages } : conversation
}

/** Where a message stands among the versions of its turn: its place from 1, and how many. */
export function standing(
  conversation: Conversation,
  message: Message,
): { place: number; count: number; previous: string | null; next: string | null } {
  const all = siblings(conversation, message)
  const index = all.findIndex((other) => other.id === message.id)
  return {
    place: index + 1,
    count: all.length,
    previous: all[index - 1]?.id ?? null,
    next: all[index + 1]?.id ?? null,
  }
}

/** The person's message a reply answers. */
export function promptOf(conversation: Conversation, reply: Message): Message | undefined {
  const parent = byId(conversation, reply.parentId)
  return parent?.role === 'user' ? parent : undefined
}

/** A reply still being written or waiting on an answer, anywhere in the conversation. */
export function running(conversation: Conversation): Message | undefined {
  return conversation.messages.find(
    (message) => message.status === 'streaming' || message.status === 'waiting',
  )
}

/** A title for a conversation from its first words: one line, cut at a word. */
export function titleFrom(text: string, limit = 48): string {
  const line = text.trim().split(/\s*\n\s*/)[0] ?? ''
  const clean = line.replace(/^\/\w+\s*/, '').replace(/\s+/g, ' ')
  if (clean.length <= limit) return clean.replace(/[.?!]+$/, '')
  const cut = clean.slice(0, limit)
  const space = cut.lastIndexOf(' ')
  return `${(space > 20 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, '')}…`
}
