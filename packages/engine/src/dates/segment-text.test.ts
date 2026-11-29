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

describe('a date written with its month’s name', () => {
  const GERMAN: DateFieldOptions = { locale: 'de-DE', parts: DATE }
  const SPANISH: DateFieldOptions = { locale: 'es-ES', parts: DATE }
  const DATE_TIME_12: DateFieldOptions = {
    locale: 'en-US',
    parts: ['year', 'month', 'day', 'hour', 'minute'],
  }
  const TENTH = { day: 10, month: 12, year: 2026 }

  it('fills 10 December 2026 from “Dec 10, 2026” in en-US, whose digits alone say another date', () => {
    expect(into('Dec 10, 2026', MONTH_FIRST, 'month')).toEqual({ draft: TENTH, move: 2 })
  })

  it.each([
    ['en-US', '10 Dec 2026'],
    ['en-US', 'Dec 10, 2026'],
    ['en-US', 'December 10, 2026'],
    ['en-US', '10 December 2026'],
    ['en-GB', '10 Dec 2026'],
    ['en-GB', 'Dec 10, 2026'],
    ['en-GB', 'December 10, 2026'],
    ['en-GB', '10 December 2026'],
    ['de-DE', '10 Dez 2026'],
    ['de-DE', 'Dez 10, 2026'],
    ['de-DE', 'Dezember 10, 2026'],
    ['de-DE', '10. Dezember 2026'],
    ['de-DE', '10. Dez. 2026'],
  ])('fills the day, the month and the year in %s from “%s”', (locale, text) => {
    const first = locale === 'en-US' ? 'month' : 'day'
    expect(into(text, { locale, parts: DATE }, first)).toEqual({ draft: TENTH, move: 2 })
  })

  it('reads the name whatever its case, with a full stop or without', () => {
    expect(into('DEC. 10, 2026', MONTH_FIRST, 'month').draft).toEqual(TENTH)
    expect(into('10 december 2026', DAY_FIRST, 'day').draft).toEqual(TENTH)
    expect(into('10. DEZEMBER 2026', GERMAN, 'day').draft).toEqual(TENTH)
  })

  it('reads three letters or more that begin one month’s name alone', () => {
    // `Intl` writes September's short name as `Sep` in en-US and as `Sept` in en-GB.
    expect(into('Sept 10, 2026', MONTH_FIRST, 'month').draft).toEqual({ ...TENTH, month: 9 })
    expect(into('10 Sep 2026', DAY_FIRST, 'day').draft).toEqual({ ...TENTH, month: 9 })
    // `Ju` begins June and July.
    expect(into('10 Ju 2026', DAY_FIRST, 'day').draft).toEqual({})
  })

  it('fills the whole date from a later segment too', () => {
    expect(into('Dec 10, 2026', MONTH_FIRST, 'year')).toEqual({ draft: TENTH, move: 0 })
    expect(into('10 Dec 2026', MONTH_FIRST, 'day')).toEqual({ draft: TENTH, move: 1 })
  })

  it('reads a year written first', () => {
    expect(into('2026 Dec 10', MONTH_FIRST, 'month').draft).toEqual(TENTH)
  })

  it('leaves the year when the text names none, and reads no year of two digits', () => {
    expect(into('10 Dec', DAY_FIRST, 'day')).toEqual({ draft: { day: 10, month: 12 }, move: 1 })
    expect(into('Dec 10', MONTH_FIRST, 'month').draft).toEqual({ day: 10, month: 12 })
    expect(into('Dec 10, 26', MONTH_FIRST, 'month').draft).toEqual({ day: 10, month: 12 })
    expect(into('December', MONTH_FIRST, 'month')).toEqual({ draft: { month: 12 }, move: 0 })
  })

  it('holds the day to the month the name gives', () => {
    expect(into('Feb 30, 2026', MONTH_FIRST, 'month').draft).toEqual({ month: 2, year: 2026 })
    expect(into('29 Feb 2028', DAY_FIRST, 'day').draft).toEqual({ day: 29, month: 2, year: 2028 })
  })

  it('fills both fields of a range', () => {
    expect(range('Dec 10, 2026 – Dec 14, 2026', MONTH_FIRST, 'month')).toEqual({
      drafts: [TENTH, { day: 14, month: 12, year: 2026 }],
      move: 5,
    })
    expect(range('10 Dec 2026 – 14 Jan 2027', DAY_FIRST, 'day')).toEqual({
      drafts: [TENTH, { day: 14, month: 1, year: 2027 }],
      move: 5,
    })
    expect(range('10. Dezember 2026 – 14. Januar 2027', GERMAN, 'day')).toEqual({
      drafts: [TENTH, { day: 14, month: 1, year: 2027 }],
      move: 5,
    })
    // One date with a name and one in digits.
    expect(range('10 Dec 2026 – 14/01/2027', DAY_FIRST, 'day').drafts).toEqual([
      TENTH,
      { day: 14, month: 1, year: 2027 },
    ])
    expect(range('10/12/2026 – 14 Jan 2027', DAY_FIRST, 'day').drafts).toEqual([
      TENTH,
      { day: 14, month: 1, year: 2027 },
    ])
  })

  it('leaves a second date to a member with one field', () => {
    expect(into('Dec 10, 2026 – Dec 14, 2026', MONTH_FIRST, 'month').draft).toEqual(TENTH)
  })

  it('reads a time after the date where the field shows one', () => {
    expect(into('10 Dec 2026, 21:30', DATE_TIME, 'day').draft).toEqual({
      ...TENTH,
      hour: 21,
      minute: 30,
    })
    expect(into('Dec 10, 2026, 9:30 PM', DATE_TIME_12, 'month').draft).toEqual({
      ...TENTH,
      hour: 9,
      minute: 30,
      dayPeriod: 1,
    })
    // The word `Intl` writes between a long date and its time in en-US.
    expect(into('December 10, 2026 at 9:30 AM', DATE_TIME_12, 'month').draft).toEqual({
      ...TENTH,
      hour: 9,
      minute: 30,
      dayPeriod: 0,
    })
    expect(into('Dec 10, 9:30 PM', DATE_TIME_12, 'month').draft).toEqual({
      day: 10,
      month: 12,
      hour: 9,
      minute: 30,
      dayPeriod: 1,
    })
  })

  it('ends a date at the next month’s name where a range’s fields show a time the text lacks', () => {
    expect(range('Dec 10, 2026 – Dec 14, 2026', DATE_TIME_12, 'month').drafts).toEqual([
      TENTH,
      { day: 14, month: 12, year: 2026 },
    ])
  })

  it('reads no day period from a word the locale writes before a time', () => {
    const MEXICO: DateFieldOptions = { ...DATE_TIME_12, locale: 'es-MX' }
    // `a` begins `a.m.` and no other name, and es-MX writes `a las` before a time.
    expect(into('10 de diciembre de 2026 a las 9:30', MEXICO, 'day').draft).toEqual({
      ...TENTH,
      hour: 9,
      minute: 30,
    })
    expect(into('10 de diciembre de 2026 a las 9:30 p.m.', MEXICO, 'day').draft).toEqual({
      ...TENTH,
      hour: 9,
      minute: 30,
      dayPeriod: 1,
    })
    expect(into('9:30 a. m.', { ...TIME_12, locale: 'es-MX' }, 'hour').draft).toEqual({
      hour: 9,
      minute: 30,
      dayPeriod: 0,
    })
  })

  it('gives a time field the time and drops the date', () => {
    expect(into('Dec 10, 2026, 9:30 PM', TIME_12, 'hour').draft).toEqual({
      hour: 9,
      minute: 30,
      dayPeriod: 1,
    })
  })

  it('fills a month field from a month’s name and a year', () => {
    expect(into('Dec 2026', MONTH, 'month')).toEqual({
      draft: { month: 12, year: 2026 },
      move: 1,
    })
    expect(into('December 2026', MONTH, 'month').draft).toEqual({ month: 12, year: 2026 })
    expect(into('December 10, 2026', MONTH, 'month').draft).toEqual({ month: 12, year: 2026 })
    expect(into('Dezember 2026', { ...MONTH, locale: 'de-DE' }, 'month').draft).toEqual({
      month: 12,
      year: 2026,
    })
  })

  it('skips a weekday’s name before the date', () => {
    expect(into('Thu, 10 Dec 2026', DAY_FIRST, 'day').draft).toEqual(TENTH)
    expect(into('Thursday, December 10, 2026', MONTH_FIRST, 'month').draft).toEqual(TENTH)
    expect(into('Donnerstag, 10. Dezember 2026', GERMAN, 'day').draft).toEqual(TENTH)
    expect(into('Do., 10.12.2026', GERMAN, 'day').draft).toEqual(TENTH)
    expect(range('Thu, 10 Dec 2026 – Mon, 14 Dec 2026', DAY_FIRST, 'day').drafts).toEqual([
      TENTH,
      { day: 14, month: 12, year: 2026 },
    ])
  })

  it('reads the words the locale’s own formats write between a date’s parts', () => {
    expect(into('jueves, 10 de diciembre de 2026', SPANISH, 'day').draft).toEqual(TENTH)
    expect(into('2026年12月10日', YEAR_FIRST, 'year').draft).toEqual(TENTH)
    // `월` ends a month's number in ko-KR and is Monday's short name too.
    expect(into('2026년 12월 10일', { locale: 'ko-KR', parts: DATE }, 'year').draft).toEqual(TENTH)
  })

  it('writes nothing from text that holds a word it does not know', () => {
    const draft = { day: 4 }
    for (const text of [
      'due Dec 10, 2026',
      'Dec 10, 2026 approx',
      '10 Dec 2026 to 14 Dec 2026',
      '10/12/2026 UTC',
      'Decembre 10, 2026',
    ]) {
      const read = into(text, MONTH_FIRST, 'month', draft)
      expect(read.draft, text).toBe(draft)
      expect(read.move, text).toBe(0)
    }
    expect(into('21:30 Uhr', TIME_12, 'hour').draft).toEqual({})
  })

  it('reads the locale’s names alone, so an English name writes nothing in de-DE', () => {
    expect(into('Dec 10, 2026', GERMAN, 'day').draft).toEqual({})
    expect(into('10 December 2026', GERMAN, 'day').draft).toEqual({})
    expect(into('10. Dezember 2026', DAY_FIRST, 'day').draft).toEqual({})
  })

  it('writes nothing where a month’s name stands among runs it cannot place', () => {
    // Two days before one name: the digits alone would say 14 October in en-US.
    expect(into('10 – 14 Dec 2026', MONTH_FIRST, 'month').draft).toEqual({})
    expect(into('2026 10 Dec', MONTH_FIRST, 'month').draft).toEqual({})
    expect(into('10 Thu Dec 2026', DAY_FIRST, 'day').draft).toEqual({})
  })

  it('tells a weekday from a month where one word names both', () => {
    // `mar` is Tuesday and March in es-ES.
    expect(into('mar, 10 mar 2026', SPANISH, 'day').draft).toEqual({ ...TENTH, month: 3 })
    expect(into('mar, 10 dic 2026', SPANISH, 'day').draft).toEqual(TENTH)
    expect(into('10 mar 2026', SPANISH, 'day').draft).toEqual({ ...TENTH, month: 3 })
    // Before the date and with no month's name after it, the word cannot be told: nothing is written.
    expect(into('mar 10, 2026', SPANISH, 'day').draft).toEqual({})
    expect(into('mar, 10/12/2026', SPANISH, 'day').draft).toEqual({})
  })

  it('reads no month’s name in a calendar that is not Gregorian', () => {
    const read = readSegmentText(
      '10 Dec 2026',
      [
        {
          locale: 'en-GB',
          draft: {},
          gregorian: false,
          segments: [
            { type: 'day', min: 1, max: 30 },
            { type: 'month', min: 1, max: 12 },
            { type: 'year', min: 1, max: 9999 },
          ],
        },
      ],
      { field: 0, type: 'day' },
    )
    expect(read).toEqual({ writes: [], move: 0 })
  })
})
