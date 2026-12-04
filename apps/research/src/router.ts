import { useSyncExternalStore } from 'react'

/**
 * Understory's router. The vocabulary has none, so this is the History API and one function from
 * an address to a route, with no dependency. The app gives `navigate` to `PageTransitions` once,
 * so a plain click on any member link routes here and a click with a modifier key opens the
 * address in a new tab.
 */

export const PROJECT_TABS = ['conversations', 'sources', 'artifacts'] as const
export type ProjectTab = (typeof PROJECT_TABS)[number]

export type Route =
  | { name: 'signIn' }
  | { name: 'projects' }
  | { name: 'project'; projectId: string }
  | { name: 'chat'; projectId: string; conversationId: string | null }
  | { name: 'library'; projectId: string; sourceId: string | null }
  | { name: 'artifacts' }
  | { name: 'artifact'; artifactId: string }
  | { name: 'history' }
  | { name: 'settings' }
  | { name: 'notFound' }

const part = encodeURIComponent

function query(values: Record<string, string | number | undefined | null>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const text = params.toString()
  return text === '' ? '' : `?${text}`
}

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
  projects: toAddress('/'),
  project: (projectId: string, tab?: ProjectTab) =>
    toAddress(
      `/projects/${part(projectId)}${query({ tab: tab === 'conversations' ? undefined : tab })}`,
    ),
  /** A conversation, or with no id the empty one a first prompt starts. */
  chat: (projectId: string, conversationId?: string | null, artifactId?: string | null) =>
    toAddress(
      `/projects/${part(projectId)}/chat${
        conversationId === undefined || conversationId === null ? '' : `/${part(conversationId)}`
      }${query({ artifact: artifactId })}`,
    ),
  /** The library, a source in it, and with `paragraph` the passage to mark, counted from 1. */
  library: (projectId: string, sourceId?: string | null, paragraph?: number) =>
    toAddress(
      `/projects/${part(projectId)}/library${
        sourceId === undefined || sourceId === null ? '' : `/${part(sourceId)}`
      }${query({ passage: paragraph })}`,
    ),
  artifacts: toAddress('/artifacts'),
  artifact: (artifactId: string, version?: number) =>
    toAddress(`/artifacts/${part(artifactId)}${query({ v: version })}`),
  history: (text?: string) => toAddress(`/history${query({ q: text })}`),
  settings: toAddress('/settings'),
} as const

/**
 * The route an address names. An address that names none is `notFound`, and so is one outside the
 * base.
 */
export function matchRoute(pathname: string, base: string = BASE): Route {
  const inside = fromAddress(pathname, base)
  if (inside === null) return { name: 'notFound' }
  let parts: string[]
  try {
    parts = inside.split('/').filter(Boolean).map(decodeURIComponent)
  } catch {
    return { name: 'notFound' }
  }
  const [first, second, third, fourth] = parts
  const count = parts.length
  if (count === 0) return { name: 'projects' }
  if (count === 1) {
    switch (first) {
      case 'sign-in':
        return { name: 'signIn' }
      case 'artifacts':
        return { name: 'artifacts' }
      case 'history':
        return { name: 'history' }
      case 'settings':
        return { name: 'settings' }
    }
  }
  if (first === 'artifacts' && second !== undefined && count === 2) {
    return { name: 'artifact', artifactId: second }
  }
  if (first === 'projects' && second !== undefined) {
    if (count === 2) return { name: 'project', projectId: second }
    if (third === 'chat' && count <= 4) {
      return { name: 'chat', projectId: second, conversationId: fourth ?? null }
    }
    if (third === 'library' && count <= 4) {
      return { name: 'library', projectId: second, sourceId: fourth ?? null }
    }
  }
  return { name: 'notFound' }
}

const CHANGE = 'understory:navigate'

const here = () => window.location.pathname + window.location.search

/** Goes to an address in this tab. `replace` leaves no entry to come back to. */
export function navigate(href: string, options: { replace?: boolean } = {}): void {
  if (href === here()) return
  if (options.replace === true) window.history.replaceState(null, '', href)
  else window.history.pushState(null, '', href)
  window.dispatchEvent(new Event(CHANGE))
}

/** Goes back one entry when the app has one, and to `fallback` when the tab opened here. */
export function goBack(fallback: string): void {
  if (window.history.length > 1) window.history.back()
  else navigate(fallback, { replace: true })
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

/** The current query string, with its `?`, kept current. */
export function useSearch(): string {
  return useSyncExternalStore(subscribe, () => window.location.search)
}

/** One value of the query string, or null. */
export function useParam(name: string): string | null {
  return new URLSearchParams(useSearch()).get(name)
}

/** The address with one value of the query string set, or removed when it is null or empty. */
export function withParam(name: string, value: string | null): string {
  const params = new URLSearchParams(window.location.search)
  if (value === null || value === '') params.delete(name)
  else params.set(name, value)
  const text = params.toString()
  return `${window.location.pathname}${text === '' ? '' : `?${text}`}`
}
