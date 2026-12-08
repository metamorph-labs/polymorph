import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for TransferList's moves (`design/components/transfer-list.md`),
 * which every web shell's TransferList test calls with a mount of its own. The
 * contract fence states the roles, a press on a command and Enter on an option.
 * What moves, the order the value is reported in, which commands are disabled,
 * the selection and the focus after a move, the announcement, a double press
 * and a disabled option that never moves are not in its grammar, so this law
 * states them once for every shell.
 *
 * Each list is a Listbox, so its keys are Listbox's law. The law focuses an
 * option from a script and waits for each reading, because a shell commits a
 * change a moment after the event.
 */

/** An option as the law passes it, in the shape of the member's `ListboxOption`. */
export interface TransferListLawOption {
  value: string
  label: string
  disabled?: boolean
}

export interface TransferListLawMount {
  readonly props: { options: TransferListLawOption[]; disabled?: boolean }
  readonly defaultValue: string[] | undefined
  readonly onChange: (values: string[]) => void
}

export interface TransferListLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** Mounts a TransferList labelled `Columns` with the props and handler given. */
  mount(options: TransferListLawMount): Promise<void>
}

/** Six columns. Requester is disabled, between two enabled options. */
const COLUMNS: TransferListLawOption[] = [
  { value: 'id', label: 'Ticket number' },
  { value: 'subject', label: 'Subject' },
  { value: 'status', label: 'Status' },
  { value: 'requester', label: 'Requester', disabled: true },
  { value: 'assignee', label: 'Assignee' },
  { value: 'updated', label: 'Last updated' },
]

type Side = 'available' | 'chosen'

const list = (side: Side) =>
  document.querySelector<HTMLElement>(
    `[data-transfer-list-part="${side}"] [role="listbox"]`,
  ) as HTMLElement

/** An option as it is drawn now: a shell may draw an option again as a new element. */
const option = (side: Side, value: string) =>
  list(side).querySelector<HTMLElement>(`[data-listbox-option="${value}"]`) as HTMLElement

/** The values of the options a list holds, in the order it draws them. */
const holds = (side: Side) =>
  [...list(side).querySelectorAll('[role="option"]')].map((each) =>
    each.getAttribute('data-listbox-option'),
  )

/** The values of the options a list shows as selected. */
const selected = (side: Side) =>
  [...list(side).querySelectorAll('[role="option"][aria-selected="true"]')].map((each) =>
    each.getAttribute('data-listbox-option'),
  )

const command = (part: 'add' | 'add-all' | 'remove' | 'remove-all') =>
  document.querySelector<HTMLButtonElement>(
    `[data-transfer-list-part="${part}"] button`,
  ) as HTMLButtonElement

/** The name of an element its `aria-labelledby` gives it. */
const nameOf = (element: Element) =>
  (element.getAttribute('aria-labelledby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
    .join(' ')

const status = () =>
  document.querySelector('[data-member="transfer-list"] [role="status"]')?.textContent ?? ''

/** Where focus is, as `<side>:<value>`, or `null` outside the lists' options. */
function focused(): string | null {
  const active = document.activeElement
  const value = active?.getAttribute('data-listbox-option')
  if (active === null || value === null || value === undefined) return null
  return `${list('available').contains(active) ? 'available' : 'chosen'}:${value}`
}

export function transferListLaw({ shell, mount }: TransferListLaw): void {
  describe(`${shell} TransferList — moves, order, commands, focus and announcements`, () => {
    beforeAll(installTestTheme)

    async function columns({
      defaultValue,
      disabled,
    }: { defaultValue?: string[]; disabled?: boolean } = {}) {
      const onChange = vi.fn<(values: string[]) => void>()
      await mount({
        props: { options: COLUMNS, ...(disabled === undefined ? {} : { disabled }) },
        defaultValue,
        onChange,
      })
      await vi.waitFor(() => expect(list('available')).not.toBeNull())
      return { onChange }
    }

    async function focus(element: HTMLElement) {
      element.focus()
      await vi.waitFor(() => expect(document.activeElement).toBe(element))
    }

    it('names each list by its title and its count, and holds the chosen options in options order', async () => {
      await columns({ defaultValue: ['updated', 'subject'] })
      expect(nameOf(list('available'))).toBe('Available 4')
      expect(nameOf(list('chosen'))).toBe('Chosen 2')
      expect(holds('available')).toEqual(['id', 'status', 'requester', 'assignee'])
      expect(holds('chosen')).toEqual(['subject', 'updated'])
    })

    it('disables each command while it has nothing to move', async () => {
      await columns()
      expect(command('add').disabled).toBe(true)
      expect(command('add-all').disabled).toBe(false)
      expect(command('remove').disabled).toBe(true)
      expect(command('remove-all').disabled).toBe(true)
      await userEvent.click(option('available', 'subject'))
      await vi.waitFor(() => expect(command('add').disabled).toBe(false))
    })

    it('adds the selected options, reports the value in options order and announces the move', async () => {
      const { onChange } = await columns({ defaultValue: ['subject'] })
      await userEvent.click(option('available', 'updated'))
      await userEvent.click(option('available', 'id'))
      await vi.waitFor(() => expect(selected('available')).toEqual(['id', 'updated']))
      // Add is pressed from the keyboard, with focus on it. WebKit on macOS gives a button no
      // focus when a mouse presses it, so a mouse press there leaves nothing to move focus from.
      await focus(command('add'))
      await userEvent.keyboard('{Enter}')
      await vi.waitFor(() => expect(holds('chosen')).toEqual(['id', 'subject', 'updated']))
      expect(onChange).toHaveBeenCalledTimes(1)
      expect(onChange).toHaveBeenLastCalledWith(['id', 'subject', 'updated'])
      // The moved options are selected where they land, so Remove undoes the move at once.
      expect(selected('chosen')).toEqual(['id', 'updated'])
      expect(selected('available')).toEqual([])
      expect(command('remove').disabled).toBe(false)
      await vi.waitFor(() => expect(status()).toContain('2 added'))
      // Add has nothing more to move, so focus goes to the first moved option.
      await vi.waitFor(() => expect(focused()).toBe('chosen:id'))
    })

    it('removes the selected options back to their place among the available ones', async () => {
      const { onChange } = await columns({ defaultValue: ['id', 'subject', 'status'] })
      await userEvent.click(option('chosen', 'subject'))
      await userEvent.click(command('remove'))
      await vi.waitFor(() =>
        expect(holds('available')).toEqual(['subject', 'requester', 'assignee', 'updated']),
      )
      expect(onChange).toHaveBeenLastCalledWith(['id', 'status'])
      await vi.waitFor(() => expect(status()).toContain('Subject removed'))
    })

    it('moves the option Enter is pressed on, and keeps focus in the list at its place', async () => {
      const { onChange } = await columns()
      await focus(option('available', 'subject'))
      await userEvent.keyboard('{Enter}')
      await vi.waitFor(() => expect(holds('chosen')).toEqual(['subject']))
      expect(onChange).toHaveBeenLastCalledWith(['subject'])
      await vi.waitFor(() => expect(focused()).toBe('available:status'))
      await vi.waitFor(() => expect(status()).toContain('Subject added'))
      await userEvent.keyboard('{Enter}')
      await vi.waitFor(() => expect(onChange).toHaveBeenLastCalledWith(['subject', 'status']))
    })

    it('sends focus to the moved option when the list it left is empty', async () => {
      await columns({ defaultValue: ['id', 'subject', 'status', 'requester', 'assignee'] })
      await focus(option('available', 'updated'))
      await userEvent.keyboard('{Enter}')
      await vi.waitFor(() => expect(holds('available')).toEqual([]))
      await vi.waitFor(() => expect(focused()).toBe('chosen:updated'))
    })

    it('moves the option a double press is on', async () => {
      const { onChange } = await columns({ defaultValue: ['id'] })
      await userEvent.dblClick(option('chosen', 'id'))
      await vi.waitFor(() => expect(holds('chosen')).toEqual([]))
      expect(onChange).toHaveBeenLastCalledWith([])
    })

    it('adds and removes all but a disabled option, which stays where it is', async () => {
      const { onChange } = await columns({ defaultValue: [] })
      await userEvent.click(command('add-all'))
      await vi.waitFor(() =>
        expect(holds('chosen')).toEqual(['id', 'subject', 'status', 'assignee', 'updated']),
      )
      expect(holds('available')).toEqual(['requester'])
      expect(onChange).toHaveBeenLastCalledWith(['id', 'subject', 'status', 'assignee', 'updated'])
      await vi.waitFor(() => expect(command('add-all').disabled).toBe(true))
      await userEvent.click(command('remove-all'))
      await vi.waitFor(() => expect(holds('chosen')).toEqual([]))
      expect(onChange).toHaveBeenCalledTimes(2)
      expect(onChange).toHaveBeenLastCalledWith([])
    })

    it('keeps a chosen disabled option chosen', async () => {
      const { onChange } = await columns({ defaultValue: ['requester', 'assignee'] })
      await userEvent.click(command('remove-all'))
      await vi.waitFor(() => expect(holds('chosen')).toEqual(['requester']))
      expect(onChange).toHaveBeenLastCalledWith(['requester'])
      await vi.waitFor(() => expect(command('remove-all').disabled).toBe(true))
      // Enter and a double press on it move nothing.
      option('chosen', 'requester').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
      expect(onChange).toHaveBeenCalledTimes(1)
    })

    it('moves nothing while it is disabled', async () => {
      const { onChange } = await columns({ defaultValue: ['subject'], disabled: true })
      for (const part of ['add', 'add-all', 'remove', 'remove-all'] as const) {
        expect(command(part).disabled).toBe(true)
      }
      option('available', 'id').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
      option('chosen', 'subject').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(onChange).not.toHaveBeenCalled()
      expect(holds('chosen')).toEqual(['subject'])
    })
  })
}
