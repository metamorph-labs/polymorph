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

export const paths = {
  signIn: '/sign-in',
  myWork: '/my-work',
  issues: '/issues',
  newIssue: '/issues/new',
  issue: (issueId: string) => `/issues/${issueId}`,
  board: (projectId?: string) => (projectId === undefined ? '/board' : `/board/${projectId}`),
  cycles: '/cycles',
  cycle: (cycleId: string) => `/cycles/${cycleId}`,
  projects: '/projects',
  project: (projectId: string) => `/projects/${projectId}`,
  team: '/team',
  person: (personId: string) => `/team/${personId}`,
  inbox: '/inbox',
  note: (noteId: string) => `/inbox/${noteId}`,
  settings: '/settings',
} as const

/** The route a path names. A path that names none is `notFound`. */
export function matchRoute(pathname: string): Route {
  const parts = pathname.split('/').filter(Boolean).map(decodeURIComponent)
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
