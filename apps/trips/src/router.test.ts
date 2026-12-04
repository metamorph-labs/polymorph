import { describe, expect, it } from 'vitest'

import { at, matchRoute, paths, under } from './router'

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

describe('the router under a base other than the root', () => {
  it('writes an address under the base', () => {
    expect(at('/explore', '/demos/trips')).toBe('/demos/trips/explore')
    expect(at('/trips/trip-lisbon/budget', '/demos/trips')).toBe(
      '/demos/trips/trips/trip-lisbon/budget',
    )
    expect(at('/explore', '')).toBe('/explore')
  })

  it('reads a path under the base', () => {
    expect(under('/demos/trips', '/demos/trips')).toBe('/')
    expect(matchRoute('/demos/trips/', '/demos/trips')).toEqual({ name: 'explore' })
    expect(matchRoute('/demos/trips/trips', '/demos/trips')).toEqual({ name: 'trips' })
    expect(matchRoute(at('/stays/kyoto-machiya', '/demos/trips'), '/demos/trips')).toEqual({
      name: 'stay',
      stayId: 'kyoto-machiya',
    })
  })

  it('names nothing for a path outside the base', () => {
    expect(under('/trips', '/demos/trips')).toBeNull()
    expect(under('/demos/tripster', '/demos/trips')).toBeNull()
    for (const path of ['/', '/trips', '/demos', '/demos/sales/settings', '/demos/tripster']) {
      expect(matchRoute(path, '/demos/trips')).toEqual({ name: 'notFound' })
    }
  })
})
