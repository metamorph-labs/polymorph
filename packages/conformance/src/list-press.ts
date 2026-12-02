import { userEvent } from 'vitest/browser'
import { afterEach, describe, expect, it } from 'vitest'

import { harness } from './harness'
import type { MountAdapter, Mounted } from './run'

/**
 * The law for what a press on a list field does (`design/components/combobox.md` and
 * `multi-select.md`, A11y). A press on a Combobox's or a MultiSelect's field, on its text or
 * beside it, opens the list the chevron opens and leaves focus in the text, so the person can type
 * at once. Keyboard focus alone opens nothing: tabbing through a form, or focus put back on the
 * field, leaves the list closed. A disabled field stays closed, and a press on an open field
 * leaves it open, with no close between. PhoneInput's country is a Combobox, so a press on it
 * opens the country list.
 *
 * The contract grammar's one click effect is `activates`, which no popup's opening satisfies by
 * its own words, and it cannot say that focus opens nothing. So the law mounts the members' fixture
 * entries through the shell's own adapter and presses them with a real pointer. `conformanceLaw`
 * calls it for every generated shell, and the React shell's law calls it beside its contract
 * statements.
 */

interface Subject {
  readonly member: 'Combobox' | 'MultiSelect' | 'PhoneInput'
  /** Selects the member's field, whose text is its `role="combobox"` input. */
  readonly field: string
  /** An entry that draws the field closed, enabled and empty. */
  readonly closed: string
  readonly disabled: string
  /** An entry that draws the list open as it mounts. */
  readonly open?: string
}

const COMBOBOX: Subject = {
  member: 'Combobox',
  field: '[data-member="combobox"]',
  closed: 'closed rest',
  disabled: 'disabled',
  open: 'open with selection',
}

const MULTI_SELECT: Subject = {
  member: 'MultiSelect',
  field: '[data-member="multi-select"]',
  closed: 'empty',
  disabled: 'disabled — the removes go with the affordance',
  open: 'open with selections — check glyphs say chosen',
}

const PHONE_INPUT: Subject = {
  member: 'PhoneInput',
  field: '[data-member="phone-input"] [data-member="combobox"]',
  closed: 'empty — the country before the reader chooses one',
  disabled: 'disabled',
}

/** The window the suite runs in (`vitest.config.ts`), and one narrow enough for the sheet. */
const DESKTOP = { width: 1280, height: 800 }
const PHONE = { width: 375, height: 812 }

/** How long the law waits for a list to open, and for one that should not open to stay closed. */
const OPENS = 2000
const SETTLES = 200

const settle = () => new Promise((resolve) => setTimeout(resolve, SETTLES))

/** The field's text: the input that carries the combobox role. */
function textOf(field: HTMLElement): HTMLInputElement {
  const input = field.querySelector<HTMLInputElement>('input[role="combobox"]')
  if (input === null) throw new Error('the field drew no combobox input')
  return input
}

/** The list the text controls, while it is open. */
function listOf(input: HTMLInputElement): HTMLElement | null {
  if (input.getAttribute('aria-expanded') !== 'true') return null
  const id = input.getAttribute('aria-controls')
  const list = id === null ? null : document.getElementById(id)
  return list?.getAttribute('role') === 'listbox' ? list : null
}

/** The options the open list shows. */
const optionsOf = (list: HTMLElement) => [...list.querySelectorAll('[role="option"]')]

async function opened(input: HTMLInputElement): Promise<HTMLElement> {
  return harness.waitFor(() => {
    const list = listOf(input)
    if (list === null) throw new Error('the press opened no list')
    return list
  }, OPENS)
}

function expectClosed(input: HTMLInputElement): void {
  expect(input.getAttribute('aria-expanded')).toBe('false')
}

/**
 * A point on the field, from its padding box's corner, that is neither its text nor one of its
 * buttons: the field's padding beside the text, or a chip's words.
 */
function besideText(field: HTMLElement, input: HTMLElement): { x: number; y: number } {
  const box = field.getBoundingClientRect()
  const left = box.left + field.clientLeft
  const top = box.top + field.clientTop
  const y = Math.round(field.clientHeight / 2)
  for (let x = 1; x < field.clientWidth - 1; x += 1) {
    const hit = document.elementFromPoint(left + x, top + y)
    if (hit === null || !field.contains(hit) || input.contains(hit)) continue
    if (hit.closest('button') !== null) continue
    return { x, y }
  }
  throw new Error('the field has no room beside its text')
}

/** Every value the text's `aria-expanded` holds from now on, read when `read` is called. */
function watchExpanded(input: HTMLInputElement): { read(): (string | null)[] } {
  const records: MutationRecord[] = []
  const observer = new MutationObserver((batch) => records.push(...batch))
  observer.observe(input, {
    attributes: true,
    attributeFilter: ['aria-expanded'],
    attributeOldValue: true,
  })
  return {
    read() {
      records.push(...observer.takeRecords())
      observer.disconnect()
      return [...records.map((record) => record.oldValue), input.getAttribute('aria-expanded')]
    },
  }
}

export function listPressLaw(shell: string, adapter: MountAdapter): void {
  describe(`A press on a list field opens its list, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null
    /** The elements the law put in the page, removed after each test. */
    const placed: HTMLElement[] = []

    afterEach(async () => {
      mounted?.unmount()
      mounted = null
      for (const element of placed.splice(0)) element.remove()
      await harness.viewport(DESKTOP.width, DESKTOP.height)
    })

    async function mount(
      subject: Subject,
      state: string,
      overrides?: Readonly<Record<string, boolean>>,
    ): Promise<{ field: HTMLElement; input: HTMLInputElement }> {
      mounted?.unmount()
      mounted = await adapter.mount(subject.member, {
        state,
        ...(overrides === undefined ? {} : { overrides }),
      })
      const root = mounted.root
      // A generated member may draw its field a frame after the entry.
      const field = await harness.waitFor(() => {
        const element = root.querySelector<HTMLElement>(subject.field)
        if (element === null) throw new Error(`the ${subject.member} drew no field`)
        textOf(element)
        return element
      }, OPENS)
      return { field, input: textOf(field) }
    }

    for (const subject of [COMBOBOX, MULTI_SELECT, PHONE_INPUT]) {
      const { member } = subject

      it(`opens ${member}’s list on a press on its text, and leaves focus in the text`, async () => {
        const { input } = await mount(subject, subject.closed)
        expectClosed(input)
        await harness.click(input)
        await opened(input)
        expect(document.activeElement).toBe(input)
      })

      it(`opens nothing on ${member}’s text when keyboard focus alone reaches it`, async () => {
        const { input } = await mount(subject, subject.closed)
        const before = document.createElement('input')
        before.setAttribute('aria-label', 'Before the field')
        mounted?.root.before(before)
        placed.push(before)
        before.focus()
        await harness.keyboard('{Tab}')
        expect(document.activeElement).toBe(input)
        await settle()
        expectClosed(input)
        // Focus put back on the field, as a closing overlay puts it.
        before.focus()
        input.focus()
        await settle()
        expectClosed(input)
      })

      it(`keeps a disabled ${member} closed when it is pressed`, async () => {
        const { field, input } = await mount(subject, subject.disabled)
        // Forced, because a pointer harness refuses to press a disabled control by default.
        await userEvent.click(input, { force: true })
        await userEvent.click(field, { position: besideText(field, input), force: true })
        await settle()
        expectClosed(input)
      })
    }

    for (const subject of [COMBOBOX, MULTI_SELECT]) {
      const { member } = subject

      it(`opens ${member}’s list on a press beside its text, and puts focus in the text`, async () => {
        const { field, input } = await mount(subject, subject.closed)
        await userEvent.click(field, { position: besideText(field, input) })
        await opened(input)
        expect(document.activeElement).toBe(input)
      })

      it(`takes typed text at once after a press on ${member}’s text, and filters the list by it`, async () => {
        const { input } = await mount(subject, subject.closed)
        await harness.click(input)
        await opened(input)
        await harness.keyboard('hopp')
        await harness.waitFor(() => {
          expect(input.value).toBe('hopp')
          const list = listOf(input)
          expect(list === null ? [] : optionsOf(list).map((option) => option.textContent)).toEqual([
            expect.stringContaining('Grace Hopper'),
          ])
        }, OPENS)
      })

      it(`leaves ${member}’s list open on a press on its open field, with no close between`, async () => {
        const { field, input } = await mount(subject, subject.closed)
        await harness.click(input)
        await opened(input)
        const expanded = watchExpanded(input)
        await harness.click(input)
        await userEvent.click(field, { position: besideText(field, input) })
        await settle()
        expect(expanded.read().every((value) => value === 'true')).toBe(true)
        expect(listOf(input)).not.toBeNull()
        expect(document.activeElement).toBe(input)
      })

      it(`leaves ${member}’s list open on a press on a field drawn open`, async () => {
        const { input } = await mount(subject, subject.open as string)
        await opened(input)
        const expanded = watchExpanded(input)
        await harness.click(input)
        await settle()
        expect(expanded.read().every((value) => value === 'true')).toBe(true)
        expect(listOf(input)).not.toBeNull()
      })

      it(`opens ${member}’s sheet on a tap on its text in a narrow window, with focus in the text`, async () => {
        await harness.viewport(PHONE.width, PHONE.height)
        const { input } = await mount(subject, subject.closed)
        await harness.click(input)
        await opened(input)
        await harness.waitFor(() => {
          if (document.querySelector('[data-presentation="sheet"]') === null) {
            throw new Error('the list is not in a sheet')
          }
        }, OPENS)
        expect(document.activeElement).toBe(input)
      })
    }

    it('shows every option on a press on a Combobox that shows its choice, as its chevron does', async () => {
      const chevron = async () => {
        const { field, input } = await mount(COMBOBOX, 'with value')
        const button = field.querySelector('button[aria-label="Show options"]')
        if (button === null) throw new Error('the Combobox drew no chevron')
        await harness.click(button)
        return optionsOf(await opened(input)).length
      }
      const shown = await chevron()
      expect(shown).toBeGreaterThan(1)
      const { input } = await mount(COMBOBOX, 'with value')
      await harness.click(input)
      const list = await opened(input)
      await harness.waitFor(() => expect(optionsOf(list)).toHaveLength(shown), OPENS)
    })

    it('opens a Combobox that holds a custom value on a press on its text', async () => {
      const { input } = await mount(COMBOBOX, 'custom value')
      await harness.click(input)
      await opened(input)
      expect(input.value).toBe('Quarterly review')
    })

    it('opens a full MultiSelect, whose text is read-only, on a press on its text', async () => {
      const { input } = await mount(
        MULTI_SELECT,
        'at max — the input goes read-only, unchecked options refuse',
        { defaultOpen: false },
      )
      expect(input.readOnly).toBe(true)
      expectClosed(input)
      await harness.click(input)
      await opened(input)
      expect(document.activeElement).toBe(input)
    })
  })
}
