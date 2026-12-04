import { useSyncExternalStore } from 'react'

/**
 * Fernlight's router. The vocabulary has none, so this is the History API and one function from
 * an address to a route, with no dependency. The app gives `navigate` to `PageTransitions` once,
 * so a plain click on any member link routes here and a click with a modifier key opens the
 * address in a new tab.
 */

export const SETTINGS_SECTIONS = ['appearance', 'studio', 'team', 'data'] as const
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]

export type Route =
  | { name: 'signIn' }
  | { name: 'home' }
  | { name: 'library' }
  | { name: 'add' }
  | { name: 'photo'; pictureId: string }
  | { name: 'edit'; pictureId: string }
  | { name: 'albums'; albumId: string | null }
  | { name: 'episodes' }
  | { name: 'newEpisode' }
  | { name: 'episode'; episodeId: string }
  | { name: 'settings'; section: SettingsSection }
  | { name: 'notFound' }

const isSection = (value: string | undefined): value is SettingsSection =>
  SETTINGS_SECTIONS.includes(value as SettingsSection)

const part = encodeURIComponent

function query(values: Record<string, string | undefined | null>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, value)
  }
  const text = params.toString()
  return text === '' ? '' : `?${text}`
}

export interface LibraryQuery {
  q?: string
  album?: string | null
  tags?: string
  view?: string
  sort?: string
  page?: string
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
  home: toAddress('/'),
  library: (from: LibraryQuery = {}) => toAddress(`/library${query({ ...from })}`),
  add: (album?: string | null) => toAddress(`/library/add${query({ album })}`),
  photo: (pictureId: string) => toAddress(`/photos/${part(pictureId)}`),
  edit: (pictureId: string) => toAddress(`/photos/${part(pictureId)}/edit`),
  albums: (albumId?: string | null) =>
    toAddress(albumId === undefined || albumId === null ? '/albums' : `/albums/${part(albumId)}`),
  episodes: toAddress('/episodes'),
  newEpisode: toAddress('/episodes/new'),
  episode: (episodeId: string, tab?: string) =>
    toAddress(`/episodes/${part(episodeId)}${query({ tab })}`),
  settings: (section: SettingsSection = 'appearance') =>
    toAddress(section === 'appearance' ? '/settings' : `/settings/${section}`),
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
  const [first, second, third] = parts
  const count = parts.length
  if (count === 0) return { name: 'home' }
  if (first === 'sign-in' && count === 1) return { name: 'signIn' }
  if (first === 'library') {
    if (count === 1) return { name: 'library' }
    if (second === 'add' && count === 2) return { name: 'add' }
  }
  if (first === 'photos' && second !== undefined) {
    if (count === 2) return { name: 'photo', pictureId: second }
    if (third === 'edit' && count === 3) return { name: 'edit', pictureId: second }
  }
  if (first === 'albums' && count <= 2) return { name: 'albums', albumId: second ?? null }
  if (first === 'episodes') {
    if (count === 1) return { name: 'episodes' }
    if (second === 'new' && count === 2) return { name: 'newEpisode' }
    if (second !== undefined && count === 2) return { name: 'episode', episodeId: second }
  }
  if (first === 'settings') {
    if (count === 1) return { name: 'settings', section: 'appearance' }
    if (count === 2 && isSection(second) && second !== 'appearance') {
      return { name: 'settings', section: second }
    }
  }
  return { name: 'notFound' }
}

const CHANGE = 'studio:navigate'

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

/** The address with some values of the query string set, or removed when null or empty. */
export function withParams(values: Record<string, string | null>): string {
  const params = new URLSearchParams(window.location.search)
  for (const [name, value] of Object.entries(values)) {
    if (value === null || value === '') params.delete(name)
    else params.set(name, value)
  }
  const text = params.toString()
  return `${window.location.pathname}${text === '' ? '' : `?${text}`}`
}
