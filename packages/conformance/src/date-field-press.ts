import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { TAB_PASSES_BUTTONS } from './engines'
import { harness } from './harness'
import type { MountAdapter, Mounted } from './run'

/**
 * The law for a press on a date field with a calendar
 * (`design/components/date-picker.md` and `date-range-picker.md`, A11y). A
 * press on the field, on a segment or between or around the segments, opens
 * the calendar and leaves focus in a segment, so the person can type at once:
 * the calendar takes no focus on that path. Focus alone opens nothing, a
 * disabled field opens nothing, and a press on the open field leaves it open
 * and does not close it in between. While the calendar is open that way, the
 * segments take typed digits and the calendar marks the date they make, Escape
 * closes it and leaves focus in the field, Tab from the last segment reaches
 * the calendar button, focus or a press outside the field and the calendar
 * closes it, and a press on a day commits, closes and gives focus to the
 * calendar button. Below the sheet breakpoint the press opens the sheet, and
 * the sheet takes focus onto the calendar's day, as the calendar button's
 * press does.
 *
 * The contract grammar has `click activates` and no word for a press that
 * opens a popup and leaves focus where it was, so the law mounts each member's
 * fixture entries through the shell's own adapter and presses with a real
 * pointer. `conformanceLaw` calls it for every generated shell, and the React
 * shell's law calls it beside its contract statements.
 */

interface Subject {
  readonly member: string
  /** The member's `data-member` value, which its field and its popover carry. */
  readonly slug: string
  /** A closed entry with a value, in July 2026 or June 2026. */
  readonly filled: string
  readonly disabled: string
  /** The digit typed into the first day segment, and what the calendar then marks. */
  readonly typed: { readonly digits: string; readonly marked: string; readonly day: string }
  /** The days a press commits, in order: one date, or a range's start and end. */
  readonly commits: readonly string[]
}

const SUBJECTS: readonly Subject[] = [
  {
    member: 'DatePicker',
    slug: 'date-picker',
    filled: 'filled',
    disabled: 'disabled',
    // 15 July 2026 becomes 20 July 2026.
    typed: { digits: '20', marked: '[data-selected]', day: '20' },
    commits: ['20'],
  },
  {
    member: 'DateRangePicker',
    slug: 'date-range-picker',
    filled: 'range filled',
    disabled: 'disabled',
    // 1 June to 14 June 2026 becomes 3 June to 14 June 2026.
    typed: { digits: '3', marked: '[data-range-start]', day: '3' },
    commits: ['3', '9'],
  },
]

const WIDE = { width: 1280, height: 800 }
const NARROW = { width: 420, height: 800 }
const WAIT = 2000

/** Lets a member that moves focus a frame after it opens (Zag's machines) finish doing so. */
async function settle(): Promise<void> {
  for (let frame = 0; frame < 3; frame += 1) {
    await new Promise((done) => requestAnimationFrame(() => done(undefined)))
  }
  await new Promise((done) => setTimeout(done, 50))
}

const describeActive = (): string => {
  const active = document.activeElement
  if (active === null || active === document.body) return 'the body'
  const segment = active.getAttribute('data-segment')
  if (segment !== null) return `the ${segment} segment`
  return `<${active.tagName.toLowerCase()}> "${active.getAttribute('aria-label') ?? (active.textContent ?? '').trim().slice(0, 30)}"`
}

export function dateFieldPressLaw(shell: string, adapter: MountAdapter): void {
  describe(`a press on a date field opens its calendar, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null
    const made: HTMLElement[] = []

    afterEach(async () => {
      mounted?.unmount()
      mounted = null
      for (const element of made.splice(0)) element.remove()
      await harness.viewport(WIDE.width, WIDE.height)
    })

    /** A plain button the law puts in the page beside the entry. */
    const button = (label: string): HTMLButtonElement => {
      const element = document.createElement('button')
      element.textContent = label
      made.push(element)
      return element
    }

    for (const subject of SUBJECTS) {
      const { member, slug } = subject

      async function mount(state: string): Promise<HTMLElement> {
        mounted?.unmount()
        mounted = await adapter.mount(member, { state })
        const root = mounted.root
        return harness.waitFor(() => {
          const field = root.querySelector<HTMLElement>(`[data-member="${slug}"][role="group"]`)
          if (field === null || field.querySelector('[data-segment]') === null) {
            throw new Error(`${member} drew no field yet`)
          }
          return field
        }, WAIT)
      }

      const segmentsOf = (field: HTMLElement): HTMLElement[] => [
        ...field.querySelectorAll<HTMLElement>('[data-segment]'),
      ]
      const panel = (): HTMLElement | null =>
        document.querySelector<HTMLElement>(`[data-member="${slug}"][role="dialog"]`)
      const trigger = (field: HTMLElement): HTMLElement =>
        field.querySelector<HTMLElement>('[aria-haspopup]') as HTMLElement

      async function opened(field: HTMLElement): Promise<HTMLElement> {
        const shown = await harness.waitFor(() => {
          expect(field.getAttribute('data-state'), `${member} opened`).toBe('open')
          const element = panel()
          expect(element, `${member} drew its calendar`).not.toBeNull()
          return element as HTMLElement
        }, WAIT)
        await settle()
        return shown
      }

      /** Whether the calendar is closed and stays closed: a closing calendar may play its exit. */
      async function staysClosed(field: HTMLElement, why: string): Promise<void> {
        await harness.waitFor(() => expect(panel(), why).toBeNull(), WAIT)
        await settle()
        await new Promise((done) => setTimeout(done, 100))
        expect(field.getAttribute('data-state'), why).toBe('closed')
        expect(panel(), why).toBeNull()
      }

      /** A day of the open calendar, by the number it shows. */
      const day = (popup: HTMLElement, shown: string): HTMLElement => {
        const found = [...popup.querySelectorAll<HTMLElement>('[data-calendar-part="day"]')].find(
          (each) => (each.textContent ?? '').trim() === shown,
        )
        expect(found, `the calendar shows day ${shown}`).toBeDefined()
        return found as HTMLElement
      }

      describe(member, () => {
        it('opens on a press on a segment, and leaves focus in that segment', async () => {
          const field = await mount(subject.filled)
          const pressed = segmentsOf(field)[1] as HTMLElement
          await harness.click(pressed)
          await opened(field)
          expect(document.activeElement, describeActive()).toBe(pressed)
        })

        it('opens on a press between two segments, and puts focus in the segment before it', async () => {
          const field = await mount(subject.filled)
          const first = segmentsOf(field)[0] as HTMLElement
          const separator = first.nextElementSibling as HTMLElement
          expect(
            separator.getAttribute('aria-hidden'),
            'a separator follows the first segment',
          ).toBe('true')
          await harness.click(separator)
          await opened(field)
          expect(document.activeElement, describeActive()).toBe(first)
        })

        it('opens on a press in the space around the segments, and puts focus in the last segment', async () => {
          const field = await mount(subject.filled)
          const box = field.getBoundingClientRect()
          // The field's own padding, before its first segment. Every segment is filled, so the
          // press puts focus in the last, as a press past the end of a text puts the caret there.
          await userEvent.click(field, { position: { x: 3, y: box.height / 2 } })
          await opened(field)
          expect(document.activeElement, describeActive()).toBe(segmentsOf(field).at(-1))
        })

        it('opens nothing on focus alone: a script, Tab, or focus an overlay returns', async () => {
          const field = await mount(subject.filled)
          ;(segmentsOf(field)[0] as HTMLElement).focus()
          await staysClosed(field, 'focus() opened it')

          const before = button('Before')
          field.before(before)
          before.focus()
          await harness.keyboard('{Tab}')
          expect(segmentsOf(field), describeActive()).toContain(document.activeElement)
          await staysClosed(field, 'Tab into the field opened it')

          await harness.click(trigger(field))
          await opened(field)
          await harness.keyboard('{Escape}')
          await harness.waitFor(() => expect(document.activeElement).toBe(trigger(field)), WAIT)
          await staysClosed(field, 'the focus returned to the calendar button opened it again')
        })

        it('opens nothing when disabled', async () => {
          const field = await mount(subject.disabled)
          // Forced, because the pointer refuses an element marked `aria-disabled` unless told to
          // press it anyway, and the law presses it as a person's pointer would.
          await userEvent.click(segmentsOf(field)[0] as HTMLElement, { force: true })
          await userEvent.click(field, {
            force: true,
            position: { x: 3, y: field.getBoundingClientRect().height / 2 },
          })
          await staysClosed(field, 'a press on the disabled field opened it')
        })

        it('stays open on a press on the open field, without closing in between', async () => {
          const field = await mount(subject.filled)
          const segments = segmentsOf(field)
          await harness.click(segments[0] as HTMLElement)
          const popup = await opened(field)

          const seen: string[] = []
          const observer = new MutationObserver((records) => {
            for (const record of records) seen.push(record.oldValue ?? '')
            seen.push(field.getAttribute('data-state') ?? '')
          })
          observer.observe(field, {
            attributes: true,
            attributeFilter: ['data-state'],
            attributeOldValue: true,
          })
          const last = segments.at(-1) as HTMLElement
          await harness.click(last)
          await harness.click((segments[0] as HTMLElement).nextElementSibling as HTMLElement)
          await settle()
          observer.disconnect()

          expect(seen, 'the field closed and opened again').not.toContain('closed')
          expect(field.getAttribute('data-state')).toBe('open')
          expect(panel(), 'the calendar was drawn again').toBe(popup)
          expect(document.activeElement, describeActive()).toBe(segments[0])
        })

        it('stays open on a press on a segment after the calendar button opened it', async () => {
          const field = await mount(subject.filled)
          await harness.click(trigger(field))
          const popup = await opened(field)
          const pressed = segmentsOf(field)[0] as HTMLElement
          await harness.click(pressed)
          await settle()
          expect(field.getAttribute('data-state')).toBe('open')
          expect(panel(), 'the calendar was drawn again').toBe(popup)
          expect(document.activeElement, describeActive()).toBe(pressed)
        })

        it('takes typed digits after the press, and the calendar marks the date they make', async () => {
          const field = await mount(subject.filled)
          const daySegment = field.querySelector<HTMLElement>('[data-segment="day"]') as HTMLElement
          await harness.click(daySegment)
          const popup = await opened(field)
          await harness.keyboard(subject.typed.digits)
          await harness.waitFor(() => {
            expect(daySegment.textContent?.replace(/^0/, '')).toBe(subject.typed.day)
            expect(popup.querySelector(subject.typed.marked)?.textContent?.trim()).toBe(
              subject.typed.day,
            )
          }, WAIT)
          expect(field.getAttribute('data-state')).toBe('open')
          expect(segmentsOf(field), describeActive()).toContain(document.activeElement)
        })

        it('closes on Escape and leaves focus in the pressed segment', async () => {
          const field = await mount(subject.filled)
          const pressed = segmentsOf(field)[1] as HTMLElement
          await harness.click(pressed)
          await opened(field)
          await harness.keyboard('{Escape}')
          await harness.waitFor(() => expect(field.getAttribute('data-state')).toBe('closed'), WAIT)
          await settle()
          expect(document.activeElement, describeActive()).toBe(pressed)
        })

        it.skipIf(TAB_PASSES_BUTTONS)(
          'reaches the calendar button by Tab from the last segment, and closes once focus leaves the field',
          async () => {
            const field = await mount(subject.filled)
            const after = button('After')
            field.after(after)
            const last = segmentsOf(field).at(-1) as HTMLElement
            await harness.click(last)
            await opened(field)
            await harness.keyboard('{Tab}')
            await harness.waitFor(
              () => expect(document.activeElement, describeActive()).toBe(trigger(field)),
              WAIT,
            )
            await settle()
            expect(field.getAttribute('data-state'), 'Tab inside the field closed it').toBe('open')
            after.focus()
            await harness.waitFor(
              () => expect(field.getAttribute('data-state')).toBe('closed'),
              WAIT,
            )
          },
        )

        it('closes on a press outside the field and the calendar', async () => {
          const field = await mount(subject.filled)
          const after = button('After')
          field.after(after)
          await harness.click(segmentsOf(field)[0] as HTMLElement)
          await opened(field)
          await harness.click(after)
          await harness.waitFor(() => expect(field.getAttribute('data-state')).toBe('closed'), WAIT)
        })

        it('commits a pressed day, closes, and gives focus to the calendar button', async () => {
          const field = await mount(subject.filled)
          await harness.click(segmentsOf(field)[0] as HTMLElement)
          const popup = await opened(field)
          for (const shown of subject.commits) await harness.click(day(popup, shown))
          await harness.waitFor(() => expect(field.getAttribute('data-state')).toBe('closed'), WAIT)
          await harness.waitFor(
            () => expect(document.activeElement, describeActive()).toBe(trigger(field)),
            WAIT,
          )
          const days = [...field.querySelectorAll<HTMLElement>('[data-segment="day"]')].map(
            (segment) => (segment.textContent ?? '').replace(/^0/, ''),
          )
          expect(days).toEqual(subject.commits)
        })

        it('opens the sheet on a press below the breakpoint, with focus on the calendar’s day', async () => {
          await harness.viewport(NARROW.width, NARROW.height)
          const field = await mount(subject.filled)
          await harness.click(segmentsOf(field)[0] as HTMLElement)
          await harness.waitFor(() => {
            const sheet = document.querySelector('[data-presentation="sheet"]')
            expect(sheet, `${member} drew its sheet`).not.toBeNull()
            const active = document.activeElement as HTMLElement
            expect(sheet?.contains(active), describeActive()).toBe(true)
            expect(active.getAttribute('data-calendar-part'), describeActive()).toBe('day')
          }, WAIT)
          await harness.keyboard('{Escape}')
          await harness.waitFor(
            () => expect(document.querySelector('[data-presentation="sheet"]')).toBeNull(),
            WAIT,
          )
        })
      })
    }
  })
}
