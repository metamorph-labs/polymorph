import { useSyncExternalStore } from 'react'

/**
 * Brindle's router. The vocabulary has none, so this is the History API and one function from an
 * address to a route, with no dependency. The app gives `navigate` to `PageTransitions` once, so
 * a plain click on any member link routes here and a click with a modifier key opens the address
 * in a new tab.
 */

export const SETTINGS_SECTIONS = ['general', 'reading', 'data'] as const
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]

export type Route =
  | { name: 'signIn' }
  | { name: 'home' }
  | { name: 'space'; spaceId: string; pageId: string | null }
  | { name: 'page'; pageId: string }
  | { name: 'edit'; pageId: string }
  | { name: 'history'; pageId: string; version: number | null }
  | { name: 'new' }
  | { name: 'search' }
  | { name: 'activity' }
  | { name: 'people' }
  | { name: 'person'; personId: string }
  | { name: 'templates' }
  | { name: 'archive' }
  | { name: 'help' }
  | { name: 'settings'; section: SettingsSection }
  | { name: 'notFound' }

const isSection = (value: string | undefined): value is SettingsSection =>
  SETTINGS_SECTIONS.includes(value as SettingsSection)

const part = encodeURIComponent

export interface NewPageQuery {
  space?: string
  parent?: string
  template?: string
}

function query(values: Record<string, string | undefined>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') params.set(key, value)
  }
  const text = params.toString()
  return text === '' ? '' : `?${text}`
}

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

/**
 * The address of a link a page's content holds. Content names a page of the wiki by its path, which
 * goes under the base. An address on another site is left as it is.
 */
export function contentHref(href: string, base: string = BASE): string {
  return href.startsWith('/') && !href.startsWith('//') ? withBase(href, base) : href
}

export const paths = {
  signIn: withBase('/sign-in'),
  home: withBase('/'),
  space: (spaceId: string, pageId?: string | null) =>
    withBase(
      pageId === undefined || pageId === null
        ? `/spaces/${part(spaceId)}`
        : `/spaces/${part(spaceId)}/${part(pageId)}`,
    ),
  page: (pageId: string, version?: number) =>
    withBase(`/pages/${part(pageId)}${version === undefined ? '' : `?v=${version}`}`),
  edit: (pageId: string) => withBase(`/pages/${part(pageId)}/edit`),
  history: (pageId: string, version?: number | null) =>
    withBase(
      version === undefined || version === null
        ? `/pages/${part(pageId)}/history`
        : `/pages/${part(pageId)}/history/${version}`,
    ),
  create: (from: NewPageQuery = {}) => withBase(`/new${query({ ...from })}`),
  search: (text?: string) => withBase(`/search${query({ q: text })}`),
  activity: withBase('/activity'),
  people: withBase('/people'),
  person: (personId: string) => withBase(`/people/${part(personId)}`),
  templates: withBase('/templates'),
  archive: withBase('/archive'),
  help: withBase('/help'),
  settings: (section: SettingsSection = 'general') =>
    withBase(section === 'general' ? '/settings' : `/settings/${section}`),
} as const

/**
 * The route an address names. An address that names none is `notFound`, and so is one outside the
 * base.
 */
export function matchRoute(pathname: string, base: string = BASE): Route {
  const path = withoutBase(pathname, base)
  if (path === null) return { name: 'notFound' }
  let parts: string[]
  try {
    parts = path.split('/').filter(Boolean).map(decodeURIComponent)
  } catch {
    return { name: 'notFound' }
  }
  const [first, second, third, fourth] = parts
  const count = parts.length
  if (count === 0) return { name: 'home' }
  if (first === 'sign-in' && count === 1) return { name: 'signIn' }
  if (first === 'spaces' && second !== undefined && count <= 3) {
    return { name: 'space', spaceId: second, pageId: third ?? null }
  }
  if (first === 'pages' && second !== undefined) {
    if (count === 2) return { name: 'page', pageId: second }
    if (third === 'edit' && count === 3) return { name: 'edit', pageId: second }
    if (third === 'history' && count === 3)
      return { name: 'history', pageId: second, version: null }
    if (third === 'history' && count === 4 && /^\d+$/.test(fourth ?? '')) {
      return { name: 'history', pageId: second, version: Number(fourth) }
    }
  }
  if (count === 1) {
    switch (first) {
      case 'new':
        return { name: 'new' }
      case 'search':
        return { name: 'search' }
      case 'activity':
        return { name: 'activity' }
      case 'people':
        return { name: 'people' }
      case 'templates':
        return { name: 'templates' }
      case 'archive':
        return { name: 'archive' }
      case 'help':
        return { name: 'help' }
      case 'settings':
        return { name: 'settings', section: 'general' }
    }
  }
  if (first === 'people' && second !== undefined && count === 2) {
    return { name: 'person', personId: second }
  }
  if (first === 'settings' && count === 2 && isSection(second) && second !== 'general') {
    return { name: 'settings', section: second }
  }
  return { name: 'notFound' }
}

const CHANGE = 'wiki:navigate'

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
