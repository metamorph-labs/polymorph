import { useSyncExternalStore } from 'react'

/**
 * Fennel's router. The vocabulary has none, so this is the History API and one function from an
 * address to a route, with no dependency. The app gives `navigate` to `PageTransitions` once, so
 * a plain click on any member link routes here and a click with a modifier key opens the address
 * in a new tab.
 */

export const ACCOUNT_SECTIONS = ['profile', 'security', 'plan', 'appearance', 'data'] as const
export type AccountSection = (typeof ACCOUNT_SECTIONS)[number]

export type Route =
  | { name: 'home' }
  | { name: 'features' }
  | { name: 'pricing' }
  | { name: 'customers' }
  | { name: 'story'; slug: string }
  | { name: 'changelog' }
  | { name: 'help' }
  | { name: 'article'; slug: string }
  | { name: 'contact' }
  | { name: 'terms' }
  | { name: 'privacy' }
  | { name: 'signUp' }
  | { name: 'verify' }
  | { name: 'signIn' }
  | { name: 'reset' }
  | { name: 'setup' }
  | { name: 'dashboard' }
  | { name: 'invoices' }
  | { name: 'invoice'; id: string }
  | { name: 'clients' }
  | { name: 'account'; section: AccountSection }
  | { name: 'notFound' }

const isSection = (value: string | undefined): value is AccountSection =>
  ACCOUNT_SECTIONS.includes(value as AccountSection)

const part = encodeURIComponent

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
 * served at the root, and `/demos/landing` when the build's base is `/demos/landing/`.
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
  home: at('/'),
  features: at('/features'),
  feature: (id: string) => at(`/features#${id}`),
  pricing: at('/pricing'),
  customers: at('/customers'),
  story: (slug: string) => at(`/customers/${part(slug)}`),
  changelog: (page = 1) => at(page <= 1 ? '/changelog' : `/changelog?page=${page}`),
  help: (text?: string, category?: string) => at(`/help${query({ q: text, in: category })}`),
  article: (slug: string) => at(`/help/${part(slug)}`),
  contact: at('/contact'),
  terms: at('/terms'),
  privacy: at('/privacy'),
  signUp: (plan?: string) => at(`/sign-up${query({ plan })}`),
  verify: at('/verify'),
  signIn: at('/sign-in'),
  reset: at('/reset'),
  setup: at('/app/setup'),
  dashboard: at('/app'),
  invoices: (status?: string) => at(`/app/invoices${query({ status })}`),
  invoice: (id: string) => at(`/app/invoices/${part(id)}`),
  clients: at('/app/clients'),
  account: (section: AccountSection = 'profile') =>
    at(section === 'profile' ? '/app/account' : `/app/account/${section}`),
} as const

/**
 * The route an address names. An address that names none is `notFound`, and so is an address
 * outside the base.
 */
export function matchRoute(pathname: string, base: string = BASE): Route {
  const local = under(pathname, base)
  if (local === null) return { name: 'notFound' }
  let parts: string[]
  try {
    parts = local.split('/').filter(Boolean).map(decodeURIComponent)
  } catch {
    return { name: 'notFound' }
  }
  const [first, second, third] = parts
  const count = parts.length
  if (count === 0) return { name: 'home' }
  if (count === 1) {
    switch (first) {
      case 'features':
      case 'pricing':
      case 'customers':
      case 'changelog':
      case 'help':
      case 'contact':
      case 'terms':
      case 'privacy':
      case 'verify':
      case 'reset':
        return { name: first }
      case 'sign-up':
        return { name: 'signUp' }
      case 'sign-in':
        return { name: 'signIn' }
      case 'app':
        return { name: 'dashboard' }
    }
  }
  if (first === 'customers' && second !== undefined && count === 2) {
    return { name: 'story', slug: second }
  }
  if (first === 'help' && second !== undefined && count === 2) {
    return { name: 'article', slug: second }
  }
  if (first === 'app') {
    if (second === 'setup' && count === 2) return { name: 'setup' }
    if (second === 'invoices' && count === 2) return { name: 'invoices' }
    if (second === 'invoices' && third !== undefined && count === 3) {
      return { name: 'invoice', id: third }
    }
    if (second === 'clients' && count === 2) return { name: 'clients' }
    if (second === 'account' && count === 2) return { name: 'account', section: 'profile' }
    if (second === 'account' && count === 3 && isSection(third) && third !== 'profile') {
      return { name: 'account', section: third }
    }
  }
  return { name: 'notFound' }
}

/** The routes of the signed-in product. Signed out, each leads to the sign-in page. */
export function isProduct(route: Route): boolean {
  return ['setup', 'dashboard', 'invoices', 'invoice', 'clients', 'account'].includes(route.name)
}

/** The routes that make or open an account. Signed in, each leads to the product. */
export function isEntry(route: Route): boolean {
  return ['signUp', 'verify', 'signIn', 'reset'].includes(route.name)
}

const CHANGE = 'landing:navigate'

const here = () => window.location.pathname + window.location.search + window.location.hash

/** Goes to an address in this tab. `replace` leaves no entry to come back to. */
export function navigate(href: string, options: { replace?: boolean } = {}): void {
  if (href === here()) return
  if (options.replace === true) window.history.replaceState(null, '', href)
  else window.history.pushState(null, '', href)
  window.dispatchEvent(new Event(CHANGE))
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange)
  window.addEventListener('hashchange', onChange)
  window.addEventListener(CHANGE, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener('hashchange', onChange)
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

/** The current fragment, without its `#`, kept current. */
export function useHash(): string {
  return useSyncExternalStore(subscribe, () => window.location.hash.slice(1))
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
