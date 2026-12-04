import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type Dispatch,
  type ReactNode,
} from 'react'

import { removeRichTextAnnotation, type RichTextDocument } from '@polymorph/engine/rich-text'

import { ACCOUNT_IDS } from '../data/cast'
import { buildSeed, DEFAULT_PREFERENCES } from '../data/seed'
import type {
  Account,
  Comment,
  Draft,
  Page,
  Person,
  Preferences,
  Seed,
  Source,
  Space,
  Template,
  Thread,
} from '../data/types'
import { archive, descendants, move, nextOrder, restore, shift } from '../logic/tree'

/**
 * Everything a person changes in the wiki: the pages and their versions, the comment threads, and
 * what belongs to each account. It starts from the seed, is kept in `localStorage` and survives a
 * reload. What belongs to one sitting (whether the first load has run, which page has failed once)
 * is not stored.
 */

export interface WikiState {
  /** The person signed in, or null. */
  me: string | null
  people: Person[]
  spaces: Space[]
  pages: Page[]
  threads: Thread[]
  templates: Template[]
  accounts: Account[]
  /** Whether the wiki has loaded once in this sitting. */
  loaded: boolean
  /** The pages whose seeded failure has already happened in this sitting. */
  retried: string[]
}

/** The pages and threads as they were before an act, for its Undo. */
export interface Snapshot {
  pages: Page[]
  threads: Thread[]
  /** Given when the act also changed what accounts hold, as deleting a page does. */
  accounts?: Account[]
}

export type Action =
  | { type: 'signIn'; personId: string }
  | { type: 'signOut' }
  | { type: 'loaded' }
  | { type: 'reset'; seed: Seed }
  | { type: 'retried'; pageId: string }
  | { type: 'star'; pageId: string }
  | { type: 'follow'; pageId: string }
  | { type: 'saveDraft'; key: string; draft: Draft }
  | { type: 'discardDraft'; key: string }
  | {
      type: 'publish'
      pageId: string
      title: string
      body: RichTextDocument
      sources: Source[]
      note: string
      at: string
    }
  | {
      type: 'create'
      id: string
      spaceId: string
      parentId: string | null
      title: string
      body: RichTextDocument
      sources: Source[]
      at: string
    }
  | { type: 'restoreVersion'; pageId: string; number: number; note: string; at: string }
  | { type: 'move'; pageId: string; spaceId: string; parentId: string | null }
  | { type: 'shift'; pageId: string; by: -1 | 1 }
  | { type: 'archive'; pageId: string; at: string }
  | { type: 'unarchive'; pageId: string }
  | { type: 'delete'; pageId: string }
  | { type: 'reviewed'; pageId: string; at: string }
  | { type: 'put'; snapshot: Snapshot }
  | { type: 'startThread'; thread: Thread; body: RichTextDocument }
  | { type: 'reply'; threadId: string; comment: Comment }
  | { type: 'editComment'; threadId: string; commentId: string; body: RichTextDocument }
  | { type: 'deleteComment'; threadId: string; commentId: string }
  | { type: 'resolve'; threadId: string; at: string }
  | { type: 'reopen'; threadId: string }
  | { type: 'preferences'; patch: Partial<Preferences> }
  | { type: 'searched'; query: string }
  | { type: 'clearSearches' }

const RECENT_SEARCHES = 6

export function fromSeed(seed: Seed): WikiState {
  return {
    me: null,
    people: seed.people,
    spaces: seed.spaces,
    pages: seed.pages,
    threads: seed.threads,
    templates: seed.templates,
    accounts: seed.accounts,
    loaded: false,
    retried: [],
  }
}

const toggle = (list: string[], id: string): string[] =>
  list.includes(id) ? list.filter((held) => held !== id) : [...list, id]

function forMe(state: WikiState, change: (account: Account) => Account): WikiState {
  if (state.me === null) return state
  const held = state.accounts.find((account) => account.personId === state.me)
  const account = held ?? {
    personId: state.me,
    starred: [],
    following: [],
    drafts: {},
    recentSearches: [],
    preferences: DEFAULT_PREFERENCES,
  }
  const next = change(account)
  return {
    ...state,
    accounts:
      held === undefined
        ? [...state.accounts, next]
        : state.accounts.map((other) => (other.personId === state.me ? next : other)),
  }
}

const onPage = (state: WikiState, pageId: string, change: (page: Page) => Page): WikiState => ({
  ...state,
  pages: state.pages.map((page) => (page.id === pageId ? change(page) : page)),
})

const onThread = (
  state: WikiState,
  threadId: string,
  change: (thread: Thread) => Thread,
): WikiState => ({
  ...state,
  threads: state.threads.map((thread) => (thread.id === threadId ? change(thread) : thread)),
})

const withoutDraft = (account: Account, key: string): Account => {
  const { [key]: _gone, ...drafts } = account.drafts
  return { ...account, drafts }
}

const following = (account: Account, pageId: string, wanted: boolean): Account =>
  wanted && !account.following.includes(pageId)
    ? { ...account, following: [...account.following, pageId] }
    : account

export function reduce(state: WikiState, action: Action): WikiState {
  const me = state.me
  switch (action.type) {
    case 'signIn':
      return { ...state, me: action.personId }
    case 'signOut':
      return { ...state, me: null }
    case 'loaded':
      return { ...state, loaded: true }
    case 'reset':
      return { ...fromSeed(action.seed), me, loaded: true }
    case 'retried':
      return state.retried.includes(action.pageId)
        ? state
        : { ...state, retried: [...state.retried, action.pageId] }
    case 'star':
      return forMe(state, (account) => ({
        ...account,
        starred: toggle(account.starred, action.pageId),
      }))
    case 'follow':
      return forMe(state, (account) => ({
        ...account,
        following: toggle(account.following, action.pageId),
      }))
    case 'saveDraft':
      return forMe(state, (account) => ({
        ...account,
        drafts: { ...account.drafts, [action.key]: action.draft },
      }))
    case 'discardDraft':
      return forMe(state, (account) => withoutDraft(account, action.key))
    case 'publish': {
      if (me === null) return state
      const next = onPage(state, action.pageId, (page) => ({
        ...page,
        title: action.title,
        body: action.body,
        sources: action.sources,
        updatedBy: me,
        updatedAt: action.at,
        reviewedAt: action.at,
        versions: [
          ...page.versions,
          {
            number: (page.versions[page.versions.length - 1]?.number ?? 0) + 1,
            by: me,
            at: action.at,
            note: action.note,
            title: action.title,
            body: action.body,
          },
        ],
      }))
      return forMe(next, (account) =>
        following(
          withoutDraft(account, action.pageId),
          action.pageId,
          account.preferences.followOnEdit,
        ),
      )
    }
    case 'create': {
      if (me === null) return state
      const page: Page = {
        id: action.id,
        spaceId: action.spaceId,
        parentId: action.parentId,
        order: nextOrder(state.pages, action.spaceId, action.parentId),
        title: action.title,
        body: action.body,
        sources: action.sources,
        versions: [
          {
            number: 1,
            by: me,
            at: action.at,
            note: 'Created the page.',
            title: action.title,
            body: action.body,
          },
        ],
        createdBy: me,
        createdAt: action.at,
        updatedBy: me,
        updatedAt: action.at,
        reviewedAt: action.at,
        archivedAt: null,
      }
      return forMe({ ...state, pages: [...state.pages, page] }, (account) =>
        following(withoutDraft(account, 'new'), action.id, account.preferences.followOnEdit),
      )
    }
    case 'restoreVersion': {
      if (me === null) return state
      return onPage(state, action.pageId, (page) => {
        const version = page.versions.find((held) => held.number === action.number)
        if (version === undefined) return page
        return {
          ...page,
          title: version.title,
          body: version.body,
          updatedBy: me,
          updatedAt: action.at,
          reviewedAt: action.at,
          versions: [
            ...page.versions,
            {
              number: (page.versions[page.versions.length - 1]?.number ?? 0) + 1,
              by: me,
              at: action.at,
              note: action.note,
              title: version.title,
              body: version.body,
            },
          ],
        }
      })
    }
    case 'move':
      return {
        ...state,
        pages: move(state.pages, action.pageId, {
          spaceId: action.spaceId,
          parentId: action.parentId,
        }),
      }
    case 'shift':
      return { ...state, pages: shift(state.pages, action.pageId, action.by) }
    case 'archive':
      return { ...state, pages: archive(state.pages, action.pageId, action.at) }
    case 'unarchive':
      return { ...state, pages: restore(state.pages, action.pageId) }
    case 'delete': {
      const gone = new Set([action.pageId, ...descendants(state.pages, action.pageId)])
      const pages = state.pages.filter((page) => !gone.has(page.id))
      return {
        ...state,
        pages,
        threads: state.threads.filter((thread) => !gone.has(thread.pageId)),
        accounts: state.accounts.map((account) => ({
          ...account,
          starred: account.starred.filter((id) => !gone.has(id)),
          following: account.following.filter((id) => !gone.has(id)),
          drafts: Object.fromEntries(
            Object.entries(account.drafts).filter(([key]) => !gone.has(key)),
          ),
        })),
      }
    }
    case 'reviewed':
      return onPage(state, action.pageId, (page) => ({ ...page, reviewedAt: action.at }))
    case 'put':
      return {
        ...state,
        pages: action.snapshot.pages,
        threads: action.snapshot.threads,
        accounts: action.snapshot.accounts ?? state.accounts,
      }
    case 'startThread': {
      const next = onPage(state, action.thread.pageId, (page) => ({ ...page, body: action.body }))
      return forMe({ ...next, threads: [...next.threads, action.thread] }, (account) =>
        following(account, action.thread.pageId, account.preferences.followOnComment),
      )
    }
    case 'reply':
      return forMe(
        onThread(state, action.threadId, (thread) => ({
          ...thread,
          comments: [...thread.comments, action.comment],
        })),
        (account) => {
          const pageId = state.threads.find((thread) => thread.id === action.threadId)?.pageId
          return pageId === undefined
            ? account
            : following(account, pageId, account.preferences.followOnComment)
        },
      )
    case 'editComment':
      return onThread(state, action.threadId, (thread) => ({
        ...thread,
        comments: thread.comments.map((comment) =>
          comment.id === action.commentId
            ? { ...comment, body: action.body, edited: true }
            : comment,
        ),
      }))
    case 'deleteComment': {
      const thread = state.threads.find((held) => held.id === action.threadId)
      if (thread === undefined) return state
      const comments = thread.comments.filter((comment) => comment.id !== action.commentId)
      if (comments.length > 0)
        return onThread(state, action.threadId, (held) => ({ ...held, comments }))
      // A thread with no comment left is gone, and so is its anchor in the page.
      return {
        ...onPage(state, thread.pageId, (page) => ({
          ...page,
          body: removeRichTextAnnotation(page.body, thread.id),
        })),
        threads: state.threads.filter((held) => held.id !== thread.id),
      }
    }
    case 'resolve':
      return onThread(state, action.threadId, (thread) => ({
        ...thread,
        resolvedBy: me,
        resolvedAt: action.at,
      }))
    case 'reopen':
      return onThread(state, action.threadId, (thread) => ({
        ...thread,
        resolvedBy: null,
        resolvedAt: null,
      }))
    case 'preferences':
      return forMe(state, (account) => ({
        ...account,
        preferences: { ...account.preferences, ...action.patch },
      }))
    case 'clearSearches':
      return forMe(state, (account) => ({ ...account, recentSearches: [] }))
    case 'searched': {
      const query = action.query.trim()
      if (query === '') return state
      return forMe(state, (account) => ({
        ...account,
        recentSearches: [
          query,
          ...account.recentSearches.filter((held) => held.toLowerCase() !== query.toLowerCase()),
        ].slice(0, RECENT_SEARCHES),
      }))
    }
  }
}

const STORED = 'brindle:wiki:1'

type Stored = Omit<WikiState, 'loaded' | 'retried'>

/** The stored wiki, or null when there is none or storage is refused. */
export function readStored(): Stored | null {
  try {
    const text = window.localStorage.getItem(STORED)
    if (text === null) return null
    const stored = JSON.parse(text) as Stored
    return Array.isArray(stored.pages) && Array.isArray(stored.accounts) ? stored : null
  } catch {
    return null
  }
}

function writeStored(state: WikiState): void {
  const { loaded: _loaded, retried: _retried, ...stored } = state
  try {
    window.localStorage.setItem(STORED, JSON.stringify(stored satisfies Stored))
  } catch {
    // Storage is full or refused. The sitting still holds the wiki.
  }
}

/**
 * The state of a sitting with nothing stored. A build that sets `VITE_DEMO_START` to `signed-in`
 * starts signed in as the first account the sign-in screen offers. Any other build starts signed
 * out.
 */
function firstState(seed: Seed): WikiState {
  const state = fromSeed(seed)
  if (import.meta.env.VITE_DEMO_START !== 'signed-in') return state
  return reduce(state, { type: 'signIn', personId: ACCOUNT_IDS[0] })
}

/** How long the wiki's waits are. A test passes short ones. */
export interface Pace {
  /** The first load of a sitting, and a retry of a page that failed. */
  loadMs: number
  /** How long a draft waits after the last keystroke before it is kept. */
  draftMs: number
}

export const PACE: Pace = { loadMs: 900, draftMs: 600 }

interface WikiValue {
  state: WikiState
  dispatch: Dispatch<Action>
  /** The current instant, as an ISO string. */
  now: () => string
  pace: Pace
  /** Puts the seeded wiki back. */
  reset: () => void
}

const WikiContext = createContext<WikiValue | null>(null)

export interface WikiProviderProps {
  children: ReactNode
  makeSeed?: (now: string) => Seed
  initial?: Partial<WikiState>
  pace?: Pace
  clock?: () => string
}

const systemClock = () => new Date().toISOString()

export function WikiProvider({
  children,
  makeSeed = buildSeed,
  initial,
  pace = PACE,
  clock = systemClock,
}: WikiProviderProps) {
  const [state, dispatch] = useReducer(reduce, undefined, (): WikiState => {
    const stored = initial === undefined ? readStored() : null
    const base =
      stored === null ? firstState(makeSeed(clock())) : { ...stored, loaded: false, retried: [] }
    return { ...base, ...initial }
  })

  useEffect(() => {
    writeStored(state)
  }, [state])

  const loaded = state.loaded
  const signedIn = state.me !== null
  useEffect(() => {
    if (loaded || !signedIn) return undefined
    const timer = window.setTimeout(() => dispatch({ type: 'loaded' }), pace.loadMs)
    return () => window.clearTimeout(timer)
  }, [loaded, signedIn, pace.loadMs])

  const reset = useCallback(() => {
    dispatch({ type: 'reset', seed: makeSeed(clock()) })
  }, [makeSeed, clock])

  const value = useMemo(
    () => ({ state, dispatch, now: clock, pace, reset }),
    [state, clock, pace, reset],
  )
  return <WikiContext.Provider value={value}>{children}</WikiContext.Provider>
}

export function useWiki(): WikiValue {
  const value = useContext(WikiContext)
  if (value === null) throw new Error('useWiki: no WikiProvider above')
  return value
}

/** The account of the person signed in. Signed out, it is an empty one. */
export function accountOf(state: WikiState): Account {
  return (
    state.accounts.find((account) => account.personId === state.me) ?? {
      personId: state.me ?? '',
      starred: [],
      following: [],
      drafts: {},
      recentSearches: [],
      preferences: DEFAULT_PREFERENCES,
    }
  )
}

export function personOf(state: WikiState, id: string): Person {
  return (
    state.people.find((person) => person.id === id) ?? {
      id,
      name: 'Someone who left',
      role: '',
      team: '',
      place: '',
      bio: '',
      joined: '',
    }
  )
}

export const pageOf = (state: WikiState, id: string): Page | undefined =>
  state.pages.find((page) => page.id === id)

export const spaceOf = (state: WikiState, id: string): Space | undefined =>
  state.spaces.find((space) => space.id === id)

/** A page's threads, in the order their anchors were made. */
export const threadsOf = (state: WikiState, pageId: string): Thread[] =>
  state.threads.filter((thread) => thread.pageId === pageId)

export const isOpen = (thread: Thread): boolean => thread.resolvedAt === null
