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

export const paths = {
  signIn: '/sign-in',
  home: '/',
  reports: '/reports',
  newReport: (kind: ReportKind) => `/reports/new/${kind}`,
  report: (reportId: string) => `/reports/${reportId}`,
  accounts: '/accounts',
  account: (accountId: string) => `/accounts/${accountId}`,
  segments: '/segments',
  newSegment: '/segments/new',
  segment: (segmentId: string) => `/segments/${segmentId}`,
  annotations: '/annotations',
  settings: '/settings',
} as const

const isKind = (value: string | undefined): value is ReportKind =>
  KINDS.includes(value as ReportKind)

/** The route a path names. A path that names none is `notFound`. */
export function matchRoute(pathname: string): Route {
  const parts = pathname.split('/').filter(Boolean).map(decodeURIComponent)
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
