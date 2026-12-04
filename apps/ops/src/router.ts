import { useSyncExternalStore } from 'react'

/**
 * Nightjar's router. The vocabulary has none, so this is the History API and one function from a
 * path to a route, with no dependency. The app gives `navigate` to `PageTransitions` once, so a
 * plain click on any member link routes here and a click with a modifier key opens the address in
 * a new tab.
 */

export const SERVICE_TABS = ['overview', 'instances', 'config', 'releases'] as const
export type ServiceTab = (typeof SERVICE_TABS)[number]

export type Route =
  | { name: 'signIn' }
  | { name: 'overview' }
  | { name: 'services' }
  | { name: 'service'; serviceId: string; tab: ServiceTab }
  | { name: 'logs'; stream: string | null }
  | { name: 'deploys' }
  | { name: 'newDeploy' }
  | { name: 'deploy'; deployId: string }
  | { name: 'incidents' }
  | { name: 'newIncident' }
  | { name: 'incident'; incidentId: string }
  | { name: 'alerts' }
  | { name: 'rule'; ruleId: string | null }
  | { name: 'access' }
  | { name: 'audit' }
  | { name: 'settings' }
  | { name: 'notFound' }

/**
 * The address the app is served under, without its trailing slash. It is empty when the app is
 * served at the root, so every address is then the path itself.
 */
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

/** A path of the app as an address under the base. */
export function withBase(path: string, base: string = BASE): string {
  return `${base}${path}`
}

/** The path of the app an address names, or `null` for an address outside the base. */
export function withoutBase(pathname: string, base: string = BASE): string | null {
  if (base === '') return pathname
  if (pathname === base) return '/'
  return pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : null
}

export const paths = {
  signIn: withBase('/sign-in'),
  overview: withBase('/'),
  services: withBase('/services'),
  service: (serviceId: string, tab: ServiceTab = 'overview') =>
    withBase(tab === 'overview' ? `/services/${serviceId}` : `/services/${serviceId}/${tab}`),
  logs: withBase('/logs'),
  stream: (stream: string) => withBase(`/logs/${stream}`),
  deploys: withBase('/deploys'),
  newDeploy: (serviceId?: string) =>
    withBase(serviceId === undefined ? '/deploys/new' : `/deploys/new?service=${serviceId}`),
  deploy: (deployId: string) => withBase(`/deploys/${deployId}`),
  incidents: withBase('/incidents'),
  newIncident: withBase('/incidents/new'),
  incident: (incidentId: string) => withBase(`/incidents/${incidentId}`),
  alerts: withBase('/alerts'),
  newRule: withBase('/alerts/new'),
  rule: (ruleId: string) => withBase(`/alerts/${ruleId}`),
  access: withBase('/access'),
  audit: withBase('/audit'),
  settings: withBase('/settings'),
} as const

const isTab = (value: string | undefined): value is ServiceTab =>
  SERVICE_TABS.includes(value as ServiceTab)

/**
 * The route an address names. An address that names none is `notFound`, and so is one outside the
 * base.
 */
export function matchRoute(pathname: string, base: string = BASE): Route {
  const path = withoutBase(pathname, base)
  if (path === null) return { name: 'notFound' }
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent)
  const [first, second, third] = parts
  if (parts.length === 0) return { name: 'overview' }
  if (parts.length === 1) {
    switch (first) {
      case 'sign-in':
        return { name: 'signIn' }
      case 'services':
        return { name: 'services' }
      case 'logs':
        return { name: 'logs', stream: null }
      case 'deploys':
        return { name: 'deploys' }
      case 'incidents':
        return { name: 'incidents' }
      case 'alerts':
        return { name: 'alerts' }
      case 'access':
        return { name: 'access' }
      case 'audit':
        return { name: 'audit' }
      case 'settings':
        return { name: 'settings' }
    }
  }
  if (parts.length === 2 && second !== undefined) {
    switch (first) {
      case 'services':
        return { name: 'service', serviceId: second, tab: 'overview' }
      case 'logs':
        return { name: 'logs', stream: second }
      case 'deploys':
        return second === 'new' ? { name: 'newDeploy' } : { name: 'deploy', deployId: second }
      case 'incidents':
        return second === 'new' ? { name: 'newIncident' } : { name: 'incident', incidentId: second }
      case 'alerts':
        return { name: 'rule', ruleId: second === 'new' ? null : second }
    }
  }
  if (parts.length === 3 && first === 'services' && second !== undefined && isTab(third)) {
    return { name: 'service', serviceId: second, tab: third }
  }
  return { name: 'notFound' }
}

const CHANGE = 'ops:navigate'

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
