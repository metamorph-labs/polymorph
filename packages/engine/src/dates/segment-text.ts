/**
 * Text that arrives in a segmented date or time field as one insertion: a
 * paste, a drop, dictated words, a keyboard's suggestion or an autofill
 * (`design/components/date-picker.md`, A11y). A key types one character
 * into one segment (`typeIntoSegment`). Text of several characters is read
 * whole here and spread over the segments, from the focused one on, and from
 * one field into the next where a member holds two (DateRangePicker).
 *
 * The text is read as runs of digits. What stands between two runs is a
 * separator, and only its letters are read: they may name the day period.
 *
 * - A segment takes the next run of digits. A run longer than the segment's
 *   width, four digits for a year and two for any other, gives the segment its
 *   first digits and leaves the rest to the next segment, so `10122026` fills a
 *   day, a month and a year.
 * - A run of exactly four digits followed by a run of one or two, met at a
 *   day or a month, is a date written year first, as ISO 8601 writes it. Its
 *   runs fill the year, the month and the day by name, whatever order the
 *   field shows them in. No day and no month has four digits, so the test
 *   takes nothing a locale's own order could mean. At a year the test holds
 *   only while nothing else has been read into the field, because a year takes
 *   four digits in its own place. A `T` after the date starts its time, on a
 *   24-hour clock. A field with no date reads the time of such text and drops
 *   its date.
 * - Letters that name the morning or the afternoon in the field's locale, in
 *   full or by a first letter only one of the two names has, set the day
 *   period. Without them, an hour a 12-hour field cannot show, 0 or 13 to 23,
 *   is read on a 24-hour clock and sets the hour and the day period.
 * - A value its segment cannot hold ends the reading there. The segments read
 *   before it keep their values and nothing after it is written. A day is held
 *   to the month and the year the same text gives.
 *
 * Only `Intl` is read: no DOM and no framework. The reader takes segments and
 * their ranges, not a draft's options, so React Aria's fields are read by the
 * same rule as the engine's own.
 */

import {
  dayPeriodNames,
  fieldSegments,
  segmentRange,
  type DateFieldDraft,
  type DateFieldOptions,
  type DateSegmentType,
} from './segments'

/** A segment as the reader of text sees it: its part and the range it holds. */
export interface TextSegment {
  type: DateSegmentType
  min: number
  max: number
}

/** One field the text may fill: a member with two fields passes both, in reading order. */
export interface TextField {
  /** Names the day period and writes the digits a reader may have copied. */
  locale: string
  /** The segments a reader moves between, in the order the field shows them. */
  segments: readonly TextSegment[]
  /** What the field holds now, which bounds a day read without its month. */
  draft: DateFieldDraft
  /**
   * Whether the field's months are the Gregorian calendar's, which is how a
   * day is held to its month. `false` leaves a day to its segment's own range.
   */
  gregorian?: boolean
}

/** One value the text gives one segment. */
export interface SegmentWrite {
  /** The field's place in the list the reader was given. */
  field: number
  type: DateSegmentType
  value: number
}

export interface SegmentText {
  /**
   * The values read, field by field, and inside a field in the order a field
   * applies them: year, month, day, hour, minute, day period.
   */
  writes: SegmentWrite[]
  /**
   * How many segments on from the focused one the last segment written
   * stands, counted across the fields; negative when it stands before. `0`
   * when nothing was written.
   */
  move: number
  /** The last segment written, by its field and its part; absent when nothing was written. */
  last?: { field: number; type: DateSegmentType }
}

/** The event an insertion arrives as: the browser's `beforeinput`, by the fields read. */
export interface TextInsertion {
  /** What made the insertion: `insertText`, `insertFromPaste`, `insertCompositionText`. */
  inputType?: string
  /** The text of an insertion a keyboard or dictation makes. `null` for a paste and a drop. */
  data?: string | null
  /** The text of a paste, a drop or a replacement, under `text/plain`. */
  dataTransfer?: { getData(format: string): string } | null
}

/**
 * The text an insertion carries. A typed character, dictated words and a
 * composition's text are the event's `data`. A paste, a drop and a
 * suggestion's replacement in an editable element carry no `data`: Chromium,
 * Firefox and WebKit each send `insertFromPaste` with the text in the event's
 * `dataTransfer`. An event with neither, a deletion among them, has no text.
 */
export function insertedText(event: TextInsertion): string {
  if (typeof event.data === 'string') return event.data
  return event.dataTransfer?.getData('text/plain') ?? ''
}

/**
 * Whether an insertion is read whole: it holds more than one character, and
 * it is not a composition's. `inputType` is the event's. A composition's text
 * (`insertCompositionText`, an input method's or a phone keyboard's word in
 * progress) is never read whole: the browser writes it before the field can
 * stop it, and each event repeats the text of the one before.
 */
export function isSegmentText(text: string, inputType?: string): boolean {
  return inputType !== 'insertCompositionText' && [...text].length > 1
}

type Token = { digits: string } | { words: string[] }

const APPLY_ORDER: readonly DateSegmentType[] = [
  'year',
  'month',
  'day',
  'hour',
  'minute',
  'dayPeriod',
]

const DATE_PARTS: readonly DateSegmentType[] = ['year', 'month', 'day']
const TIME_PARTS: readonly DateSegmentType[] = ['hour', 'minute', 'dayPeriod']

/** The locale's ten digits as ASCII's, so a date copied from a field in that locale is read. */
function asciiDigits(text: string, locale: string): string {
  let own: string[]
  try {
    own = [...new Intl.NumberFormat(locale, { useGrouping: false }).format(9876543210)].reverse()
  } catch {
    return text
  }
  if (own.length !== 10 || own[0] === '0') return text
  return [...text].map((char) => (own.includes(char) ? String(own.indexOf(char)) : char)).join('')
}

/** The text as runs of digits, and between them the words of each separator that has any. */
function tokens(text: string, locale: string): Token[] {
  const found: Token[] = []
  for (const part of asciiDigits(text, locale).split(/(\d+)/)) {
    if (/^\d+$/.test(part)) {
      found.push({ digits: part })
      continue
    }
    const words = (part.match(/[\p{L}\p{M}]+/gu) ?? []).map((word) =>
      word.toLocaleLowerCase(locale),
    )
    if (words.length > 0) found.push({ words })
  }
  return found
}

/**
 * The day period a separator's words name: `0` for the morning, `1` for the
 * afternoon. A name is matched without its punctuation, so `a. m.` is `am`,
 * whole or by a beginning the other name does not share.
 */
function periodOf(words: readonly string[], locale: string): number | undefined {
  const names = dayPeriodNames(locale).map((name) =>
    (name.match(/[\p{L}\p{M}]+/gu) ?? []).join('').toLocaleLowerCase(locale),
  )
  const said = [...words, ...words.slice(1).map((word, at) => `${words[at]}${word}`)]
  for (const candidate of said) {
    const matches = names.filter((name) => name !== '' && name.startsWith(candidate))
    if (matches.length === 1) return names.indexOf(matches[0] as string)
  }
  return undefined
}

/** An hour of a 24-hour clock as a 12-hour field shows it: 12 or 0 at noon, as its range has it. */
function shownHour(hour: number, min: number): number {
  const shown = hour % 12
  return shown < min ? shown + 12 : shown
}

/**
 * Reads `text` into the fields, from the segment `from` names. See the file's
 * header for the rule. Text with no digits and no day period reads as nothing.
 */
export function readSegmentText(
  text: string,
  fields: readonly TextField[],
  from: { field: number; type: DateSegmentType },
): SegmentText {
  const first = fields[from.field]
  if (first === undefined) return { writes: [], move: 0 }
  const queue = tokens(text, first.locale)
  const writes: SegmentWrite[] = []
  let at = 0
  let ended = false

  const digitsAt = (index: number): string | undefined => {
    const token = queue[index]
    return token !== undefined && 'digits' in token ? token.digits : undefined
  }

  /** Whether a `T` and an hour stand at `index`: the time of an ISO date and time. */
  const isoTimeAt = (index: number): boolean => {
    const mark = queue[index]
    const hour = digitsAt(index + 1)
    if (mark === undefined || !('words' in mark) || mark.words.join('') !== 't') return false
    return hour !== undefined && hour.length <= 2
  }

  for (let index = from.field; index < fields.length && !ended; index++) {
    const field = fields[index] as TextField
    const segments = field.segments
    const segmentOf = (type: DateSegmentType) => segments.find((each) => each.type === type)
    const twelve = segmentOf('dayPeriod') !== undefined
    // The values read for this field, in the order the text gave them.
    const read = new Map<DateSegmentType, number>()
    let named: number | undefined
    let clock: number | undefined
    let dateRead = false
    let timeRead = false

    /** The separators before the next run of digits, whose words may name the day period. */
    const separators = (): void => {
      for (let token = queue[at]; token !== undefined && 'words' in token; token = queue[at]) {
        if (twelve) named = periodOf(token.words, field.locale) ?? named
        at++
      }
    }

    /** A value for a segment, or the end of the reading when the segment cannot hold it. */
    const give = (type: DateSegmentType, value: number, clocked = false): boolean => {
      const segment = segmentOf(type)
      // A part the field does not show is read and dropped.
      if (segment === undefined) return true
      if (type === 'hour' && twelve) {
        const fits = value >= segment.min && value <= segment.max
        if (!fits && (value < 0 || value > 23)) return false
        if (clocked || !fits) clock = value >= 12 ? 1 : 0
        read.set(type, clocked || !fits ? shownHour(value, segment.min) : value)
        return true
      }
      if (value < segment.min || value > segment.max) return false
      read.set(type, value)
      return true
    }

    let position = index === from.field ? segments.findIndex((each) => each.type === from.type) : 0
    if (position === -1) return { writes: [], move: 0 }

    for (; position < segments.length && !ended; position++) {
      const segment = segments[position] as TextSegment
      if (dateRead && DATE_PARTS.includes(segment.type)) continue
      if (timeRead && TIME_PARTS.includes(segment.type)) continue
      separators()
      if (segment.type === 'dayPeriod') continue
      const run = digitsAt(at)
      if (run === undefined) break

      const next = digitsAt(at + 1)
      const yearFirst = run.length === 4 && next !== undefined && next.length <= 2
      // A year takes four digits in its own place too, so there the test holds only before
      // anything else is read: the year that ends one date of a range is not the start of the next.
      const dated = DATE_PARTS.includes(segment.type)
        ? segment.type !== 'year' || read.size === 0
        : // A field with no date takes the time of a whole ISO date and time.
          !DATE_PARTS.some((part) => segmentOf(part) !== undefined) && isoTimeAt(at + 3)
      if (yearFirst && dated) {
        // A date written year first: its runs fill their parts by name.
        dateRead = true
        const third = digitsAt(at + 2)
        const day = third !== undefined && third.length <= 2 ? third : undefined
        at += day === undefined ? 2 : 3
        if (!give('year', Number(run)) || !give('month', Number(next))) ended = true
        else if (day !== undefined && !give('day', Number(day))) ended = true
        if (ended) break
        // `T`, then the hour and the minute of a 24-hour clock. Its seconds are read and dropped.
        const hour = digitsAt(at + 1)
        if (isoTimeAt(at) && hour !== undefined) {
          timeRead = true
          at += 2
          if (!give('hour', Number(hour), true)) ended = true
          const minute = digitsAt(at)
          if (!ended && minute !== undefined && minute.length <= 2) {
            at++
            if (!give('minute', Number(minute))) ended = true
            const second = digitsAt(at)
            if (!ended && second !== undefined && second.length <= 2) at++
          }
        }
        // The loop moves on from this segment, which the date has filled.
        continue
      }

      const width = segment.type === 'year' ? 4 : 2
      const taken = run.slice(0, width)
      if (!give(segment.type, Number(taken))) {
        ended = true
        break
      }
      if (run.length > width) queue[at] = { digits: run.slice(width) }
      else at++
    }

    // Words after the field's last run, as `9:30 PM` ends.
    separators()
    if (at >= queue.length) ended = true

    // A day is held to the month and the year the same text gives, else to the draft's.
    const day = read.get('day')
    if (day !== undefined && field.gregorian !== false) {
      const held: DateFieldDraft = {
        ...field.draft,
        ...(read.has('month') ? { month: read.get('month') as number } : {}),
        ...(read.has('year') ? { year: read.get('year') as number } : {}),
      }
      const { max } = segmentRange('day', held, { locale: field.locale, parts: [] })
      if (day > max) {
        // The reading ends at the day: it and what the text gave after it are not written.
        let after = false
        for (const type of [...read.keys()]) {
          if (type === 'day') after = true
          if (after) read.delete(type)
        }
        ended = true
      }
    }

    const period = clock ?? named
    if (twelve && period !== undefined && (read.has('hour') || clock === undefined)) {
      read.set('dayPeriod', period)
    }
    for (const type of APPLY_ORDER) {
      const value = read.get(type)
      if (value !== undefined) writes.push({ field: index, type, value })
    }
  }

  // Where each segment stands, counted across the fields.
  const place = (field: number, type: DateSegmentType): number => {
    let before = 0
    for (let index = 0; index < field; index++) before += fields[index]?.segments.length ?? 0
    return before + (fields[field]?.segments.findIndex((each) => each.type === type) ?? 0)
  }
  if (writes.length === 0) return { writes, move: 0 }
  const last = writes.reduce((furthest, write) =>
    place(write.field, write.type) > place(furthest.field, furthest.type) ? write : furthest,
  )
  return {
    writes,
    move: place(last.field, last.type) - place(from.field, from.type),
    last: { field: last.field, type: last.type },
  }
}

/** A field of the engine's own model, as a member holds it: a draft and its options. */
export interface DraftField {
  draft: DateFieldDraft
  options: DateFieldOptions
}

/**
 * Text read into the engine's own fields: the drafts after it, in the order
 * the fields were given, and how far focus moves. A draft the text does not
 * reach is returned as it was given, so a member that compares drafts sees no
 * change. A day already in a draft is held to a month the text changes, as a
 * typed month holds it.
 */
export function typeTextIntoSegments(
  text: string,
  fields: readonly DraftField[],
  from: { field: number; type: DateSegmentType },
): { drafts: DateFieldDraft[]; move: number } {
  const read = readSegmentText(
    text,
    fields.map(({ draft, options }) => ({
      locale: options.locale,
      draft,
      segments: fieldSegments(draft, options)
        .filter((segment) => segment.type !== 'literal')
        .map((segment) => ({
          type: segment.type as DateSegmentType,
          min: segment.min as number,
          // The draft's month bounds the day a key types. A pasted day is held to the text's month.
          max: segment.type === 'day' ? 31 : (segment.max as number),
        })),
    })),
    from,
  )
  const drafts = fields.map((field) => field.draft)
  for (const write of read.writes) {
    const field = fields[write.field] as DraftField
    const next: Partial<Record<DateSegmentType, number>> = {
      ...drafts[write.field],
      [write.type]: write.value,
    }
    if (next.day !== undefined) {
      next.day = Math.min(next.day, segmentRange('day', next, field.options).max)
    }
    drafts[write.field] = next
  }
  return { drafts, move: read.move }
}
