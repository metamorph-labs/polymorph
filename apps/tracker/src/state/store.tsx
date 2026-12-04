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

import { emptyRichText, type RichTextDocument } from '@polymorph/engine/rich-text'
import { setDensityDefault } from '@polymorph/engine/runtime'
import { toast } from '@polymorph/react-ui'

import { localToday } from '../data/dates'
import { buildData } from '../data/seed'
import type { Comment, Cycle, Data, Issue, Person, Project } from '../data/types'
import { WORDS } from '../words'
import {
  initialState,
  nextIssueKey,
  reduce,
  type Action,
  type AppState,
  type IssueDraft,
  type IssuePatch,
} from './reduce'

/**
 * The app's state in React: the reducer, the storage that keeps a session across a reload, and the
 * few things a screen does through one call (change issues and offer undo, create, delete).
 */

const STORAGE_KEY = 'cairn:session:1'

/** What is kept across a reload. The selection and the undo point belong to one visit. */
type Stored = Omit<AppState, 'selection' | 'undo'>

function readStored(): Stored | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return null
    const parsed = JSON.parse(raw) as Partial<Stored>
    if (!Array.isArray(parsed.issues) || !Array.isArray(parsed.people)) return null
    return parsed as Stored
  } catch {
    // Storage that is absent or refused (a private window) holds nothing.
    return null
  }
}

function writeStored(state: AppState): void {
  try {
    const { selection: _selection, undo: _undo, ...stored } = state
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
  } catch {
    // Nothing to do: the session still holds the state.
  }
}

/**
 * The account a visit with no stored session starts as. A build that sets `VITE_DEMO_START` to
 * `signed-in` starts as the first account the sign-in screen offers. Any other build starts
 * signed out.
 */
function demoAccount(data: Data): string | null {
  if (import.meta.env.VITE_DEMO_START !== 'signed-in') return null
  return data.accountIds[0] ?? null
}

/** How long the simulated work takes. A test passes zeros. */
export interface Pace {
  /** A page's first load in a visit, in milliseconds. */
  loadMs: number
  /** How long a change waits before it is written to storage. */
  saveMs: number
}

const REAL_PACE: Pace = { loadMs: 650, saveMs: 400 }

export interface App {
  data: Data
  state: AppState
  dispatch: (action: Action) => void
  /** The signed-in person. Outside a session it is the first account, which no screen draws. */
  me: Person
  person: (id: string | null) => Person | undefined
  project: (id: string | null) => Project | undefined
  cycle: (id: string | null) => Cycle | undefined
  issue: (id: string | null) => Issue | undefined
  /** Changes issues, says so in a toast and offers undo. Says nothing when nothing changed. */
  edit: (ids: string[], patch: IssuePatch, said?: string) => void
  /** Creates an issue from a draft and returns its key. */
  create: (draft: IssueDraft) => string
  remove: (ids: string[]) => void
  addComment: (issueId: string, body: RichTextDocument, replyTo: string | null) => void
  /** Runs a change that can be undone, and offers undo in a toast. */
  undoable: (action: Action, said: string) => void
  undo: () => void
  /** This moment, as an ISO string. */
  now: () => string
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
  children: ReactNode
}

export function AppProvider({ data: given, initial, pace: givenPace, children }: AppProviderProps) {
  const data = useMemo(() => given ?? buildData(localToday()), [given])
  const pace = useMemo(() => ({ ...REAL_PACE, ...givenPace }), [givenPace])
  const [state, dispatch] = useReducer(
    (held: AppState, action: Action) => reduce(held, action, data),
    undefined,
    (): AppState => {
      const stored = given === undefined ? readStored() : null
      return {
        ...initialState(data, stored === null ? demoAccount(data) : null),
        ...stored,
        selection: [],
        undo: null,
        ...initial,
      }
    },
  )
  const [visits] = useState(() => new Set<string>())
  const latest = useRef(state)
  useEffect(() => {
    latest.current = state
  })

  // Written a moment after the last change, so a run of edits is one write.
  useEffect(() => {
    if (pace.saveMs === 0) {
      writeStored(state)
      return
    }
    const timer = window.setTimeout(() => writeStored(state), pace.saveMs)
    return () => window.clearTimeout(timer)
  }, [state, pace.saveMs])

  // A reload inside the wait would lose the last change, so leaving the page writes at once.
  useEffect(() => {
    const flush = () => writeStored(latest.current)
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])

  useEffect(() => {
    setDensityDefault(state.prefs.density)
  }, [state.prefs.density])

  const undo = useCallback(() => {
    if (latest.current.undo === null) return
    const { label } = latest.current.undo
    dispatch({ type: 'undo' })
    toast({ title: WORDS.undo.undone(label), tone: 'info' })
  }, [])

  const app = useMemo<App>(() => {
    const now = () => new Date().toISOString()
    const offerUndo = (said: string) =>
      toast({
        title: said,
        tone: 'success',
        durationMs: 8000,
        action: { label: WORDS.undo.action, onClick: undo },
      })
    const me =
      state.people.find((person) => person.id === state.accountId) ?? (state.people[0] as Person)
    return {
      data,
      state,
      dispatch,
      me,
      person: (id) => state.people.find((person) => person.id === id),
      project: (id) => data.projects.find((project) => project.id === id),
      cycle: (id) => data.cycles.find((cycle) => cycle.id === id),
      issue: (id) => state.issues.find((issue) => issue.id === id),
      edit: (ids, patch, said) => {
        if (ids.length === 0) return
        const label = said ?? WORDS.undo.changed(ids.length)
        const before = latest.current
        const after = reduce(before, { type: 'edit', ids, patch, at: now(), label }, data)
        if (after === before) return
        dispatch({ type: 'edit', ids, patch, at: now(), label })
        offerUndo(label)
      },
      create: (draft) => {
        const projectId = draft.projectId ?? (data.projects[0]?.id as string)
        const { id, number } = nextIssueKey(latest.current.issues, data, projectId)
        const at = now()
        const issue: Issue = {
          id,
          projectId,
          number,
          title: draft.title.trim(),
          description: draft.description ?? emptyRichText(),
          status: draft.status,
          priority: draft.priority,
          assigneeId: draft.assigneeId,
          reporterId: me.id,
          labels: draft.labels,
          estimate: draft.estimate,
          due: draft.due,
          parentId: draft.parentId,
          cycleId: draft.cycleId,
          componentId: draft.componentId,
          createdAt: at,
          updatedAt: at,
          completedAt: draft.status === 'done' || draft.status === 'cancelled' ? at : null,
          activity: [{ id: `act-${id}-created`, at, actorId: me.id, kind: 'created' }],
          comments: [],
        }
        dispatch({ type: 'create', issue, label: WORDS.undo.created(id) })
        return id
      },
      remove: (ids) => {
        if (ids.length === 0) return
        const label = WORDS.undo.deleted(ids.length)
        dispatch({ type: 'delete', ids, label })
        offerUndo(label)
      },
      addComment: (issueId, body, replyTo) => {
        const at = now()
        const comment: Comment = {
          id: `comment-${issueId}-${at}`,
          authorId: me.id,
          at,
          body,
          edited: false,
          replies: [],
        }
        dispatch({ type: 'comment', issueId, comment, replyTo })
      },
      undoable: (action, said) => {
        dispatch(action)
        offerUndo(said)
      },
      undo,
      now,
      pace,
      visits,
    }
  }, [data, state, pace, undo, visits])

  return <AppContext.Provider value={app}>{children}</AppContext.Provider>
}

export function useApp(): App {
  const app = useContext(AppContext)
  if (app === null) throw new Error('tracker: useApp outside AppProvider')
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
 * An issue's load. The seeded issue marked `flaky` fails the first time it is opened in a visit,
 * so the error state and its retry can be seen. Every other issue loads as a page does.
 */
export function useIssueLoad(issue: Issue | undefined): { load: LoadState; retry: () => void } {
  const { visits, pace } = useApp()
  const key = `issue:${issue?.id ?? ''}`
  const retried = `${key}:retried`
  const fails = issue?.flaky === true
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
