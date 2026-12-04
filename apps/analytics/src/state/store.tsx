import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react'

import { PEOPLE, type Person } from '../data/catalog'
import type { Dataset } from '../data/types'
import { makeFormat, zoneOffset, type Format } from '../format'
import { generate } from '../logic/events'
import type { RunContext } from '../logic/reports'
import { dayOfMs } from '../logic/time'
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
  /** The person signed in. Outside the sign-in page there always is one. */
  me: Person
  data: Dataset
  /** What every query and report runs against: the data, the segments and the preferences. */
  context: RunContext
  format: Format
  /** How long a page pretends to load on a first visit, in milliseconds. */
  loadMs: number
  /** The pages that have loaded once this session. */
  loaded: Set<string>
  /** An id nothing else has, `r-101`. */
  nextId: (prefix: string) => string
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
 * The state of a first visit. A build that sets `VITE_DEMO_START` to `signed-in` starts as the
 * demo person, who is the account the sign-in screen offers first. Any other build starts signed
 * out.
 */
function firstState(now: number): AppState {
  const state = seedState(now)
  if (import.meta.env.VITE_DEMO_START !== 'signed-in') return state
  return { ...state, accountId: PEOPLE[0]?.id ?? null }
}

const datasets = new Map<number, Dataset>()

/** The event stream for a seed day, made once: it is the same every time. */
function datasetFor(seedDay: number): Dataset {
  let data = datasets.get(seedDay)
  if (data === undefined) {
    data = generate(seedDay)
    datasets.set(seedDay, data)
  }
  return data
}

export function AppProvider({
  clock = REAL_CLOCK,
  initial,
  loadMs,
  persist = true,
  children,
}: AppProviderProps) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    ...((persist ? readStored() : null) ?? firstState(clock.now())),
    ...initial,
  }))
  const [loaded] = useState(() => new Set<string>())

  useEffect(() => {
    if (persist) writeStored(state)
  }, [persist, state])

  const data = useMemo(() => datasetFor(dayOfMs(state.seededAt)), [state.seededAt])
  const { preferences } = state.settings
  const format = useMemo(() => makeFormat(preferences), [preferences])
  const context = useMemo<RunContext>(
    () => ({
      data,
      segments: state.segments,
      workspace: { weekStart: preferences.weekStart, zoneOffset: zoneOffset(preferences.zone) },
      rate: format.rate,
      annotations: state.annotations,
      bucketLabel: format.bucket,
    }),
    [data, state.segments, state.annotations, preferences.weekStart, preferences.zone, format],
  )

  const app = useMemo<App>(
    () => ({
      state,
      dispatch,
      clock,
      me: PEOPLE.find((person) => person.id === state.accountId) ?? (PEOPLE[0] as Person),
      data,
      context,
      format,
      loadMs: loadMs ?? LOAD_MS[state.settings.load],
      loaded,
      nextId: (prefix) => `${prefix}-${state.serial + 1}`,
    }),
    [state, clock, data, context, format, loadMs, loaded],
  )

  return <AppContext.Provider value={app}>{children}</AppContext.Provider>
}

export function useApp(): App {
  const app = useContext(AppContext)
  if (app === null) throw new Error('analytics: useApp outside AppProvider')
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
