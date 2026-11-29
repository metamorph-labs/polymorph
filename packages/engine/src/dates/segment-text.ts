/**
 * Text that arrives in a segmented date or time field as one insertion: a
 * paste, a drop, dictated words, a keyboard's suggestion or an autofill
 * (`design/components/date-picker.md`, A11y). A key types one character
 * into one segment (`typeIntoSegment`). Text of several characters is read
 * whole here and spread over the segments, from the focused one on, and from
 * one field into the next where a member holds two (DateRangePicker).
 *
 * The text is read as runs of digits and as words, which are runs of letters.
 * Anything else is a separator and is not read.
 *
 * Every word must be one the reader knows, or the text writes nothing at all.
 * A wrong date written without a sign is worse than no date, and digits read
 * beside a word that is not understood may mean something else. The words
 * known are a month's name, a weekday's name, a day period's name, the words
 * the locale's own formats write between a date's parts (`at` in en-US, `de`
 * in es-ES, `年` in ja-JP) and ISO 8601's `T` and `Z`. Every name is the field's
 * locale's, as `Intl` writes it. An English name in a field of another locale
 * is not read: `Mar` is Tuesday's short name in French, Spanish and Italian.
 *
 * - A word that names a month sets the month by name. It is a long or a short
 *   name, in any case, with a full stop or without, or three letters or more
 *   that begin one month's long name and no other. The runs beside the name
 *   fill the day and the year by their widths, whatever order the text has
 *   them in and whatever order the field shows: a run of one or two digits
 *   next to the name is the day, and a run of four digits before or after
 *   them is the year. `10 Dec 2026`, `Dec 10, 2026` and `2026 Dec 10` are one
 *   date. A run of two digits is never the year of such a date. A date read
 *   this way fills from whichever segment holds focus. A time after it fills
 *   the time segments, and a field with no date reads that time and drops the
 *   date.
 * - A month's name the rule above cannot place writes nothing: two runs
 *   before one name, as `10 – 14 Dec 2026` has, or two names with no run
 *   between them. Months are named in the Gregorian calendar only.
 * - A weekday's name is skipped where it stands before a date or after one.
 *   Between the runs of one date it writes nothing. A word that names a
 *   weekday and a month, as `mar` does in es-ES, is the month after a run.
 *   Before the date it is the weekday when a month's name follows it there,
 *   and otherwise it writes nothing.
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
    const words = wordsOf(part, locale)
    if (words.length > 0) found.push({ words })
  }
  return found
}

/** The words of a name as the reader compares them: runs of letters, in lower case. */
function wordsOf(name: string, locale: string): string[] {
  return (name.match(/[\p{L}\p{M}]+/gu) ?? []).map((word) => word.toLocaleLowerCase(locale))
}

/** The words of a locale the reader knows besides the day period's names. */
interface LocaleWords {
  /** The word of each month's long and short names that no other month's has, to the month's number. */
  months: Map<string, number>
  /** The long names, for a word that begins one. */
  longMonths: [name: string, month: number][]
  /** The words of each weekday's long and short names. */
  weekdays: Set<string>
  /** The long names, for a word that begins one. */
  longWeekdays: [name: string, weekday: number][]
  /** The words the locale's formats write between the parts of a date and a time. */
  literals: Set<string>
  /** The day period's two names, morning first. */
  periods: string[]
}

const LOCALE_WORDS = new Map<string, LocaleWords>()

/**
 * The names `Intl` writes in a locale. A name is read in the form that stands
 * alone and in the form a date holds, which differ where a language inflects
 * its months (`декабрь`, `10 декабря`). A name is read word by word: a word
 * one month's names alone hold names that month (`desembre` in `de desembre`),
 * a word every month's name holds stands between a date's parts (`月` in
 * `12月`), and a word some months share names none. The dates are the
 * Gregorian calendar's, in UTC, so the host's zone names nothing else.
 */
function localeWords(locale: string): LocaleWords {
  const known = LOCALE_WORDS.get(locale)
  if (known !== undefined) return known
  const words: LocaleWords = {
    months: new Map(),
    longMonths: [],
    weekdays: new Set(),
    longWeekdays: [],
    literals: new Set(),
    periods: [],
  }
  LOCALE_WORDS.set(locale, words)
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory', timeZone: 'UTC' })
  try {
    words.periods = dayPeriodNames(locale).map((name) => wordsOf(name, locale).join(''))
    const named = new Map<string, Set<number>>()
    for (let month = 1; month <= 12; month++) {
      const date = new Date(Date.UTC(2026, month - 1, 15))
      for (const width of ['long', 'short'] as const) {
        const forms: Intl.DateTimeFormatOptions[] = [
          { month: width },
          { day: 'numeric', month: width, year: 'numeric' },
        ]
        for (const options of forms) {
          const written = format(options)
            .formatToParts(date)
            .find((part) => part.type === 'month')
          for (const name of wordsOf(written?.value ?? '', locale)) {
            named.set(name, (named.get(name) ?? new Set<number>()).add(month))
            if (width === 'long') words.longMonths.push([name, month])
          }
        }
      }
    }
    for (const [name, months] of named) {
      if (months.size === 1) words.months.set(name, [...months][0] as number)
      else if (months.size === 12) words.literals.add(name)
    }
    words.longMonths = words.longMonths.filter(([name]) => words.months.has(name))

    for (let weekday = 0; weekday < 7; weekday++) {
      const date = new Date(Date.UTC(2026, 10, 1 + weekday))
      for (const width of ['long', 'short'] as const) {
        const forms: Intl.DateTimeFormatOptions[] = [
          { weekday: width },
          { weekday: width, day: 'numeric', month: 'long', year: 'numeric' },
        ]
        for (const options of forms) {
          const written = format(options)
            .formatToParts(date)
            .find((part) => part.type === 'weekday')
          for (const name of wordsOf(written?.value ?? '', locale)) {
            words.weekdays.add(name)
            if (width === 'long') words.longWeekdays.push([name, weekday])
          }
        }
      }
    }

    const start = new Date(Date.UTC(2026, 11, 10, 21, 30))
    const end = new Date(Date.UTC(2027, 0, 14, 9, 5))
    const styles = ['full', 'long', 'medium', 'short'] as const
    const formats: Intl.DateTimeFormatOptions[] = [
      ...styles.map((dateStyle) => ({ dateStyle })),
      ...styles.map((dateStyle) => ({ dateStyle, timeStyle: 'short' as const })),
      { timeStyle: 'short' },
      { hour: 'numeric' },
      { year: 'numeric', month: 'long' },
      { month: 'long', day: 'numeric' },
    ]
    for (const options of formats) {
      const written = format(options)
      for (const part of [
        ...written.formatToParts(start),
        ...written.formatRangeToParts(start, end),
      ]) {
        if (part.type !== 'literal') continue
        for (const word of wordsOf(part.value, locale)) words.literals.add(word)
      }
    }
  } catch {
    // What `Intl` cannot write for a locale is not known, so a word of it in the text writes nothing.
  }
  return words
}

/** The one thing three letters or more begin among long names, or nothing. */
function begunBy(word: string, names: readonly [string, number][]): number | undefined {
  if ([...word].length < 3) return undefined
  const begun = new Set(names.filter(([name]) => name.startsWith(word)).map(([, value]) => value))
  return begun.size === 1 ? ([...begun][0] as number) : undefined
}

/** What a word names in a date: a month by its number, a weekday, both, or a word between parts. */
interface DateWord {
  month: number | undefined
  weekday: boolean
}

/**
 * A word as a date's: a month's name, a weekday's name or a word the locale's
 * formats write between parts. `undefined` for any other word. A whole name
 * is read before a beginning of one, so `mar` in fr-FR is Tuesday's short name
 * and not the first letters of `mars`.
 */
function dateWord(word: string, words: LocaleWords, months: boolean): DateWord | undefined {
  const month = months ? words.months.get(word) : undefined
  // A word the formats write between parts is that first: `月` ends a month's number in ja-JP,
  // and is Monday's short name too.
  const weekday = words.weekdays.has(word) && !words.literals.has(word)
  if (month !== undefined || weekday) return { month, weekday }
  if (words.literals.has(word)) return { month: undefined, weekday: false }
  const begunMonth = months ? begunBy(word, words.longMonths) : undefined
  const begunWeekday = begunBy(word, words.longWeekdays) !== undefined
  if (begunMonth !== undefined || begunWeekday) return { month: begunMonth, weekday: begunWeekday }
  return undefined
}

/** The day period letters name, whole or by a beginning the other name does not share. */
function periodNamed(candidate: string, words: LocaleWords): number | undefined {
  const matches = words.periods.filter((name) => name !== '' && name.startsWith(candidate))
  return matches.length === 1 ? words.periods.indexOf(matches[0] as string) : undefined
}

/**
 * The day period a separator's words name: `0` for the morning, `1` for the
 * afternoon. A name is matched without its punctuation, so `a. m.` is `am`,
 * whole or by a beginning the other name does not share. A word the locale
 * writes between a date's parts names a period only as a whole name or as one
 * of a name's two words: `a` in `a las 9:30` names none.
 */
function periodOf(words: readonly string[], known: LocaleWords): number | undefined {
  for (const word of words) {
    const period = periodNamed(word, known)
    if (period !== undefined && (!known.literals.has(word) || known.periods.includes(word))) {
      return period
    }
  }
  for (const [at, word] of words.entries()) {
    const period = at === 0 ? undefined : periodNamed(`${words[at - 1]}${word}`, known)
    if (period !== undefined) return period
  }
  return undefined
}

/**
 * Whether the reader knows every word of a separator: a date's word, ISO
 * 8601's `T` or `Z`, or a day period's name, which may be written as two
 * words (`p. m.`).
 */
function knownWords(token: readonly string[], words: LocaleWords, months: boolean): boolean {
  return token.every((word, at) => {
    if (word === 't' || word === 'z' || dateWord(word, words, months) !== undefined) return true
    const before = token[at - 1]
    const after = token[at + 1]
    return (
      periodNamed(word, words) !== undefined ||
      (before !== undefined && periodNamed(`${before}${word}`, words) !== undefined) ||
      (after !== undefined && periodNamed(`${word}${after}`, words) !== undefined)
    )
  })
}

/** A date written with its month's name: its parts, and the token after its last one. */
interface NamedDate {
  month: number
  day: string | undefined
  year: string | undefined
  next: number
}

/** An hour of a 24-hour clock as a 12-hour field shows it: 12 or 0 at noon, as its range has it. */
function shownHour(hour: number, min: number): number {
  const shown = hour % 12
  return shown < min ? shown + 12 : shown
}

/**
 * Reads `text` into the fields, from the segment `from` names. See the file's
 * header for the rule. Text with no digits, no month's name and no day period
 * reads as nothing, and so does text that holds a word the reader does not
 * know.
 */
export function readSegmentText(
  text: string,
  fields: readonly TextField[],
  from: { field: number; type: DateSegmentType },
): SegmentText {
  const first = fields[from.field]
  if (first === undefined) return { writes: [], move: 0 }
  const queue = tokens(text, first.locale)
  const known = localeWords(first.locale)
  // A month is named in the Gregorian calendar, so another calendar's field reads no name.
  const months = first.gregorian !== false
  const wordOf = (word: string) => dateWord(word, known, months)
  for (const token of queue) {
    if ('words' in token && !knownWords(token.words, known, months)) return { writes: [], move: 0 }
  }
  const writes: SegmentWrite[] = []
  let at = 0
  let ended = false
  // A word stands where the rule cannot place it: the text writes nothing.
  let unread = false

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

  const monthIn = (token: Token | undefined): boolean =>
    token !== undefined &&
    'words' in token &&
    token.words.some((word) => wordOf(word)?.month !== undefined)

  /**
   * The date written with its month's name that starts at the token `start`.
   * `undefined` where none starts there, and `null` where a word that names a
   * weekday and a month cannot be told.
   */
  const namedDateAt = (start: number): NamedDate | null | undefined => {
    let month: number | undefined
    let day: string | undefined
    let year: string | undefined
    // The runs met before the name and after it.
    let before = 0
    let after = 0
    let next = start
    for (let index = start; index < queue.length; index++) {
      const token = queue[index] as Token
      if ('digits' in token) {
        const run = token.digits
        const isYear = run.length === 4
        if (!isYear && run.length > 2) break
        if (month === undefined) {
          // Two runs before any name are a date in digits.
          if (before > 0) return undefined
          if (isYear) year = run
          else day = run
          before++
          continue
        }
        if (isYear) {
          // The year closes the date: no day is read after it.
          if (year !== undefined) break
          year = run
          next = index + 1
          break
        }
        // The day stands next to the name.
        if (day !== undefined || after > 0) break
        day = run
        after++
        next = index + 1
        continue
      }
      /** Whether a word is one the locale writes between a date's parts and no name. */
      const between = (word: string): boolean => {
        const named = wordOf(word)
        return named !== undefined && named.month === undefined && !named.weekday
      }
      if (month !== undefined) {
        // Only a word the locale writes between a date's parts stands inside one date.
        if (!token.words.every(between)) break
        continue
      }
      if (!monthIn(token)) {
        // A run and then words that name no month: a date in digits, or a time.
        if (before > 0) return undefined
        continue
      }
      for (const [place, word] of token.words.entries()) {
        if (between(word)) continue
        const named = wordOf(word)
        if (named?.month === undefined) {
          // A weekday's name or a day period's, which stands before a date and not inside one.
          if (before > 0 || month !== undefined) return null
          continue
        }
        // Two months' names with no run between them.
        if (month !== undefined) return null
        if (named.weekday && before === 0) {
          // Before the date the word is the weekday, when a month's name follows it there.
          const follows =
            token.words.slice(place + 1).some((later) => wordOf(later)?.month !== undefined) ||
            (digitsAt(index + 1) !== undefined && monthIn(queue[index + 2]))
          if (!follows) return null
          continue
        }
        month = named.month
        next = index + 1
      }
    }
    return month === undefined ? undefined : { month, day, year, next }
  }

  for (let index = from.field; index < fields.length && !ended && !unread; index++) {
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
    // Whether the field's date was written with its month's name.
    let byName = false

    /**
     * The separators before the next run of digits, whose words may name the
     * day period. `closing` says the field's date may end here: the call is
     * the one after the field's last run, or the one before its time. The
     * answer is `left` where a month's name starts the next date and is left
     * for it, and `unread` where a word stands where the rule cannot place it.
     */
    const separators = (closing = false): 'read' | 'left' | 'unread' => {
      for (let token = queue[at]; token !== undefined && 'words' in token; token = queue[at]) {
        const dated = token.words.map(wordOf)
        if (dated.some((word) => word?.month !== undefined)) {
          // A month's name no date took. After a whole date it starts the next one.
          const whole =
            byName || !DATE_PARTS.some((part) => segmentOf(part) !== undefined && !read.has(part))
          return closing && whole ? 'left' : 'unread'
        }
        if (
          !closing &&
          (read.size > 0 || dateRead) &&
          dated.some((word) => word?.weekday === true)
        ) {
          // A weekday's name between the runs of one date.
          return 'unread'
        }
        if (twelve) {
          const rest = token.words.filter(
            (_, place) => dated[place]?.month === undefined && dated[place]?.weekday !== true,
          )
          named = periodOf(rest, known) ?? named
        }
        at++
      }
      return 'read'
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
      if (read.size === 0 && !dateRead) {
        const date = namedDateAt(at)
        if (date === null) {
          unread = true
          break
        }
        if (date !== undefined) {
          // A date written with its month's name: its parts fill by name.
          dateRead = true
          byName = true
          at = date.next
          if (date.year !== undefined && !give('year', Number(date.year))) ended = true
          else if (!give('month', date.month)) ended = true
          else if (date.day !== undefined && !give('day', Number(date.day))) ended = true
          // A segment of the date is filled. A segment of the time is met again, for the time.
          if (!DATE_PARTS.includes(segment.type)) position--
          continue
        }
      }
      // A date may end where the field's time would start: a range's dates may have no time.
      const met = separators(
        TIME_PARTS.includes(segment.type) && !TIME_PARTS.some((part) => read.has(part)),
      )
      if (met === 'unread') unread = true
      if (met !== 'read') break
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

    if (unread) break
    // Words after the field's last run, as `9:30 PM` ends.
    if (separators(true) === 'unread') {
      unread = true
      break
    }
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

  if (unread) return { writes: [], move: 0 }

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
