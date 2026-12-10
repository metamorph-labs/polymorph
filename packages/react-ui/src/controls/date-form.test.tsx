import { CalendarDate, CalendarDateTime, Time } from '@internationalized/date'
import { act, render } from '@testing-library/react'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'
import { DatePicker } from './DatePicker'
import { DateRangePicker } from './DateRangePicker'
import { MonthInput } from './MonthInput'
import { TimeInput } from './TimeInput'

/**
 * The segmented date fields in a form (`docs/consuming.md`, Forms). A reset puts back the value
 * the field was drawn with while a disabled fieldset holds it, as the browser resets a disabled
 * native control, and it clears segments a person has half filled when the value is already the
 * first one, without reporting a change.
 */

beforeAll(installTestTheme)

/** One field, drawn with a first value under the name `when`. */
interface DateField {
  readonly member: string
  /** The field drawn with its first value, or empty. */
  draw(onChange: (value: unknown) => void, empty?: boolean): React.ReactElement
  /** What the form posts for the first value. */
  readonly posted: string
  /** A segment that shows one digit for the first value, so a Backspace empties it. */
  readonly segment: string
  /** The member reports a value with a segment emptied as no value, so only an empty first value is half filled. */
  readonly erases?: true
}

const FIELDS: readonly DateField[] = [
  {
    member: 'TimeInput',
    draw: (onChange, empty) => (
      <TimeInput
        locale="en-US"
        name="when"
        defaultValue={empty ? null : new Time(9, 30)}
        onChange={onChange}
        aria-label="When"
      />
    ),
    posted: '09:30:00',
    segment: 'hour',
  },
  {
    member: 'DatePicker',
    draw: (onChange, empty) => (
      <DatePicker
        locale="en-US"
        name="when"
        defaultValue={empty ? null : new CalendarDate(2026, 7, 15)}
        onChange={onChange}
        aria-label="When"
      />
    ),
    posted: '2026-07-15',
    segment: 'month',
  },
  {
    member: 'DatePicker at a time granularity',
    draw: (onChange, empty) => (
      <DatePicker
        locale="en-US"
        name="when"
        granularity="minute"
        defaultValue={empty ? null : new CalendarDateTime(2026, 7, 15, 9, 30)}
        onChange={onChange}
        aria-label="When"
      />
    ),
    posted: '2026-07-15T09:30:00',
    segment: 'month',
  },
  {
    member: 'DateRangePicker',
    draw: (onChange, empty) => (
      <DateRangePicker
        locale="en-US"
        name="when"
        defaultValue={
          empty ? null : { start: new CalendarDate(2026, 7, 1), end: new CalendarDate(2026, 7, 5) }
        }
        onChange={onChange}
        aria-label="When"
      />
    ),
    posted: '2026-07-01,2026-07-05',
    segment: 'month',
  },
  {
    member: 'MonthInput',
    draw: (onChange, empty) => (
      <MonthInput
        locale="en-US"
        name="when"
        defaultValue={empty ? null : '2026-07'}
        onChange={onChange}
        aria-label="When"
      />
    ),
    posted: '2026-07',
    segment: 'month',
    erases: true,
  },
]

function place(field: DateField, empty = false) {
  const onChange = vi.fn()
  const { container } = render(
    <form>
      <fieldset>{field.draw(onChange, empty)}</fieldset>
    </form>,
  )
  const form = container.firstElementChild as HTMLFormElement
  const fieldset = form.querySelector('fieldset') as HTMLFieldSetElement
  const posted = () => new FormData(form).getAll('when').map(String).join()
  const segment = () =>
    form.querySelector<HTMLElement>(`[data-segment="${field.segment}"]`) as HTMLElement
  return { form, fieldset, onChange, posted, segment }
}

describe('a reset while a disabled fieldset holds the field', () => {
  for (const field of FIELDS) {
    it(field.member, async () => {
      const { form, fieldset, onChange, posted, segment } = place(field)
      expect(posted()).toBe(field.posted)
      segment().focus()
      await userEvent.keyboard('{ArrowUp}')
      await vi.waitFor(() => expect(posted()).not.toBe(field.posted))

      fieldset.disabled = true
      await vi.waitFor(() => expect(segment().closest('[data-disabled]')).not.toBeNull())
      onChange.mockClear()
      act(() => form.reset())
      fieldset.disabled = false
      await vi.waitFor(() => expect(posted()).toBe(field.posted))
      expect(onChange).toHaveBeenCalledTimes(1)
    })
  }
})

describe('a reset clears half-filled segments when the value is the first one', () => {
  for (const field of FIELDS) {
    const cases = [
      ...(field.erases ? [] : [{ title: 'drawn with a value', empty: false, keys: '{Backspace}' }]),
      { title: 'drawn empty', empty: true, keys: '7' },
    ]
    for (const { title, empty, keys } of cases) {
      it(`${field.member}, ${title}`, async () => {
        const { form, onChange, posted, segment } = place(field, empty)
        const first = posted()
        const shown = segment().textContent
        segment().focus()
        await userEvent.keyboard(keys)
        await vi.waitFor(() => expect(segment().textContent).not.toBe(shown))
        expect(posted()).toBe(first)

        onChange.mockClear()
        act(() => form.reset())
        await vi.waitFor(() => expect(segment().textContent).toBe(shown))
        await new Promise((settle) => setTimeout(settle, 50))
        expect(segment().textContent).toBe(shown)
        expect(posted()).toBe(first)
        expect(onChange).not.toHaveBeenCalled()
      })
    }
  }
})

describe('a reset a script starts keeps focus on the segment that had it', () => {
  for (const field of FIELDS) {
    it(field.member, async () => {
      const { form, segment } = place(field, false)
      segment().focus()
      await userEvent.keyboard('{Backspace}')
      act(() => form.reset())
      await vi.waitFor(() => expect(document.activeElement).toBe(segment()))
    })
  }
})
