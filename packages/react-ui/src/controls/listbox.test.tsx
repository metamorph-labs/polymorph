import { render, screen } from '@testing-library/react'
import { useState } from 'react'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { listboxLaw, type ListboxLawProps } from '@polymorph/conformance/listbox'
import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'
import { assertGoverned } from '@polymorph/react'
import { FormField } from './FormField'
import { Listbox, type ListboxProps } from './Listbox'

/**
 * What a browser settles for Listbox: the roles and names a screen reader
 * hears, the field's label, what a form posts, the empty list, where the focus
 * mark and the chosen fill are drawn, and an agent's actions. The keys, the
 * runs, select-all, the order a choice is reported in, the scroll position and
 * focus when an option leaves are the law's (`@polymorph/conformance/listbox`),
 * which this file calls for React.
 */

beforeAll(installTestTheme)

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<ListboxProps>(true)
  })
})

listboxLaw({
  shell: 'React',
  async mount({ props, multiple, defaultValue, onChange }) {
    let change: (next: Partial<ListboxLawProps>) => void = () => {}
    function Held() {
      const [held, setHeld] = useState(props)
      change = (next) => setHeld((was) => ({ ...was, ...next }))
      return multiple ? (
        <Listbox
          multiple
          aria-label="Columns"
          defaultValue={defaultValue as string[] | undefined}
          onChange={onChange}
          {...held}
        />
      ) : (
        <Listbox
          aria-label="Columns"
          defaultValue={defaultValue as string | undefined}
          onChange={onChange}
          {...held}
        />
      )
    }
    render(<Held />)
    return { set: (next) => change(next) }
  },
})

const VIEWS = [
  { value: 'open', label: 'Open tickets' },
  { value: 'mine', label: 'Assigned to me', description: 'Yours, newest first' },
  { value: 'solved', label: 'Solved this week', disabled: true },
]

describe('Listbox', () => {
  it('is a listbox named by its label, with options named by their labels and described by their second line', () => {
    render(<Listbox options={VIEWS} aria-label="Saved view" />)
    const list = screen.getByRole('listbox', { name: 'Saved view' })
    expect(list.hasAttribute('aria-multiselectable')).toBe(false)
    const mine = screen.getByRole('option', { name: 'Assigned to me' })
    expect(mine).toHaveAccessibleDescription('Yours, newest first')
    expect(screen.getByRole('option', { name: 'Solved this week' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('says it takes several choices', () => {
    render(<Listbox multiple options={VIEWS} aria-label="Views" />)
    expect(screen.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true')
  })

  it('is named by the FormField label around it, which names it by association', () => {
    render(
      <FormField label="Columns to export" description="One column each." required>
        <Listbox multiple options={VIEWS} />
      </FormField>,
    )
    const list = screen.getByRole('listbox', { name: 'Columns to export' })
    expect(list).toHaveAccessibleDescription('One column each.')
    expect(list).toHaveAttribute('aria-required', 'true')
  })

  it('announces its groups by their headings', () => {
    render(
      <Listbox
        options={[
          { label: 'Ticket', options: [{ value: 'id', label: 'Ticket number' }] },
          { label: 'People', options: [{ value: 'requester', label: 'Requester' }] },
        ]}
        aria-label="Column"
      />,
    )
    expect(screen.getByRole('group', { name: 'People' })).toContainElement(
      screen.getByRole('option', { name: 'Requester' }),
    )
  })

  it('marks the chosen option with a check as well as a fill', () => {
    render(<Listbox options={VIEWS} defaultValue="mine" aria-label="Saved view" />)
    const mine = screen.getByRole('option', { name: 'Assigned to me' })
    expect(mine).toHaveAttribute('aria-selected', 'true')
    expect(mine.querySelector('svg')).not.toBeNull()
    const open = screen.getByRole('option', { name: 'Open tickets' })
    expect(open.querySelector('svg')).toBeNull()
    expect(getComputedStyle(mine).backgroundColor).not.toBe(getComputedStyle(open).backgroundColor)
  })

  it('draws the focus mark on the option’s own edge', async () => {
    render(<Listbox options={VIEWS} aria-label="Saved view" />)
    screen.getByRole('option', { name: 'Assigned to me' }).focus()
    // A key moves focus, so the browser shows the mark as it does for a keyboard reader.
    await userEvent.keyboard('{ArrowUp}')
    const open = screen.getByRole('option', { name: 'Open tickets' })
    await vi.waitFor(() => expect(getComputedStyle(open).outlineStyle).toBe('solid'))
    const width = parseFloat(getComputedStyle(open).outlineWidth)
    expect(width).toBe(2)
    expect(parseFloat(getComputedStyle(open).outlineOffset)).toBe(-width)
  })

  it('says it is empty in the words it is given, and is still a tab stop', () => {
    render(
      <Listbox options={[]} messages={{ empty: 'No columns left' }} aria-label="Columns" />,
    )
    const list = screen.getByRole('listbox', { name: 'Columns' })
    expect(list).toHaveAccessibleDescription('No columns left')
    expect(list).toHaveAttribute('tabindex', '0')
    expect(screen.getByText('No columns left')).toBeVisible()
  })

  it('takes no focus and no press while disabled', async () => {
    const onChange = vi.fn()
    render(<Listbox disabled options={VIEWS} onChange={onChange} aria-label="Saved view" />)
    const list = screen.getByRole('listbox')
    expect(list).toHaveAttribute('aria-disabled', 'true')
    expect(list.querySelectorAll('[tabindex]')).toHaveLength(0)
    screen.getByRole('option', { name: 'Open tickets' }).click()
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('posts its value under its name: one value, or each chosen value', () => {
    const { container, rerender } = render(
      <form>
        <Listbox options={VIEWS} name="view" aria-label="Saved view" />
      </form>,
    )
    const form = () => new FormData(container.querySelector('form') as HTMLFormElement)
    expect(form().getAll('view')).toEqual([''])
    rerender(
      <form>
        <Listbox
          multiple
          options={VIEWS}
          value={['open', 'mine']}
          name="views"
          aria-label="Saved views"
        />
      </form>,
    )
    expect(form().getAll('views')).toEqual(['open', 'mine'])
  })

  it('shows the value the application holds, and reports a choice without taking it', async () => {
    const onChange = vi.fn()
    render(<Listbox options={VIEWS} value="open" onChange={onChange} aria-label="Saved view" />)
    screen.getByRole('option', { name: 'Assigned to me' }).click()
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith('mine'))
    expect(screen.getByRole('option', { name: 'Open tickets' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('lets an agent choose and toggle options through the member’s own path', async () => {
    const onChange = vi.fn()
    const bridge = createAgentBridge()
    try {
      render(<Listbox multiple options={VIEWS} onChange={onChange} aria-label="Saved views" />)
      const [list] = bridge.snapshot().members
      expect(list).toMatchObject({
        member: 'Listbox',
        name: 'Saved views',
        state: { value: [], multiple: true },
      })
      await bridge.act([{ id: list?.id, action: 'toggle', value: 'mine' }])
      await vi.waitFor(() => expect(onChange).toHaveBeenLastCalledWith(['mine']))
      await bridge.act([{ id: list?.id, action: 'choose', value: 'open' }])
      await vi.waitFor(() => expect(onChange).toHaveBeenLastCalledWith(['open', 'mine']))
      // A disabled option is refused, as a person's press on it does nothing.
      const { results } = await bridge.act([{ id: list?.id, action: 'choose', value: 'solved' }])
      expect(results[0]?.ok).toBe(false)
      expect(onChange).toHaveBeenCalledTimes(2)
    } finally {
      bridge.dispose()
    }
  })
})
