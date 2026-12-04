import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react'

import { loadData } from '../data/load'
import type { CurrencyCode, Data, Trip } from '../data/types'
import {
  decideReply,
  emptyReply,
  play,
  scriptFrames,
  stopReply,
  turnFor,
  type Decision,
  type Frame,
  type Pace,
  type Player,
  type Reply,
} from '../logic/assistant'
import type { BookingDraft } from '../logic/booking'
import { currencyFor, formatMoney } from '../logic/currency'
import { NO_FILTERS, type SearchFilters } from '../logic/search'
import { addBooking, cancelBooking } from '../logic/trips'

/**
 * Everything the person changes in a session: who is signed in, their name, currency and
 * notification choices, the trips, the search, a booking in progress and the conversation. It
 * starts from the data file and is lost on a reload, except that the person stays signed in.
 */

export type Message =
  { id: string; role: 'user'; text: string } | { id: string; role: 'assistant'; reply: Reply }

export interface Notifications {
  delays: boolean
  reminders: boolean
  offers: boolean
}

export interface AppState {
  signedIn: boolean
  name: string
  currency: CurrencyCode
  notifications: Notifications
  trips: Trip[]
  search: SearchFilters
  /** One draft for each stay the person has started to book. */
  drafts: Record<string, BookingDraft>
  thread: Message[]
}

export type Action =
  | { type: 'signIn' }
  | { type: 'signOut' }
  | { type: 'rename'; name: string }
  | { type: 'currency'; code: CurrencyCode }
  | { type: 'notify'; key: keyof Notifications; on: boolean }
  | { type: 'search'; filters: SearchFilters }
  | { type: 'draft'; stayId: string; draft: BookingDraft }
  | { type: 'book'; stayId: string; trip: Trip }
  | { type: 'cancelBooking'; tripId: string; itemId: string }
  | { type: 'ask'; prompt: string; turnId: string }
  | { type: 'frame'; frame: Frame }
  | { type: 'stop' }
  | { type: 'decide'; messageId: string; decision: Decision; data: Data }

const SIGNED_IN = 'outbound:signed-in'

/**
 * What the browser kept: signed in, signed out, or nothing. Storage that is absent or refused
 * (a private window) reads as nothing and stores nothing.
 */
function readSignedIn(): boolean | null {
  try {
    const kept = window.localStorage.getItem(SIGNED_IN)
    return kept === 'yes' ? true : kept === 'no' ? false : null
  } catch {
    return null
  }
}

/** Signing out is written down too, so a later visit can tell it from a first visit. */
function writeSignedIn(signedIn: boolean): void {
  try {
    window.localStorage.setItem(SIGNED_IN, signedIn ? 'yes' : 'no')
  } catch {
    // Nothing to do: the session still holds the answer.
  }
}

/**
 * Whether a visit starts signed in. What the browser kept decides it. When the browser kept
 * nothing, the visit starts signed out, unless the build asks for a signed-in start: then it
 * starts as the person the data file names.
 */
export function startsSignedIn(): boolean {
  return readSignedIn() ?? import.meta.env.VITE_DEMO_START === 'signed-in'
}

export function initialState(data: Data, signedIn: boolean): AppState {
  return {
    signedIn,
    name: data.person.name,
    currency: data.person.currency,
    notifications: { delays: true, reminders: true, offers: false },
    trips: data.trips,
    search: NO_FILTERS,
    drafts: {},
    thread: [],
  }
}

/** The last assistant message, changed by `change`. Every other message is left as it is. */
function changeLastReply(thread: Message[], change: (reply: Reply) => Reply): Message[] {
  const index = thread.findLastIndex((message) => message.role === 'assistant')
  return thread.map((message, at) =>
    at === index && message.role === 'assistant'
      ? { ...message, reply: change(message.reply) }
      : message,
  )
}

export function reduce(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'signIn':
      return { ...state, signedIn: true }
    case 'signOut':
      return { ...state, signedIn: false }
    case 'rename':
      return { ...state, name: action.name }
    case 'currency':
      return { ...state, currency: action.code }
    case 'notify':
      return { ...state, notifications: { ...state.notifications, [action.key]: action.on } }
    case 'search':
      return { ...state, search: action.filters }
    case 'draft':
      return { ...state, drafts: { ...state.drafts, [action.stayId]: action.draft } }
    case 'book': {
      const { [action.stayId]: _booked, ...drafts } = state.drafts
      return { ...state, drafts, trips: [...state.trips, action.trip] }
    }
    case 'cancelBooking':
      return {
        ...state,
        trips: state.trips.map((trip) =>
          trip.id === action.tripId ? cancelBooking(trip, action.itemId) : trip,
        ),
      }
    case 'ask': {
      const at = state.thread.length
      return {
        ...state,
        thread: [
          ...state.thread,
          { id: `m-${at}`, role: 'user', text: action.prompt },
          { id: `m-${at + 1}`, role: 'assistant', reply: emptyReply(action.turnId) },
        ],
      }
    }
    case 'frame':
      return { ...state, thread: changeLastReply(state.thread, action.frame.apply) }
    case 'stop':
      return { ...state, thread: changeLastReply(state.thread, stopReply) }
    case 'decide': {
      const message = state.thread.find((held) => held.id === action.messageId)
      if (message === undefined || message.role !== 'assistant') return state
      if (!message.reply.asking || message.reply.decision !== null) return state
      const turn = action.data.assistant.turns[message.reply.turnId]
      const approval = turn?.approval
      return {
        ...state,
        thread: state.thread.map((held) =>
          held.id === action.messageId && held.role === 'assistant'
            ? { ...held, reply: decideReply(held.reply, action.decision) }
            : held,
        ),
        trips:
          action.decision === 'approved' && approval !== undefined
            ? state.trips.map((trip) =>
                trip.id === turn?.tripId ? addBooking(trip, approval.adds, approval.spends) : trip,
              )
            : state.trips,
      }
    }
  }
}

export interface App {
  data: Data
  state: AppState
  dispatch: (action: Action) => void
  /** An amount held in pounds, written in the person's currency. */
  money: (amountGBP: number) => string
  /** Whether a reply is streaming. */
  streaming: boolean
  /** Sends a prompt. The scripted turn it names, or the fallback, streams back. */
  ask: (prompt: string) => void
  /** Stops the reply that is streaming. */
  stop: () => void
}

const AppContext = createContext<App | null>(null)

export interface AppProviderProps {
  /** The data to start from. A test passes data resolved against a fixed day. */
  data?: Data
  /** The state to start in. A test passes a signed-in one. */
  initial?: Partial<AppState>
  /** How fast a reply streams. A test passes a fast one. */
  pace?: Pace
  children: ReactNode
}

export function AppProvider({ data: given, initial, pace, children }: AppProviderProps) {
  const data = useMemo(() => given ?? loadData(), [given])
  const [state, dispatch] = useReducer(reduce, undefined, () => ({
    ...initialState(data, startsSignedIn()),
    ...initial,
  }))
  const player = useRef<Player | null>(null)

  useEffect(() => writeSignedIn(state.signedIn), [state.signedIn])
  useEffect(() => () => player.current?.stop(), [])

  const last = state.thread.findLast((message) => message.role === 'assistant')
  const streaming = last?.role === 'assistant' && last.reply.status === 'streaming'

  const app = useMemo<App>(() => {
    const currency = currencyFor(data.currencies, state.currency)
    return {
      data,
      state,
      dispatch,
      money: (amountGBP) => formatMoney(amountGBP, currency),
      streaming,
      ask: (prompt) => {
        if (streaming || prompt.trim() === '') return
        const turnId = turnFor(prompt, data.assistant.suggestions)
        const turn = data.assistant.turns[turnId] ?? data.assistant.fallback
        dispatch({ type: 'ask', prompt: prompt.trim(), turnId })
        player.current?.stop()
        player.current = play(scriptFrames(turn, pace), (frame) =>
          dispatch({ type: 'frame', frame }),
        )
      },
      stop: () => {
        player.current?.stop()
        dispatch({ type: 'stop' })
      },
    }
  }, [data, state, streaming, pace])

  return <AppContext.Provider value={app}>{children}</AppContext.Provider>
}

export function useApp(): App {
  const app = useContext(AppContext)
  if (app === null) throw new Error('trips: useApp outside AppProvider')
  return app
}
