import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for Listbox's keyboard model and its choice
 * (`design/components/listbox.md`), which every web shell's Listbox test calls
 * with a mount of its own. The contract fence states the arrows, Home, End,
 * Space and Enter. Typeahead, Shift with an arrow or a press, Control or
 * Command with A, the order a choice is reported in, the scroll position and
 * where focus goes when the focused option leaves are not in its grammar, so
 * this law states them once for every shell.
 *
 * The list keeps its model in the document: one `tabindex="0"`, set after each
 * render. The law focuses an option from a script and reads
 * `document.activeElement`, because Tab does not stop on every element in
 * WebKit, and it waits for each reading, because a shell commits a change a
 * moment after the event.
 */

/** An option as the law passes it, in the shape of the member's `ListboxOption`. */
export interface ListboxLawOption {
  value: string
  label: string
  description?: string
  disabled?: boolean
}

/** What the law sets on the list after it mounts. */
export interface ListboxLawProps {
  options: ListboxLawOption[]
}

export interface ListboxLawMount {
  readonly props: ListboxLawProps
  readonly multiple: boolean
  readonly defaultValue: string | string[] | undefined
  readonly onChange: (value: string | string[]) => void
}

export interface MountedListbox {
  /** Sets props on the list, as its parent's state would. */
  set(next: Partial<ListboxLawProps>): void | Promise<void>
}

export interface ListboxLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** Mounts a Listbox labelled `Columns` with the props and handler given. */
  mount(options: ListboxLawMount): Promise<MountedListbox>
}

/** Six columns. Requester is disabled, between two enabled options. */
const COLUMNS: ListboxLawOption[] = [
  { value: 'id', label: 'Ticket number' },
  { value: 'subject', label: 'Subject' },
  { value: 'status', label: 'Status' },
  { value: 'requester', label: 'Requester', disabled: true },
  { value: 'assignee', label: 'Assignee' },
  { value: 'updated', label: 'Last updated' },
]

/** Twenty options, more than the list shows before it scrolls. */
const MANY: ListboxLawOption[] = Array.from({ length: 20 }, (_, at) => ({
  value: `region-${at + 1}`,
  label: `Region ${at + 1}`,
}))

const list = () => document.querySelector<HTMLElement>('[role="listbox"]') as HTMLElement

/** An option as it is drawn now: a shell may draw an option again as a new element. */
const option = (value: string) =>
  list().querySelector<HTMLElement>(`[data-listbox-option="${value}"]`) as HTMLElement

/** What has focus, as an option's value, or `null` outside the list. */
function focused(): string | null {
  const active = document.activeElement
  if (active === null || !list().contains(active)) return null
  return active.getAttribute('data-listbox-option')
}

/** The values of the options with `tabindex="0"`. */
const stops = () =>
  [...list().querySelectorAll('[role="option"][tabindex="0"]')].map((each) =>
    each.getAttribute('data-listbox-option'),
  )

/** The values of the options the list shows as chosen. */
const chosen = () =>
  [...list().querySelectorAll('[role="option"][aria-selected="true"]')].map((each) =>
    each.getAttribute('data-listbox-option'),
  )

/** Two frames, in which a list that moves focus after a change has moved it. */
const frames = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )

export function listboxLaw({ shell, mount }: ListboxLaw): void {
  describe(`${shell} Listbox — keys, typeahead, runs, select-all, order and scroll`, () => {
    beforeAll(installTestTheme)

    let host: HTMLElement | null = null
    afterEach(() => {
      host?.remove()
      host = null
    })

    async function columns({
      options = COLUMNS,
      multiple = false,
      defaultValue,
    }: {
      options?: ListboxLawOption[]
      multiple?: boolean
      defaultValue?: string | string[]
    } = {}) {
      const onChange = vi.fn<(value: string | string[]) => void>()
      const mounted = await mount({ props: { options }, multiple, defaultValue, onChange })
      // The list sets its tab stop after it mounts.
      await vi.waitFor(() => expect(stops()).toHaveLength(1))
      return { set: mounted.set.bind(mounted), onChange }
    }

    async function focus(element: HTMLElement) {
      element.focus()
      await vi.waitFor(() => expect(document.activeElement).toBe(element))
    }

    const key = async (name: string) => {
      await userEvent.keyboard(name)
    }

    /* ---------------------------------------------------------------------- */
    /* One tab stop                                                           */
    /* ---------------------------------------------------------------------- */

    it('has one tab stop, on the first option, and none on a disabled option', async () => {
      await columns()
      expect(stops()).toEqual(['id'])
      expect(option('subject').getAttribute('tabindex')).toBe('-1')
      expect(option('requester').hasAttribute('tabindex')).toBe(false)
    })

    it('puts the tab stop on the first chosen option until focus has been in the list', async () => {
      await columns({ multiple: true, defaultValue: ['status', 'updated'] })
      expect(stops()).toEqual(['status'])
    })

    /* ---------------------------------------------------------------------- */
    /* Moving                                                                 */
    /* ---------------------------------------------------------------------- */

    it('moves with the arrows, Home and End, passes over a disabled option, and chooses nothing', async () => {
      const { onChange } = await columns()
      await focus(option('id'))
      for (const value of ['subject', 'status', 'assignee', 'updated', 'updated']) {
        await key('{ArrowDown}')
        await vi.waitFor(() => expect(focused()).toBe(value))
      }
      await key('{ArrowUp}')
      await vi.waitFor(() => expect(focused()).toBe('assignee'))
      await key('{ArrowUp}')
      await vi.waitFor(() => expect(focused()).toBe('status'))
      await key('{Home}')
      await vi.waitFor(() => expect(focused()).toBe('id'))
      await key('{End}')
      await vi.waitFor(() => expect(focused()).toBe('updated'))
      expect(stops()).toEqual(['updated'])
      expect(onChange).not.toHaveBeenCalled()
    })

    it('moves to the next option whose label begins with the letters typed', async () => {
      await columns()
      await focus(option('id'))
      await key('s')
      await vi.waitFor(() => expect(focused()).toBe('subject'))
      // The same letter again steps to the next option that begins with it.
      await key('s')
      await vi.waitFor(() => expect(focused()).toBe('status'))
      await new Promise((resolve) => setTimeout(resolve, 600))
      // After a pause the letters start again, and several letters spell a label.
      await key('la')
      await vi.waitFor(() => expect(focused()).toBe('updated'))
      // A disabled option is never found.
      await new Promise((resolve) => setTimeout(resolve, 600))
      await key('r')
      await frames()
      expect(focused()).toBe('updated')
    })

    it('keeps the option focus moves to in view, scrolling the list and not the page', async () => {
      await columns({ options: MANY })
      const box = list()
      const page = document.scrollingElement?.scrollTop ?? 0
      await focus(option('region-1'))
      await key('{End}')
      await vi.waitFor(() => expect(focused()).toBe('region-20'))
      const last = option('region-20')
      await vi.waitFor(() =>
        expect(last.offsetTop + last.offsetHeight).toBeLessThanOrEqual(
          box.scrollTop + box.clientHeight + 1,
        ),
      )
      expect(box.scrollTop).toBeGreaterThan(0)
      expect(document.scrollingElement?.scrollTop ?? 0).toBe(page)
      await key('{Home}')
      await vi.waitFor(() => expect(box.scrollTop).toBeLessThanOrEqual(1))
    })

    it('opens with a chosen option below the fold in view', async () => {
      await columns({ options: MANY, defaultValue: 'region-18' })
      const box = list()
      const chosenOption = option('region-18')
      await vi.waitFor(() => {
        expect(box.scrollTop).toBeGreaterThan(0)
        expect(chosenOption.offsetTop + chosenOption.offsetHeight).toBeLessThanOrEqual(
          box.scrollTop + box.clientHeight + 1,
        )
      })
    })

    /* ---------------------------------------------------------------------- */
    /* One choice                                                             */
    /* ---------------------------------------------------------------------- */

    it('chooses one option with Space, Enter or a press, and reports a choice once', async () => {
      const { onChange } = await columns()
      await focus(option('subject'))
      await key(' ')
      await vi.waitFor(() => expect(chosen()).toEqual(['subject']))
      expect(onChange).toHaveBeenLastCalledWith('subject')

      await key('{ArrowDown}')
      await key('{Enter}')
      await vi.waitFor(() => expect(chosen()).toEqual(['status']))
      expect(onChange).toHaveBeenLastCalledWith('status')

      await userEvent.click(option('updated'))
      await vi.waitFor(() => expect(chosen()).toEqual(['updated']))
      expect(focused()).toBe('updated')

      // Choosing the chosen option again reports nothing, and a reader cannot let it go.
      await key(' ')
      await frames()
      expect(onChange).toHaveBeenCalledTimes(3)
      expect(chosen()).toEqual(['updated'])
    })

    it('takes no press on a disabled option', async () => {
      const { onChange } = await columns()
      // Dispatched, because a pointer will not press an element that says it is disabled.
      option('requester').click()
      await frames()
      expect(onChange).not.toHaveBeenCalled()
    })

    /* ---------------------------------------------------------------------- */
    /* Several choices                                                        */
    /* ---------------------------------------------------------------------- */

    it('toggles an option with Space or a press, and reports the values in options order', async () => {
      const { onChange } = await columns({ multiple: true })
      await focus(option('status'))
      await key(' ')
      await vi.waitFor(() => expect(chosen()).toEqual(['status']))
      await userEvent.click(option('id'))
      await vi.waitFor(() => expect(chosen()).toEqual(['id', 'status']))
      expect(onChange).toHaveBeenLastCalledWith(['id', 'status'])
      // Space lets go of a chosen option and keeps the others, as a press does.
      await focus(option('status'))
      await key(' ')
      await vi.waitFor(() => expect(chosen()).toEqual(['id']))
      expect(onChange).toHaveBeenLastCalledWith(['id'])
      await userEvent.click(option('id'))
      await vi.waitFor(() => expect(chosen()).toEqual([]))
      expect(onChange).toHaveBeenLastCalledWith([])
    })

    it('leaves Enter to the page around a list of several choices', async () => {
      const { onChange } = await columns({ multiple: true })
      await focus(option('subject'))
      await key('{Enter}')
      await frames()
      expect(onChange).not.toHaveBeenCalled()
      expect(chosen()).toEqual([])
    })

    it('chooses the run from the anchor with Shift and an arrow, passing over a disabled option', async () => {
      const { onChange } = await columns({ multiple: true })
      await focus(option('subject'))
      await key('{Shift>}{ArrowDown}{ArrowDown}{/Shift}')
      await vi.waitFor(() => expect(chosen()).toEqual(['subject', 'status', 'assignee']))
      expect(focused()).toBe('assignee')
      expect(onChange).toHaveBeenLastCalledWith(['subject', 'status', 'assignee'])
    })

    it('chooses the run from the option last toggled to the one pressed with Shift', async () => {
      const { onChange } = await columns({ multiple: true })
      await userEvent.click(option('id'))
      await userEvent.click(option('assignee'), { modifiers: ['Shift'] })
      await vi.waitFor(() => expect(chosen()).toEqual(['id', 'subject', 'status', 'assignee']))
      expect(onChange).toHaveBeenLastCalledWith(['id', 'subject', 'status', 'assignee'])
    })

    it('chooses every enabled option with Control and A, and none once every one is chosen', async () => {
      const { onChange } = await columns({ multiple: true })
      await focus(option('id'))
      await key('{Control>}a{/Control}')
      await vi.waitFor(() =>
        expect(chosen()).toEqual(['id', 'subject', 'status', 'assignee', 'updated']),
      )
      expect(onChange).toHaveBeenLastCalledWith(['id', 'subject', 'status', 'assignee', 'updated'])
      await key('{Control>}a{/Control}')
      await vi.waitFor(() => expect(chosen()).toEqual([]))
      expect(onChange).toHaveBeenLastCalledWith([])
    })

    it('keeps a disabled option as it was when every option is chosen', async () => {
      await columns({ multiple: true, defaultValue: ['requester'] })
      await focus(option('id'))
      await key('{Control>}a{/Control}')
      await vi.waitFor(() => expect(chosen()).toHaveLength(6))
      await key('{Control>}a{/Control}')
      await vi.waitFor(() => expect(chosen()).toEqual(['requester']))
    })

    /* ---------------------------------------------------------------------- */
    /* Options that leave                                                     */
    /* ---------------------------------------------------------------------- */

    it('keeps focus in the list when the focused option leaves, on the option in its place', async () => {
      const { set } = await columns({ multiple: true })
      await focus(option('status'))
      await set({ options: COLUMNS.filter((each) => each.value !== 'status') })
      await vi.waitFor(() => expect(focused()).toBe('assignee'))
      expect(stops()).toEqual(['assignee'])
    })
  })
}
