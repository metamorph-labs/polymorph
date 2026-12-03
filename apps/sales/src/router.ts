import { useSyncExternalStore } from 'react'

/**
 * Plumbline's router. The vocabulary has none, so this is the History API and one function from a
 * path to a route, with no dependency. The app gives `navigate` to `PageTransitions` once, so a
 * plain click on any member link routes here and a click with a modifier key opens the address in
 * a new tab.
 */

export type Route =
  | { name: 'signIn' }
  | { name: 'overview' }
  | { name: 'pipeline' }
  | { name: 'deal'; dealId: string }
  | { name: 'forecast' }
  | { name: 'accounts' }
  | { name: 'account'; accountId: string }
  | { name: 'team' }
  | { name: 'settings' }
  | { name: 'notFound' }

export const paths = {
  signIn: '/sign-in',
  overview: '/',
  pipeline: '/pipeline',
  deal: (dealId: string) => `/deals/${dealId}`,
  forecast: '/forecast',
  accounts: '/accounts',
  account: (accountId: string) => `/accounts/${accountId}`,
  team: '/team',
  settings: '/settings',
} as const

/** The route a path names. A path that names none is `notFound`. */
export function matchRoute(pathname: string): Route {
  const parts = pathname.split('/').filter(Boolean).map(decodeURIComponent)
  const [first, second] = parts
  if (parts.length === 0) return { name: 'overview' }
  if (parts.length === 1) {
    switch (first) {
      case 'sign-in':
        return { name: 'signIn' }
      case 'pipeline':
        return { name: 'pipeline' }
      case 'forecast':
        return { name: 'forecast' }
      case 'accounts':
        return { name: 'accounts' }
      case 'team':
        return { name: 'team' }
      case 'settings':
        return { name: 'settings' }
    }
  }
  if (parts.length === 2 && second !== undefined) {
    if (first === 'deals') return { name: 'deal', dealId: second }
    if (first === 'accounts') return { name: 'account', accountId: second }
  }
  return { name: 'notFound' }
}

const CHANGE = 'sales:navigate'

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
