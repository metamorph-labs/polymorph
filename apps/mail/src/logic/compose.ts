import {
  emptyRichText,
  isRichTextEmpty,
  type RichTextBlock,
  type RichTextDocument,
} from '@polymorph/engine/rich-text'

import type {
  AccountId,
  Contact,
  Conversation,
  Draft,
  DraftMode,
  Message,
  Party,
} from '../data/types'
import { isMine, latest } from './mailbox'

/**
 * What writing a message needs: who a reply goes to, what a draft starts as, whether an address
 * is one, and the message a draft becomes when it is sent.
 */

const ADDRESS = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/

/** Whether a string is an address a message can go to. */
export const isAddress = (text: string): boolean => ADDRESS.test(text.trim())

const sameAddress = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

/** The party an address names: the contact that has it, else the address under its own name. */
export function partyOf(email: string, contacts: readonly Contact[]): Party {
  const clean = email.trim()
  const contact = contacts.find((held) => sameAddress(held.email, clean))
  return { name: contact?.name ?? clean, email: contact?.email ?? clean }
}

/** The parties with no address twice. The first of each stays. */
export function distinct(parties: readonly Party[]): Party[] {
  const seen: string[] = []
  return parties.filter((party) => {
    const key = party.email.toLowerCase()
    if (seen.includes(key)) return false
    seen.push(key)
    return true
  })
}

const prefixed = (subject: string, prefix: 'Re' | 'Fwd'): string =>
  new RegExp(`^${prefix}:`, 'i').test(subject.trim()) ? subject : `${prefix}: ${subject}`

/** A conversation's subject as an answer of one kind carries it. */
export const subjectFor = (subject: string, mode: DraftMode): string =>
  mode === 'new' ? subject : prefixed(subject, mode === 'forward' ? 'Fwd' : 'Re')

/** Who a reply to `message` goes to. A reply to the person's own message goes to whom it went. */
export function replyRecipients(
  message: Message,
  mode: DraftMode,
  mine: readonly string[],
): { to: Party[]; cc: Party[] } {
  const notMe = (party: Party) => !mine.some((email) => sameAddress(email, party.email))
  if (mode === 'forward' || mode === 'new') return { to: [], cc: [] }
  const to = isMine(message) ? message.to : [message.from]
  if (mode === 'reply') return { to: distinct(to), cc: [] }
  const others = isMine(message) ? [] : message.to.filter(notMe)
  const everyone = distinct([...to, ...others])
  const cc = distinct(message.cc.filter(notMe)).filter(
    (party) => !everyone.some((held) => sameAddress(held.email, party.email)),
  )
  return { to: everyone, cc }
}

/** A signature under an empty first line, which is where the person writes. */
export function withSignature(signature: RichTextDocument): RichTextDocument {
  if (isRichTextEmpty(signature)) return emptyRichText()
  const lead: RichTextBlock = { type: 'paragraph', content: [] }
  return { ...signature, blocks: [lead, ...signature.blocks] }
}

export interface NewDraft {
  id: string
  at: string
  account: AccountId
  signature: RichTextDocument
  mine: readonly string[]
}

/** A draft that answers or forwards the newest message of a conversation, or one message of it. */
export function draftFor(
  conversation: Conversation,
  mode: Exclude<DraftMode, 'new'>,
  { id, at, mine }: NewDraft,
  messageId?: string,
): Draft {
  const message =
    conversation.messages.find((held) => held.id === messageId) ?? latest(conversation)
  const recipients =
    message === undefined ? { to: [], cc: [] } : replyRecipients(message, mode, mine)
  return {
    id,
    mode,
    conversationId: conversation.id,
    messageId: message?.id,
    account: conversation.account,
    ...recipients,
    subject: subjectFor(conversation.subject, mode),
    // An answer starts empty, so the caret is where the person writes. The signature is for a
    // new message.
    body: emptyRichText(),
    // A forward carries the files on. A reply does not, because its reader has them.
    attachments: mode === 'forward' ? (message?.attachments ?? []) : [],
    savedAt: at,
  }
}

/** An empty draft of a new message, to some people when the person asked to write to them. */
export function blankDraft({ id, at, account, signature }: NewDraft, to: Party[] = []): Draft {
  return {
    id,
    mode: 'new',
    account,
    to,
    cc: [],
    subject: '',
    body: withSignature(signature),
    attachments: [],
    savedAt: at,
  }
}

/** Whether a draft holds nothing the person wrote: a fresh one may be dropped without asking. */
export function isUntouched(draft: Draft, signature: RichTextDocument): boolean {
  const started = draft.mode === 'new' ? withSignature(signature) : emptyRichText()
  return (
    draft.to.length === 0 &&
    draft.cc.length === 0 &&
    (draft.mode !== 'new' || draft.subject === '') &&
    (draft.mode === 'forward' || draft.attachments.length === 0) &&
    JSON.stringify(draft.body.blocks) === JSON.stringify(started.blocks)
  )
}

/** What stops a draft from being sent, as a key of the product's words, or null. */
export function sendProblem(draft: Draft): 'noRecipient' | 'noSubject' | null {
  if (draft.to.length + draft.cc.length === 0) return 'noRecipient'
  if (draft.subject.trim() === '') return 'noSubject'
  return null
}

/**
 * The message a draft becomes. It waits out the undo window as `sending`, or for `sendAt` as
 * `scheduled`. A reply quotes the message it answers.
 */
export function messageFrom(
  draft: Draft,
  from: Party,
  at: string,
  answered: Message | undefined,
  sendAt?: string,
): Message {
  return {
    id: `m-${draft.id}`,
    from,
    to: draft.to,
    cc: draft.cc,
    at,
    body: draft.body,
    quoted:
      answered === undefined
        ? undefined
        : { from: answered.from, at: answered.at, body: answered.body },
    attachments: draft.attachments,
    read: true,
    state: sendAt === undefined ? 'sending' : 'scheduled',
    sendAt,
  }
}
