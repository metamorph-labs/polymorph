import { useSyncExternalStore } from 'react'

/**
 * Linden Desk's router. The vocabulary has none, so this is the History API and one function from
 * a path to a route, with no dependency. The app gives `navigate` to `PageTransitions` once, so a
 * plain click on any member link routes here and a click with a modifier key opens the address in
 * a new tab.
 */

export const CALENDAR_VIEWS = ['day', 'week', 'month'] as const
export type CalendarView = (typeof CALENDAR_VIEWS)[number]

export type Route =
  | { name: 'signIn' }
  | { name: 'home' }
  | { name: 'today' }
  | { name: 'calendar'; view: CalendarView; day: string | null }
  | { name: 'book' }
  | { name: 'patients' }
  | { name: 'newPatient' }
  | { name: 'patient'; patientId: string }
  | { name: 'editPatient'; patientId: string }
  | { name: 'waitlist'; entryId: string | null }
  | { name: 'rota'; month: string | null }
  | { name: 'clinics'; clinicId: string | null }
  | { name: 'insights' }
  | { name: 'settings' }
  | { name: 'notFound' }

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
  today: toAddress('/today'),
  calendar: (view: CalendarView = 'day', day?: string) =>
    toAddress(day === undefined ? `/calendar/${view}` : `/calendar/${view}/${day}`),
  book: toAddress('/book'),
  patients: toAddress('/patients'),
  newPatient: toAddress('/patients/new'),
  patient: (patientId: string) => toAddress(`/patients/${patientId}`),
  editPatient: (patientId: string) => toAddress(`/patients/${patientId}/edit`),
  waitlist: toAddress('/waiting-list'),
  waiting: (entryId: string) => toAddress(`/waiting-list/${entryId}`),
  rota: (month?: string) => toAddress(month === undefined ? '/rota' : `/rota/${month}`),
  clinics: toAddress('/clinics'),
  clinic: (clinicId: string) => toAddress(`/clinics/${clinicId}`),
  insights: toAddress('/insights'),
  settings: toAddress('/settings'),
} as const

const DAY = /^\d{4}-\d{2}-\d{2}$/
const MONTH = /^\d{4}-\d{2}$/

/** Whether text is a day that exists: `2027-02-30` is not one. */
export function isDay(text: string): boolean {
  if (!DAY.test(text)) return false
  const date = new Date(`${text}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
}

export function isMonth(text: string): boolean {
  return MONTH.test(text) && isDay(`${text}-01`)
}

const isView = (text: string | undefined): text is CalendarView =>
  CALENDAR_VIEWS.includes(text as CalendarView)

/**
 * The route an address names. An address that names none is `notFound`, and so is one outside the
 * base.
 */
export function matchRoute(pathname: string, base: string = BASE): Route {
  const inside = fromAddress(pathname, base)
  if (inside === null) return { name: 'notFound' }
  const parts = inside.split('/').filter(Boolean).map(decodeURIComponent)
  const [first, second, third] = parts
  if (parts.length === 0) return { name: 'home' }
  if (parts.length === 1) {
    switch (first) {
      case 'sign-in':
        return { name: 'signIn' }
      case 'today':
        return { name: 'today' }
      case 'calendar':
        return { name: 'calendar', view: 'day', day: null }
      case 'book':
        return { name: 'book' }
      case 'patients':
        return { name: 'patients' }
      case 'waiting-list':
        return { name: 'waitlist', entryId: null }
      case 'rota':
        return { name: 'rota', month: null }
      case 'clinics':
        return { name: 'clinics', clinicId: null }
      case 'insights':
        return { name: 'insights' }
      case 'settings':
        return { name: 'settings' }
    }
  }
  if (parts.length === 2 && second !== undefined) {
    switch (first) {
      case 'calendar':
        return isView(second) ? { name: 'calendar', view: second, day: null } : { name: 'notFound' }
      case 'patients':
        return second === 'new' ? { name: 'newPatient' } : { name: 'patient', patientId: second }
      case 'waiting-list':
        return { name: 'waitlist', entryId: second }
      case 'rota':
        return isMonth(second) ? { name: 'rota', month: second } : { name: 'notFound' }
      case 'clinics':
        return { name: 'clinics', clinicId: second }
    }
  }
  if (parts.length === 3 && second !== undefined && third !== undefined) {
    if (first === 'calendar' && isView(second) && isDay(third)) {
      return { name: 'calendar', view: second, day: third }
    }
    if (first === 'patients' && third === 'edit') return { name: 'editPatient', patientId: second }
  }
  return { name: 'notFound' }
}

const CHANGE = 'scheduler:navigate'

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
