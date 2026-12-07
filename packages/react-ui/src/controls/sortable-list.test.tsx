import { render, screen } from '@testing-library/react'
import { useState } from 'react'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'
import { Button } from './Button'
import { SortableList, type SortableListItem, type SortableListProps } from './SortableList'

/**
 * SortableList in a real browser, where a row has a height and a pointer a position.
 *
 * The claims: each of the three ways to move a row (a pointer drag of the handle, the keys on
 * the handle, and a press on the handle and then on the held row's Buttons) ends in one
 * `onChange` with the new order of ids; Escape puts a row back; a press outside the held row
 * and focus leaving the list drop it; the live region says each step; a drag scrolls the region
 * it is near the edge of; rows of different heights land where they are laid out; the dropped
 * row starts its landing where the pointer left it, so nothing jumps; a caller that keeps its
 * order sees the rows go back; and an agent reads the order and moves a row.
 *
 * Pointer drags are dispatched as pointer events in steps, each at a point computed from the
 * rows' boxes, and every assertion waits for the settled state rather than for time.
 */

beforeAll(installTestTheme)

const COLUMNS: SortableListItem[] = [
  { id: 'name', title: 'Name' },
  { id: 'status', title: 'Status' },
  { id: 'owner', title: 'Owner' },
  { id: 'priority', title: 'Priority' },
  { id: 'updated', title: 'Last updated' },
]

const ids = () =>
  Array.from(document.querySelectorAll('[data-sortable-item]')).map((row) =>
    row.getAttribute('data-sortable-item'),
  )

const handle = (title: string) => screen.getByRole('button', { name: `Move ${title}` })
const row = (id: string) =>
  document.querySelector<HTMLElement>(`[data-sortable-item="${id}"]`) as HTMLElement
const status = () => screen.getByRole('status')

function mount(props: Partial<SortableListProps> = {}) {
  const onChange = vi.fn()
  const result = render(
    <div style={{ inlineSize: '480px' }}>
      <SortableList label="Column order" items={COLUMNS} onChange={onChange} {...props} />
    </div>,
  )
  return { onChange, ...result }
}

/** A pointer event at a point, from the primary mouse button. */
function pointer(type: string, target: Element, x: number, y: number) {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      button: type === 'pointermove' ? -1 : 0,
      buttons: type === 'pointerup' ? 0 : 1,
      clientX: x,
      clientY: y,
    }),
  )
}

/** Presses a row's handle and moves the pointer to `y` in steps, without letting go. */
function dragTo(grip: Element, y: number, steps = 6) {
  const box = grip.getBoundingClientRect()
  const x = box.left + box.width / 2
  const from = box.top + box.height / 2
  pointer('pointerdown', grip, x, from)
  for (let index = 1; index <= steps; index += 1) {
    pointer('pointermove', grip, x, from + ((y - from) * index) / steps)
  }
  return { x, y }
}

/** The middle of a row on the block axis, where it is drawn now. */
const middle = (id: string) => {
  const box = row(id).getBoundingClientRect()
  return box.top + box.height / 2
}

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<SortableListProps>(true)
  })
})

describe('the rows', () => {
  it('draws the items in their order, each with a named handle that says how it is used', () => {
    mount()
    expect(ids()).toEqual(['name', 'status', 'owner', 'priority', 'updated'])
    expect(screen.getByRole('list', { name: 'Column order' })).toBeTruthy()
    const grip = handle('Status')
    expect(grip.getAttribute('aria-pressed')).toBe('false')
    const described = document.getElementById(grip.getAttribute('aria-describedby') ?? '')
    expect(described?.textContent).toMatch(/Space or Enter/)
  })

  it('draws the order the caller holds, and the items it leaves out after it', () => {
    mount({ value: ['updated', 'owner', 'nobody'] })
    expect(ids()).toEqual(['updated', 'owner', 'name', 'status', 'priority'])
  })

  it('draws nothing for no items', () => {
    const { container } = mount({ items: [] })
    expect(container.querySelector('[data-member="sortable-list"]')).toBeNull()
  })
})

describe('the keys', () => {
  it('lifts with Enter, moves with the arrows, drops with Enter, and says each step', async () => {
    const { onChange } = mount()
    handle('Name').focus()
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(handle('Name').getAttribute('aria-pressed')).toBe('true'))
    expect(status().textContent).toBe('Name lifted, position 1 of 5.')
    expect(row('name').hasAttribute('data-lifted')).toBe(true)

    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    await vi.waitFor(() => expect(status().textContent).toBe('Name moved to position 3 of 5.'))
    // Nothing in the document moves while the row is held.
    expect(ids()).toEqual(['name', 'status', 'owner', 'priority', 'updated'])
    expect(onChange).not.toHaveBeenCalled()

    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() =>
      expect(ids()).toEqual(['status', 'owner', 'name', 'priority', 'updated']),
    )
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(['status', 'owner', 'name', 'priority', 'updated'])
    expect(status().textContent).toBe('Name dropped at position 3 of 5.')
    await vi.waitFor(() => expect(document.activeElement).toBe(handle('Name')))
    expect(handle('Name').getAttribute('aria-pressed')).toBe('false')
  })

  it('lifts and drops with Space, and goes to the ends with Home and End', async () => {
    const { onChange } = mount()
    handle('Owner').focus()
    await userEvent.keyboard(' ')
    await vi.waitFor(() => expect(handle('Owner').getAttribute('aria-pressed')).toBe('true'))
    await userEvent.keyboard('{End}')
    await vi.waitFor(() => expect(status().textContent).toBe('Owner moved to position 5 of 5.'))
    await userEvent.keyboard('{Home}')
    await vi.waitFor(() => expect(status().textContent).toBe('Owner moved to position 1 of 5.'))
    await userEvent.keyboard(' ')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange).toHaveBeenCalledWith(['owner', 'name', 'status', 'priority', 'updated'])
  })

  it('puts the row back with Escape and reports no order', async () => {
    const { onChange } = mount()
    handle('Name').focus()
    await userEvent.keyboard('{Enter}{ArrowDown}{ArrowDown}')
    await vi.waitFor(() => expect(status().textContent).toBe('Name moved to position 3 of 5.'))
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(status().textContent).toBe('Name put back at position 1 of 5.'))
    expect(handle('Name').getAttribute('aria-pressed')).toBe('false')
    expect(onChange).not.toHaveBeenCalled()
    // The rows go back to where they are laid out.
    await vi.waitFor(() => expect(row('status').style.translate).toBe(''))
    expect(ids()).toEqual(['name', 'status', 'owner', 'priority', 'updated'])
  })

  it('does nothing with the arrows while no row is held', async () => {
    const { onChange } = mount()
    handle('Name').focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(handle('Name').getAttribute('aria-pressed')).toBe('false')
    expect(status().textContent).toBe('')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('drops the held row when focus leaves the list', async () => {
    const onChange = vi.fn()
    render(
      <>
        <SortableList label="Column order" items={COLUMNS} onChange={onChange} />
        <Button label="After the list" />
      </>,
    )
    handle('Last updated').focus()
    await userEvent.keyboard('{Enter}{ArrowUp}')
    await vi.waitFor(() =>
      expect(status().textContent).toBe('Last updated moved to position 4 of 5.'),
    )
    screen.getByRole('button', { name: 'After the list' }).focus()
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange).toHaveBeenCalledWith(['name', 'status', 'owner', 'updated', 'priority'])
  })
})

describe('a press without a drag', () => {
  it('lifts the row and draws Move up and Move down, which move it one place', async () => {
    const { onChange } = mount()
    await userEvent.click(handle('Status'))
    const down = await screen.findByRole('button', { name: 'Move down' })
    const up = screen.getByRole('button', { name: 'Move up' })
    expect(row('status').contains(down)).toBe(true)
    expect(status().textContent).toBe('Status lifted, position 2 of 5.')

    await userEvent.click(down)
    await vi.waitFor(() => expect(status().textContent).toBe('Status moved to position 3 of 5.'))
    await userEvent.click(up)
    await vi.waitFor(() => expect(status().textContent).toBe('Status moved to position 2 of 5.'))
    await userEvent.click(up)
    await vi.waitFor(() => expect(status().textContent).toBe('Status moved to position 1 of 5.'))
    // At the top, Move up is disabled.
    expect((screen.getByRole('button', { name: 'Move up' }) as HTMLButtonElement).disabled).toBe(
      true,
    )

    await userEvent.click(handle('Status'))
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange).toHaveBeenCalledWith(['status', 'name', 'owner', 'priority', 'updated'])
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Move down' })).toBeNull())
  })

  it('drops the held row on a press outside it', async () => {
    const onChange = vi.fn()
    render(
      <>
        <SortableList label="Column order" items={COLUMNS} onChange={onChange} />
        <Button label="Elsewhere" />
      </>,
    )
    await userEvent.click(handle('Name'))
    await userEvent.click(await screen.findByRole('button', { name: 'Move down' }))
    await vi.waitFor(() => expect(status().textContent).toBe('Name moved to position 2 of 5.'))
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange).toHaveBeenCalledWith(['status', 'name', 'owner', 'priority', 'updated'])
  })
})

describe('a pointer drag', () => {
  it('moves the row under the pointer, shows where it lands, and reports the order on release', async () => {
    const { onChange } = mount()
    const grip = handle('Name')
    const target = middle('owner') + 4
    const { x, y } = dragTo(grip, target)

    await vi.waitFor(() => expect(row('name').hasAttribute('data-dragging')).toBe(true))
    await vi.waitFor(() => expect(status().textContent).toBe('Name moved to position 3 of 5.'))
    // A dragging row draws no Buttons, and the slot is drawn where it will land.
    expect(screen.queryByRole('button', { name: 'Move up' })).toBeNull()
    const slot = document.querySelector('[data-visible]')
    expect(slot).not.toBeNull()
    expect(onChange).not.toHaveBeenCalled()

    pointer('pointerup', grip, x, y)
    await vi.waitFor(() =>
      expect(ids()).toEqual(['status', 'owner', 'name', 'priority', 'updated']),
    )
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(['status', 'owner', 'name', 'priority', 'updated'])
    expect(status().textContent).toBe('Name dropped at position 3 of 5.')
    expect(document.querySelector('[data-visible]')).toBeNull()
  })

  it('starts the landing where the pointer left the row, so nothing jumps', async () => {
    mount()
    const grip = handle('Name')
    const { x, y } = dragTo(grip, middle('priority') + 4)
    await vi.waitFor(() => expect(status().textContent).toBe('Name moved to position 4 of 5.'))
    const before = row('name').getBoundingClientRect().top

    // Read where the row is drawn when the new order lands in the document, before a frame.
    const list = row('name').parentElement as HTMLElement
    const drawn = new Promise<number>((resolve) => {
      const observer = new MutationObserver(() => {
        observer.disconnect()
        resolve(row('name').getBoundingClientRect().top)
      })
      observer.observe(list, { childList: true })
    })
    pointer('pointerup', grip, x, y)
    expect(Math.abs((await drawn) - before)).toBeLessThan(1.5)
    // And it lands where it is laid out.
    await vi.waitFor(() => expect(row('name').style.translate).toBe(''))
  })

  it('does not start a drag for a press that moves less than a few pixels', async () => {
    const { onChange } = mount()
    const grip = handle('Name')
    const box = grip.getBoundingClientRect()
    pointer('pointerdown', grip, box.left + 4, box.top + 4)
    pointer('pointermove', grip, box.left + 5, box.top + 6)
    pointer('pointerup', grip, box.left + 5, box.top + 6)
    expect(row('name').hasAttribute('data-dragging')).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('puts the row back when the pointer is cancelled', async () => {
    const { onChange } = mount()
    const grip = handle('Name')
    const { x, y } = dragTo(grip, middle('owner') + 4)
    await vi.waitFor(() => expect(status().textContent).toBe('Name moved to position 3 of 5.'))
    pointer('pointercancel', grip, x, y)
    await vi.waitFor(() => expect(status().textContent).toBe('Name put back at position 1 of 5.'))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('places a tall row by the rows it passes, not by its own height', async () => {
    const items: SortableListItem[] = [
      {
        id: 'tall',
        title: 'Tall',
        description:
          'A description long enough to take two lines in a narrow list, so this row is taller than the others.',
      },
      { id: 'a', title: 'A' },
      { id: 'b', title: 'B' },
      { id: 'c', title: 'C' },
    ]
    render(
      <div style={{ inlineSize: '320px' }}>
        <SortableList label="Mixed" items={items} />
      </div>,
    )
    expect(row('tall').offsetHeight).toBeGreaterThan(row('a').offsetHeight)
    handle('Tall').focus()
    await userEvent.keyboard('{Enter}{ArrowDown}{ArrowDown}')
    await vi.waitFor(() => expect(status().textContent).toBe('Tall moved to position 3 of 4.'))
    // Held at place 3, the tall row's foot is where B's foot is laid out, and A and B have
    // moved up by the tall row's height.
    const tall = row('tall')
    const b = row('b')
    await vi.waitFor(() => {
      expect(
        Math.abs(tall.getBoundingClientRect().bottom - (b.offsetTop + b.offsetHeight + listTop(b))),
      ).toBeLessThan(1.5)
      expect(Math.abs(row('a').getBoundingClientRect().top - listTop(b))).toBeLessThan(1.5)
    })
  })
})

/** Where the list's box starts on the viewport, which its rows' offsets are measured from. */
const listTop = (item: HTMLElement) =>
  (item.parentElement as HTMLElement).getBoundingClientRect().top

describe('a caller that holds the order', () => {
  it('draws the order it is given, and the rows go back when the caller keeps its order', async () => {
    const onChange = vi.fn()
    render(<SortableList label="Column order" items={COLUMNS} value={ids0()} onChange={onChange} />)
    handle('Name').focus()
    await userEvent.keyboard('{Enter}{ArrowDown}{Enter}')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(ids()).toEqual(ids0())
    await vi.waitFor(() => expect(row('name').style.translate).toBe(''))
    await vi.waitFor(() => expect(row('status').style.translate).toBe(''))
  })

  it('draws the order the caller takes from onChange', async () => {
    function Held() {
      const [order, setOrder] = useState<string[]>(ids0())
      return <SortableList label="Column order" items={COLUMNS} value={order} onChange={setOrder} />
    }
    render(<Held />)
    handle('Name').focus()
    await userEvent.keyboard('{Enter}{ArrowDown}{Enter}')
    await vi.waitFor(() =>
      expect(ids()).toEqual(['status', 'name', 'owner', 'priority', 'updated']),
    )
  })
})

const ids0 = () => COLUMNS.map((column) => column.id)

describe('rows that cannot move', () => {
  it('disables every handle of a disabled list', () => {
    mount({ disabled: true })
    for (const column of COLUMNS) {
      expect((handle(column.title) as HTMLButtonElement).disabled).toBe(true)
    }
  })

  it('disables a fixed row’s handle, and lets the others pass it', async () => {
    const { onChange } = mount({
      items: COLUMNS.map((column, index) => (index === 0 ? { ...column, disabled: true } : column)),
    })
    expect((handle('Name') as HTMLButtonElement).disabled).toBe(true)
    handle('Status').focus()
    await userEvent.keyboard('{Enter}{ArrowUp}{Enter}')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange).toHaveBeenCalledWith(['status', 'name', 'owner', 'priority', 'updated'])
  })
})

describe('a long list', () => {
  const many: SortableListItem[] = Array.from({ length: 200 }, (_, index) => ({
    id: `row-${index}`,
    title: `Row ${index + 1}`,
  }))

  it('moves the first of two hundred rows to the end', async () => {
    const onChange = vi.fn()
    render(<SortableList label="Many" items={many} onChange={onChange} />)
    handle('Row 1').focus()
    await userEvent.keyboard('{Enter}{End}')
    await vi.waitFor(() => expect(status().textContent).toBe('Row 1 moved to position 200 of 200.'))
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    const order = onChange.mock.calls[0]?.[0] as string[]
    expect(order[199]).toBe('row-0')
    expect(order[0]).toBe('row-1')
    await vi.waitFor(() => expect(ids()[199]).toBe('row-0'))
  })

  it('scrolls the region a drag nears the edge of', async () => {
    render(
      <div data-testid="region" style={{ blockSize: '240px', overflowY: 'auto' }}>
        <SortableList label="Many" items={many.slice(0, 40)} onChange={vi.fn()} />
      </div>,
    )
    const region = screen.getByTestId('region')
    const edge = region.getBoundingClientRect().bottom - 4
    dragTo(handle('Row 1'), edge)
    await vi.waitFor(() => expect(region.scrollTop).toBeGreaterThan(40))
    pointer('pointerup', handle('Row 1'), 0, edge)
  })
})

describe('right to left', () => {
  it('draws the handle at the row’s start, on the right, and moves by the same keys', async () => {
    const onChange = vi.fn()
    render(
      <div dir="rtl" style={{ inlineSize: '480px' }}>
        <SortableList label="Column order" items={COLUMNS} onChange={onChange} />
      </div>,
    )
    const grip = handle('Status').getBoundingClientRect()
    const box = row('status').getBoundingClientRect()
    expect(box.right - grip.right).toBeLessThan(box.width / 8)
    handle('Status').focus()
    await userEvent.keyboard('{Enter}{ArrowUp}{Enter}')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange).toHaveBeenCalledWith(['status', 'name', 'owner', 'priority', 'updated'])
  })
})

describe('motion', () => {
  it('lands at once at the none temperament', async () => {
    render(
      <div data-motion="none">
        <SortableList label="Column order" items={COLUMNS} />
      </div>,
    )
    handle('Name').focus()
    await userEvent.keyboard('{Enter}{ArrowDown}{ArrowDown}{Enter}')
    await vi.waitFor(() =>
      expect(ids()).toEqual(['status', 'owner', 'name', 'priority', 'updated']),
    )
    for (const column of COLUMNS) expect(row(column.id).style.translate).toBe('')
  })
})

describe('the agent', () => {
  it('reads the order and moves a row to the place of another', async () => {
    const onChange = vi.fn()
    const bridge = createAgentBridge()
    try {
      render(<SortableList label="Column order" items={COLUMNS} onChange={onChange} />)
      const [list] = bridge.snapshot().members
      expect(list).toMatchObject({
        member: 'SortableList',
        name: 'Column order',
        state: {
          items: COLUMNS.map((column) => ({ id: column.id, label: column.title })),
          disabled: false,
        },
        actions: [{ name: 'move', argument: 'ids' }],
      })
      const { results } = await bridge.act([
        { id: list?.id ?? '', action: 'move', value: ['updated', 'status'] },
      ])
      expect(results[0]).toMatchObject({ ok: true })
      expect(onChange).toHaveBeenCalledWith(['name', 'updated', 'status', 'owner', 'priority'])
      await vi.waitFor(() =>
        expect(ids()).toEqual(['name', 'updated', 'status', 'owner', 'priority']),
      )
    } finally {
      bridge.dispose()
    }
  })
})
