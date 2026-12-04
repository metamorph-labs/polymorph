import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react'

import { toast } from '@polymorph/react-ui'

import { PEOPLE, SERVICES } from '../data/catalog'
import type { EnvId, Person, Release, Service } from '../data/types'
import type { RuleDraft } from '../logic/alerts'
import { currentDeploy, deployEffects, readDeploy, type Effect } from '../logic/deploys'
import { incidentEffects } from '../logic/metrics'
import { WORDS } from '../words'
import {
  readStored,
  reducer,
  releasesOf,
  seedState,
  writeStored,
  type Action,
  type AppState,
  type DeployDraft,
  type IncidentDraft,
} from './state'

/** The clock the app reads. A test passes one it moves by hand. */
export interface Clock {
  now: () => number
  /** Calls `tick` every `ms` until the returned function is called. */
  every: (ms: number, tick: () => void) => () => void
}

export const REAL_CLOCK: Clock = {
  now: () => Date.now(),
  every: (ms, tick) => {
    const timer = window.setInterval(tick, ms)
    return () => window.clearInterval(timer)
  },
}

const TICK_MS = 1000
const NAMES = Object.fromEntries(SERVICES.map((service) => [service.id, service.name]))
const reduce = reducer(NAMES)

export interface App {
  state: AppState
  dispatch: (action: Action) => void
  clock: Clock
  releases: readonly Release[]
  /** The person signed in. Outside the sign-in page there always is one. */
  me: Person
  /** A person's name, as they set it in Settings or as the directory has it. */
  nameOf: (personId: string) => string
  service: (id: string) => Service | undefined
  /** How long a page pretends to load on a first visit, in milliseconds. */
  loadMs: number
  /** The pages that have loaded once this session. */
  loaded: Set<string>
  startDeploy: (draft: DeployDraft) => string
  rollBack: (deployId: string) => string
  declare: (draft: IncidentDraft) => string
  saveRule: (id: string | null, draft: RuleDraft) => string
  createToken: (name: string, scopes: readonly string[], expiresAt: number | null) => string
}

const AppContext = createContext<App | null>(null)

interface Live {
  now: number
  effects: readonly Effect[]
}

const LiveContext = createContext<Live | null>(null)

export interface AppProviderProps {
  /** The clock. A test passes one fixed at a known moment. */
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
 * The state of a visit with nothing stored. A build that sets `VITE_DEMO_START` to `signed-in`
 * starts signed in as the first account the sign-in screen offers, and the trail records it as a
 * sign-in. Any other build starts signed out.
 */
function firstState(now: number): AppState {
  const seed = seedState(now)
  const first = PEOPLE.find((person) => person.account)
  if (import.meta.env.VITE_DEMO_START !== 'signed-in' || first === undefined) return seed
  return reduce(seed, { type: 'signIn', accountId: first.id, at: now })
}

export function AppProvider({
  clock = REAL_CLOCK,
  initial,
  loadMs = 650,
  persist = true,
  children,
}: AppProviderProps) {
  const [state, dispatch] = useReducer(reduce, undefined, () => ({
    ...((persist ? readStored() : null) ?? firstState(clock.now())),
    ...initial,
  }))
  const [now, setNow] = useState(() => clock.now())
  const [loaded] = useState(() => new Set<string>())

  useEffect(() => {
    if (persist) writeStored(state)
  }, [persist, state])

  useEffect(() => {
    if (!state.live) return undefined
    return clock.every(TICK_MS, () => setNow(clock.now()))
  }, [clock, state.live])

  // The effects are the same list from one tick to the next until a deploy changes what is
  // running. The same array is handed down while they are, so a chart is not computed each tick.
  const computed = useMemo<readonly Effect[]>(
    () => [...deployEffects(state.deploys, now), ...incidentEffects(state.incidents)],
    [state.deploys, state.incidents, now],
  )
  const key = JSON.stringify(computed)
  const [held, setHeld] = useState({ key, effects: computed })
  if (key !== held.key) setHeld({ key, effects: computed })
  const effects = key === held.key ? held.effects : computed
  const live = useMemo<Live>(() => ({ now, effects }), [now, effects])

  // A deploy that has ended is written to the trail once, and announced.
  useEffect(() => {
    const ended = state.deploys.filter(
      (deploy) => !deploy.settled && readDeploy(deploy, now).endedAt !== null,
    )
    if (ended.length === 0) return
    dispatch({ type: 'settle', ids: ended.map((deploy) => deploy.id), at: now })
    if (!state.settings.notifyDeploys || state.accountId === null) return
    for (const deploy of ended) {
      const name = NAMES[deploy.serviceId] ?? deploy.serviceId
      if (readDeploy(deploy, now).status === 'failed') {
        toast.danger(WORDS.toasts.deployFailed(name, deploy.version))
      } else if (deploy.strategy === 'rollback') {
        toast.success(WORDS.toasts.rollbackDone(name, deploy.version, deploy.env))
      } else {
        toast.success(WORDS.toasts.deployDone(name, deploy.version, deploy.env))
      }
    }
  }, [state.deploys, state.settings.notifyDeploys, state.accountId, now])

  const seededAt = state.seededAt
  const releases = useMemo(() => releasesOf({ seededAt }), [seededAt])

  const nameOf = useCallback(
    (personId: string) =>
      state.settings.names[personId] ??
      PEOPLE.find((person) => person.id === personId)?.name ??
      personId,
    [state.settings.names],
  )

  const app = useMemo<App>(() => {
    const person =
      PEOPLE.find((candidate) => candidate.id === state.accountId) ?? (PEOPLE[0] as Person)
    return {
      state,
      dispatch,
      clock,
      releases,
      me: { ...person, name: nameOf(person.id) },
      nameOf,
      service: (id) => SERVICES.find((service) => service.id === id),
      loadMs,
      loaded,
      startDeploy: (draft) => {
        const at = clock.now()
        const id = `d-${state.serial + 1}`
        const running = currentDeploy(state.deploys, draft.serviceId, draft.env, at)
        dispatch({ type: 'startDeploy', id, draft, previousVersion: running?.version ?? null, at })
        return id
      },
      rollBack: (deployId) => {
        const rollbackId = `d-${state.serial + 1}`
        dispatch({ type: 'rollBack', id: deployId, rollbackId, at: clock.now() })
        return rollbackId
      },
      declare: (draft) => {
        const last = Math.max(
          ...state.incidents.map((incident) => Number(incident.id.slice(4))),
          141,
        )
        const id = `INC-${last + 1}`
        dispatch({ type: 'declare', id, draft, at: clock.now() })
        return id
      },
      saveRule: (id, draft) => {
        const ruleId = id ?? `r-${state.serial + 1}`
        dispatch({ type: 'saveRule', id: ruleId, draft, env: state.env, at: clock.now() })
        return ruleId
      },
      createToken: (name, scopes, expiresAt) => {
        const id = `t-${state.serial + 1}`
        dispatch({ type: 'createToken', id, name, scopes, expiresAt, at: clock.now() })
        return id
      },
    }
  }, [state, clock, releases, nameOf, loadMs, loaded])

  return (
    <AppContext.Provider value={app}>
      <LiveContext.Provider value={live}>{children}</LiveContext.Provider>
    </AppContext.Provider>
  )
}

export function useApp(): App {
  const app = useContext(AppContext)
  if (app === null) throw new Error('ops: useApp outside AppProvider')
  return app
}

/** The moment the pages show, and the effects in force. It changes each second while live. */
export function useLive(): Live {
  const live = useContext(LiveContext)
  if (live === null) throw new Error('ops: useLive outside AppProvider')
  return live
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
    const timer = window.setTimeout(() => setRefreshing(false), loadMs)
    return () => window.clearTimeout(timer)
  }, [refreshing, loadMs])
  return { refreshing, refresh: () => setRefreshing(loadMs > 0) }
}

/** The environment the person is looking at. */
export function useEnv(): EnvId {
  return useApp().state.env
}
