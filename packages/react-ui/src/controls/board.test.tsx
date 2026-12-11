import { render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { TAB_PASSES_BUTTONS } from '@polymorph/conformance/engines'
import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'
import { Board, type BoardColumn, type BoardProps } from './Board'
import { Button } from './Button'

/**
 * Board in a real browser, where a card has a size and a pointer a position.
 *
 * The claims: each of the three ways to move a card (a pointer drag of the handle, the keys on
 * the handle, and a press on the handle and then on the held card's Buttons) moves it within its
 * column and to another column, and ends in one `onChange` with where every card is and the
 * move; a card dragged over an empty column lands in it, and one dragged over a column no card
 * enters lands back; Escape and a cancelled pointer put a card back; a press outside the held
 * card and focus leaving the board drop it; the live region says each step with the column; the
 * arrows across columns follow the reading direction; the moved card's handle keeps focus;
 * a caller that keeps its value sees the cards go back; the board stacks in a narrow container;
 * a drag near the board's edge scrolls it sideways; a card with an `href` or an `onSelect` opens
 * by a press anywhere on it but its handle and its trailing control, and by Enter on its title,
 * and a press on the title that moves does not open it; and an agent reads the board, moves a
 * card and opens one.
 *
 * Pointer drags are dispatched as pointer events in steps, each at a point computed from the
 * cards' boxes, and every assertion waits for the settled state rather than for time.
 */

beforeAll(installTestTheme)

const COLUMNS: BoardColumn[] = [
  {
    id: 'todo',
    title: 'To do',
    items: [
      { id: 'login', title: 'Fix the sign-in loop' },
      { id: 'copy', title: 'Review the copy' },
      { id: 'invoice', title: 'Send the invoices' },
    ],
  },
  {
    id: 'doing',
    title: 'In progress',
    items: [{ id: 'billing', title: 'Move the billing export' }],
  },
  { id: 'done', title: 'Done', items: [] },
]

/** Every column's card ids, as drawn. */
const drawn = () =>
  Object.fromEntries(
    Array.from(document.querySelectorAll('[data-board-column]')).map((column) => [
      column.getAttribute('data-board-column'),
      Array.from(column.querySelectorAll('[data-board-item]')).map((card) =>
        card.getAttribute('data-board-item'),
      ),
    ]),
  )

const handle = (title: string) => screen.getByRole('button', { name: `Move ${title}` })
const card = (id: string) =>
  document.querySelector<HTMLElement>(`[data-board-item="${id}"]`) as HTMLElement
const column = (id: string) =>
  document.querySelector<HTMLElement>(`[data-board-column="${id}"]`) as HTMLElement
const status = () => screen.getByRole('status')

function mount(props: Partial<BoardProps> = {}, width = 960) {
  const onChange = vi.fn()
  const result = render(
    <div style={{ inlineSize: `${width}px` }}>
      <Board label="Sprint 14" columns={COLUMNS} onChange={onChange} {...props} />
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

/** Presses a card's handle and moves the pointer to `x`, `y` in steps, without letting go. */
function dragTo(grip: Element, x: number, y: number, steps = 8) {
  const box = grip.getBoundingClientRect()
  const fromX = box.left + box.width / 2
  const fromY = box.top + box.height / 2
  pointer('pointerdown', grip, fromX, fromY)
  for (let index = 1; index <= steps; index += 1) {
    pointer(
      'pointermove',
      grip,
      fromX + ((x - fromX) * index) / steps,
      fromY + ((y - fromY) * index) / steps,
    )
  }
  return { x, y }
}

/** The middle of an element, where it is drawn now. */
const middle = (element: Element) => {
  const box = element.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<BoardProps>(true)
  })
})

describe('the columns', () => {
  it('draws each column as a heading and a list of its cards, each with a named handle', () => {
    mount()
    expect(screen.getByRole('group', { name: 'Sprint 14' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'In progress' })).toBeTruthy()
    const todo = screen.getByRole('list', { name: 'To do' })
    expect(todo.querySelectorAll('li')).toHaveLength(3)
    expect(drawn()).toEqual({ todo: ['login', 'copy', 'invoice'], doing: ['billing'], done: [] })
    const grip = handle('Review the copy')
    expect(grip.getAttribute('aria-pressed')).toBe('false')
    const described = document.getElementById(grip.getAttribute('aria-describedby') ?? '')
    expect(described?.textContent).toMatch(/Space or Enter/)
    // The count is for the eye; the list says it.
    const count = column('todo').querySelector('[aria-hidden="true"]')
    expect(count?.textContent).toBe('3')
  })

  it('shows the empty line in a column with no card', () => {
    mount()
    expect(column('done').textContent).toContain('No cards')
  })

  it('draws the columns’ titles at the level it is given', () => {
    mount({ headingLevel: 3 })
    expect(screen.getByRole('heading', { level: 3, name: 'Done' })).toBeTruthy()
  })

  it('draws where the caller puts each card, and leaves the rest in their own columns', () => {
    mount({ value: { done: ['copy', 'nobody'], doing: ['login', 'billing'] } })
    expect(drawn()).toEqual({ todo: ['invoice'], doing: ['login', 'billing'], done: ['copy'] })
  })

  it('draws nothing for no columns', () => {
    const { container } = mount({ columns: [] })
    expect(container.querySelector('[data-member="board"]')).toBeNull()
  })
})

describe('the keys', () => {
  it('moves a card to the next column and down, drops it, and says each step', async () => {
    const { onChange } = mount()
    handle('Review the copy').focus()
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() =>
      expect(status().textContent).toBe('Review the copy lifted, in To do, position 2 of 3.'),
    )
    await userEvent.keyboard('{ArrowRight}')
    await vi.waitFor(() =>
      expect(status().textContent).toBe('Review the copy moved to In progress, position 2 of 2.'),
    )
    await userEvent.keyboard('{ArrowUp}')
    await vi.waitFor(() =>
      expect(status().textContent).toBe('Review the copy moved to In progress, position 1 of 2.'),
    )
    // Nothing in the document moves while the card is held.
    expect(drawn()).toEqual({ todo: ['login', 'copy', 'invoice'], doing: ['billing'], done: [] })
    expect(onChange).not.toHaveBeenCalled()

    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() =>
      expect(drawn()).toEqual({ todo: ['login', 'invoice'], doing: ['copy', 'billing'], done: [] }),
    )
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(
      { todo: ['login', 'invoice'], doing: ['copy', 'billing'], done: [] },
      { id: 'copy', from: { column: 'todo', index: 1 }, to: { column: 'doing', index: 0 } },
    )
    expect(status().textContent).toBe('Review the copy dropped in In progress, position 1 of 2.')
    // The card is drawn anew in its new column, and its handle has focus.
    await vi.waitFor(() => expect(document.activeElement).toBe(handle('Review the copy')))
    expect(handle('Review the copy').getAttribute('aria-pressed')).toBe('false')
    await vi.waitFor(() => expect(card('copy').style.translate).toBe(''))
  })

  it('moves a card into an empty column, at its first place', async () => {
    const { onChange } = mount()
    handle('Send the invoices').focus()
    await userEvent.keyboard('{Enter}{ArrowRight}{ArrowRight}')
    await vi.waitFor(() =>
      expect(status().textContent).toBe('Send the invoices moved to Done, position 1 of 1.'),
    )
    await vi.waitFor(() => expect(column('done').hasAttribute('data-receiving')).toBe(true))
    await userEvent.keyboard(' ')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange.mock.calls[0]?.[1]).toEqual({
      id: 'invoice',
      from: { column: 'todo', index: 2 },
      to: { column: 'done', index: 0 },
    })
    await vi.waitFor(() => expect(drawn().done).toEqual(['invoice']))
    expect(column('done').hasAttribute('data-receiving')).toBe(false)
  })

  it('puts the card back with Escape and reports nothing', async () => {
    const { onChange } = mount()
    handle('Fix the sign-in loop').focus()
    await userEvent.keyboard('{Enter}{ArrowRight}{ArrowDown}')
    await vi.waitFor(() =>
      expect(status().textContent).toBe(
        'Fix the sign-in loop moved to In progress, position 2 of 2.',
      ),
    )
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() =>
      expect(status().textContent).toBe('Fix the sign-in loop put back in To do, position 1 of 3.'),
    )
    expect(onChange).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(card('login').style.translate).toBe(''))
    expect(column('doing').hasAttribute('data-receiving')).toBe(false)
  })

  it('does nothing with the arrows while no card is held', async () => {
    const { onChange } = mount()
    handle('Fix the sign-in loop').focus()
    await userEvent.keyboard('{ArrowRight}{ArrowDown}')
    expect(handle('Fix the sign-in loop').getAttribute('aria-pressed')).toBe('false')
    expect(status().textContent).toBe('')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('drops the held card when focus leaves the board', async () => {
    const onChange = vi.fn()
    render(
      <>
        <Board label="Sprint 14" columns={COLUMNS} onChange={onChange} />
        <Button label="After the board" />
      </>,
    )
    handle('Fix the sign-in loop').focus()
    await userEvent.keyboard('{Enter}{ArrowRight}')
    await vi.waitFor(() => expect(status().textContent).toMatch(/moved to In progress/))
    screen.getByRole('button', { name: 'After the board' }).focus()
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    // It keeps its place, the first, in the column it moved to.
    expect(onChange.mock.calls[0]?.[0]).toEqual({
      todo: ['copy', 'invoice'],
      doing: ['login', 'billing'],
      done: [],
    })
  })
})

describe('right to left', () => {
  it('puts the first column on the right and reads ArrowLeft as the column after', async () => {
    const onChange = vi.fn()
    render(
      <div dir="rtl" style={{ inlineSize: '960px' }}>
        <Board label="Sprint 14" columns={COLUMNS} onChange={onChange} />
      </div>,
    )
    expect(column('todo').getBoundingClientRect().left).toBeGreaterThan(
      column('doing').getBoundingClientRect().left,
    )
    handle('Fix the sign-in loop').focus()
    await userEvent.keyboard('{Enter}{ArrowLeft}')
    await vi.waitFor(() =>
      expect(status().textContent).toBe(
        'Fix the sign-in loop moved to In progress, position 1 of 2.',
      ),
    )
    // Drawn over its landing place, to the left of where it was.
    await vi.waitFor(() =>
      expect(
        Math.abs(
          card('login').getBoundingClientRect().left - card('billing').getBoundingClientRect().left,
        ),
      ).toBeLessThan(1.5),
    )
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange.mock.calls[0]?.[1]).toMatchObject({ to: { column: 'doing', index: 0 } })
  })
})

describe('a press without a drag', () => {
  it('lifts the card and draws four Buttons, which move it in its column and across', async () => {
    const { onChange } = mount()
    await userEvent.click(handle('Fix the sign-in loop'))
    const next = await screen.findByRole('button', { name: 'Move to the next column' })
    const previous = screen.getByRole('button', { name: 'Move to the previous column' })
    expect(card('login').contains(next)).toBe(true)
    // The first column has none before it, and the first place none above it.
    expect((previous as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Move up' }) as HTMLButtonElement).disabled).toBe(
      true,
    )

    await userEvent.click(next)
    await vi.waitFor(() =>
      expect(status().textContent).toBe(
        'Fix the sign-in loop moved to In progress, position 1 of 2.',
      ),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Move down' }))
    await vi.waitFor(() =>
      expect(status().textContent).toBe(
        'Fix the sign-in loop moved to In progress, position 2 of 2.',
      ),
    )
    await userEvent.click(handle('Fix the sign-in loop'))
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange).toHaveBeenCalledWith(
      { todo: ['copy', 'invoice'], doing: ['billing', 'login'], done: [] },
      { id: 'login', from: { column: 'todo', index: 0 }, to: { column: 'doing', index: 1 } },
    )
    await vi.waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Move to the next column' })).toBeNull(),
    )
  })

  it('gives the handle focus when the Button pressed reaches the last column', async () => {
    mount()
    await userEvent.click(handle('Move the billing export'))
    // The Button is focused first, because a mouse press does not focus a button in Safari, and a
    // Button without focus has none to give.
    ;(await screen.findByRole('button', { name: 'Move to the next column' })).focus()
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(status().textContent).toMatch(/moved to Done/))
    await vi.waitFor(() => expect(document.activeElement).toBe(handle('Move the billing export')))
    expect(
      (screen.getByRole('button', { name: 'Move to the next column' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
  })

  it('drops the held card on a press outside it', async () => {
    const onChange = vi.fn()
    render(
      <>
        <Board label="Sprint 14" columns={COLUMNS} onChange={onChange} />
        <Button label="Elsewhere" />
      </>,
    )
    await userEvent.click(handle('Review the copy'))
    await userEvent.click(await screen.findByRole('button', { name: 'Move down' }))
    await vi.waitFor(() => expect(status().textContent).toMatch(/position 3 of 3/))
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange.mock.calls[0]?.[0].todo).toEqual(['login', 'invoice', 'copy'])
  })
})

describe('a pointer drag', () => {
  it('moves the card to the column under the pointer, shows where it lands, and reports on release', async () => {
    const { onChange } = mount()
    const grip = handle('Fix the sign-in loop')
    const below = card('billing').getBoundingClientRect()
    const { x, y } = dragTo(grip, below.left + below.width / 2, below.bottom + 8)

    await vi.waitFor(() => expect(card('login').hasAttribute('data-dragging')).toBe(true))
    await vi.waitFor(() =>
      expect(status().textContent).toBe(
        'Fix the sign-in loop moved to In progress, position 2 of 2.',
      ),
    )
    // A dragged card draws no Buttons, and the slot of the column it is over is drawn.
    expect(screen.queryByRole('button', { name: 'Move up' })).toBeNull()
    expect(column('doing').querySelector('[data-visible]')).not.toBeNull()
    expect(column('todo').querySelector('[data-visible]')).toBeNull()
    expect(column('doing').hasAttribute('data-receiving')).toBe(true)
    expect(onChange).not.toHaveBeenCalled()

    pointer('pointerup', grip, x, y)
    await vi.waitFor(() =>
      expect(drawn()).toEqual({ todo: ['copy', 'invoice'], doing: ['billing', 'login'], done: [] }),
    )
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0]?.[1]).toEqual({
      id: 'login',
      from: { column: 'todo', index: 0 },
      to: { column: 'doing', index: 1 },
    })
    expect(status().textContent).toBe(
      'Fix the sign-in loop dropped in In progress, position 2 of 2.',
    )
    expect(document.querySelector('[data-visible]')).toBeNull()
  })

  it('lands a card in an empty column', async () => {
    const { onChange } = mount()
    const grip = handle('Review the copy')
    const { x, y } = dragTo(grip, middle(column('done')).x, middle(column('done')).y)
    await vi.waitFor(() =>
      expect(status().textContent).toBe('Review the copy moved to Done, position 1 of 1.'),
    )
    // The empty line gives way to the slot.
    await vi.waitFor(() => expect(column('done').hasAttribute('data-receiving')).toBe(true))
    pointer('pointerup', grip, x, y)
    await vi.waitFor(() => expect(drawn().done).toEqual(['copy']))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(column('done').textContent).not.toContain('No cards')
  })

  it('starts the landing where the pointer left the card, so nothing jumps', async () => {
    mount()
    const grip = handle('Fix the sign-in loop')
    const target = middle(column('done'))
    const { x, y } = dragTo(grip, target.x, target.y)
    await vi.waitFor(() => expect(status().textContent).toMatch(/moved to Done/))
    const before = card('login').getBoundingClientRect()

    // Read where the card is drawn when the new board lands in the document, before a frame.
    const list = column('done').querySelector('ul') as HTMLElement
    const landed = new Promise<DOMRect>((resolve) => {
      const observer = new MutationObserver(() => {
        observer.disconnect()
        resolve(card('login').getBoundingClientRect())
      })
      observer.observe(list, { childList: true })
    })
    pointer('pointerup', grip, x, y)
    const after = await landed
    expect(Math.abs(after.left - before.left)).toBeLessThan(1.5)
    expect(Math.abs(after.top - before.top)).toBeLessThan(1.5)
    await vi.waitFor(() => expect(card('login').style.translate).toBe(''))
  })

  it('lands a card back where it started over a column no card enters', async () => {
    const { onChange } = mount({
      columns: COLUMNS.map((entry) => (entry.id === 'done' ? { ...entry, disabled: true } : entry)),
    })
    const grip = handle('Review the copy')
    const { x, y } = dragTo(grip, middle(column('done')).x, middle(column('done')).y)
    await vi.waitFor(() => expect(card('copy').hasAttribute('data-dragging')).toBe(true))
    expect(column('done').hasAttribute('data-receiving')).toBe(false)
    pointer('pointerup', grip, x, y)
    await vi.waitFor(() =>
      expect(status().textContent).toBe('Review the copy dropped in To do, position 2 of 3.'),
    )
    expect(onChange).not.toHaveBeenCalled()
  })

  it('puts the card back when the pointer is cancelled', async () => {
    const { onChange } = mount()
    const grip = handle('Fix the sign-in loop')
    const { x, y } = dragTo(grip, middle(column('doing')).x, middle(column('doing')).y)
    await vi.waitFor(() => expect(status().textContent).toMatch(/moved to In progress/))
    pointer('pointercancel', grip, x, y)
    await vi.waitFor(() =>
      expect(status().textContent).toBe('Fix the sign-in loop put back in To do, position 1 of 3.'),
    )
    expect(onChange).not.toHaveBeenCalled()
  })

  it('does not start a drag for a press that moves less than a few pixels', () => {
    const { onChange } = mount()
    const grip = handle('Fix the sign-in loop')
    const box = grip.getBoundingClientRect()
    pointer('pointerdown', grip, box.left + 4, box.top + 4)
    pointer('pointermove', grip, box.left + 5, box.top + 6)
    pointer('pointerup', grip, box.left + 5, box.top + 6)
    expect(card('login').hasAttribute('data-dragging')).toBe(false)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('draws the dragged card inside a board side by side, which cuts off what passes its edges', async () => {
    mount()
    const board = column('todo').parentElement as HTMLElement
    const outer = board.getBoundingClientRect()
    const grip = handle('Move the billing export')
    const from = middle(grip)
    dragTo(grip, from.x, outer.top - 300)
    await vi.waitFor(() => expect(card('billing').hasAttribute('data-dragging')).toBe(true))
    expect(card('billing').getBoundingClientRect().top).toBeGreaterThan(outer.top - 0.5)

    pointer('pointermove', grip, from.x, outer.bottom + 300)
    const box = card('billing').getBoundingClientRect()
    const shown = board.getBoundingClientRect().top + board.clientTop + board.clientHeight
    expect(box.bottom).toBeLessThan(shown + 0.5)
    // Nothing passes the board's box, so it has nothing to scroll up and down.
    expect(board.scrollHeight).toBeLessThanOrEqual(board.clientHeight)
    pointer('pointerup', grip, from.x, outer.bottom + 300)
  })

  it('scrolls the board sideways when a drag nears its edge', async () => {
    const many: BoardColumn[] = Array.from({ length: 6 }, (_, index) => ({
      id: `column-${index}`,
      title: `Column ${index + 1}`,
      items: [{ id: `card-${index}`, title: `Card ${index + 1}` }],
    }))
    mount({ columns: many }, 800)
    const board = column('column-0').parentElement as HTMLElement
    expect(board.scrollWidth).toBeGreaterThan(board.clientWidth)
    const edge = board.getBoundingClientRect().right - 4
    const grip = handle('Card 1')
    dragTo(grip, edge, middle(card('card-0')).y)
    await vi.waitFor(() => expect(board.scrollLeft).toBeGreaterThan(40))
    pointer('pointerup', grip, edge, middle(card('card-0')).y)
  })
})

describe('a caller that holds the board', () => {
  it('draws what it is given, and the cards go back when the caller keeps it', async () => {
    const onChange = vi.fn()
    const value = { todo: ['login', 'copy', 'invoice'], doing: ['billing'], done: [] }
    render(<Board label="Sprint 14" columns={COLUMNS} value={value} onChange={onChange} />)
    handle('Fix the sign-in loop').focus()
    await userEvent.keyboard('{Enter}{ArrowRight}{Enter}')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(drawn()).toEqual(value)
    await vi.waitFor(() => expect(card('login').style.translate).toBe(''))
    await vi.waitFor(() => expect(card('billing').style.translate).toBe(''))
  })

  it('draws the board the caller takes from onChange', async () => {
    function Held() {
      const [value, setValue] = useState<Record<string, string[]>>({})
      return <Board label="Sprint 14" columns={COLUMNS} value={value} onChange={setValue} />
    }
    render(<Held />)
    handle('Move the billing export').focus()
    await userEvent.keyboard('{Enter}{ArrowLeft}{Enter}')
    await vi.waitFor(() =>
      expect(drawn()).toEqual({
        todo: ['billing', 'login', 'copy', 'invoice'],
        doing: [],
        done: [],
      }),
    )
  })
})

describe('cards that cannot move', () => {
  it('disables every handle of a disabled board', () => {
    mount({ disabled: true })
    for (const title of ['Fix the sign-in loop', 'Move the billing export']) {
      expect((handle(title) as HTMLButtonElement).disabled).toBe(true)
    }
  })

  it('disables a fixed card’s handle and every handle of a closed column, and passes them', async () => {
    const { onChange } = mount({
      columns: [
        {
          ...(COLUMNS[0] as BoardColumn),
          items: (COLUMNS[0] as BoardColumn).items.map((item, index) =>
            index === 0 ? { ...item, disabled: true } : item,
          ),
        },
        { ...(COLUMNS[1] as BoardColumn), disabled: true },
        COLUMNS[2] as BoardColumn,
      ],
    })
    expect((handle('Fix the sign-in loop') as HTMLButtonElement).disabled).toBe(true)
    expect((handle('Move the billing export') as HTMLButtonElement).disabled).toBe(true)
    handle('Review the copy').focus()
    await userEvent.keyboard('{Enter}{ArrowUp}{ArrowRight}')
    // In progress takes no card, so the card goes past it to Done.
    await vi.waitFor(() =>
      expect(status().textContent).toBe('Review the copy moved to Done, position 1 of 1.'),
    )
    await userEvent.keyboard('{ArrowLeft}{Enter}')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(onChange.mock.calls[0]?.[0].todo).toEqual(['copy', 'login', 'invoice'])
  })
})

/** Columns whose cards open: two links, one with a trailing control, and one button. */
function opening(onSelect = vi.fn(), onArchive = vi.fn()): BoardColumn[] {
  return [
    {
      id: 'todo',
      title: 'To do',
      items: [
        {
          id: 'login',
          title: 'Fix the sign-in loop',
          href: '/issues/login',
          trailing: <Button label="Archive" onClick={onArchive} />,
        },
        { id: 'copy', title: 'Review the copy', href: '/issues/copy' },
      ],
    },
    {
      id: 'doing',
      title: 'In progress',
      items: [
        { id: 'billing', title: 'Move the billing export', onSelect },
        { id: 'invoice', title: 'Send the invoices' },
      ],
    },
  ]
}

describe('cards that open', () => {
  it('draws the title as a link whose target covers the card, and a press on the card opens it', async () => {
    const onNavigate = vi.fn()
    mount({ columns: opening(), onNavigate })
    const link = within(card('copy')).getByRole('link', { name: 'Review the copy' })
    expect(link.getAttribute('href')).toBe('/issues/copy')
    expect(link.getAttribute('draggable')).toBe('false')
    expect(card('copy').hasAttribute('data-interactive')).toBe(true)

    // A press in the card's padding at its end, away from the title's text.
    const box = card('copy').getBoundingClientRect()
    await userEvent.click(card('copy'), {
      position: { x: box.width - 4, y: box.height - 4 },
    })
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith('/issues/copy')
  })

  it('draws the title of a card with only onSelect as a button, which Enter and a press pick', async () => {
    const onSelect = vi.fn()
    mount({ columns: opening(onSelect) })
    const button = within(card('billing')).getByRole('button', { name: 'Move the billing export' })
    button.focus()
    await userEvent.keyboard('{Enter}')
    expect(onSelect).toHaveBeenCalledTimes(1)
    await userEvent.click(card('billing'))
    expect(onSelect).toHaveBeenCalledTimes(2)
  })

  it.skipIf(TAB_PASSES_BUTTONS)(
    'opens a link from the keyboard, after the handle in the tab order',
    async () => {
      const onNavigate = vi.fn()
      mount({ columns: opening(), onNavigate })
      handle('Review the copy').focus()
      await userEvent.tab()
      expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Review the copy' }))
      await userEvent.keyboard('{Enter}')
      expect(onNavigate).toHaveBeenCalledExactlyOnceWith('/issues/copy')
    },
  )

  it('draws a card with neither as text, which takes no press', () => {
    mount({ columns: opening() })
    expect(card('invoice').hasAttribute('data-interactive')).toBe(false)
    expect(within(card('invoice')).queryByRole('link')).toBeNull()
    expect(within(card('invoice')).getAllByRole('button')).toEqual([handle('Send the invoices')])
  })

  it('leaves the handle and the trailing control their own presses', async () => {
    const onNavigate = vi.fn()
    const onArchive = vi.fn()
    mount({ columns: opening(vi.fn(), onArchive), onNavigate })
    await userEvent.click(screen.getByRole('button', { name: 'Archive' }))
    expect(onArchive).toHaveBeenCalledTimes(1)
    await userEvent.click(handle('Fix the sign-in loop'))
    await vi.waitFor(() =>
      expect(handle('Fix the sign-in loop').getAttribute('aria-pressed')).toBe('true'),
    )
    await userEvent.keyboard('{Escape}')
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('does not open a card whose title a pointer pressed and moved, and lifts nothing', () => {
    const onNavigate = vi.fn()
    mount({ columns: opening(), onNavigate })
    const link = screen.getByRole('link', { name: 'Review the copy' })
    const { x, y } = middle(link)
    pointer('pointerdown', link, x, y)
    pointer('pointermove', link, x + 40, y + 20)
    pointer('pointerup', link, x + 40, y + 20)
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
    expect(onNavigate).not.toHaveBeenCalled()
    expect(document.querySelector('[data-lifted]')).toBeNull()
  })
})

describe('the layout', () => {
  it('draws the columns side by side, and stacks them in a narrow container', () => {
    const { unmount } = mount()
    expect(column('doing').getBoundingClientRect().left).toBeGreaterThan(
      column('todo').getBoundingClientRect().right,
    )
    unmount()
    mount({}, 390)
    expect(column('doing').getBoundingClientRect().top).toBeGreaterThan(
      column('todo').getBoundingClientRect().bottom,
    )
  })

  it('keeps a stacked board as tall while its held card is in another column', async () => {
    mount({}, 390)
    const board = screen.getByRole('group', { name: 'Sprint 14' })
    const before = board.getBoundingClientRect().height
    handle('Fix the sign-in loop').focus()
    await userEvent.keyboard('{Enter}{ArrowRight}')
    await vi.waitFor(() => expect(column('doing').hasAttribute('data-receiving')).toBe(true))
    // The held card's Buttons take a line of their own in a column this narrow, which the
    // column the card is in grows by; nothing else changes the board's height.
    const grown =
      card('login').getBoundingClientRect().height - card('copy').getBoundingClientRect().height
    expect(Math.abs(board.getBoundingClientRect().height - before - grown)).toBeLessThan(1)
    await userEvent.keyboard('{Escape}')
  })

  it('stacks the columns when it is vertical, at any width', () => {
    mount({ orientation: 'vertical' })
    expect(column('doing').getBoundingClientRect().top).toBeGreaterThan(
      column('todo').getBoundingClientRect().bottom,
    )
    expect(Math.abs(column('doing').getBoundingClientRect().width - 960)).toBeLessThan(1)
  })

  it('breaks a long title, so a column does not widen the board', () => {
    const title = 'quarterly-revenue-report-2026-eu-west-1-production-finance-archive-part-0001'
    mount({ columns: [{ id: 'a', title: 'Queued', items: [{ id: 'x', title }] }] }, 390)
    const box = column('a').getBoundingClientRect()
    expect(card('x').getBoundingClientRect().right).toBeLessThanOrEqual(box.right + 0.5)
    const board = column('a').parentElement as HTMLElement
    expect(board.scrollWidth).toBeLessThanOrEqual(board.clientWidth)
  })
})

describe('motion', () => {
  it('lands at once at the none temperament', async () => {
    render(
      <div data-motion="none" style={{ inlineSize: '960px' }}>
        <Board label="Sprint 14" columns={COLUMNS} />
      </div>,
    )
    handle('Fix the sign-in loop').focus()
    await userEvent.keyboard('{Enter}{ArrowRight}{Enter}')
    await vi.waitFor(() => expect(drawn().doing).toEqual(['login', 'billing']))
    for (const id of ['login', 'copy', 'invoice', 'billing']) {
      expect(card(id).style.translate).toBe('')
    }
  })
})

describe('the agent', () => {
  it('reads every column and card, and moves a card to another’s place or a column’s end', async () => {
    const onChange = vi.fn()
    const bridge = createAgentBridge()
    try {
      render(<Board label="Sprint 14" columns={COLUMNS} onChange={onChange} />)
      const [board] = bridge.snapshot().members
      expect(board).toMatchObject({
        member: 'Board',
        name: 'Sprint 14',
        state: {
          columns: [
            {
              id: 'todo',
              title: 'To do',
              cards: [
                { id: 'login', title: 'Fix the sign-in loop' },
                { id: 'copy', title: 'Review the copy' },
                { id: 'invoice', title: 'Send the invoices' },
              ],
            },
            {
              id: 'doing',
              title: 'In progress',
              cards: [{ id: 'billing', title: 'Move the billing export' }],
            },
            { id: 'done', title: 'Done', cards: [] },
          ],
          places: [
            { id: 'login', label: 'Fix the sign-in loop' },
            { id: 'copy', label: 'Review the copy' },
            { id: 'invoice', label: 'Send the invoices' },
            { id: 'billing', label: 'Move the billing export' },
            { id: 'todo', label: 'To do' },
            { id: 'doing', label: 'In progress' },
            { id: 'done', label: 'Done' },
          ],
          cards: [],
          disabled: false,
        },
        actions: [
          { name: 'move', argument: 'ids', among: 'places' },
          { name: 'choose', argument: 'id', among: 'cards' },
        ],
      })
      const moved = await bridge.act([
        { id: board?.id ?? '', action: 'move', value: ['copy', 'billing'] },
      ])
      expect(moved.results[0]).toMatchObject({ ok: true })
      expect(onChange).toHaveBeenLastCalledWith(
        { todo: ['login', 'invoice'], doing: ['copy', 'billing'], done: [] },
        { id: 'copy', from: { column: 'todo', index: 1 }, to: { column: 'doing', index: 0 } },
      )
      await vi.waitFor(() => expect(drawn().doing).toEqual(['copy', 'billing']))
      const ended = await bridge.act([
        { id: board?.id ?? '', action: 'move', value: ['login', 'done'] },
      ])
      expect(ended.results[0]).toMatchObject({ ok: true })
      await vi.waitFor(() => expect(drawn().done).toEqual(['login']))
    } finally {
      bridge.dispose()
    }
  })

  it('lists the cards that open, and opens one as a press on its title does', async () => {
    const onNavigate = vi.fn()
    const onSelect = vi.fn()
    const bridge = createAgentBridge()
    try {
      render(<Board label="Sprint 14" columns={opening(onSelect)} onNavigate={onNavigate} />)
      const [board] = bridge.snapshot().members
      expect(board?.state?.cards).toEqual([
        { id: 'login', label: 'Fix the sign-in loop' },
        { id: 'copy', label: 'Review the copy' },
        { id: 'billing', label: 'Move the billing export' },
      ])
      const opened = await bridge.act([{ id: board?.id ?? '', action: 'choose', value: 'copy' }])
      expect(opened.results[0]).toMatchObject({ ok: true })
      expect(onNavigate).toHaveBeenCalledExactlyOnceWith('/issues/copy')
      const picked = await bridge.act([{ id: board?.id ?? '', action: 'choose', value: 'billing' }])
      expect(picked.results[0]).toMatchObject({ ok: true })
      expect(onSelect).toHaveBeenCalledTimes(1)
      const refused = await bridge.act([
        { id: board?.id ?? '', action: 'choose', value: 'invoice' },
      ])
      expect(refused.results[0]).toMatchObject({ ok: false })
    } finally {
      bridge.dispose()
    }
  })
})
