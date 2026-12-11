import { render, screen, within } from '@testing-library/react'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'
import { transferListLaw } from '@polymorph/conformance/transfer-list'
import { assertGoverned } from '@polymorph/react'
import { FormField } from './FormField'
import { TransferList, type TransferListProps } from './TransferList'

/**
 * What a browser settles for TransferList: the names a screen reader hears, the
 * field's label, what a form posts, the layout at two widths and in a page read
 * right to left, and an agent's moves. What moves, the order of the value, the
 * commands, the selection and focus after a move and the announcement are the
 * law's (`@polymorph/conformance/transfer-list`), which this file calls for
 * React.
 */

beforeAll(installTestTheme)

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<TransferListProps>(true)
  })
})

transferListLaw({
  shell: 'React',
  async mount({ props, defaultValue, onChange }) {
    render(
      <TransferList
        aria-label="Columns"
        defaultValue={defaultValue}
        onChange={onChange}
        {...props}
      />,
    )
  },
})

const COLUMNS = [
  { value: 'id', label: 'Ticket number' },
  { value: 'subject', label: 'Subject' },
  { value: 'status', label: 'Status' },
  { value: 'assignee', label: 'Assignee', disabled: true },
]

describe('TransferList', () => {
  it('is a group of two lists of several choices, each named by its title and count', () => {
    render(<TransferList options={COLUMNS} defaultValue={['subject']} aria-label="Columns" />)
    const group = screen.getByRole('group', { name: 'Columns' })
    const available = within(group).getByRole('listbox', { name: 'Available 3' })
    const chosen = within(group).getByRole('listbox', { name: 'Chosen 1' })
    expect(available).toHaveAttribute('aria-multiselectable', 'true')
    expect(chosen).toHaveAttribute('aria-multiselectable', 'true')
    expect(within(chosen).getByRole('option', { name: 'Subject' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Add all' })).toBeEnabled()
  })

  it('says it in the words it is given', () => {
    render(
      <TransferList
        options={COLUMNS}
        aria-label="Columns"
        messages={{
          available: 'Hidden columns',
          chosen: 'Shown columns',
          add: 'Show',
          addAll: 'Show all',
          remove: 'Hide',
          removeAll: 'Hide all',
          chosenEmpty: 'No columns shown',
        }}
      />,
    )
    expect(screen.getByRole('listbox', { name: 'Hidden columns 4' })).toBeVisible()
    expect(screen.getByRole('listbox', { name: 'Shown columns 0' })).toHaveAccessibleDescription(
      'No columns shown',
    )
    for (const name of ['Show', 'Show all', 'Hide', 'Hide all']) {
      expect(screen.getByRole('button', { name })).toBeVisible()
    }
  })

  it('is named by the FormField label around it, and its chosen list is required and invalid', () => {
    render(
      <FormField label="Columns to export" description="One column each." required>
        <TransferList options={COLUMNS} invalid />
      </FormField>,
    )
    const group = screen.getByRole('group', { name: 'Columns to export' })
    expect(group).toHaveAccessibleDescription('One column each.')
    expect(group).toHaveAttribute('data-required')
    const chosen = within(group).getByRole('listbox', { name: 'Chosen 0' })
    expect(chosen).toHaveAttribute('aria-required', 'true')
    expect(chosen).toHaveAttribute('aria-invalid', 'true')
  })

  it('posts each chosen value under its name, in options order', async () => {
    const { container } = render(
      <form>
        <TransferList
          options={COLUMNS}
          defaultValue={['status', 'id']}
          name="columns"
          aria-label="Columns"
        />
      </form>,
    )
    const form = () => new FormData(container.querySelector('form') as HTMLFormElement)
    expect(form().getAll('columns')).toEqual(['id', 'status'])
    await userEvent.dblClick(screen.getByRole('option', { name: 'Subject' }))
    await vi.waitFor(() => expect(form().getAll('columns')).toEqual(['id', 'subject', 'status']))
  })

  it('shows the value the application holds, and reports a move without taking it', async () => {
    const onChange = vi.fn()
    render(
      <TransferList options={COLUMNS} value={['id']} onChange={onChange} aria-label="Columns" />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Add all' }))
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(['id', 'subject', 'status']))
    expect(screen.getByRole('listbox', { name: 'Chosen 1' })).toBeVisible()
  })

  it('puts the lists side by side, and stacks them in a narrow container with the arrows turned', () => {
    const { container } = render(
      <div>
        <div data-testid="wide" style={{ inlineSize: '48rem' }}>
          <TransferList options={COLUMNS} aria-label="Wide" />
        </div>
        <div data-testid="narrow" style={{ inlineSize: '20rem' }}>
          <TransferList options={COLUMNS} aria-label="Narrow" />
        </div>
      </div>,
    )
    const lists = (name: string) =>
      within(screen.getByRole('group', { name })).getAllByRole('listbox')
    const [wideAvailable, wideChosen] = lists('Wide').map((each) => each.getBoundingClientRect())
    expect(wideChosen!.left).toBeGreaterThan(wideAvailable!.right)
    expect(wideChosen!.top).toBe(wideAvailable!.top)
    expect(wideChosen!.height).toBe(wideAvailable!.height)
    const [narrowAvailable, narrowChosen] = lists('Narrow').map((each) =>
      each.getBoundingClientRect(),
    )
    expect(narrowChosen!.top).toBeGreaterThan(narrowAvailable!.bottom)
    expect(narrowChosen!.left).toBe(narrowAvailable!.left)
    const arrow = within(screen.getByRole('group', { name: 'Narrow' }))
      .getByRole('button', { name: 'Add' })
      .querySelector('svg') as SVGElement
    expect(getComputedStyle(arrow).transform).not.toBe('none')
    // Neither member is wider than its container.
    for (const group of container.querySelectorAll('[data-member="transfer-list"]')) {
      expect(group.scrollWidth).toBeLessThanOrEqual(group.clientWidth)
    }
  })

  it('puts the available list on the right and mirrors the arrows in a page read right to left', () => {
    render(
      <div dir="rtl" style={{ inlineSize: '48rem' }}>
        <TransferList options={COLUMNS} aria-label="Columns" />
      </div>,
    )
    const [available, chosen] = screen
      .getAllByRole('listbox')
      .map((each) => each.getBoundingClientRect())
    expect(available!.left).toBeGreaterThan(chosen!.right)
    // The arrow is the `next` role, which Icon mirrors itself.
    const arrow = screen.getByRole('button', { name: 'Add' }).querySelector('svg') as SVGElement
    expect(getComputedStyle(arrow).scale).toBe('-1 1')
  })

  it('lets an agent add and remove options, and lists its lists and commands as its own parts', async () => {
    const onChange = vi.fn()
    const bridge = createAgentBridge()
    try {
      render(
        <TransferList
          options={COLUMNS}
          defaultValue={['id']}
          onChange={onChange}
          aria-label="Columns"
        />,
      )
      const { members } = bridge.snapshot()
      expect(members.map((each) => each.member)).toEqual(['TransferList'])
      const [transfer] = members
      expect(transfer).toMatchObject({
        name: 'Columns',
        state: {
          value: ['id'],
          available: [
            { id: 'subject', label: 'Subject' },
            { id: 'status', label: 'Status' },
            { id: 'assignee', label: 'Assignee', disabled: true },
          ],
          chosen: [{ id: 'id', label: 'Ticket number' }],
        },
      })
      await bridge.act([{ id: transfer?.id, action: 'add', value: ['status', 'subject'] }])
      await vi.waitFor(() => expect(onChange).toHaveBeenLastCalledWith(['id', 'subject', 'status']))
      await bridge.act([{ id: transfer?.id, action: 'remove', value: ['id'] }])
      await vi.waitFor(() => expect(onChange).toHaveBeenLastCalledWith(['subject', 'status']))
      // A disabled option is refused, as a person cannot move it either.
      const { results } = await bridge.act([
        { id: transfer?.id, action: 'add', value: ['assignee'] },
      ])
      expect(results[0]?.ok).toBe(false)
      expect(onChange).toHaveBeenCalledTimes(2)
    } finally {
      bridge.dispose()
    }
  })
})
