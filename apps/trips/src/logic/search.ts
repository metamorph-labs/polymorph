import type { Stay } from '../data/types'

/** The lowest and highest price a night, in pounds, the price filter spans. */
export const PRICE_RANGE: readonly [number, number] = [50, 250]
export const PRICE_STEP = 10

export interface SearchFilters {
  query: string
  /** The dates the person wants, as ISO dates. They go to the booking; no stay lists its free nights. */
  dates: { start: string; end: string } | null
  guests: number
  /** Pounds a night, lowest and highest. */
  price: [number, number]
  /** The lowest rating kept, or `null` for any. */
  minRating: number | null
  amenities: string[]
}

export const NO_FILTERS: SearchFilters = {
  query: '',
  dates: null,
  guests: 2,
  price: [PRICE_RANGE[0], PRICE_RANGE[1]],
  minRating: null,
  amenities: [],
}

/** Lower case with the accents removed, so "reykjavik" finds "Reykjavík". */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

/** Whether anything narrows the list. Dates narrow nothing, and two guests is the starting count. */
export function isFiltered(filters: SearchFilters): boolean {
  return (
    filters.query.trim() !== '' ||
    filters.dates !== null ||
    filters.guests !== NO_FILTERS.guests ||
    filters.price[0] !== PRICE_RANGE[0] ||
    filters.price[1] !== PRICE_RANGE[1] ||
    filters.minRating !== null ||
    filters.amenities.length > 0
  )
}

/** How many filters are in use, the words in the search field apart. The filters control shows it. */
export function filtersInUse(filters: SearchFilters): number {
  return [
    filters.dates !== null,
    filters.guests !== NO_FILTERS.guests,
    filters.price[0] !== PRICE_RANGE[0] || filters.price[1] !== PRICE_RANGE[1],
    filters.minRating !== null,
    filters.amenities.length > 0,
  ].filter(Boolean).length
}

/** The stays a search keeps: the words in the name, city, country or kind, and every filter. */
export function filterStays(stays: readonly Stay[], filters: SearchFilters): Stay[] {
  const words = fold(filters.query).split(/\s+/).filter(Boolean)
  return stays.filter((stay) => {
    const text = fold(`${stay.name} ${stay.city} ${stay.country} ${stay.kind}`)
    return (
      words.every((word) => text.includes(word)) &&
      stay.sleeps >= filters.guests &&
      stay.pricePerNightGBP >= filters.price[0] &&
      stay.pricePerNightGBP <= filters.price[1] &&
      (filters.minRating === null || stay.rating >= filters.minRating) &&
      filters.amenities.every((amenity) => stay.amenities.includes(amenity))
    )
  })
}
