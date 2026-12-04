import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { setDensityDefault } from '@polymorph/engine/runtime'
import { toast } from '@polymorph/react-ui'

import { buildData } from '../data/seed'
import type {
  Appointment,
  AppointmentEvent,
  Clinic,
  Data,
  Patient,
  Role,
  Service,
  Staff,
} from '../data/types'
import { makeFormat, type Format } from '../format'
import { hoursOn, type Now, type World } from '../logic/schedule'
import { clinicTime } from '../logic/time'
import { WORDS } from '../words'
import { initialState, reduce, type Action, type AppState } from './reduce'

/**
 * The app's state in React: the reducer, the storage that keeps a session across a reload, the
 * clinics' clock, and the lookups every screen makes.
 */

const STORAGE_KEY = 'linden-desk:session:2'

/**
 * The seeded data for a moment. The last one built is kept, so the state and the storage compare
 * against the same objects.
 */
let built: Data | null = null
function dataFor(day: string, minute: number): Data {
  if (built === null || built.today !== day || built.minute !== minute) {
    built = buildData(day, minute)
  }
  return built
}

/**
 * What is kept across a reload. The seeded visits are thousands of records, so storage holds only
 * how they differ from the seed, which is built again from the moment in `base`. The undo point
 * belongs to one visit to the page.
 */
type Stored = Omit<AppState, 'undo' | 'appointments'> & {
  appointments: { changed: Appointment[]; removed: string[] }
}

function readStored(): AppState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return null
    const parsed = JSON.parse(raw) as Partial<Stored>
    const { base, appointments } = parsed
    if (base === undefined || appointments === undefined || !Array.isArray(parsed.patients)) {
      return null
    }
    const seeded = dataFor(base.day, base.minute).appointments
    const known = new Set(seeded.map((entry) => entry.id))
    // A stored visit that reads the same as the seed's is the seed's, so it is not kept as a
    // change the next time the state is written.
    const same = new Map(seeded.map((entry) => [entry.id, JSON.stringify(entry)]))
    const changed = new Map(
      appointments.changed
        .filter((entry) => same.get(entry.id) !== JSON.stringify(entry))
        .map((entry) => [entry.id, entry]),
    )
    const removed = new Set(appointments.removed)
    return {
      ...(parsed as Stored),
      locked: parsed.locked === true,
      appointments: [
        ...seeded
          .filter((entry) => !removed.has(entry.id))
          .map((entry) => changed.get(entry.id) ?? entry),
        ...appointments.changed.filter((entry) => !known.has(entry.id)),
      ],
      undo: null,
    }
  } catch {
    // Storage that is absent or refused (a private window) holds nothing.
    return null
  }
}

function writeStored(state: AppState, seeded: readonly Appointment[]): void {
  try {
    const { undo: _undo, appointments, ...rest } = state
    const before = new Map(seeded.map((entry) => [entry.id, entry]))
    const now = new Set(appointments.map((entry) => entry.id))
    const stored: Stored = {
      ...rest,
      appointments: {
        // An unchanged visit is the seed's own object, so identity tells the two apart.
        changed: appointments.filter((entry) => before.get(entry.id) !== entry),
        removed: seeded.filter((entry) => !now.has(entry.id)).map((entry) => entry.id),
      },
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
  } catch {
    // Nothing to do: the session still holds the state.
  }
}

/** The person a demo start signs in: the account the sign-in screen offers first. */
const DEMO_ACCOUNT_ID = 'priya'

/**
 * The state of a first visit. A build that sets `VITE_DEMO_START` to `signed-in` starts as the
 * demo person with the tour taken, so the first screen is the day. Any other build starts signed
 * out.
 */
function firstState(data: Data): AppState {
  const state = initialState(data, null)
  if (import.meta.env.VITE_DEMO_START !== 'signed-in') return state
  if (!data.staff.some((person) => person.id === DEMO_ACCOUNT_ID)) return state
  return {
    ...state,
    accountId: DEMO_ACCOUNT_ID,
    prefs: { ...state.prefs, toured: [DEMO_ACCOUNT_ID] },
  }
}

/** How long the simulated work takes. A test passes zeros. */
export interface Pace {
  /** A page's first load in a visit, in milliseconds. */
  loadMs: number
  /** How long a change waits before it is written to storage. */
  saveMs: number
}

const REAL_PACE: Pace = { loadMs: 600, saveMs: 400 }

/** What a role may do. A screen draws a control only when its role may use it. */
export interface Rights {
  /** Book, move and cancel visits, and keep the waiting list. */
  desk: boolean
  /** Change the rota, the clinics and their services. */
  manage: boolean
  /** Register, edit and delete patients. */
  records: boolean
}

const RIGHTS: Record<Role, Rights> = {
  receptionist: { desk: true, manage: false, records: true },
  practitioner: { desk: false, manage: false, records: false },
  manager: { desk: true, manage: true, records: true },
}

export interface App {
  state: AppState
  dispatch: (action: Action) => void
  /** Makes a change. A change that carries a label says so in a toast and offers undo. */
  run: (action: Action) => void
  undo: () => void
  /** The signed-in person. Outside a session it is the first account, which no screen draws. */
  me: Staff
  can: Rights
  format: Format
  /** The clinics' day and minute now, kept current. */
  now: Now
  today: string
  /** This instant, in milliseconds. */
  clock: () => number
  /** A history line for something the signed-in person does now. */
  event: (kind: AppointmentEvent['kind'], detail?: string) => AppointmentEvent
  world: World
  /** The clinic the day and the calendar show. */
  clinicId: string
  patient: (id: string | null) => Patient | undefined
  person: (id: string | null) => Staff | undefined
  clinic: (id: string | null) => Clinic | undefined
  service: (id: string | null) => Service | undefined
  roomName: (clinicId: string, roomId: string | null) => string
  /** Builds the seeded data again, as it would be now. */
  seed: () => Data
  pace: Pace
  /** The page keys that have finished their first load in this visit. */
  visits: Set<string>
}

const AppContext = createContext<App | null>(null)

export interface AppProviderProps {
  /** The data to start from. A test passes data built against a fixed day. */
  data?: Data
  /** The state to start in. A test passes a signed-in one. */
  initial?: Partial<AppState>
  /** How long simulated work takes. A test passes zeros. */
  pace?: Partial<Pace>
  /** This instant. A test passes a fixed one. */
  clock?: () => number
  children: ReactNode
}

const realClock = () => Date.now()

export function AppProvider({
  data: given,
  initial,
  pace: givenPace,
  clock = realClock,
  children,
}: AppProviderProps) {
  const pace = useMemo(() => ({ ...REAL_PACE, ...givenPace }), [givenPace])
  const seed = useCallback(() => {
    const at = clinicTime(clock())
    return dataFor(at.day, at.minute)
  }, [clock])
  const [state, dispatch] = useReducer(reduce, undefined, (): AppState => {
    const stored = given === undefined ? readStored() : null
    return { ...(stored ?? firstState(given ?? seed())), ...initial }
  })
  // The seed the stored visits are compared with: the data a test gave, or the seed of the
  // moment the state was built against.
  const { day: baseDay, minute: baseMinute } = state.base
  const seeded = useMemo(
    () =>
      given !== undefined && given.today === baseDay && given.minute === baseMinute
        ? given.appointments
        : dataFor(baseDay, baseMinute).appointments,
    [given, baseDay, baseMinute],
  )
  const [visits] = useState(() => new Set<string>())
  const [now, setNow] = useState<Now>(() => clinicTime(clock()))
  const latest = useRef({ state, seeded })
  useEffect(() => {
    latest.current = { state, seeded }
  })

  // The minute moves on, so a visit turns late and today turns into tomorrow without a reload.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = clinicTime(clock())
      setNow((held) => (held.day === next.day && held.minute === next.minute ? held : next))
    }, 20_000)
    return () => window.clearInterval(timer)
  }, [clock])

  // Written a moment after the last change, so a run of edits is one write.
  useEffect(() => {
    if (pace.saveMs === 0) {
      writeStored(state, seeded)
      return
    }
    const timer = window.setTimeout(() => writeStored(state, seeded), pace.saveMs)
    return () => window.clearTimeout(timer)
  }, [state, seeded, pace.saveMs])

  // A reload inside the wait would lose the last change, so leaving the page writes at once.
  useEffect(() => {
    const flush = () => writeStored(latest.current.state, latest.current.seeded)
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])

  useEffect(() => {
    setDensityDefault(state.prefs.density)
  }, [state.prefs.density])

  const undo = useCallback(() => {
    if (latest.current.state.undo === null) return
    const { label } = latest.current.state.undo
    dispatch({ type: 'undo' })
    toast.dismiss()
    toast({ title: WORDS.undo.undone(label), tone: 'info' })
  }, [])

  const run = useCallback(
    (action: Action) => {
      dispatch(action)
      if ('label' in action && action.label !== null) {
        toast({
          title: action.label,
          tone: 'success',
          durationMs: 8000,
          action: { label: WORDS.undo.action, onClick: undo },
        })
      }
    },
    [undo],
  )

  const { region, clock: clockChoice, weekStart } = state.prefs
  const format = useMemo(
    () => makeFormat({ region, clock: clockChoice, weekStart }),
    [region, clockChoice, weekStart],
  )

  const world = useMemo<World>(
    () => ({
      clinics: state.clinics,
      services: state.services,
      staff: state.staff,
      appointments: state.appointments,
      shifts: state.shifts,
    }),
    [state.clinics, state.services, state.staff, state.appointments, state.shifts],
  )

  const app = useMemo<App>(() => {
    const me =
      state.staff.find((person) => person.id === state.accountId) ?? (state.staff[0] as Staff)
    const clinic = (id: string | null) => state.clinics.find((entry) => entry.id === id)
    // The person's own clinic, unless it is closed today and another is open: a Sunday still
    // opens on a day with visits in it.
    const own = clinic(state.prefs.clinicId) ?? clinic(me.clinicIds[0] ?? null) ?? state.clinics[0]
    const open = (entry: Clinic | undefined) =>
      entry !== undefined && hoursOn(entry, now.day) !== null
    const shown =
      state.prefs.clinicId !== null || open(own) ? own : (state.clinics.find(open) ?? own)
    return {
      state,
      dispatch,
      run,
      undo,
      me,
      can: RIGHTS[me.role],
      format,
      now,
      today: now.day,
      clock,
      event: (kind, detail) => ({
        at: new Date(clock()).toISOString(),
        actorId: me.id,
        kind,
        ...(detail === undefined ? {} : { detail }),
      }),
      world,
      clinicId: shown?.id ?? '',
      patient: (id) => state.patients.find((entry) => entry.id === id),
      person: (id) => state.staff.find((entry) => entry.id === id),
      clinic,
      service: (id) => state.services.find((entry) => entry.id === id),
      roomName: (clinicId, roomId) =>
        clinic(clinicId)?.rooms.find((room) => room.id === roomId)?.name ?? WORDS.common.noRoom,
      seed,
      pace,
      visits,
    }
  }, [state, run, undo, format, now, clock, world, seed, pace, visits])

  return <AppContext.Provider value={app}>{children}</AppContext.Provider>
}

export function useApp(): App {
  const app = useContext(AppContext)
  if (app === null) throw new Error('scheduler: useApp outside AppProvider')
  return app
}

/**
 * Whether a page has loaded. The first visit to a page key in a session waits `pace.loadMs`, which
 * stands in for a request, so each page's loading state is seen once. Later visits are ready at
 * once.
 */
export function useLoaded(key: string): boolean {
  const { visits, pace } = useApp()
  const isReady = () => pace.loadMs === 0 || visits.has(key)
  const [ready, setReady] = useState(isReady)
  const [shown, setShown] = useState(key)
  if (shown !== key) {
    setShown(key)
    setReady(isReady())
  }
  useEffect(() => {
    if (ready) return
    const timer = window.setTimeout(() => {
      visits.add(key)
      setReady(true)
    }, pace.loadMs)
    return () => window.clearTimeout(timer)
  }, [key, ready, visits, pace.loadMs])
  return ready
}

export type LoadState = 'loading' | 'failed' | 'ready'

/**
 * A patient record's load. The seeded record marked `flaky` fails the first time it is opened in
 * a visit, so the error state and its retry can be seen. Every other record loads as a page does.
 */
export function usePatientLoad(patient: Patient | undefined): {
  load: LoadState
  retry: () => void
} {
  const { visits, pace } = useApp()
  const key = `patient:${patient?.id ?? ''}`
  const retried = `${key}:retried`
  const fails = patient?.flaky === true
  const start = (): LoadState => {
    if (fails && !visits.has(retried)) return pace.loadMs === 0 ? 'failed' : 'loading'
    return pace.loadMs === 0 || visits.has(key) ? 'ready' : 'loading'
  }
  const [load, setLoad] = useState<LoadState>(start)
  const [shown, setShown] = useState(key)
  if (shown !== key) {
    setShown(key)
    setLoad(start())
  }
  useEffect(() => {
    if (load !== 'loading') return
    const timer = window.setTimeout(() => {
      if (fails && !visits.has(retried)) {
        setLoad('failed')
        return
      }
      visits.add(key)
      setLoad('ready')
    }, pace.loadMs)
    return () => window.clearTimeout(timer)
  }, [key, retried, load, fails, visits, pace.loadMs])
  return {
    load,
    retry: () => {
      visits.add(retried)
      setLoad(pace.loadMs === 0 ? 'ready' : 'loading')
    },
  }
}
