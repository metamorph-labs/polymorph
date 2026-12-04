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

/**
 * The address the app is served under, without its trailing slash. It is empty when the app is
 * served at the root, and `/demos/sales` when the build's base is `/demos/sales/`.
 */
export const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '')

/** An address of the app under the base: the base, then the path from the app's own root. */
export function at(path: string, base: string = BASE): string {
  return `${base}${path}`
}

/** The path from the app's own root that an address holds, or null when it is outside the base. */
export function under(pathname: string, base: string = BASE): string | null {
  if (base === '') return pathname
  if (pathname === base) return '/'
  return pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : null
}

export const paths = {
  signIn: at('/sign-in'),
  overview: at('/'),
  pipeline: at('/pipeline'),
  deal: (dealId: string) => at(`/deals/${dealId}`),
  forecast: at('/forecast'),
  accounts: at('/accounts'),
  account: (accountId: string) => at(`/accounts/${accountId}`),
  team: at('/team'),
  settings: at('/settings'),
} as const

/**
 * The route a path names. A path that names none is `notFound`, and so is a path outside the
 * base.
 */
export function matchRoute(pathname: string, base: string = BASE): Route {
  const local = under(pathname, base)
  if (local === null) return { name: 'notFound' }
  const parts = local.split('/').filter(Boolean).map(decodeURIComponent)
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
