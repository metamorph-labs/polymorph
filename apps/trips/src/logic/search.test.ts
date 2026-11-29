import { describe, expect, it } from 'vitest'

import { DATA } from '../test/fixtures'
import { filterStays, filtersInUse, isFiltered, NO_FILTERS } from './search'

const ids = (filters: Partial<typeof NO_FILTERS>) =>
  filterStays(DATA.stays, { ...NO_FILTERS, ...filters }).map((stay) => stay.id)

describe('the stay search', () => {
  it('keeps every stay that sleeps two when nothing narrows it', () => {
    expect(ids({})).toHaveLength(DATA.stays.filter((stay) => stay.sleeps >= 2).length)
    expect(isFiltered(NO_FILTERS)).toBe(false)
  })

  it('finds a stay by its name, city, country or kind, ignoring case and accents', () => {
    expect(ids({ query: 'tile' })).toEqual(['lisbon-tile-house'])
    expect(ids({ query: 'KYOTO' })).toEqual(['kyoto-machiya'])
    expect(ids({ query: 'reykjavik' })).toEqual(['reykjavik-harbour'])
    expect(ids({ query: 'japan townhouse' })).toEqual(['kyoto-machiya'])
    expect(ids({ query: 'zzz' })).toEqual([])
  })

  it('narrows by guests, price, rating and amenities together', () => {
    expect(ids({ guests: 5 })).toEqual(['queenstown-lake'])
    expect(ids({ price: [50, 80] })).toEqual(['oaxaca-patio'])
    expect(ids({ minRating: 4.8 })).toEqual(['lisbon-tile-house', 'kyoto-machiya'])
    for (const stay of filterStays(DATA.stays, { ...NO_FILTERS, amenities: ['Pool', 'Wi-Fi'] })) {
      expect(stay.amenities).toEqual(expect.arrayContaining(['Pool', 'Wi-Fi']))
    }
  })

  it('counts dates as a filter the person can clear, though they narrow nothing', () => {
    const dates = { start: '2026-03-10', end: '2026-03-12' }
    expect(isFiltered({ ...NO_FILTERS, dates })).toBe(true)
    expect(ids({ dates })).toEqual(ids({}))
  })
})

describe('the count on the filters control', () => {
  it('counts each filter in use and leaves the search words out', () => {
    expect(filtersInUse(NO_FILTERS)).toBe(0)
    expect(filtersInUse({ ...NO_FILTERS, query: 'lisbon' })).toBe(0)
    expect(filtersInUse({ ...NO_FILTERS, minRating: 4.5, amenities: ['Pool'] })).toBe(2)
  })
})
