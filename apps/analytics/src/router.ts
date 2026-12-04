import { useSyncExternalStore } from 'react'

import { KINDS, type ReportKind } from './logic/reports'

/**
 * Tidemark's router. The vocabulary has none, so this is the History API and one function from a
 * path to a route, with no dependency. The app gives `navigate` to `PageTransitions` once, so a
 * plain click on any member link routes here and a click with a modifier key opens the address in
 * a new tab.
 */

export type Route =
  | { name: 'signIn' }
  | { name: 'home' }
  | { name: 'reports' }
  | { name: 'newReport'; kind: ReportKind }
  | { name: 'report'; reportId: string }
  | { name: 'accounts'; accountId: string | null }
  | { name: 'segments' }
  | { name: 'segment'; segmentId: string | null }
  | { name: 'annotations' }
  | { name: 'settings' }
  | { name: 'notFound' }

/**
 * The address the app is served under, without its trailing slash. It is empty when the app is
 * served at the root. The build sets it.
 */
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

/** A path inside the app as an address: the base, then the path. */
export function toAddress(path: string, base: string = BASE): string {
  return `${base}${path}`
}

/** The path inside the app an address names, or `null` for an address outside the base. */
export function fromAddress(pathname: string, base: string = BASE): string | null {
  if (base === '') return pathname
  if (pathname === base) return '/'
  return pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : null
}

/** Every address the app writes. Each starts with the base. */
export const paths = {
  signIn: toAddress('/sign-in'),
  home: toAddress('/'),
  reports: toAddress('/reports'),
  newReport: (kind: ReportKind) => toAddress(`/reports/new/${kind}`),
  report: (reportId: string) => toAddress(`/reports/${reportId}`),
  accounts: toAddress('/accounts'),
  account: (accountId: string) => toAddress(`/accounts/${accountId}`),
  segments: toAddress('/segments'),
  newSegment: toAddress('/segments/new'),
  segment: (segmentId: string) => toAddress(`/segments/${segmentId}`),
  annotations: toAddress('/annotations'),
  settings: toAddress('/settings'),
} as const

const isKind = (value: string | undefined): value is ReportKind =>
  KINDS.includes(value as ReportKind)

/**
 * The route an address names. An address that names none is `notFound`, and so is one outside the
 * base.
 */
export function matchRoute(pathname: string, base: string = BASE): Route {
  const inside = fromAddress(pathname, base)
  if (inside === null) return { name: 'notFound' }
  const parts = inside.split('/').filter(Boolean).map(decodeURIComponent)
  const [first, second, third] = parts
  if (parts.length === 0) return { name: 'home' }
  if (parts.length === 1) {
    switch (first) {
      case 'sign-in':
        return { name: 'signIn' }
      case 'reports':
        return { name: 'reports' }
      case 'accounts':
        return { name: 'accounts', accountId: null }
      case 'segments':
        return { name: 'segments' }
      case 'annotations':
        return { name: 'annotations' }
      case 'settings':
        return { name: 'settings' }
    }
  }
  if (parts.length === 2 && second !== undefined && second !== 'new') {
    switch (first) {
      case 'reports':
        return { name: 'report', reportId: second }
      case 'accounts':
        return { name: 'accounts', accountId: second }
      case 'segments':
        return { name: 'segment', segmentId: second }
    }
  }
  if (parts.length === 2 && first === 'segments' && second === 'new') {
    return { name: 'segment', segmentId: null }
  }
  if (parts.length === 3 && first === 'reports' && second === 'new' && isKind(third)) {
    return { name: 'newReport', kind: third }
  }
  return { name: 'notFound' }
}

const CHANGE = 'analytics:navigate'

const address = () => window.location.pathname + window.location.search

/** Goes to an address in this tab. `replace` leaves no entry to come back to. */
export function navigate(href: string, options: { replace?: boolean } = {}): void {
  if (href === address()) return
  if (options.replace === true) window.history.replaceState(null, '', href)
  else window.history.pushState(null, '', href)
  window.dispatchEvent(new Event(CHANGE))
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange)
  window.addEventListener(CHANGE, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener(CHANGE, onChange)
  }
}

/** The current path, kept current. */
export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname)
}

/** One value of the address's query, kept current. */
export function useQuery(name: string): string | null {
  return useSyncExternalStore(subscribe, () =>
    new URLSearchParams(window.location.search).get(name),
  )
}
