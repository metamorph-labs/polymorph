import { addDays, daysBetween } from '../data/load'
import type { Extra, Spend, Stay, Trip, TripItem, Words } from '../data/types'

export const BOOK_STEPS = ['dates', 'room', 'details'] as const
export type BookStep = (typeof BOOK_STEPS)[number]

/** What the person has entered for one stay, across the three steps. */
export interface BookingDraft {
  dates: { start: string; end: string } | null
  guests: number
  roomId: string | null
  extras: string[]
  name: string
  email: string
  phone: string
  /** `HH:MM`, or `null` when the person gave none. */
  arrival: string | null
  notes: string
}

/** Each field an error can name. Its value is the id of the field's control. */
export const FIELD_IDS = {
  dates: 'book-dates',
  room: 'book-room',
  name: 'book-name',
  email: 'book-email',
} as const
export type BookField = keyof typeof FIELD_IDS

export interface BookError {
  field: BookField
  step: BookStep
  message: string
}

/**
 * A new draft. The traveller's details start as the signed-in person's. A stay with one room has
 * it chosen, and a stay with several leaves the choice to the person.
 */
export function newDraft(
  stay: Stay,
  person: { name: string; email: string; phone: string },
  search: { dates: { start: string; end: string } | null; guests: number },
): BookingDraft {
  return {
    dates: search.dates,
    guests: Math.min(search.guests, stay.sleeps),
    roomId: stay.rooms.length === 1 ? (stay.rooms[0]?.id ?? null) : null,
    extras: [],
    name: person.name,
    email: person.email,
    phone: person.phone,
    arrival: null,
    notes: '',
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** The errors of one step, in the order its fields are drawn. */
export function validateStep(step: BookStep, draft: BookingDraft, words: Words): BookError[] {
  const errors: BookError[] = []
  const say = words.book.errors
  if (step === 'dates' && (draft.dates === null || nightsOf(draft) < 1)) {
    errors.push({ field: 'dates', step, message: say.datesRequired })
  }
  if (step === 'room' && draft.roomId === null) {
    errors.push({ field: 'room', step, message: say.roomRequired })
  }
  if (step === 'details') {
    if (draft.name.trim() === '') errors.push({ field: 'name', step, message: say.nameRequired })
    if (!EMAIL.test(draft.email.trim())) {
      errors.push({ field: 'email', step, message: say.emailInvalid })
    }
  }
  return errors
}

/** Every step's errors, first step first. A submit is refused while this is not empty. */
export function validateBooking(draft: BookingDraft, words: Words): BookError[] {
  return BOOK_STEPS.flatMap((step) => validateStep(step, draft, words))
}

export function nightsOf(draft: BookingDraft): number {
  return draft.dates === null ? 0 : daysBetween(draft.dates.start, draft.dates.end)
}

export interface BookingPrice {
  nights: number
  /** The room for every night, with what the chosen room adds. */
  stayGBP: number
  extras: { id: string; name: string; amountGBP: number }[]
  totalGBP: number
}

/** What a draft costs, in pounds. An extra is charged once or for each night, as the data says. */
export function priceBooking(
  stay: Stay,
  draft: BookingDraft,
  extras: readonly Extra[],
): BookingPrice {
  const nights = nightsOf(draft)
  const room = stay.rooms.find((candidate) => candidate.id === draft.roomId)
  const stayGBP = nights * (stay.pricePerNightGBP + (room?.extraPerNightGBP ?? 0))
  // A stay of no nights costs nothing, so an extra charged once is not counted before the dates.
  const chosen = extras
    .filter((extra) => nights > 0 && draft.extras.includes(extra.id))
    .map((extra) => ({
      id: extra.id,
      name: extra.name,
      amountGBP: extra.priceGBP ?? (extra.pricePerNightGBP ?? 0) * nights,
    }))
  return {
    nights,
    stayGBP,
    extras: chosen,
    totalGBP: stayGBP + chosen.reduce((sum, extra) => sum + extra.amountGBP, 0),
  }
}

const nightsWord = (nights: number) => (nights === 1 ? '1 night' : `${nights} nights`)

/**
 * The trip a confirmed booking adds. It is confirmed, it holds the check-in on its first day, and
 * its spending is the stay and each extra, paid today. Its budget is twice what was booked,
 * rounded up to a hundred pounds, so the budget screen has something left to show.
 */
export function bookTrip(
  stay: Stay,
  draft: BookingDraft,
  extras: readonly Extra[],
  today: string,
  id: string,
): Trip {
  if (draft.dates === null) throw new Error('trips: a booking needs its dates')
  const price = priceBooking(stay, draft, extras)
  const start = draft.dates.start
  const room = stay.rooms.find((candidate) => candidate.id === draft.roomId)
  const paidOn = daysBetween(start, today)
  const spend = (what: string, category: Spend['category'], amountGBP: number): Spend => ({
    day: paidOn,
    date: today,
    what,
    category,
    amountGBP,
  })
  const checkIn: TripItem = {
    id: `${id}-check-in`,
    day: 0,
    date: start,
    time: draft.arrival !== null && draft.arrival > stay.checkIn ? draft.arrival : stay.checkIn,
    kind: 'stay',
    title: `Check in at ${stay.name}`,
    detail: `${room?.name ?? stay.kind}, ${nightsWord(price.nights)}`,
  }
  return {
    id,
    title: `${stay.city}, ${nightsWord(price.nights)}`,
    stayId: stay.id,
    status: 'confirmed',
    start,
    end: addDays(start, price.nights),
    nights: price.nights,
    guests: draft.guests,
    budgetGBP: Math.ceil((price.totalGBP * 2) / 100) * 100,
    items: [checkIn],
    spending: [
      spend(`${stay.name}, ${nightsWord(price.nights)}`, 'Stay', price.stayGBP),
      ...price.extras.map((extra) =>
        spend(
          extra.name,
          extra.id === 'airport-pickup' ? 'Travel' : extra.id === 'breakfast' ? 'Food' : 'Other',
          extra.amountGBP,
        ),
      ),
    ],
  }
}
