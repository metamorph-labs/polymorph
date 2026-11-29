import { useCallback, useSyncExternalStore } from 'react'

import { BOOK_STEPS, type BookStep } from './logic/booking'

/**
 * Outbound's router. The vocabulary has none, and the app has ten routes, so this is the History
 * API and one function from a path to a route, with no dependency. Every member link takes
 * `navigate` as its `onNavigate`, so a plain click routes here and a click with a modifier key
 * opens the address in a new tab.
 */

export type Route =
  | { name: 'signIn' }
  | { name: 'explore' }
  | { name: 'stay'; stayId: string }
  | { name: 'book'; stayId: string; step: BookStep }
  | { name: 'trips' }
  | { name: 'itinerary'; tripId: string; itemId: string | null }
  | { name: 'budget'; tripId: string }
  | { name: 'assistant' }
  | { name: 'settings' }
  | { name: 'notFound' }

export const paths = {
  signIn: '/sign-in',
  explore: '/explore',
  stay: (stayId: string) => `/stays/${stayId}`,
  book: (stayId: string, step: BookStep = 'dates') => `/stays/${stayId}/book/${step}`,
  trips: '/trips',
  itinerary: (tripId: string) => `/trips/${tripId}`,
  booking: (tripId: string, itemId: string) => `/trips/${tripId}/bookings/${itemId}`,
  budget: (tripId: string) => `/trips/${tripId}/budget`,
  assistant: '/assistant',
  settings: '/settings',
} as const

const isStep = (value: string | undefined): value is BookStep =>
  BOOK_STEPS.includes(value as BookStep)

/** The route a path names. A path that names none is `notFound`. */
export function matchRoute(pathname: string): Route {
  const parts = pathname.split('/').filter(Boolean).map(decodeURIComponent)
  const [first, second, third, fourth] = parts
  if (parts.length === 0) return { name: 'explore' }
  if (parts.length === 1) {
    if (first === 'sign-in') return { name: 'signIn' }
    if (first === 'explore') return { name: 'explore' }
    if (first === 'trips') return { name: 'trips' }
    if (first === 'assistant') return { name: 'assistant' }
    if (first === 'settings') return { name: 'settings' }
  }
  if (first === 'stays' && second !== undefined) {
    if (parts.length === 2) return { name: 'stay', stayId: second }
    if (third === 'book' && parts.length === 3)
      return { name: 'book', stayId: second, step: 'dates' }
    if (third === 'book' && parts.length === 4 && isStep(fourth)) {
      return { name: 'book', stayId: second, step: fourth }
    }
  }
  if (first === 'trips' && second !== undefined) {
    if (parts.length === 2) return { name: 'itinerary', tripId: second, itemId: null }
    if (third === 'budget' && parts.length === 3) return { name: 'budget', tripId: second }
    if (third === 'bookings' && parts.length === 4 && fourth !== undefined) {
      return { name: 'itinerary', tripId: second, itemId: fourth }
    }
  }
  return { name: 'notFound' }
}

const CHANGE = 'trips:navigate'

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

/** `navigate` as every member link takes it. */
export function useNavigate(): (href: string) => void {
  return useCallback((href: string) => navigate(href), [])
}
