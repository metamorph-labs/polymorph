import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react'

import { SIGN_IN_IDS } from '../data/catalog'
import type { Account, Day, Person } from '../data/types'
import { dayOfMs } from '../logic/days'
import { seedState } from './seed'
import { LOAD_MS, readStored, reducer, writeStored, type Action, type AppState } from './state'

/** The clock the app reads. A test passes one that stands still. */
export interface Clock {
  now: () => number
}

export const REAL_CLOCK: Clock = { now: () => Date.now() }

export interface App {
  state: AppState
  dispatch: (action: Action) => void
  clock: Clock
  today: Day
  /** The person signed in. Outside the sign-in page there always is one. */
  me: Person
  /** The people who carry a quota. */
  reps: Person[]
  person: (id: string) => Person | undefined
  account: (id: string) => Account | undefined
  /** How long a page pretends to load on a first visit, in milliseconds. */
  loadMs: number
  /** The pages that have loaded once this session. */
  loaded: Set<string>
}

const AppContext = createContext<App | null>(null)

export interface AppProviderProps {
  clock?: Clock
  /** The state to start in, over the seeded one. A test passes a signed-in one. */
  initial?: Partial<AppState>
  /** How long a page pretends to load on a first visit. A test passes 0. */
  loadMs?: number
  /** Whether the state is read from and written to the browser. A test passes false. */
  persist?: boolean
  children: ReactNode
}

/**
 * The state a visit starts in: what the browser kept, else the seed. When the build asks for a
 * signed-in start and the browser kept nothing, the seed is signed in as the first person the
 * sign-in page offers. A kept state that is signed out stays signed out.
 */
export function startState(clock: Clock, persist: boolean): AppState {
  const stored = persist ? readStored() : null
  if (stored !== null) return stored
  const seed = seedState(clock.now())
  const demo = SIGN_IN_IDS[0]
  return import.meta.env.VITE_DEMO_START === 'signed-in' && demo !== undefined
    ? reducer(seed, { type: 'signIn', accountId: demo })
    : seed
}

export function AppProvider({
  clock = REAL_CLOCK,
  initial,
  loadMs,
  persist = true,
  children,
}: AppProviderProps) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    ...startState(clock, persist),
    ...initial,
  }))
  const [loaded] = useState(() => new Set<string>())
  const [today] = useState(() => dayOfMs(clock.now()))

  useEffect(() => {
    if (persist) writeStored(state)
  }, [persist, state])

  const app = useMemo<App>(() => {
    const people = new Map(state.people.map((person) => [person.id, person]))
    const accounts = new Map(state.accounts.map((account) => [account.id, account]))
    return {
      state,
      dispatch,
      clock,
      today,
      me: people.get(state.accountId ?? '') ?? (state.people[0] as Person),
      reps: state.people.filter((person) => person.role === 'rep'),
      person: (id) => people.get(id),
      account: (id) => accounts.get(id),
      loadMs: loadMs ?? LOAD_MS[state.settings.load],
      loaded,
    }
  }, [state, clock, today, loadMs, loaded])

  return <AppContext.Provider value={app}>{children}</AppContext.Provider>
}

export function useApp(): App {
  const app = useContext(AppContext)
  if (app === null) throw new Error('sales: useApp outside AppProvider')
  return app
}

/**
 * Whether a page is on its first load. Nothing is fetched, so the wait is a timer, and a page
 * waits once a session: coming back to it shows what it showed.
 */
export function useFirstLoad(key: string): boolean {
  const { loadMs, loaded } = useApp()
  const [loading, setLoading] = useState(loadMs > 0 && !loaded.has(key))
  useEffect(() => {
    if (!loading) return undefined
    const timer = window.setTimeout(() => {
      loaded.add(key)
      setLoading(false)
    }, loadMs)
    return () => window.clearTimeout(timer)
  }, [key, loading, loadMs, loaded])
  return loading
}

/** A page's Refresh control: busy for a moment, while the page keeps what it shows. */
export function useRefresh(): { refreshing: boolean; refresh: () => void } {
  const { loadMs } = useApp()
  const [refreshing, setRefreshing] = useState(false)
  useEffect(() => {
    if (!refreshing) return undefined
    const timer = window.setTimeout(() => setRefreshing(false), Math.max(loadMs, 400))
    return () => window.clearTimeout(timer)
  }, [refreshing, loadMs])
  return { refreshing, refresh: () => setRefreshing(true) }
}
