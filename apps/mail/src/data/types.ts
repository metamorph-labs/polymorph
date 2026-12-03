import type { RichTextDocument } from '@polymorph/engine/rich-text'

/** The two addresses the person reads in one mailbox. */
export type AccountId = 'work' | 'personal'

export interface Account {
  id: AccountId
  /** The word the product uses for the address: "Work". */
  label: string
  email: string
}

/** Where a conversation rests. Sent, drafts, starred, snoozed and scheduled are views, not places. */
export type Place = 'inbox' | 'archive' | 'trash'

/** A badge tone a label wears. */
export type LabelTone = 'neutral' | 'accent' | 'info' | 'success' | 'warning' | 'danger'

export interface Label {
  id: string
  name: string
  tone: LabelTone
}

/** Someone a message is from or to. The address identifies them, and a contact may share it. */
export interface Party {
  name: string
  email: string
}

export type AttachmentKind = 'picture' | 'pdf' | 'sheet' | 'document' | 'archive' | 'calendar'

export interface Attachment {
  id: string
  name: string
  kind: AttachmentKind
  /** Bytes. */
  size: number
  /** For a picture: the name of its drawing in `src/art`, without the extension. */
  art?: string
  /** For a picture: what it shows, its alternative text. */
  alt?: string
}

/**
 * `received` came from someone else. `sent` left the outbox. `sending` waits out the undo window,
 * and `scheduled` waits for `sendAt`.
 */
export type MessageState = 'received' | 'sent' | 'sending' | 'scheduled'

export interface Message {
  id: string
  from: Party
  to: Party[]
  cc: Party[]
  /** When it was sent or received, as an ISO instant. For `scheduled`, when it was written. */
  at: string
  body: RichTextDocument
  /** The message this one answers, quoted under the body. */
  quoted?: { from: Party; at: string; body: RichTextDocument }
  attachments: Attachment[]
  read: boolean
  state: MessageState
  /** For `scheduled`: the instant it leaves. */
  sendAt?: string
}

export interface Conversation {
  id: string
  account: AccountId
  subject: string
  messages: Message[]
  labels: string[]
  starred: boolean
  place: Place
  /** An ISO instant. While it is in the future the conversation is out of the inbox. */
  snoozedUntil?: string
  /** The conversation came back from a snooze and has not been opened since. */
  returned?: boolean
  /** The seeded conversation whose body fails to load until the person tries again. */
  fails?: boolean
}

export type DraftMode = 'new' | 'reply' | 'replyAll' | 'forward'

export interface Draft {
  id: string
  mode: DraftMode
  /** The conversation a reply or a forward belongs to. */
  conversationId?: string
  /** The message it answers or forwards. */
  messageId?: string
  account: AccountId
  to: Party[]
  cc: Party[]
  subject: string
  body: RichTextDocument
  attachments: Attachment[]
  /** An ISO instant. */
  savedAt: string
}

export type ContactKind = 'work' | 'personal'

export interface Contact {
  id: string
  name: string
  email: string
  company: string
  role: string
  phone: string
  notes: string
  favourite: boolean
  kind: ContactKind
}

export type FilterField = 'from' | 'subject' | 'body'
export type FilterAction = 'label' | 'star' | 'archive' | 'read'

export interface Filter {
  id: string
  name: string
  field: FilterField
  /** The text the field holds, compared without case. */
  contains: string
  action: FilterAction
  /** For `label`: the label it applies. */
  labelId?: string
  enabled: boolean
}

export interface OutOfOffice {
  on: boolean
  /** ISO dates, both inclusive. */
  start: string
  end: string
  subject: string
  message: string
}

export type AfterArchive = 'next' | 'previous' | 'list'
export type Density = 'compact' | 'standard' | 'comfortable'

export interface Preferences {
  name: string
  /** Seconds a sent message waits before it leaves. */
  undoSeconds: 5 | 10 | 20
  markReadOnOpen: boolean
  afterArchive: AfterArchive
  /** Whether the scripted correspondents answer. */
  liveReplies: boolean
  density: Density | 'system'
  signatures: Record<AccountId, RichTextDocument>
  outOfOffice: OutOfOffice
  /** The mailbox list's share of the split, where the person last left it. Absent until they move it. */
  listShare?: number
}

/** A message that arrives during the session: into a seeded conversation, or as a new one. */
export interface Arrival {
  /** The conversation it joins. Absent for a new conversation. */
  conversationId?: string
  account: AccountId
  subject: string
  from: Party
  body: RichTextDocument
  attachments: Attachment[]
  labels: string[]
}

/** A stand-in account the sign-in page offers. */
export interface Persona {
  id: string
  name: string
  role: string
  accounts: Record<AccountId, Account>
}

/** Everything the app starts from, resolved against one instant. */
export interface Seed {
  product: { name: string; tagline: string }
  personas: Persona[]
  labels: Label[]
  contacts: Contact[]
  conversations: Conversation[]
  drafts: Draft[]
  filters: Filter[]
  preferences: Preferences
  /** In the order they arrive. */
  arrivals: Arrival[]
  /** Lines a scripted correspondent answers with, chosen by the conversation. */
  replies: string[]
  /** The instant the seed was resolved against. */
  now: string
}
