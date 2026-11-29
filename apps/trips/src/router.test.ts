import { describe, expect, it } from 'vitest'

import { matchRoute, paths } from './router'

describe('the route a path names', () => {
  it('names each top-level screen', () => {
    expect(matchRoute('/')).toEqual({ name: 'explore' })
    expect(matchRoute(paths.explore)).toEqual({ name: 'explore' })
    expect(matchRoute(paths.signIn)).toEqual({ name: 'signIn' })
    expect(matchRoute(paths.trips)).toEqual({ name: 'trips' })
    expect(matchRoute(paths.assistant)).toEqual({ name: 'assistant' })
    expect(matchRoute(paths.settings)).toEqual({ name: 'settings' })
  })

  it('names a stay and each step of its booking', () => {
    expect(matchRoute(paths.stay('kyoto-machiya'))).toEqual({
      name: 'stay',
      stayId: 'kyoto-machiya',
    })
    expect(matchRoute('/stays/kyoto-machiya/book')).toEqual({
      name: 'book',
      stayId: 'kyoto-machiya',
      step: 'dates',
    })
    expect(matchRoute(paths.book('kyoto-machiya', 'details'))).toEqual({
      name: 'book',
      stayId: 'kyoto-machiya',
      step: 'details',
    })
  })

  it('names a trip, a booking open in it, and its budget', () => {
    expect(matchRoute(paths.itinerary('trip-lisbon'))).toEqual({
      name: 'itinerary',
      tripId: 'trip-lisbon',
      itemId: null,
    })
    expect(matchRoute(paths.booking('trip-lisbon', 'li-1'))).toEqual({
      name: 'itinerary',
      tripId: 'trip-lisbon',
      itemId: 'li-1',
    })
    expect(matchRoute(paths.budget('trip-lisbon'))).toEqual({
      name: 'budget',
      tripId: 'trip-lisbon',
    })
  })

  it('ignores a trailing slash', () => {
    expect(matchRoute('/trips/')).toEqual({ name: 'trips' })
  })

  it('names nothing for a path the app does not have', () => {
    for (const path of [
      '/nowhere',
      '/stays',
      '/stays/a/book/payment',
      '/trips/a/b',
      '/settings/x',
    ]) {
      expect(matchRoute(path)).toEqual({ name: 'notFound' })
    }
  })
})
