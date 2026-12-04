import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react'

import { richTextFromText } from '@polymorph/engine/rich-text'

import { buildSeed, PERSONAS } from '../data/seed'
import type {
  AccountId,
  Arrival,
  Contact,
  Conversation,
  Draft,
  Filter,
  Label,
  Message,
  Party,
  Persona,
  Preferences,
  Seed,
} from '../data/types'
import { isUntouched, messageFrom } from '../logic/compose'
import {
  applyFilters,
  arrive,
  change,
  settle,
  type AccountFilter,
  type Change,
} from '../logic/mailbox'

/**
 * Everything the person changes: the mailbox, the drafts, the contacts, the labels, the filters
 * and the preferences. It starts from the seed, lives in `localStorage` and survives a reload.
 * What belongs to one sitting (the ticked rows, the last act that can be undone) is not stored.
 */

/** What an undo puts back. */
export interface Undo {
  /** The conversations as they were before the act. */
  conversations: Conversation[]
  contact?: Contact
}

export interface MailState {
  signedIn: boolean
  persona: Persona | null
  labels: Label[]
  contacts: Contact[]
  conversations: Conversation[]
  drafts: Draft[]
  filters: Filter[]
  preferences: Preferences | null
  /** Messages still to arrive, first first. */
  arrivals: Arrival[]
  replies: string[]
  /** Whose mail the lists show. */
  account: AccountFilter
  recentSearches: string[]
  /** The drafts of messages that wait to leave, by message, so an undo gives the draft back. */
  outbox: Record<string, Draft>
  /** The instant the state was last settled against. */
  now: string
  selection: string[]
  undo: Undo | null
  /** Whether the mailbox has loaded once in this sitting. */
  loaded: boolean
}

export type Action =
  | { type: 'signIn'; seed: Seed }
  | { type: 'signOut' }
  | { type: 'loaded' }
  | { type: 'tick'; now: string }
  | { type: 'triage'; ids: string[]; change: Change; silent?: boolean }
  | { type: 'undo' }
  | { type: 'purge'; ids: string[] }
  | { type: 'select'; ids: string[] }
  | { type: 'toggle'; id: string }
  | { type: 'account'; account: AccountFilter }
  | { type: 'retry'; id: string }
  | { type: 'saveDraft'; draft: Draft }
  | { type: 'discardDraft'; id: string }
  | { type: 'send'; draftId: string; at: string; sendAt?: string }
  | { type: 'deliver'; messageId: string; at: string }
  | { type: 'unsend'; messageId: string }
  | { type: 'arrive'; arrival?: Arrival; at: string; id: string }
  | { type: 'saveContact'; contact: Contact }
  | { type: 'deleteContact'; id: string }
  | { type: 'saveLabel'; label: Label }
  | { type: 'deleteLabel'; id: string }
  | { type: 'saveFilter'; filter: Filter }
  | { type: 'deleteFilter'; id: string }
  | { type: 'runFilters' }
  | { type: 'preferences'; patch: Partial<Preferences> }
  | { type: 'searched'; query: string }

const RECENT_SEARCHES = 6

export function signedOut(now: string): MailState {
  return {
    signedIn: false,
    persona: null,
    labels: [],
    contacts: [],
    conversations: [],
    drafts: [],
    filters: [],
    preferences: null,
    arrivals: [],
    replies: [],
    account: 'all',
    recentSearches: [],
    outbox: {},
    now,
    selection: [],
    undo: null,
    loaded: false,
  }
}

/** The state a seed starts, signed in as its persona. */
export function fromSeed(seed: Seed, personaId: string): MailState {
  return {
    ...signedOut(seed.now),
    signedIn: true,
    persona: seed.personas.find((persona) => persona.id === personaId) ?? seed.personas[0] ?? null,
    labels: seed.labels,
    contacts: seed.contacts,
    conversations: seed.conversations,
    drafts: seed.drafts,
    filters: seed.filters,
    preferences: seed.preferences,
    arrivals: seed.arrivals,
    replies: seed.replies,
  }
}

/** The person as the sender of mail from one of their addresses. */
/** The drafts that hold something: a new message nobody has written in is not listed. */
export function writtenDrafts(state: MailState): Draft[] {
  const signatures = state.preferences?.signatures
  return state.drafts.filter(
    (draft) =>
      draft.mode !== 'new' ||
      signatures === undefined ||
      !isUntouched(draft, signatures[draft.account]),
  )
}

export function meAs(state: MailState, account: AccountId): Party {
  return {
    name: state.preferences?.name ?? state.persona?.name ?? '',
    email: state.persona?.accounts[account].email ?? '',
  }
}

/** Every address that is the person's. */
export function myAddresses(state: MailState): string[] {
  return state.persona === null ? [] : Object.values(state.persona.accounts).map((a) => a.email)
}

const replaceById = <Item extends { id: string }>(items: Item[], item: Item): Item[] =>
  items.some((held) => held.id === item.id)
    ? items.map((held) => (held.id === item.id ? item : held))
    : [...items, item]

function ownerOf(conversations: Conversation[], messageId: string): Conversation | undefined {
  return conversations.find((held) => held.messages.some((message) => message.id === messageId))
}

/** Whether today falls in the out-of-office reply's dates. */
export function isAway(preferences: Preferences | null, now: string): boolean {
  if (preferences === null || !preferences.outOfOffice.on) return false
  const today = now.slice(0, 10)
  return preferences.outOfOffice.start <= today && today <= preferences.outOfOffice.end
}

/** The out-of-office reply, added once to a conversation that has just received a message. */
function autoReply(conversation: Conversation, state: MailState, at: string): Conversation {
  const preferences = state.preferences
  const received = conversation.messages[conversation.messages.length - 1]
  if (preferences === null || received === undefined || !isAway(preferences, at)) {
    return conversation
  }
  const id = `${received.id}-away`
  if (conversation.messages.some((message) => message.id.endsWith('-away'))) return conversation
  const reply: Message = {
    id,
    from: meAs(state, conversation.account),
    to: [received.from],
    cc: [],
    at,
    body: richTextFromText(preferences.outOfOffice.message),
    attachments: [],
    read: true,
    state: 'sent',
  }
  return { ...conversation, messages: [...conversation.messages, reply] }
}

export function reduce(state: MailState, action: Action): MailState {
  switch (action.type) {
    case 'signIn': {
      const persona = action.seed.personas[0]
      return persona === undefined ? state : { ...fromSeed(action.seed, persona.id), loaded: false }
    }
    case 'signOut':
      return { ...state, signedIn: false, selection: [], undo: null, loaded: false }
    case 'loaded':
      return { ...state, loaded: true }
    case 'tick': {
      const conversations = settle(state.conversations, action.now)
      return conversations === state.conversations && action.now === state.now
        ? state
        : { ...state, conversations, now: action.now }
    }
    case 'triage': {
      const before = state.conversations.filter((held) => action.ids.includes(held.id))
      if (before.length === 0) return state
      return {
        ...state,
        conversations: state.conversations.map((held) =>
          action.ids.includes(held.id) ? change(held, action.change) : held,
        ),
        undo: action.silent === true ? state.undo : { conversations: before },
        // A conversation that leaves its place leaves the ticked set with it.
        selection:
          action.change.kind === 'move' || action.change.kind === 'snooze'
            ? state.selection.filter((id) => !action.ids.includes(id))
            : state.selection,
      }
    }
    case 'undo': {
      if (state.undo === null) return state
      const { conversations: before, contact } = state.undo
      const held = state.conversations.map((now) => before.find((was) => was.id === now.id) ?? now)
      const gone = before.filter((was) => !held.some((now) => now.id === was.id))
      return {
        ...state,
        conversations: [...gone, ...held],
        contacts: contact === undefined ? state.contacts : [...state.contacts, contact],
        undo: null,
      }
    }
    case 'purge':
      return {
        ...state,
        conversations: state.conversations.filter((held) => !action.ids.includes(held.id)),
        selection: state.selection.filter((id) => !action.ids.includes(id)),
        undo: null,
      }
    case 'select':
      return { ...state, selection: action.ids }
    case 'toggle':
      return {
        ...state,
        selection: state.selection.includes(action.id)
          ? state.selection.filter((id) => id !== action.id)
          : [...state.selection, action.id],
      }
    case 'account':
      return { ...state, account: action.account, selection: [] }
    case 'retry':
      return {
        ...state,
        conversations: state.conversations.map((held) => {
          if (held.id !== action.id) return held
          const { fails: _fails, ...rest } = held
          return rest
        }),
      }
    case 'saveDraft':
      return { ...state, drafts: replaceById(state.drafts, action.draft) }
    case 'discardDraft':
      return { ...state, drafts: state.drafts.filter((held) => held.id !== action.id) }
    case 'send': {
      const draft = state.drafts.find((held) => held.id === action.draftId)
      if (draft === undefined) return state
      const target = state.conversations.find((held) => held.id === draft.conversationId)
      // A reply quotes the message it answers, and a forward carries the message it passes on.
      const answered = target?.messages.find((message) => message.id === draft.messageId)
      const message = messageFrom(
        draft,
        meAs(state, draft.account),
        action.at,
        answered,
        action.sendAt,
      )
      const conversations =
        target === undefined || draft.mode === 'forward'
          ? [
              {
                id: `c-${draft.id}`,
                account: draft.account,
                subject: draft.subject,
                messages: [message],
                labels: draft.mode === 'forward' ? (target?.labels ?? []) : [],
                starred: false,
                // A conversation only the person has written in is not in the inbox.
                place: 'archive' as const,
              },
              ...state.conversations,
            ]
          : state.conversations.map((held) =>
              held.id === target.id ? { ...held, messages: [...held.messages, message] } : held,
            )
      return {
        ...state,
        conversations,
        drafts: state.drafts.filter((held) => held.id !== draft.id),
        outbox: { ...state.outbox, [message.id]: draft },
      }
    }
    case 'deliver': {
      const { [action.messageId]: _sent, ...outbox } = state.outbox
      return {
        ...state,
        outbox,
        conversations: state.conversations.map((held) =>
          held.messages.some((message) => message.id === action.messageId)
            ? {
                ...held,
                messages: held.messages.map((message) =>
                  message.id === action.messageId
                    ? { ...message, state: 'sent', at: action.at, sendAt: undefined }
                    : message,
                ),
              }
            : held,
        ),
      }
    }
    case 'unsend': {
      const owner = ownerOf(state.conversations, action.messageId)
      const message = owner?.messages.find((held) => held.id === action.messageId)
      if (owner === undefined || message === undefined || message.state === 'sent') return state
      const { [action.messageId]: kept, ...outbox } = state.outbox
      const draft: Draft = kept ?? {
        id: action.messageId.replace(/^m-/, ''),
        mode: owner.messages.length === 1 ? 'new' : 'reply',
        conversationId: owner.messages.length === 1 ? undefined : owner.id,
        account: owner.account,
        to: message.to,
        cc: message.cc,
        subject: owner.subject,
        body: message.body,
        attachments: message.attachments,
        savedAt: state.now,
      }
      const rest = owner.messages.filter((held) => held.id !== action.messageId)
      return {
        ...state,
        outbox,
        drafts: replaceById(state.drafts, draft),
        conversations:
          rest.length === 0
            ? state.conversations.filter((held) => held.id !== owner.id)
            : state.conversations.map((held) =>
                held.id === owner.id ? { ...held, messages: rest } : held,
              ),
      }
    }
    case 'arrive': {
      const arrival = action.arrival ?? state.arrivals[0]
      if (arrival === undefined || state.persona === null) return state
      const me = meAs(state, arrival.account)
      const arrived = arrive(state.conversations, arrival, action.at, action.id, me, state.filters)
      const id = arrival.conversationId ?? `c-${action.id}`
      return {
        ...state,
        arrivals: action.arrival === undefined ? state.arrivals.slice(1) : state.arrivals,
        conversations: arrived.map((held) =>
          held.id === id || (arrival.conversationId === undefined && held.id === `c-${action.id}`)
            ? autoReply(held, state, action.at)
            : held,
        ),
      }
    }
    case 'saveContact':
      return { ...state, contacts: replaceById(state.contacts, action.contact) }
    case 'deleteContact': {
      const contact = state.contacts.find((held) => held.id === action.id)
      return contact === undefined
        ? state
        : {
            ...state,
            contacts: state.contacts.filter((held) => held.id !== action.id),
            undo: { conversations: [], contact },
          }
    }
    case 'saveLabel':
      return { ...state, labels: replaceById(state.labels, action.label) }
    case 'deleteLabel':
      return {
        ...state,
        labels: state.labels.filter((held) => held.id !== action.id),
        conversations: state.conversations.map((held) =>
          held.labels.includes(action.id)
            ? { ...held, labels: held.labels.filter((id) => id !== action.id) }
            : held,
        ),
        filters: state.filters.filter((held) => held.labelId !== action.id),
      }
    case 'saveFilter':
      return { ...state, filters: replaceById(state.filters, action.filter) }
    case 'deleteFilter':
      return { ...state, filters: state.filters.filter((held) => held.id !== action.id) }
    case 'runFilters': {
      const before: Conversation[] = []
      const conversations = state.conversations.map((held) => {
        if (held.place !== 'inbox') return held
        const next = applyFilters(held, state.filters)
        if (JSON.stringify(next) === JSON.stringify(held)) return held
        before.push(held)
        return next
      })
      return before.length === 0
        ? { ...state, undo: null }
        : { ...state, conversations, undo: { conversations: before } }
    }
    case 'preferences':
      return state.preferences === null
        ? state
        : { ...state, preferences: { ...state.preferences, ...action.patch } }
    case 'searched': {
      const query = action.query.trim()
      if (query === '') return state
      return {
        ...state,
        recentSearches: [
          query,
          ...state.recentSearches.filter((held) => held.toLowerCase() !== query.toLowerCase()),
        ].slice(0, RECENT_SEARCHES),
      }
    }
  }
}

const STORED = 'sorrel:mailbox:v1'

type Stored = Omit<MailState, 'selection' | 'undo' | 'loaded'>

/** The stored mailbox, or null when there is none or storage is refused. */
export function readStored(): Stored | null {
  try {
    const text = window.localStorage.getItem(STORED)
    if (text === null) return null
    const stored = JSON.parse(text) as Stored
    return Array.isArray(stored.conversations) ? stored : null
  } catch {
    return null
  }
}

function writeStored(state: MailState): void {
  const { selection: _ticked, undo: _undo, loaded: _loaded, ...stored } = state
  try {
    window.localStorage.setItem(STORED, JSON.stringify(stored satisfies Stored))
  } catch {
    // Storage is full or refused. The sitting still holds the mailbox.
  }
}

/**
 * A stored mailbox as a sitting starts with it. A message that was waiting out its undo window
 * when the page closed has left, because its Undo left with the page.
 */
function revive(stored: Stored, now: string): MailState {
  const conversations = stored.conversations.map((held) =>
    held.messages.some((message) => message.state === 'sending')
      ? {
          ...held,
          messages: held.messages.map((message) =>
            message.state === 'sending' ? { ...message, state: 'sent' as const } : message,
          ),
        }
      : held,
  )
  return {
    ...stored,
    conversations: settle(conversations, now),
    outbox: {},
    now,
    selection: [],
    undo: null,
    loaded: false,
  }
}

/** How long the app's own waits last, in milliseconds. A test passes short ones. */
export interface Pace {
  /** The mailbox's first load in a sitting, and a refresh. */
  loadMs: number
  /** The undo window of a send. Absent means the person's preference. */
  undoMs?: number
  /** How long a correspondent takes to answer. */
  replyMs: number
  /** How long after the mailbox loads the first message arrives. Zero means none arrives by itself. */
  arrivalMs: number
  /** How often the clock is read. */
  tickMs: number
}

export const REAL_PACE: Pace = { loadMs: 650, replyMs: 9000, arrivalMs: 25_000, tickMs: 15_000 }

/** What the provider tells the app has happened by itself, so the app can say so. */
export type Happening =
  | { kind: 'sent'; conversationId: string }
  | { kind: 'arrived'; conversationId: string; from: string; subject: string }

export interface Mail {
  state: MailState
  dispatch: (action: Action) => void
  /** The instant the views are drawn against. */
  now: string
  pace: Pace
  /** An id nothing else has, with a prefix that says what it names. */
  newId: (prefix: string) => string
  /** The clock, as an ISO instant. */
  clock: () => string
  /** Signs in as a stand-in account, with its mailbox as seeded now. */
  signIn: (personaId: string) => void
  /** Puts the signed-in account's mailbox back as seeded. */
  reset: () => void
  /** Brings the next waiting message in, as a refresh does. Returns whether one came. */
  fetchNext: () => boolean
}

const MailContext = createContext<Mail | null>(null)

export interface MailProviderProps {
  /** Makes the seed for a persona. A test passes one resolved against a fixed instant. */
  makeSeed?: (personaId: string) => Seed
  /** The state to start in, over the stored or seeded one. A test passes a signed-in one. */
  initial?: Partial<MailState>
  pace?: Pace
  /** The clock. A test passes a fixed one. */
  clock?: () => string
  /** Told when a message leaves or arrives by itself. */
  onHappening?: (happening: Happening) => void
  children: ReactNode
}

const realClock = () => new Date().toISOString()
const realSeed = (personaId: string) => buildSeed(realClock(), personaId)

let serial = 0

export function MailProvider({
  makeSeed = realSeed,
  initial,
  pace = REAL_PACE,
  clock = realClock,
  onHappening,
  children,
}: MailProviderProps) {
  const [state, dispatch] = useReducer(reduce, undefined, (): MailState => {
    const stored = readStored()
    const base =
      stored !== null
        ? revive(stored, clock())
        : initial?.signedIn === true
          ? fromSeed(makeSeed('maya'), 'maya')
          : firstState(makeSeed, clock())
    return { ...base, ...initial }
  })

  // Stored a moment after the last change, and at once when the page is hidden.
  const latest = useRef(state)
  useEffect(() => {
    latest.current = state
    const timer = setTimeout(() => writeStored(state), 250)
    return () => clearTimeout(timer)
  }, [state])
  useEffect(() => {
    const flush = () => writeStored(latest.current)
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])

  const told = useRef(onHappening)
  useEffect(() => {
    told.current = onHappening
  }, [onHappening])

  // The clock: a snooze ends and a scheduled message leaves when its instant passes.
  useEffect(() => {
    if (!state.signedIn) return undefined
    const timer = setInterval(() => dispatch({ type: 'tick', now: clock() }), pace.tickMs)
    return () => clearInterval(timer)
  }, [state.signedIn, clock, pace.tickMs])

  const newId = useMemo(
    () => (prefix: string) => {
      serial += 1
      return `${prefix}-${Date.now().toString(36)}${serial.toString(36)}`
    },
    [],
  )

  // Each message inside its undo window has one timer. When it ends the message leaves, and a
  // correspondent who is a contact answers a little later.
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const replyTimers = useRef(new Set<ReturnType<typeof setTimeout>>())
  const sending = state.conversations.flatMap((held) =>
    held.messages.filter((message) => message.state === 'sending').map((message) => message.id),
  )
  const sendingKey = sending.join(' ')
  const undoMs = pace.undoMs ?? (state.preferences?.undoSeconds ?? 10) * 1000
  useEffect(() => {
    const waiting = timers.current
    const ids = sendingKey === '' ? [] : sendingKey.split(' ')
    for (const [id, timer] of waiting) {
      if (!ids.includes(id)) {
        clearTimeout(timer)
        waiting.delete(id)
      }
    }
    for (const id of ids) {
      if (waiting.has(id)) continue
      waiting.set(
        id,
        setTimeout(() => {
          waiting.delete(id)
          const held = latest.current
          const owner = ownerOf(held.conversations, id)
          const message = owner?.messages.find((candidate) => candidate.id === id)
          if (owner === undefined || message === undefined) return
          dispatch({ type: 'deliver', messageId: id, at: clock() })
          told.current?.({ kind: 'sent', conversationId: owner.id })
          const answers = message.to.find((party) =>
            held.contacts.some((contact) => contact.email === party.email),
          )
          if (held.preferences?.liveReplies !== true || answers === undefined) return
          const line =
            held.replies[(owner.messages.length + owner.subject.length) % held.replies.length]
          if (line === undefined) return
          const reply = setTimeout(() => {
            replyTimers.current.delete(reply)
            dispatch({
              type: 'arrive',
              at: clock(),
              id: newId('r'),
              arrival: {
                conversationId: owner.id,
                account: owner.account,
                subject: owner.subject,
                from: answers,
                body: richTextFromText(line),
                attachments: [],
                labels: [],
              },
            })
            told.current?.({
              kind: 'arrived',
              conversationId: owner.id,
              from: answers.name,
              subject: owner.subject,
            })
          }, pace.replyMs)
          replyTimers.current.add(reply)
        }, undoMs),
      )
    }
  }, [sendingKey, undoMs, pace.replyMs, clock, newId])
  useEffect(() => {
    const waiting = timers.current
    const replies = replyTimers.current
    return () => {
      waiting.forEach((timer) => clearTimeout(timer))
      waiting.clear()
      replies.forEach((timer) => clearTimeout(timer))
      replies.clear()
    }
  }, [])

  const mail = useMemo<Mail>(() => {
    const fetchNext = () => {
      const held = latest.current
      const arrival = held.arrivals[0]
      if (arrival === undefined) return false
      const id = newId('a')
      dispatch({ type: 'arrive', at: clock(), id })
      told.current?.({
        kind: 'arrived',
        conversationId: arrival.conversationId ?? `c-${id}`,
        from: arrival.from.name,
        subject: arrival.subject,
      })
      return true
    }
    return {
      state,
      dispatch,
      now: state.now,
      pace,
      newId,
      clock,
      signIn: (personaId) => dispatch({ type: 'signIn', seed: seedFor(makeSeed, personaId) }),
      reset: () => {
        const personaId = latest.current.persona?.id ?? 'maya'
        dispatch({ type: 'signIn', seed: seedFor(makeSeed, personaId) })
        dispatch({ type: 'loaded' })
      },
      fetchNext,
    }
  }, [state, pace, newId, clock, makeSeed])

  // One message arrives by itself a while after the mailbox has loaded, once in a sitting.
  // The newest `fetchNext` is read when the timer ends, so a render does not restart the wait.
  const greeted = useRef(false)
  const fetch = useRef(mail.fetchNext)
  useEffect(() => {
    fetch.current = mail.fetchNext
  }, [mail.fetchNext])
  const ready = state.signedIn && state.loaded
  useEffect(() => {
    if (!ready || greeted.current || pace.arrivalMs <= 0) return undefined
    const timer = setTimeout(() => {
      greeted.current = true
      fetch.current()
    }, pace.arrivalMs)
    return () => clearTimeout(timer)
  }, [ready, pace.arrivalMs])

  return <MailContext.Provider value={mail}>{children}</MailContext.Provider>
}

/**
 * The state of a sitting with nothing stored. A build that sets `VITE_DEMO_START` to `signed-in`
 * starts signed in as the first account the sign-in screen offers, as signing in does. Any other
 * build starts signed out.
 */
function firstState(makeSeed: (personaId: string) => Seed, now: string): MailState {
  const [first] = PERSONAS
  if (import.meta.env.VITE_DEMO_START !== 'signed-in' || first === undefined) return signedOut(now)
  return reduce(signedOut(now), { type: 'signIn', seed: seedFor(makeSeed, first.id) })
}

/** A seed with the chosen persona first, which is the one the reducer signs in. */
function seedFor(makeSeed: (personaId: string) => Seed, personaId: string): Seed {
  const seed = makeSeed(personaId)
  const chosen = seed.personas.find((persona) => persona.id === personaId)
  return chosen === undefined
    ? seed
    : { ...seed, personas: [chosen, ...seed.personas.filter((held) => held !== chosen)] }
}

export function useMail(): Mail {
  const mail = useContext(MailContext)
  if (mail === null) throw new Error('mail: useMail outside MailProvider')
  return mail
}
