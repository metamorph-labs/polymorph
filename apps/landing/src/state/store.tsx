import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type Dispatch,
  type ReactNode,
} from 'react'

import { buildSeed } from '../data/seed'
import type {
  Account,
  Client,
  ContactMessage,
  Invoice,
  Pending,
  Period,
  PlanId,
  Receipt,
  Stored,
} from '../data/types'

/**
 * Everything a visitor or an account changes: the accounts with their invoices, who is signed
 * in, and what the public site remembers. It starts from the seed, is kept in `localStorage` and
 * survives a reload. Whether the product has loaded once belongs to one sitting and is not stored.
 */

export type Action =
  | { type: 'site/dismiss'; id: string }
  | { type: 'site/period'; period: Period }
  | { type: 'site/helpful'; slug: string; value: 'yes' | 'no' }
  | { type: 'site/message'; message: ContactMessage }
  | { type: 'account/create'; account: Account; pending: Pending | null }
  | { type: 'pending/set'; pending: Pending | null }
  | { type: 'account/verify'; accountId: string }
  | { type: 'session/start'; accountId: string }
  | { type: 'session/end' }
  | { type: 'account/patch'; patch: Partial<Account> }
  | { type: 'account/secret'; accountId: string; secret: string }
  | { type: 'plan/change'; plan: PlanId; period: Period; receipt: Receipt | null }
  | { type: 'invoice/save'; invoice: Invoice }
  | { type: 'invoice/remove'; id: string }
  | { type: 'invoice/restore'; invoice: Invoice; index: number }
  | { type: 'client/save'; client: Client }
  | { type: 'client/remove'; id: string }
  | { type: 'client/restore'; client: Client; index: number }
  | { type: 'account/delete' }
  | { type: 'reset'; seed: Stored }

function inSession(state: Stored, change: (account: Account) => Account): Stored {
  if (state.session === null) return state
  return {
    ...state,
    accounts: state.accounts.map((account) =>
      account.id === state.session ? change(account) : account,
    ),
  }
}

export function reduce(state: Stored, action: Action): Stored {
  switch (action.type) {
    case 'site/dismiss':
      return state.site.dismissed.includes(action.id)
        ? state
        : { ...state, site: { ...state.site, dismissed: [...state.site.dismissed, action.id] } }
    case 'site/period':
      return { ...state, site: { ...state.site, period: action.period } }
    case 'site/helpful':
      return {
        ...state,
        site: { ...state.site, helpful: { ...state.site.helpful, [action.slug]: action.value } },
      }
    case 'site/message':
      return {
        ...state,
        site: { ...state.site, messages: [...state.site.messages, action.message] },
      }
    case 'account/create':
      return {
        ...state,
        // An address signed up again before it was confirmed replaces the unconfirmed account.
        accounts: [
          ...state.accounts.filter(
            (account) => account.email !== action.account.email || account.verified,
          ),
          action.account,
        ],
        pending: action.pending,
        session: action.account.verified ? action.account.id : state.session,
      }
    case 'pending/set':
      return { ...state, pending: action.pending }
    case 'account/verify':
      return {
        ...state,
        accounts: state.accounts.map((account) =>
          account.id === action.accountId ? { ...account, verified: true } : account,
        ),
        session: action.accountId,
        pending: null,
      }
    case 'session/start':
      return { ...state, session: action.accountId }
    case 'session/end':
      return { ...state, session: null }
    case 'account/patch':
      return inSession(state, (account) => ({ ...account, ...action.patch }))
    case 'account/secret':
      return {
        ...state,
        accounts: state.accounts.map((account) =>
          account.id === action.accountId ? { ...account, secret: action.secret } : account,
        ),
        pending: null,
      }
    case 'plan/change':
      return inSession(state, (account) => ({
        ...account,
        plan: action.plan,
        period: action.period,
        receipts:
          action.receipt === null ? account.receipts : [...account.receipts, action.receipt],
        setup: { ...account.setup, pendingPlan: null },
      }))
    case 'invoice/save':
      return inSession(state, (account) => ({
        ...account,
        invoices: account.invoices.some((invoice) => invoice.id === action.invoice.id)
          ? account.invoices.map((invoice) =>
              invoice.id === action.invoice.id ? action.invoice : invoice,
            )
          : [...account.invoices, action.invoice],
      }))
    case 'invoice/remove':
      return inSession(state, (account) => ({
        ...account,
        invoices: account.invoices.filter((invoice) => invoice.id !== action.id),
      }))
    case 'invoice/restore':
      return inSession(state, (account) => {
        if (account.invoices.some((invoice) => invoice.id === action.invoice.id)) return account
        const invoices = [...account.invoices]
        invoices.splice(Math.min(action.index, invoices.length), 0, action.invoice)
        return { ...account, invoices }
      })
    case 'client/save':
      return inSession(state, (account) => ({
        ...account,
        clients: account.clients.some((client) => client.id === action.client.id)
          ? account.clients.map((client) =>
              client.id === action.client.id ? action.client : client,
            )
          : [...account.clients, action.client],
      }))
    case 'client/remove':
      return inSession(state, (account) => ({
        ...account,
        clients: account.clients.filter((client) => client.id !== action.id),
      }))
    case 'client/restore':
      return inSession(state, (account) => {
        if (account.clients.some((client) => client.id === action.client.id)) return account
        const clients = [...account.clients]
        clients.splice(Math.min(action.index, clients.length), 0, action.client)
        return { ...account, clients }
      })
    case 'account/delete':
      return {
        ...state,
        accounts: state.accounts.filter((account) => account.id !== state.session),
        session: null,
      }
    case 'reset':
      return action.seed
  }
}

const STORED = 'polymorph.landing.v1'

export function readStored(): Stored | null {
  try {
    const text = window.localStorage.getItem(STORED)
    if (text === null) return null
    const value = JSON.parse(text) as Partial<Stored>
    return value.version === 1 && Array.isArray(value.accounts) ? (value as Stored) : null
  } catch {
    return null
  }
}

function writeStored(stored: Stored): void {
  try {
    window.localStorage.setItem(STORED, JSON.stringify(stored))
  } catch {
    // A browser that refuses storage still runs the sitting.
  }
}

/** How long the product's waits are. A test passes short ones. */
export interface Pace {
  /** The first load of the product after signing in. */
  loadMs: number
  /** A step that waits on a stand-in service: a provider, a checkout, a sent form. */
  workMs: number
}

export const PACE: Pace = { loadMs: 900, workMs: 1100 }

export interface StoreValue {
  state: Stored
  dispatch: Dispatch<Action>
  /** The instant now, as an ISO string. */
  now: () => string
  /** A number between 0 and 1, for a code or an id. */
  random: () => number
  pace: Pace
  /** Whether the product has loaded once in this sitting. */
  loaded: boolean
  reset: () => void
  /** What this sitting remembers and a reload forgets: a draft, a failure already seen. */
  sitting: Record<string, unknown>
  remember: (key: string, value: unknown) => void
}

const StoreContext = createContext<StoreValue | null>(null)

const systemClock = () => new Date().toISOString()

export interface StoreProviderProps {
  children: ReactNode
  makeSeed?: (now: string) => Stored
  initial?: Partial<Stored>
  pace?: Pace
  clock?: () => string
  random?: () => number
  /** Starts with the product already loaded. A test passes it. */
  loaded?: boolean
}

export function StoreProvider({
  children,
  makeSeed = buildSeed,
  initial,
  pace = PACE,
  clock = systemClock,
  random = Math.random,
  loaded: startLoaded = false,
}: StoreProviderProps) {
  const [state, dispatch] = useReducer(reduce, undefined, (): Stored => {
    const stored = initial === undefined ? readStored() : null
    return { ...(stored ?? makeSeed(clock())), ...initial }
  })
  const [loaded, setLoaded] = useState(startLoaded)
  const [sitting, setSitting] = useState<Record<string, unknown>>({})
  const remember = useCallback((key: string, value: unknown) => {
    setSitting((held) => (held[key] === value ? held : { ...held, [key]: value }))
  }, [])

  useEffect(() => {
    writeStored(state)
  }, [state])

  const signedIn = state.session !== null
  useEffect(() => {
    if (loaded || !signedIn) return undefined
    const timer = window.setTimeout(() => setLoaded(true), pace.loadMs)
    return () => window.clearTimeout(timer)
  }, [loaded, signedIn, pace.loadMs])

  const reset = useCallback(() => {
    dispatch({ type: 'reset', seed: makeSeed(clock()) })
    setSitting({})
  }, [makeSeed, clock])

  const value = useMemo(
    () => ({ state, dispatch, now: clock, random, pace, loaded, reset, sitting, remember }),
    [state, clock, random, pace, loaded, reset, sitting, remember],
  )
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext)
  if (value === null) throw new Error('useStore: no StoreProvider above')
  return value
}

/** The account signed in, or null. */
export const sessionOf = (state: Stored): Account | null =>
  state.accounts.find((account) => account.id === state.session) ?? null

/** The account signed in. A screen inside the product reads it. */
export function useAccount(): Account {
  const account = sessionOf(useStore().state)
  if (account === null) throw new Error('useAccount: nobody is signed in')
  return account
}

export const accountByEmail = (state: Stored, email: string): Account | undefined =>
  state.accounts.find((account) => account.email === email)

/**
 * A value this sitting remembers under a key: it survives a change of page and is gone after a
 * reload. A form keeps its draft in one, so leaving the page does not lose what was typed.
 */
export function useSitting<T>(key: string, initial: T): [T, (value: T) => void] {
  const { sitting, remember } = useStore()
  const value = key in sitting ? (sitting[key] as T) : initial
  const set = useCallback((next: T) => remember(key, next), [key, remember])
  return [value, set]
}
