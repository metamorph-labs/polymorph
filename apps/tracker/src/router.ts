import { useSyncExternalStore } from 'react'

/**
 * Cairn's router. The vocabulary has none, so this is the History API and one function from a path
 * to a route, with no dependency. The app gives `navigate` to `PageTransitions` once, so a plain
 * click on any member link routes here and a click with a modifier key opens the address in a new
 * tab.
 */

export type Route =
  | { name: 'signIn' }
  | { name: 'home' }
  | { name: 'myWork' }
  | { name: 'issues' }
  | { name: 'newIssue' }
  | { name: 'issue'; issueId: string }
  | { name: 'board'; projectId: string | null }
  | { name: 'cycles'; cycleId: string | null }
  | { name: 'projects' }
  | { name: 'project'; projectId: string }
  | { name: 'team'; personId: string | null }
  | { name: 'inbox'; noteId: string | null }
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
  myWork: withBase('/my-work'),
  issues: withBase('/issues'),
  newIssue: withBase('/issues/new'),
  issue: (issueId: string) => withBase(`/issues/${issueId}`),
  board: (projectId?: string) =>
    withBase(projectId === undefined ? '/board' : `/board/${projectId}`),
  cycles: withBase('/cycles'),
  cycle: (cycleId: string) => withBase(`/cycles/${cycleId}`),
  projects: withBase('/projects'),
  project: (projectId: string) => withBase(`/projects/${projectId}`),
  team: withBase('/team'),
  person: (personId: string) => withBase(`/team/${personId}`),
  inbox: withBase('/inbox'),
  note: (noteId: string) => withBase(`/inbox/${noteId}`),
  settings: withBase('/settings'),
} as const

/**
 * The route an address names. An address that names none is `notFound`, and so is one outside the
 * base.
 */
export function matchRoute(pathname: string, base: string = BASE): Route {
  const path = withoutBase(pathname, base)
  if (path === null) return { name: 'notFound' }
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent)
  const [first, second] = parts
  if (parts.length === 0) return { name: 'home' }
  if (parts.length === 1) {
    switch (first) {
      case 'sign-in':
        return { name: 'signIn' }
      case 'my-work':
        return { name: 'myWork' }
      case 'issues':
        return { name: 'issues' }
      case 'board':
        return { name: 'board', projectId: null }
      case 'cycles':
        return { name: 'cycles', cycleId: null }
      case 'projects':
        return { name: 'projects' }
      case 'team':
        return { name: 'team', personId: null }
      case 'inbox':
        return { name: 'inbox', noteId: null }
      case 'settings':
        return { name: 'settings' }
    }
  }
  if (parts.length === 2 && second !== undefined) {
    switch (first) {
      case 'issues':
        return second === 'new' ? { name: 'newIssue' } : { name: 'issue', issueId: second }
      case 'board':
        return { name: 'board', projectId: second }
      case 'cycles':
        return { name: 'cycles', cycleId: second }
      case 'projects':
        return { name: 'project', projectId: second }
      case 'team':
        return { name: 'team', personId: second }
      case 'inbox':
        return { name: 'inbox', noteId: second }
    }
  }
  return { name: 'notFound' }
}

const CHANGE = 'tracker:navigate'

/** Goes to an address in this tab. `replace` leaves no entry to come back to. */
export function navigate(href: string, options: { replace?: boolean } = {}): void {
  if (href === window.location.pathname) return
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
