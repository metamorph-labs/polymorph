import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for text that arrives in a segmented field as one insertion: a
 * paste, a drop, dictated words, a keyboard's suggestion or an autofill
 * (`design/components/date-picker.md`, `date-range-picker.md`,
 * `time-input.md`, `month-input.md` and `duration-input.md`). The
 * text is read whole and spread over the segments from the focused one, and
 * in DateRangePicker from the start into the end. A month written by its name
 * in the field's locale fills the month by name. Every web shell's
 * `segment-text` test calls the law with a mount of its own. The contract
 * grammar has keys and clicks and no word for inserted text
 * (`docs/conformance.md`), so no contract statement states this.
 *
 * Each test dispatches the browser's own `beforeinput` at a focused segment,
 * in one of the two forms an insertion has. A paste, as Chromium, Firefox and
 * WebKit each send it into an editable element: `insertFromPaste`, no `data`,
 * and the text under `text/plain` in the event's `dataTransfer`. Dictated
 * words and a keyboard's insertion: `insertText` with the text as `data`.
 *
 * Every field names its locale, because Firefox and WebKit take the machine's.
 * The law focuses a segment from a script and waits for it, because Firefox
 * and WebKit settle focus a frame later than Chromium.
 */

export type SegmentTextMember =
  'DatePicker' | 'DateRangePicker' | 'TimeInput' | 'MonthInput' | 'DurationInput'

/** The props a law mounts a field with. A prop the law leaves out is not passed. */
export interface SegmentTextProps {
  'aria-label': string
  locale: string
  granularity?: 'minute'
  hourCycle?: 24
  readOnly?: boolean
}

export interface SegmentTextLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /**
   * Mounts one field of the member with these props, and `onChange` as the
   * handler of its change.
   */
  mount(
    member: SegmentTextMember,
    props: SegmentTextProps,
    onChange: (value: unknown) => void,
  ): Promise<unknown>
}

const MEMBER: Readonly<Record<SegmentTextMember, string>> = {
  DatePicker: 'date-picker',
  DateRangePicker: 'date-range-picker',
  TimeInput: 'time-input',
  MonthInput: 'month-input',
  DurationInput: 'duration-input',
}

/** How an insertion arrives: a paste's event, or a keyboard's or a dictation's. */
type Form = 'paste' | 'text'

/**
 * Dispatches the `beforeinput` of one insertion at `target`, and returns it.
 * WebKit's `InputEvent` constructor does not take `dataTransfer`, so the
 * paste's event is given the property after it is made, on every engine.
 */
function insert(target: HTMLElement, text: string, form: Form): InputEvent {
  const event = new InputEvent('beforeinput', {
    inputType: form === 'paste' ? 'insertFromPaste' : 'insertText',
    data: form === 'paste' ? null : text,
    bubbles: true,
    cancelable: true,
    composed: true,
  })
  if (form === 'paste') {
    const transfer = new DataTransfer()
    transfer.setData('text/plain', text)
    Object.defineProperty(event, 'dataTransfer', { value: transfer })
  }
  target.dispatchEvent(event)
  return event
}

/** A reported value as ISO text: a date, a time, a month, seconds, or a range's two dates. */
function said(value: unknown): string | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'object' && 'start' in value && 'end' in value) {
    return `${String(value.start)}/${String(value.end)}`
  }
  return String(value)
}

/** Two frames, so a shell that draws after the event has drawn before a test reads no change. */
const settled = () =>
  new Promise<void>((settle) => requestAnimationFrame(() => requestAnimationFrame(() => settle())))

export function segmentTextLaw({ shell, mount }: SegmentTextLaw): void {
  /** One mounted field: its segments as they are drawn now, and what it reported. */
  async function field(member: SegmentTextMember, props: Omit<SegmentTextProps, 'aria-label'>) {
    const onChange = vi.fn<(value: unknown) => void>()
    await mount(member, { 'aria-label': 'Field', ...props }, onChange)
    const segments = () => [
      ...document.querySelectorAll<HTMLElement>(`[data-member="${MEMBER[member]}"] [data-segment]`),
    ]
    await vi.waitFor(() => expect(segments().length).toBeGreaterThan(0))
    const types = () => segments().map((each) => each.getAttribute('data-segment'))
    /** Each segment's number, `null` for an empty one, and a day period's own text. */
    const values = () =>
      segments().map((each) => {
        if (each.hasAttribute('data-placeholder')) return null
        const text = (each.textContent ?? '').trim()
        return /^\d+$/.test(text) ? Number(text) : text
      })
    /** Focuses the segment at `at`, inserts the text there and returns the event. */
    async function give(at: number, text: string, form: Form): Promise<InputEvent> {
      const target = segments()[at] as HTMLElement
      target.focus()
      await vi.waitFor(() => expect(document.activeElement).toBe(target))
      return insert(target, text, form)
    }
    /** Which segment holds focus, by its place in the field. */
    const focused = () => segments().indexOf(document.activeElement as HTMLElement)
    const last = () => said(onChange.mock.calls.at(-1)?.[0])
    return { segments, types, values, give, focused, last, onChange }
  }

  describe(`${shell} DatePicker — text inserted whole`, () => {
    beforeAll(installTestTheme)

    it('fills the date from a paste, stops the browser’s insertion and moves focus to the last segment', async () => {
      const date = await field('DatePicker', { locale: 'en-GB' })
      expect(date.types()).toEqual(['day', 'month', 'year'])
      const event = await date.give(0, '10/12/2026', 'paste')
      expect(event.defaultPrevented).toBe(true)
      await vi.waitFor(() => expect(date.values()).toEqual([10, 12, 2026]))
      await vi.waitFor(() => expect(date.last()).toBe('2026-12-10'))
      await vi.waitFor(() => expect(date.focused()).toBe(2))
      // No segment shows the text as it arrived.
      expect(date.segments().some((each) => each.textContent?.includes('/'))).toBe(false)
    })

    it('fills the date from digits with no separator, inserted as a keyboard inserts them', async () => {
      const date = await field('DatePicker', { locale: 'en-GB' })
      const event = await date.give(0, '10122026', 'text')
      expect(event.defaultPrevented).toBe(true)
      await vi.waitFor(() => expect(date.values()).toEqual([10, 12, 2026]))
      await vi.waitFor(() => expect(date.last()).toBe('2026-12-10'))
    })

    it('reads an ISO date by name in a locale that writes the month first', async () => {
      const date = await field('DatePicker', { locale: 'en-US' })
      expect(date.types()).toEqual(['month', 'day', 'year'])
      await date.give(0, '2026-12-10', 'paste')
      await vi.waitFor(() => expect(date.values()).toEqual([12, 10, 2026]))
      await vi.waitFor(() => expect(date.last()).toBe('2026-12-10'))
    })

    it('reads an ISO date and time into a field that shows the time', async () => {
      const date = await field('DatePicker', { locale: 'en-US', granularity: 'minute' })
      await date.give(0, '2026-12-10T21:30', 'paste')
      await vi.waitFor(() => expect(date.last()).toBe('2026-12-10T21:30:00'))
      await vi.waitFor(() => expect(date.values()).toEqual([12, 10, 2026, 9, 30, 'PM']))
    })

    it('reads a month by its name, so a date written name first fills the date it says', async () => {
      const date = await field('DatePicker', { locale: 'en-US' })
      expect(date.types()).toEqual(['month', 'day', 'year'])
      // Its digits alone, in this field's order, would say 20 October of the year 26.
      const event = await date.give(0, 'Dec 10, 2026', 'paste')
      expect(event.defaultPrevented).toBe(true)
      await vi.waitFor(() => expect(date.values()).toEqual([12, 10, 2026]))
      await vi.waitFor(() => expect(date.last()).toBe('2026-12-10'))
      await vi.waitFor(() => expect(date.focused()).toBe(2))
      expect(date.segments().some((each) => each.textContent?.includes('Dec'))).toBe(false)
    })

    it('ends at a value a segment cannot hold, keeps what came before it and reports nothing', async () => {
      const date = await field('DatePicker', { locale: 'en-GB' })
      const event = await date.give(0, '10/13/2026', 'paste')
      expect(event.defaultPrevented).toBe(true)
      await vi.waitFor(() => expect(date.values()).toEqual([10, null, null]))
      await settled()
      expect(date.focused()).toBe(0)
      expect(date.onChange).not.toHaveBeenCalled()
    })

    it('changes nothing for text with no digits, and still stops the insertion', async () => {
      const date = await field('DatePicker', { locale: 'en-GB' })
      const event = await date.give(0, 'next week', 'paste')
      expect(event.defaultPrevented).toBe(true)
      await settled()
      expect(date.values()).toEqual([null, null, null])
      expect(date.focused()).toBe(0)
      expect(date.segments().some((each) => each.textContent?.includes('next'))).toBe(false)
      expect(date.onChange).not.toHaveBeenCalled()
    })

    it('still types one inserted character into the focused segment', async () => {
      const date = await field('DatePicker', { locale: 'en-US' })
      const event = await date.give(0, '7', 'text')
      expect(event.defaultPrevented).toBe(true)
      await vi.waitFor(() => expect(date.values()).toEqual([7, null, null]))
    })
  })

  describe(`${shell} DateRangePicker — text inserted whole`, () => {
    beforeAll(installTestTheme)

    it('fills both dates from one insertion of sixteen digits at the start day', async () => {
      const range = await field('DateRangePicker', { locale: 'en-GB' })
      expect(range.types()).toEqual(['day', 'month', 'year', 'day', 'month', 'year'])
      const event = await range.give(0, '1012202614122026', 'text')
      expect(event.defaultPrevented).toBe(true)
      await vi.waitFor(() => expect(range.values()).toEqual([10, 12, 2026, 14, 12, 2026]))
      await vi.waitFor(() => expect(range.last()).toBe('2026-12-10/2026-12-14'))
      await vi.waitFor(() => expect(range.focused()).toBe(5))
      // The day shows two digits, not the sixteen that arrived.
      expect(range.segments()[0]?.textContent?.trim()).toBe('10')
    })

    it('fills both dates from a pasted range in the locale’s own form', async () => {
      const range = await field('DateRangePicker', { locale: 'en-GB' })
      const event = await range.give(0, '10/12/2026 – 14/12/2026', 'paste')
      expect(event.defaultPrevented).toBe(true)
      await vi.waitFor(() => expect(range.values()).toEqual([10, 12, 2026, 14, 12, 2026]))
      await vi.waitFor(() => expect(range.last()).toBe('2026-12-10/2026-12-14'))
      await vi.waitFor(() => expect(range.focused()).toBe(5))
    })

    it('fills both dates from a range written with its months’ names', async () => {
      const range = await field('DateRangePicker', { locale: 'de-DE' })
      expect(range.types()).toEqual(['day', 'month', 'year', 'day', 'month', 'year'])
      const event = await range.give(0, '10. Dezember 2026 – 14. Januar 2027', 'paste')
      expect(event.defaultPrevented).toBe(true)
      await vi.waitFor(() => expect(range.values()).toEqual([10, 12, 2026, 14, 1, 2027]))
      await vi.waitFor(() => expect(range.last()).toBe('2026-12-10/2027-01-14'))
      await vi.waitFor(() => expect(range.focused()).toBe(5))
    })

    it('fills both dates from two ISO dates joined by a slash', async () => {
      const range = await field('DateRangePicker', { locale: 'en-US' })
      await range.give(0, '2026-12-10/2026-12-14', 'paste')
      await vi.waitFor(() => expect(range.values()).toEqual([12, 10, 2026, 12, 14, 2026]))
      await vi.waitFor(() => expect(range.last()).toBe('2026-12-10/2026-12-14'))
    })

    it('fills the end alone from a date pasted at the end day, and reports no range', async () => {
      const range = await field('DateRangePicker', { locale: 'en-GB' })
      await range.give(3, '14/12/2026', 'paste')
      await vi.waitFor(() => expect(range.values()).toEqual([null, null, null, 14, 12, 2026]))
      await vi.waitFor(() => expect(range.focused()).toBe(5))
      await settled()
      expect(range.onChange).not.toHaveBeenCalled()
    })
  })

  describe(`${shell} TimeInput — text inserted whole`, () => {
    beforeAll(installTestTheme)

    it('fills the time and the day period the text names', async () => {
      const time = await field('TimeInput', { locale: 'en-US' })
      expect(time.types()).toEqual(['hour', 'minute', 'dayPeriod'])
      const event = await time.give(0, '9:30 PM', 'paste')
      expect(event.defaultPrevented).toBe(true)
      await vi.waitFor(() => expect(time.values()).toEqual([9, 30, 'PM']))
      await vi.waitFor(() => expect(time.last()).toBe('21:30:00'))
      await vi.waitFor(() => expect(time.focused()).toBe(2))
    })

    it('reads an hour past twelve on a 24-hour clock in a 12-hour field', async () => {
      const time = await field('TimeInput', { locale: 'en-US' })
      await time.give(0, '21:30', 'paste')
      await vi.waitFor(() => expect(time.values()).toEqual([9, 30, 'PM']))
      await vi.waitFor(() => expect(time.last()).toBe('21:30:00'))
    })

    it('fills a 24-hour field as written', async () => {
      const time = await field('TimeInput', { locale: 'en-US', hourCycle: 24 })
      expect(time.types()).toEqual(['hour', 'minute'])
      await time.give(0, '21:05', 'text')
      await vi.waitFor(() => expect(time.last()).toBe('21:05:00'))
      await vi.waitFor(() => expect(time.values()).toEqual([21, 5]))
    })

    it('takes nothing while it is read-only', async () => {
      const time = await field('TimeInput', { locale: 'en-US', readOnly: true })
      await time.give(0, '9:30 PM', 'paste')
      await settled()
      expect(time.values()).toEqual([null, null, null])
      expect(time.segments().some((each) => each.textContent?.includes(':'))).toBe(false)
      expect(time.onChange).not.toHaveBeenCalled()
    })
  })

  describe(`${shell} MonthInput — text inserted whole`, () => {
    beforeAll(installTestTheme)

    it('fills the month and the year from the locale’s own form', async () => {
      const month = await field('MonthInput', { locale: 'en-US' })
      expect(month.types()).toEqual(['month', 'year'])
      const event = await month.give(0, '12/2026', 'paste')
      expect(event.defaultPrevented).toBe(true)
      await vi.waitFor(() => expect(month.values()).toEqual([12, 2026]))
      await vi.waitFor(() => expect(month.last()).toBe('2026-12'))
      await vi.waitFor(() => expect(month.focused()).toBe(1))
      // One report for the whole month, not one for each digit.
      expect(month.onChange).toHaveBeenCalledTimes(1)
    })

    it('fills them by name from YYYY-MM', async () => {
      const month = await field('MonthInput', { locale: 'en-US' })
      await month.give(0, '2026-12', 'paste')
      await vi.waitFor(() => expect(month.values()).toEqual([12, 2026]))
      await vi.waitFor(() => expect(month.last()).toBe('2026-12'))
    })
  })

  describe(`${shell} DurationInput — text inserted whole`, () => {
    beforeAll(installTestTheme)

    it('spreads the digits over the counts and commits them on Enter', async () => {
      const duration = await field('DurationInput', { locale: 'en-US' })
      expect(duration.types()).toEqual(['days', 'hours', 'minutes'])
      const event = await duration.give(0, '1 12 30', 'paste')
      expect(event.defaultPrevented).toBe(true)
      await vi.waitFor(() => expect(duration.values()).toEqual([1, 12, 30]))
      await vi.waitFor(() => expect(duration.focused()).toBe(2))
      expect(duration.onChange).not.toHaveBeenCalled()
      await userEvent.keyboard('{Enter}')
      await vi.waitFor(() => expect(duration.last()).toBe('131400'))
    })

    it('fills a unit by its letter and reads an ISO 8601 duration as a value', async () => {
      const duration = await field('DurationInput', { locale: 'en-US' })
      await duration.give(0, '2h 30m', 'paste')
      await vi.waitFor(() => expect(duration.values()).toEqual([null, 2, 30]))
      await duration.give(0, 'PT90M', 'paste')
      await vi.waitFor(() => expect(duration.values()).toEqual([0, 1, 30]))
      await userEvent.keyboard('{Enter}')
      await vi.waitFor(() => expect(duration.last()).toBe('5400'))
    })
  })
}
