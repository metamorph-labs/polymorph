import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type Dispatch,
  type ReactNode,
} from 'react'

import { buildSeed, DEFAULT_PREFERENCES } from '../data/seed'
import type {
  ArtifactMeta,
  Account,
  Artifact,
  Attachment,
  Conversation,
  Decision,
  Message,
  Person,
  Preferences,
  Project,
  PromptContext,
  Seed,
  Source,
  Workspace,
} from '../data/types'
import { apply, decide, settle, type Ref, type TurnEvent } from '../logic/engine/events'
import { scriptFor } from '../logic/engine/library'
import { startRun, windowScheduler, type Run, type Scheduler } from '../logic/engine/runner'
import { addPrompt, addReply, askFor } from '../logic/engine/turns'
import { amend, showBranch } from '../logic/tree'

/**
 * Everything a person changes in Understory: the projects, their sources, the conversations and
 * the artifacts, and what belongs to each account. It starts from the seed, is kept in
 * `localStorage` and survives a reload. The provider also holds the replies being written: each is
 * a run of the scripted assistant, whose events arrive here as actions.
 */

export interface AppState extends Workspace {
  /** The person signed in, or null. */
  me: string | null
  people: Person[]
  accounts: Account[]
  /** Whether the workspace has loaded once in this sitting. */
  loaded: boolean
  /** The load was made to fail from Settings, so each page's error state can be seen. */
  failed: boolean
  /** The sources whose seeded failure has already happened in this sitting. */
  retried: string[]
}

export type Action =
  | { type: 'signIn'; personId: string }
  | { type: 'signOut' }
  | { type: 'loaded' }
  /** Starts the sitting's load again. `fail` ends it in the error state in place of the pages. */
  | { type: 'reload'; fail: boolean }
  | { type: 'reset'; seed: Seed }
  | { type: 'retried'; sourceId: string }
  | { type: 'preferences'; patch: Partial<Preferences> }
  /** Puts back what an act removed. Something that is there already is left as it is. */
  | { type: 'restore'; removed: Partial<Workspace> }
  // The assistant
  | { type: 'prompt'; options: Parameters<typeof addPrompt>[1] }
  | { type: 'reply'; conversationId: string; promptId: string; replyId: string; at: string }
  | { type: 'event'; ref: Ref; event: TurnEvent; at: string }
  | { type: 'settle'; ref: Ref; status: 'stopped' | 'error' }
  | { type: 'decide'; ref: Ref; decision: Decision }
  | { type: 'branch'; conversationId: string; messageId: string }
  | { type: 'feedback'; ref: Ref; value: Message['feedback'] }
  // Conversations
  | { type: 'newConversation'; conversation: Conversation }
  | { type: 'renameConversation'; id: string; title: string }
  | { type: 'pinConversation'; id: string; pinned: boolean }
  | { type: 'archiveConversation'; id: string; at: string | null }
  | { type: 'deleteConversation'; id: string }
  // Projects
  | { type: 'newProject'; project: Project }
  | { type: 'editProject'; id: string; patch: Partial<Pick<Project, 'name' | 'summary'>> }
  | { type: 'deleteProject'; id: string }
  // Sources
  | { type: 'addSources'; sources: Source[] }
  | { type: 'deleteSource'; id: string }
  // Artifacts
  | {
      type: 'saveVersion'
      artifactId: string
      text: string
      note: string
      at: string
      /** Given when the version restores an earlier one, whose form it keeps. */
      meta?: ArtifactMeta
    }
  | { type: 'renameArtifact'; id: string; title: string }
  | { type: 'deleteArtifact'; id: string }

export function fromSeed(seed: Seed): AppState {
  return {
    me: null,
    people: seed.people,
    accounts: seed.accounts,
    projects: seed.projects,
    sources: seed.sources,
    artifacts: seed.artifacts,
    conversations: seed.conversations,
    loaded: false,
    failed: false,
    retried: [],
  }
}

/**
 * The state of a first visit. A build that sets `VITE_DEMO_START` to `signed-in` starts as the
 * demo person, who is the one the sign-in screen offers first. Any other build starts signed out.
 */
function firstState(seed: Seed): AppState {
  const state = fromSeed(seed)
  if (import.meta.env.VITE_DEMO_START !== 'signed-in') return state
  return { ...state, me: seed.people[0]?.id ?? null }
}

const workspaceOf = (state: AppState): Workspace => ({
  projects: state.projects,
  sources: state.sources,
  artifacts: state.artifacts,
  conversations: state.conversations,
})

function onConversation(
  state: AppState,
  id: string,
  change: (conversation: Conversation) => Conversation,
): AppState {
  return {
    ...state,
    conversations: state.conversations.map((conversation) =>
      conversation.id === id ? change(conversation) : conversation,
    ),
  }
}

function onArtifact(
  state: AppState,
  id: string,
  change: (artifact: Artifact) => Artifact,
): AppState {
  return {
    ...state,
    artifacts: state.artifacts.map((artifact) =>
      artifact.id === id ? change(artifact) : artifact,
    ),
  }
}

export function reduce(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'signIn':
      return { ...state, me: action.personId, loaded: false }
    case 'signOut':
      return { ...state, me: null }
    case 'loaded':
      return { ...state, loaded: true }
    case 'reload':
      return { ...state, loaded: false, failed: action.fail }
    case 'reset':
      return { ...fromSeed(action.seed), me: state.me, loaded: true }
    case 'retried':
      return state.retried.includes(action.sourceId)
        ? state
        : { ...state, retried: [...state.retried, action.sourceId] }
    case 'preferences': {
      if (state.me === null) return state
      const held = state.accounts.find((account) => account.personId === state.me)
      const next: Account = {
        personId: state.me,
        preferences: { ...(held?.preferences ?? DEFAULT_PREFERENCES), ...action.patch },
      }
      return {
        ...state,
        accounts:
          held === undefined
            ? [...state.accounts, next]
            : state.accounts.map((account) => (account.personId === state.me ? next : account)),
      }
    }
    case 'restore': {
      const merge = <Item extends { id: string }>(held: Item[], back: Item[] | undefined) =>
        back === undefined
          ? held
          : [...held, ...back.filter((item) => !held.some(({ id }) => id === item.id))]
      return {
        ...state,
        projects: merge(state.projects, action.removed.projects),
        sources: merge(state.sources, action.removed.sources),
        artifacts: merge(state.artifacts, action.removed.artifacts),
        conversations: merge(state.conversations, action.removed.conversations),
      }
    }
    case 'prompt':
      return { ...state, ...addPrompt(workspaceOf(state), action.options) }
    case 'reply':
      return {
        ...state,
        ...addReply(
          workspaceOf(state),
          action.conversationId,
          action.promptId,
          action.replyId,
          action.at,
        ),
      }
    case 'event': {
      const next = apply(workspaceOf(state), action.ref, action.event, action.at)
      return next.conversations === state.conversations && next.artifacts === state.artifacts
        ? state
        : { ...state, conversations: next.conversations, artifacts: next.artifacts }
    }
    case 'settle': {
      const next = settle(workspaceOf(state), action.ref, action.status)
      return { ...state, conversations: next.conversations, artifacts: next.artifacts }
    }
    case 'decide':
      return { ...state, ...decide(workspaceOf(state), action.ref, action.decision) }
    case 'branch':
      return onConversation(state, action.conversationId, (conversation) =>
        showBranch(conversation, action.messageId),
      )
    case 'feedback':
      return onConversation(state, action.ref.conversationId, (conversation) =>
        amend(conversation, action.ref.messageId, (message) => {
          const { feedback: _feedback, ...rest } = message
          return action.value === undefined ? rest : { ...rest, feedback: action.value }
        }),
      )
    case 'newConversation':
      return { ...state, conversations: [...state.conversations, action.conversation] }
    case 'renameConversation':
      return onConversation(state, action.id, (conversation) => ({
        ...conversation,
        title: action.title,
      }))
    case 'pinConversation':
      return onConversation(state, action.id, (conversation) => ({
        ...conversation,
        pinned: action.pinned,
      }))
    case 'archiveConversation':
      return onConversation(state, action.id, (conversation) => ({
        ...conversation,
        archivedAt: action.at,
        pinned: action.at === null ? conversation.pinned : false,
      }))
    case 'deleteConversation':
      return {
        ...state,
        conversations: state.conversations.filter(({ id }) => id !== action.id),
        artifacts: state.artifacts.filter(({ conversationId }) => conversationId !== action.id),
      }
    case 'newProject':
      return { ...state, projects: [...state.projects, action.project] }
    case 'editProject':
      return {
        ...state,
        projects: state.projects.map((project) =>
          project.id === action.id ? { ...project, ...action.patch } : project,
        ),
      }
    case 'deleteProject':
      return {
        ...state,
        projects: state.projects.filter(({ id }) => id !== action.id),
        sources: state.sources.filter(({ projectId }) => projectId !== action.id),
        artifacts: state.artifacts.filter(({ projectId }) => projectId !== action.id),
        conversations: state.conversations.filter(({ projectId }) => projectId !== action.id),
      }
    case 'addSources':
      return { ...state, sources: [...state.sources, ...action.sources] }
    case 'deleteSource':
      return { ...state, sources: state.sources.filter(({ id }) => id !== action.id) }
    case 'saveVersion':
      return onArtifact(state, action.artifactId, (artifact) => {
        const last = artifact.versions[artifact.versions.length - 1]
        return {
          ...artifact,
          versions: [
            ...artifact.versions,
            {
              number: (last?.number ?? 0) + 1,
              at: action.at,
              by: 'person',
              note: action.note,
              text: action.text,
              meta: action.meta ?? last?.meta ?? {},
            },
          ],
        }
      })
    case 'renameArtifact':
      return onArtifact(state, action.id, (artifact) => ({ ...artifact, title: action.title }))
    case 'deleteArtifact':
      return { ...state, artifacts: state.artifacts.filter(({ id }) => id !== action.id) }
  }
}

/** The name the workspace is kept under in the browser's storage. */
export const STORED = 'understory:workspace:1'

type Stored = Omit<AppState, 'loaded' | 'failed' | 'retried'>

/**
 * A stored workspace with nothing left running. A reply that was arriving when the page closed
 * cannot go on, because its run is gone, so it is read as stopped.
 */
function settled(stored: Stored): Stored {
  let workspace: Workspace = {
    projects: stored.projects,
    sources: stored.sources,
    artifacts: stored.artifacts,
    conversations: stored.conversations,
  }
  for (const conversation of stored.conversations) {
    for (const message of conversation.messages) {
      if (message.status === 'streaming' || message.status === 'waiting') {
        workspace = settle(
          workspace,
          { conversationId: conversation.id, messageId: message.id },
          'stopped',
        )
      }
    }
  }
  return { ...stored, ...workspace }
}

/** The stored workspace, or null when there is none or storage is refused. */
export function readStored(): Stored | null {
  try {
    const text = window.localStorage.getItem(STORED)
    if (text === null) return null
    const stored = JSON.parse(text) as Stored
    return Array.isArray(stored.conversations) && Array.isArray(stored.accounts)
      ? settled(stored)
      : null
  } catch {
    return null
  }
}

function writeStored(state: AppState): void {
  const { loaded: _loaded, failed: _failed, retried: _retried, ...stored } = state
  try {
    window.localStorage.setItem(STORED, JSON.stringify(stored satisfies Stored))
  } catch {
    // Storage is full or refused. The sitting still holds the workspace.
  }
}

/** How long the app's waits are. A test passes short ones. */
export interface Pace {
  /** The first load of a sitting, and a retry of a source that failed. */
  loadMs: number
  /** Multiplies every wait of a reply. Zero writes a reply in one turn. */
  reply: number
  /** How long the workspace waits after its last change before it is stored. */
  storeMs: number
}

export const PACE: Pace = { loadMs: 900, reply: 1, storeMs: 400 }

export interface SendOptions {
  projectId: string
  /** The conversation the prompt joins. Null starts one. */
  conversationId: string | null
  text: string
  attachments?: Attachment[]
  /** Sources the prompt's files became, added before the reply reads the library. */
  sources?: Source[]
  /** The message the prompt follows, when it is not the end of the branch being read. */
  parentId?: string | null
  about?: PromptContext
}

interface AppValue {
  state: AppState
  dispatch: Dispatch<Action>
  /** The current instant, as an ISO string. */
  now: () => string
  pace: Pace
  /** Puts the seeded workspace back. */
  reset: () => void
  /** An id nothing else in the sitting has. */
  newId: (prefix: string) => string
  /** Sends a prompt and starts its reply. Returns the conversation it is in. */
  send: (options: SendOptions) => string
  /** Starts another reply to a prompt, beside the ones it has. */
  regenerate: (conversationId: string, promptId: string) => void
  /** Stops the reply a conversation is writing or waiting on. */
  stop: (conversationId: string) => void
  /** Answers the approval a reply waits on. */
  answer: (ref: Ref, decision: Decision) => void
}

const AppContext = createContext<AppValue | null>(null)

export interface AppProviderProps {
  children: ReactNode
  makeSeed?: (now: string) => Seed
  initial?: Partial<AppState>
  pace?: Pace
  clock?: () => string
  scheduler?: Scheduler
}

const systemClock = () => new Date().toISOString()

let serial = 0

export function AppProvider({
  children,
  makeSeed = buildSeed,
  initial,
  pace = PACE,
  clock = systemClock,
  scheduler = windowScheduler,
}: AppProviderProps) {
  const [state, dispatch] = useReducer(reduce, undefined, (): AppState => {
    const stored = initial === undefined ? readStored() : null
    const base =
      stored === null
        ? firstState(makeSeed(clock()))
        : { ...stored, loaded: false, failed: false, retried: [] }
    return { ...base, ...initial }
  })

  // The handlers below read the state as it is when they are called, through this.
  const latest = useRef(state)
  useEffect(() => {
    latest.current = state
  }, [state])

  // The workspace is stored once it has been still for a moment, so a reply that changes it on
  // every token is written once, at its end. A page that closes mid-reply writes what it has.
  useEffect(() => {
    const timer = window.setTimeout(() => writeStored(state), pace.storeMs)
    return () => window.clearTimeout(timer)
  }, [state, pace.storeMs])
  useEffect(() => {
    const onHide = () => writeStored(latest.current)
    window.addEventListener('pagehide', onHide)
    return () => window.removeEventListener('pagehide', onHide)
  }, [])

  const loaded = state.loaded
  const signedIn = state.me !== null
  const failed = state.failed
  useEffect(() => {
    if (loaded || !signedIn || failed) return undefined
    const timer = window.setTimeout(() => dispatch({ type: 'loaded' }), pace.loadMs)
    return () => window.clearTimeout(timer)
  }, [loaded, signedIn, failed, pace.loadMs])

  /** The replies being written, by conversation. */
  const runs = useRef(new Map<string, { run: Run; ref: Ref }>())
  useEffect(() => {
    const held = runs.current
    return () => {
      for (const { run } of held.values()) run.stop()
      held.clear()
    }
  }, [])

  const newId = useCallback((prefix: string) => {
    serial += 1
    return `${prefix}-${Date.now().toString(36)}${serial.toString(36)}`
  }, [])

  const begin = useCallback(
    (next: AppState, ref: Ref) => {
      const account = next.accounts.find(({ personId }) => personId === next.me)
      const ask = askFor(
        workspaceOf(next),
        ref.conversationId,
        ref.messageId,
        account?.preferences ?? DEFAULT_PREFERENCES,
      )
      if (ask === null) return
      const run = startRun({
        script: scriptFor(ask),
        scheduler,
        pace: pace.reply,
        emit: (event) => dispatch({ type: 'event', ref, event, at: clock() }),
        onEnd: () => {
          if (runs.current.get(ref.conversationId)?.ref.messageId === ref.messageId) {
            runs.current.delete(ref.conversationId)
          }
        },
      })
      runs.current.set(ref.conversationId, { run, ref })
    },
    [scheduler, pace.reply, clock],
  )

  const stop = useCallback((conversationId: string) => {
    const held = runs.current.get(conversationId)
    if (held !== undefined) {
      held.run.stop()
      runs.current.delete(conversationId)
      dispatch({ type: 'settle', ref: held.ref, status: 'stopped' })
      return
    }
    // A reply with no run is one a reload left behind. It is settled the same way.
    const conversation = latest.current.conversations.find(({ id }) => id === conversationId)
    for (const message of conversation?.messages ?? []) {
      if (message.status === 'streaming' || message.status === 'waiting') {
        dispatch({
          type: 'settle',
          ref: { conversationId, messageId: message.id },
          status: 'stopped',
        })
      }
    }
  }, [])

  const send = useCallback(
    ({
      projectId,
      conversationId,
      text,
      attachments = [],
      sources = [],
      parentId,
      about,
    }: SendOptions) => {
      // A conversation writes one reply at a time. A new prompt ends the one before it.
      if (conversationId !== null) stop(conversationId)
      const at = clock()
      const id = conversationId ?? newId('c')
      const replyId = newId('r')
      const held = latest.current.conversations.find((conversation) => conversation.id === id)
      const actions: Action[] = []
      if (held === undefined) {
        actions.push({
          type: 'newConversation',
          conversation: {
            id,
            projectId,
            title: '',
            createdAt: at,
            updatedAt: at,
            pinned: false,
            archivedAt: null,
            messages: [],
            leafId: null,
          },
        })
      }
      if (sources.length > 0) actions.push({ type: 'addSources', sources })
      actions.push({
        type: 'prompt',
        options: {
          conversationId: id,
          parentId: parentId === undefined ? (held?.leafId ?? null) : parentId,
          text,
          attachments,
          at,
          userId: newId('u'),
          replyId,
          ...(about === undefined ? {} : { about }),
        },
      })
      let next = latest.current
      for (const action of actions) {
        next = reduce(next, action)
        dispatch(action)
      }
      latest.current = next
      begin(next, { conversationId: id, messageId: replyId })
      return id
    },
    [begin, clock, newId, stop],
  )

  const regenerate = useCallback(
    (conversationId: string, promptId: string) => {
      stop(conversationId)
      const replyId = newId('r')
      const action: Action = { type: 'reply', conversationId, promptId, replyId, at: clock() }
      const next = reduce(latest.current, action)
      latest.current = next
      dispatch(action)
      begin(next, { conversationId, messageId: replyId })
    },
    [begin, clock, newId, stop],
  )

  const answer = useCallback((ref: Ref, decision: Decision) => {
    dispatch({ type: 'decide', ref, decision })
    const held = runs.current.get(ref.conversationId)
    if (held?.ref.messageId === ref.messageId) held.run.decide(decision)
    else dispatch({ type: 'event', ref, event: { type: 'done' }, at: new Date().toISOString() })
  }, [])

  const reset = useCallback(() => {
    for (const { run } of runs.current.values()) run.stop()
    runs.current.clear()
    dispatch({ type: 'reset', seed: makeSeed(clock()) })
  }, [makeSeed, clock])

  const value = useMemo(
    () => ({ state, dispatch, now: clock, pace, reset, newId, send, regenerate, stop, answer }),
    [state, clock, pace, reset, newId, send, regenerate, stop, answer],
  )
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppValue {
  const value = useContext(AppContext)
  if (value === null) throw new Error('useApp: no AppProvider above')
  return value
}

/** The signed-in account's preferences. */
export function preferencesOf(state: AppState): Preferences {
  return (
    state.accounts.find((account) => account.personId === state.me)?.preferences ??
    DEFAULT_PREFERENCES
  )
}

const NOBODY: Person = { id: '', name: 'Someone', role: '' }

export function personOf(state: AppState, id: string | null): Person {
  return state.people.find((person) => person.id === id) ?? NOBODY
}

export const projectOf = (state: Workspace, id: string): Project | undefined =>
  state.projects.find((project) => project.id === id)

export const conversationOf = (state: Workspace, id: string): Conversation | undefined =>
  state.conversations.find((conversation) => conversation.id === id)

export const sourceOf = (state: Workspace, id: string): Source | undefined =>
  state.sources.find((source) => source.id === id)

export const artifactOf = (state: Workspace, id: string | null): Artifact | undefined =>
  id === null ? undefined : state.artifacts.find((artifact) => artifact.id === id)
