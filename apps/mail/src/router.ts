import { useSyncExternalStore } from 'react'

/**
 * Sorrel's router. The vocabulary has none, so this is the History API and one function from an
 * address to a route, with no dependency. The app gives `navigate` to `PageTransitions` once, so
 * a plain click on any member link routes here and a click with a modifier key opens the address
 * in a new tab.
 */

/** The views of the mailbox that are not a label. */
export const FOLDERS = [
  'inbox',
  'starred',
  'snoozed',
  'drafts',
  'scheduled',
  'sent',
  'archive',
  'trash',
  'all',
] as const
export type Folder = (typeof FOLDERS)[number]

/** A view of the mailbox: a folder, or the conversations that carry one label. */
export type View = { kind: 'folder'; folder: Folder } | { kind: 'label'; labelId: string }

export const SETTINGS_SECTIONS = ['general', 'labels', 'replies', 'filters'] as const
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]

export type Route =
  | { name: 'signIn' }
  | { name: 'mail'; view: View; conversationId: string | null }
  | { name: 'compose'; draftId: string }
  | { name: 'search' }
  | { name: 'thread'; conversationId: string }
  | { name: 'contacts' }
  | { name: 'contact'; contactId: string }
  | { name: 'settings'; section: SettingsSection }
  | { name: 'notFound' }

const isFolder = (value: string | undefined): value is Folder => FOLDERS.includes(value as Folder)
const isSection = (value: string | undefined): value is SettingsSection =>
  SETTINGS_SECTIONS.includes(value as SettingsSection)

export const INBOX: View = { kind: 'folder', folder: 'inbox' }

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

/** A view's address, with the conversation open in it when one is. */
export function mailPath(view: View, conversationId?: string | null): string {
  const list = view.kind === 'folder' ? `/mail/${view.folder}` : `/mail/label/${view.labelId}`
  return withBase(
    conversationId === undefined || conversationId === null
      ? list
      : `${list}/${encodeURIComponent(conversationId)}`,
  )
}

export const paths = {
  signIn: withBase('/sign-in'),
  inbox: withBase('/mail/inbox'),
  folder: (folder: Folder) => mailPath({ kind: 'folder', folder }),
  label: (labelId: string) => mailPath({ kind: 'label', labelId }),
  compose: (draftId: string) => withBase(`/compose/${encodeURIComponent(draftId)}`),
  search: withBase('/search'),
  thread: (conversationId: string) => withBase(`/thread/${encodeURIComponent(conversationId)}`),
  contacts: withBase('/contacts'),
  contact: (contactId: string) => withBase(`/contacts/${encodeURIComponent(contactId)}`),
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
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent)
  const [first, second, third, fourth] = parts
  if (parts.length === 0) return { name: 'mail', view: INBOX, conversationId: null }
  if (first === 'sign-in' && parts.length === 1) return { name: 'signIn' }
  if (first === 'mail') {
    if (parts.length === 1) return { name: 'mail', view: INBOX, conversationId: null }
    if (second === 'label' && third !== undefined && parts.length <= 4) {
      return {
        name: 'mail',
        view: { kind: 'label', labelId: third },
        conversationId: fourth ?? null,
      }
    }
    if (isFolder(second) && parts.length <= 3) {
      return {
        name: 'mail',
        view: { kind: 'folder', folder: second },
        conversationId: third ?? null,
      }
    }
  }
  if (first === 'compose' && second !== undefined && parts.length === 2) {
    return { name: 'compose', draftId: second }
  }
  if (first === 'search' && parts.length === 1) return { name: 'search' }
  if (first === 'thread' && second !== undefined && parts.length === 2) {
    return { name: 'thread', conversationId: second }
  }
  if (first === 'contacts') {
    if (parts.length === 1) return { name: 'contacts' }
    if (second !== undefined && parts.length === 2) return { name: 'contact', contactId: second }
  }
  if (first === 'settings') {
    if (parts.length === 1) return { name: 'settings', section: 'general' }
    if (parts.length === 2 && isSection(second) && second !== 'general') {
      return { name: 'settings', section: second }
    }
  }
  return { name: 'notFound' }
}

const CHANGE = 'mail:navigate'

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
