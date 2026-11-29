import { describe, expect, it } from 'vitest'

import { type DateFieldDraft, type DateFieldOptions, type DateSegmentType } from './segments'
import {
  insertedText,
  isSegmentText,
  readSegmentText,
  typeTextIntoSegments,
  type TextField,
} from './segment-text'

/**
 * The reader of text that arrives in a segmented field as one insertion. A
 * framework's field hands it the text of a `beforeinput` and writes the drafts
 * it returns; its own tests dispatch the event at a segment.
 */

const DATE = ['year', 'month', 'day'] as const
const DAY_FIRST: DateFieldOptions = { locale: 'en-GB', parts: DATE }
const MONTH_FIRST: DateFieldOptions = { locale: 'en-US', parts: DATE }
const YEAR_FIRST: DateFieldOptions = { locale: 'ja-JP', parts: DATE }
const TIME_12: DateFieldOptions = { locale: 'en-US', parts: ['hour', 'minute'] }
const TIME_24: DateFieldOptions = { locale: 'de-DE', parts: ['hour', 'minute'] }
const DATE_TIME: DateFieldOptions = {
  locale: 'en-GB',
  parts: ['year', 'month', 'day', 'hour', 'minute'],
}
const MONTH: DateFieldOptions = { locale: 'en-US', parts: ['year', 'month'] }

/** One field, read from `type`, as a member with one field calls the reader. */
function into(
  text: string,
  options: DateFieldOptions,
  type: DateSegmentType,
  draft: DateFieldDraft = {},
) {
  const { drafts, move } = typeTextIntoSegments(text, [{ draft, options }], { field: 0, type })
  return { draft: drafts[0], move }
}

/** A range's two fields, read from the start's `type`. */
function range(text: string, options: DateFieldOptions, type: DateSegmentType) {
  return typeTextIntoSegments(
    text,
    [
      { draft: {}, options },
      { draft: {}, options },
    ],
    { field: 0, type },
  )
}

describe('the text an insertion carries', () => {
  it('is the event’s data for a keyboard’s or a dictation’s insertion', () => {
    expect(insertedText({ data: '1012', dataTransfer: null })).toBe('1012')
  })

  it('is the plain text of the transfer for a paste, which has no data', () => {
    const dataTransfer = { getData: (format: string) => (format === 'text/plain' ? '10/12' : '') }
    expect(insertedText({ data: null, dataTransfer })).toBe('10/12')
  })

  it('is empty for an event with neither, as a deletion is', () => {
    expect(insertedText({ data: null, dataTransfer: null })).toBe('')
    expect(insertedText({})).toBe('')
  })

  it('is read whole once it holds more than one character', () => {
    expect(isSegmentText('7')).toBe(false)
    expect(isSegmentText('')).toBe(false)
    expect(isSegmentText('12')).toBe(true)
    expect(isSegmentText('12', 'insertFromPaste')).toBe(true)
  })

  it('is never read whole while it is a composition’s, which repeats its text', () => {
    expect(isSegmentText('12', 'insertCompositionText')).toBe(false)
  })
})

describe('a date in the locale’s own order', () => {
  it('fills day, month and year in a day-first locale and leaves focus on the year', () => {
    expect(into('10/12/2026', DAY_FIRST, 'day')).toEqual({
      draft: { day: 10, month: 12, year: 2026 },
      move: 2,
    })
  })

  it('fills month, day and year in a month-first locale', () => {
    expect(into('12/10/2026', MONTH_FIRST, 'month').draft).toEqual({
      month: 12,
      day: 10,
      year: 2026,
    })
  })

  it('fills year, month and day in a year-first locale', () => {
    expect(into('2026/12/10', YEAR_FIRST, 'year')).toEqual({
      draft: { year: 2026, month: 12, day: 10 },
      move: 2,
    })
  })

  it('skips a separator of any kind, and reads single digits', () => {
    expect(into('  1.2.2026 ', DAY_FIRST, 'day').draft).toEqual({ day: 1, month: 2, year: 2026 })
    expect(into('10 – 12 — 2026', DAY_FIRST, 'day').draft).toEqual({
      day: 10,
      month: 12,
      year: 2026,
    })
  })

  it('starts at the focused segment and leaves the ones before it', () => {
    expect(into('12/2026', DAY_FIRST, 'month', { day: 4 })).toEqual({
      draft: { day: 4, month: 12, year: 2026 },
      move: 1,
    })
  })

  it('reads the locale’s own digits', () => {
    expect(into('١٠/١٢/٢٠٢٦', { locale: 'ar-EG', parts: DATE }, 'day').draft).toEqual({
      day: 10,
      month: 12,
      year: 2026,
    })
  })
})

describe('a run with no separators', () => {
  it('gives each segment its width and the rest to the next', () => {
    expect(into('10122026', DAY_FIRST, 'day')).toEqual({
      draft: { day: 10, month: 12, year: 2026 },
      move: 2,
    })
    expect(into('12102026', MONTH_FIRST, 'month').draft).toEqual({
      month: 12,
      day: 10,
      year: 2026,
    })
  })

  it('runs on from a range’s start into its end', () => {
    expect(range('1012202614122026', DAY_FIRST, 'day')).toEqual({
      drafts: [
        { day: 10, month: 12, year: 2026 },
        { day: 14, month: 12, year: 2026 },
      ],
      move: 5,
    })
  })
})

describe('a date written year first', () => {
  it('fills by name whatever order the field shows', () => {
    expect(into('2026-12-10', DAY_FIRST, 'day')).toEqual({
      draft: { year: 2026, month: 12, day: 10 },
      move: 2,
    })
    expect(into('2026-12-10', MONTH_FIRST, 'month').draft).toEqual({
      year: 2026,
      month: 12,
      day: 10,
    })
    expect(into('2026/1/5', DAY_FIRST, 'day').draft).toEqual({ year: 2026, month: 1, day: 5 })
  })

  it('fills the whole date from a later segment too', () => {
    expect(into('2026-12-10', DAY_FIRST, 'year')).toEqual({
      draft: { year: 2026, month: 12, day: 10 },
      move: 0,
    })
  })

  it('reads the time after T on a 24-hour clock where the field shows one', () => {
    expect(into('2026-12-10T09:30', DATE_TIME, 'day')).toEqual({
      draft: { year: 2026, month: 12, day: 10, hour: 9, minute: 30 },
      move: 4,
    })
    expect(
      into(
        '2026-12-10T21:30:15',
        { locale: 'en-US', parts: ['year', 'month', 'day', 'hour', 'minute'] },
        'month',
      ).draft,
    ).toEqual({ year: 2026, month: 12, day: 10, hour: 9, minute: 30, dayPeriod: 1 })
  })

  it('reads an ISO morning as the morning in a 12-hour field', () => {
    const options: DateFieldOptions = {
      locale: 'en-US',
      parts: ['year', 'month', 'day', 'hour', 'minute'],
    }
    expect(into('2026-12-10T00:05', options, 'month').draft).toMatchObject({
      hour: 12,
      minute: 5,
      dayPeriod: 0,
    })
  })

  it('drops a time the field does not show', () => {
    expect(into('2026-12-10T09:30', DAY_FIRST, 'day').draft).toEqual({
      year: 2026,
      month: 12,
      day: 10,
    })
  })

  it('gives a time field the time of an ISO date and time', () => {
    expect(into('2026-12-10T09:30', TIME_24, 'hour').draft).toEqual({ hour: 9, minute: 30 })
  })

  it('does not take the year that ends one date for the start of the next', () => {
    expect(range('10/12/2026 14/12/2026', DAY_FIRST, 'day').drafts).toEqual([
      { day: 10, month: 12, year: 2026 },
      { day: 14, month: 12, year: 2026 },
    ])
  })

  it('fills a month field from YYYY-MM and from the locale’s own order', () => {
    expect(into('2026-12', MONTH, 'month')).toEqual({ draft: { year: 2026, month: 12 }, move: 1 })
    expect(into('12/2026', MONTH, 'month')).toEqual({ draft: { month: 12, year: 2026 }, move: 1 })
    expect(into('2026-12', { ...MONTH, locale: 'ja-JP' }, 'year').draft).toEqual({
      year: 2026,
      month: 12,
    })
  })
})

describe('a range’s two dates', () => {
  it('fills the start and goes on into the end', () => {
    expect(range('10/12/2026 – 14/12/2026', DAY_FIRST, 'day')).toEqual({
      drafts: [
        { day: 10, month: 12, year: 2026 },
        { day: 14, month: 12, year: 2026 },
      ],
      move: 5,
    })
  })

  it('reads two ISO dates joined by a slash', () => {
    expect(range('2026-12-10/2026-12-14', MONTH_FIRST, 'month').drafts).toEqual([
      { year: 2026, month: 12, day: 10 },
      { year: 2026, month: 12, day: 14 },
    ])
  })

  it('leaves the end as it was given when the text holds one date', () => {
    const end = { day: 1, month: 1, year: 2027 }
    const read = typeTextIntoSegments(
      '10/12/2026',
      [
        { draft: {}, options: DAY_FIRST },
        { draft: end, options: DAY_FIRST },
      ],
      { field: 0, type: 'day' },
    )
    expect(read.drafts[1]).toBe(end)
    expect(read.move).toBe(2)
  })

  it('starts in the end when the end holds the focused segment', () => {
    const start = { day: 10, month: 12, year: 2026 }
    const read = typeTextIntoSegments(
      '14/12/2026',
      [
        { draft: start, options: DAY_FIRST },
        { draft: {}, options: DAY_FIRST },
      ],
      { field: 1, type: 'day' },
    )
    expect(read.drafts).toEqual([start, { day: 14, month: 12, year: 2026 }])
    expect(read.drafts[0]).toBe(start)
  })
})

describe('a 12-hour field', () => {
  it('takes the day period the text names', () => {
    expect(into('9:30 PM', TIME_12, 'hour')).toEqual({
      draft: { hour: 9, minute: 30, dayPeriod: 1 },
      move: 2,
    })
    expect(into('9:30am', TIME_12, 'hour').draft).toEqual({ hour: 9, minute: 30, dayPeriod: 0 })
    expect(into('9:30 p', TIME_12, 'hour').draft).toEqual({ hour: 9, minute: 30, dayPeriod: 1 })
  })

  it('reads a name written with punctuation', () => {
    expect(into('9:30 p. m.', { ...TIME_12, locale: 'es-MX' }, 'hour').draft).toEqual({
      hour: 9,
      minute: 30,
      dayPeriod: 1,
    })
  })

  it('leaves the day period alone when the text names none and the hour fits', () => {
    expect(into('9:30', TIME_12, 'hour')).toEqual({ draft: { hour: 9, minute: 30 }, move: 1 })
    expect(into('9:30', TIME_12, 'hour', { dayPeriod: 1 }).draft).toEqual({
      hour: 9,
      minute: 30,
      dayPeriod: 1,
    })
  })

  it('reads an hour it cannot show on a 24-hour clock', () => {
    expect(into('21:30', TIME_12, 'hour')).toEqual({
      draft: { hour: 9, minute: 30, dayPeriod: 1 },
      move: 2,
    })
    expect(into('00:15', TIME_12, 'hour').draft).toEqual({ hour: 12, minute: 15, dayPeriod: 0 })
    expect(into('2130', TIME_12, 'hour').draft).toEqual({ hour: 9, minute: 30, dayPeriod: 1 })
  })

  it('sets the day period alone from its name', () => {
    expect(into('PM', TIME_12, 'dayPeriod', { hour: 9, minute: 30 })).toEqual({
      draft: { hour: 9, minute: 30, dayPeriod: 1 },
      move: 0,
    })
  })

  it('reads a period the locale writes before the hour', () => {
    const options: DateFieldOptions = { locale: 'ko-KR', parts: ['hour', 'minute'], hourCycle: 12 }
    expect(into('오후 9:30', options, 'dayPeriod').draft).toEqual({
      dayPeriod: 1,
      hour: 9,
      minute: 30,
    })
  })

  it('a 24-hour field takes the hour as written and reads no day period', () => {
    expect(into('21:30', TIME_24, 'hour')).toEqual({ draft: { hour: 21, minute: 30 }, move: 1 })
    expect(into('9:30 PM', TIME_24, 'hour').draft).toEqual({ hour: 9, minute: 30 })
  })
})

describe('a value a segment cannot hold', () => {
  it('ends the reading there and keeps what was read before it', () => {
    expect(into('10/13/2026', DAY_FIRST, 'day')).toEqual({ draft: { day: 10 }, move: 0 })
    expect(into('12/40/2026', MONTH_FIRST, 'month')).toEqual({ draft: { month: 12 }, move: 0 })
    expect(into('25:10', TIME_24, 'hour')).toEqual({ draft: {}, move: 0 })
    expect(into('9:75', TIME_24, 'hour')).toEqual({ draft: { hour: 9 }, move: 0 })
    expect(into('00/12/2026', DAY_FIRST, 'day').draft).toEqual({})
  })

  it('does not go on into a range’s end', () => {
    expect(range('10/13/2026 – 14/12/2026', DAY_FIRST, 'day').drafts).toEqual([{ day: 10 }, {}])
  })

  it('holds a day to the month and the year the same text gives', () => {
    expect(into('31/01/2026', DAY_FIRST, 'day', { month: 2 }).draft).toEqual({
      day: 31,
      month: 1,
      year: 2026,
    })
    expect(into('29/02/2028', DAY_FIRST, 'day').draft).toEqual({ day: 29, month: 2, year: 2028 })
    // The day is first in the text, so nothing is written.
    expect(into('31/02/2026', DAY_FIRST, 'day')).toEqual({ draft: {}, move: 0 })
    // The month and the year come before the day, so they are kept.
    expect(into('2026-02-31', DAY_FIRST, 'day').draft).toEqual({ year: 2026, month: 2 })
    expect(into('02/31/2026', MONTH_FIRST, 'month').draft).toEqual({ month: 2 })
  })

  it('holds a day read alone to the month the field already has', () => {
    expect(into('31', DAY_FIRST, 'day', { month: 2, year: 2026 }).draft).toEqual({
      month: 2,
      year: 2026,
    })
  })

  it('holds a day the field already has to a pasted month, as a typed month does', () => {
    expect(into('02', DAY_FIRST, 'month', { day: 31, year: 2026 }).draft).toEqual({
      day: 28,
      month: 2,
      year: 2026,
    })
  })
})

describe('text with nothing to read', () => {
  it('changes nothing and moves nothing', () => {
    const draft = { day: 4 }
    const read = into('next Tuesday', DAY_FIRST, 'day', draft)
    expect(read.draft).toBe(draft)
    expect(read.move).toBe(0)
    expect(into('', DAY_FIRST, 'day').draft).toEqual({})
    expect(into(' – / ', DAY_FIRST, 'day').draft).toEqual({})
  })
})

describe('fields that are not the engine’s own', () => {
  /** A date as React Aria's field describes it: the calendar's widest day range. */
  const field = (types: DateSegmentType[], draft: DateFieldDraft = {}): TextField => ({
    locale: 'en-GB',
    draft,
    segments: types.map((type) =>
      type === 'year'
        ? { type, min: 1, max: 9999 }
        : type === 'month'
          ? { type, min: 1, max: 12 }
          : type === 'day'
            ? { type, min: 1, max: 31 }
            : type === 'hour'
              ? { type, min: 0, max: 11 }
              : type === 'minute'
                ? { type, min: 0, max: 59 }
                : { type, min: 0, max: 1 },
    ),
  })

  it('returns the writes in the order a field applies them', () => {
    const read = readSegmentText(
      '10/12/2026 – 14/12/2026',
      [field(['day', 'month', 'year']), field(['day', 'month', 'year'])],
      { field: 0, type: 'day' },
    )
    expect(read.writes).toEqual([
      { field: 0, type: 'year', value: 2026 },
      { field: 0, type: 'month', value: 12 },
      { field: 0, type: 'day', value: 10 },
      { field: 1, type: 'year', value: 2026 },
      { field: 1, type: 'month', value: 12 },
      { field: 1, type: 'day', value: 14 },
    ])
    expect(read.move).toBe(5)
  })

  it('reads noon as 0 in the afternoon where the hours run from 0 to 11', () => {
    const read = readSegmentText('12:30', [field(['dayPeriod', 'hour', 'minute'])], {
      field: 0,
      type: 'hour',
    })
    expect(read.writes).toEqual([
      { field: 0, type: 'hour', value: 0 },
      { field: 0, type: 'minute', value: 30 },
      { field: 0, type: 'dayPeriod', value: 1 },
    ])
    expect(read.move).toBe(1)
  })

  it('leaves a day to its segment’s range in a calendar that is not Gregorian', () => {
    const read = readSegmentText(
      '30/02/1447',
      [{ ...field(['day', 'month', 'year']), gregorian: false }],
      { field: 0, type: 'day' },
    )
    expect(read.writes.map((write) => write.value)).toEqual([1447, 2, 30])
  })

  it('reads nothing from a segment the field does not show', () => {
    expect(readSegmentText('10', [field(['month', 'year'])], { field: 0, type: 'day' })).toEqual({
      writes: [],
      move: 0,
    })
  })
})
