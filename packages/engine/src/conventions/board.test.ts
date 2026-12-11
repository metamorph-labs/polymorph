import { userEvent } from 'vitest/browser'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  attachBoard,
  boardPlacement,
  chooseBoardCard,
  moveBoardCard,
  type BoardMove,
  type BoardStep,
  type BoardValue,
} from './board'

/**
 * `attachBoard`, `moveBoardCard`, `chooseBoardCard` and `boardPlacement`, which every framework's Board takes its
 * moves and its placement from. The board here is plain DOM in the member's shape: columns side
 * by side, each with a list of cards of a fixed height and a slot, and a handle on each card.
 * A commit draws the board again from the value, with new elements for every card, as a
 * framework does for a card that changed column.
 */

afterEach(() => {
  document.body.replaceChildren()
})

const COLUMNS = [
  { id: 'todo', title: 'To do', items: ['a', 'b', 'c'] },
  { id: 'doing', title: 'Doing', items: ['d'] },
  { id: 'done', title: 'Done', items: [] as string[] },
]

interface Fixture {
  board: HTMLElement
  steps: BoardStep[]
  commits: { value: BoardValue; move: BoardMove }[]
  stop: () => void
}

/**
 * A board of `columns`, each 200px wide, its cards 40px tall with an 8px gap. `closed` names the
 * columns that take no card, and `fixed` the cards that cannot move. With `redraw`, a commit
 * draws the board again in its new order. With `stacked`, the columns are one under another.
 */
function mount(
  options: {
    closed?: string[]
    fixed?: string[]
    redraw?: boolean
    dir?: 'ltr' | 'rtl'
    stacked?: boolean
  } = {},
): Fixture {
  const board = document.createElement('div')
  board.dir = options.dir ?? 'ltr'
  board.style.cssText = `display: flex; gap: 16px; align-items: flex-start; width: 720px;${options.stacked === true ? ' flex-direction: column;' : ''}`
  document.body.append(board)
  const draw = (value: BoardValue) => {
    board.replaceChildren(
      ...COLUMNS.map((column) => {
        const section = document.createElement('section')
        section.setAttribute('data-board-column', column.id)
        if (options.closed?.includes(column.id)) section.setAttribute('data-disabled', '')
        section.style.cssText = 'position: relative; width: 200px; flex: none;'
        const list = document.createElement('ul')
        list.setAttribute('data-board-list', column.id)
        list.style.cssText =
          'position: relative; display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; min-height: 40px;'
        for (const id of value[column.id] ?? []) {
          const card = document.createElement('li')
          card.setAttribute('data-board-item', id)
          card.style.cssText = 'position: relative; height: 40px;'
          const handle = document.createElement('button')
          handle.type = 'button'
          handle.setAttribute('data-board-part', 'handle')
          handle.textContent = `Move ${id}`
          handle.disabled =
            options.fixed?.includes(id) === true || options.closed?.includes(column.id) === true
          card.append(handle)
          list.append(card)
        }
        const slot = document.createElement('span')
        slot.setAttribute('data-board-part', 'slot')
        slot.style.cssText = 'position: absolute; inset-block-start: 0; inset-inline: 0;'
        section.append(list, slot)
        return section
      }),
    )
  }
  draw(Object.fromEntries(COLUMNS.map((column) => [column.id, column.items])))
  const steps: BoardStep[] = []
  const commits: Fixture['commits'] = []
  const stop = attachBoard(
    board,
    (step) => steps.push(step),
    (value, move) => {
      commits.push({ value, move })
      if (options.redraw === true) draw(value)
    },
  )
  return { board, steps, commits, stop }
}

const handle = (id: string) =>
  document.querySelector<HTMLButtonElement>(
    `[data-board-item="${id}"] [data-board-part="handle"]`,
  ) as HTMLButtonElement

const last = (steps: BoardStep[]) => steps[steps.length - 1]

function key(name: string) {
  const target = document.activeElement ?? document.body
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
}

/** A pointer event of `type` on `target` at `x`, `y`, from the primary button of `kind`. */
function pointer(target: Element, type: string, x: number, y: number, kind = 'mouse') {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: kind,
      isPrimary: true,
      button: type === 'pointermove' ? -1 : 0,
      buttons: type === 'pointerup' ? 0 : 1,
      clientX: x,
      clientY: y,
    }),
  )
}

/** The click a pointer's press ends with, which carries the press count a key's click does not. */
const pointerClick = (target: Element) =>
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))

/** Presses card `id`'s handle with a mouse and drags it `by` pixels down, without letting go. */
function drag(id: string, by: number) {
  const grip = handle(id)
  const box = grip.getBoundingClientRect()
  const x = box.left + box.width / 2
  const y = box.top + box.height / 2
  pointer(grip, 'pointerdown', x, y)
  pointer(grip, 'pointermove', x, y + by / 2)
  pointer(grip, 'pointermove', x, y + by)
  return { grip, x, y: y + by }
}

describe('boardPlacement', () => {
  const columns = [
    { id: 'todo', items: [{ id: 'a' }, { id: 'b' }] },
    { id: 'done', items: [{ id: 'c' }] },
  ]
  const ids = (placed: ReturnType<typeof boardPlacement>) =>
    Object.fromEntries(placed.map(({ column, items }) => [column.id, items.map((item) => item.id)]))

  it('draws each column’s items where they are without a value', () => {
    expect(ids(boardPlacement(columns, undefined))).toEqual({ todo: ['a', 'b'], done: ['c'] })
  })

  it('moves an item to the column the value names, in the value’s order', () => {
    expect(ids(boardPlacement(columns, { todo: ['b'], done: ['a', 'c'] }))).toEqual({
      todo: ['b'],
      done: ['a', 'c'],
    })
  })

  it('passes over an unknown id, a second mention and an unknown column', () => {
    expect(
      ids(boardPlacement(columns, { todo: ['x', 'b', 'b'], done: ['b', 'c'], gone: ['a'] })),
    ).toEqual({ todo: ['b', 'a'], done: ['c'] })
  })

  it('leaves an item the value does not name in its own column, after the named ones', () => {
    expect(ids(boardPlacement(columns, { done: ['c', 'a'] }))).toEqual({
      todo: ['b'],
      done: ['c', 'a'],
    })
  })
})

describe('the keys', () => {
  it('moves a card to the next column at the same place, and commits once on the drop', async () => {
    const { steps, commits } = mount()
    handle('b').focus()
    handle('b').click()
    expect(last(steps)).toMatchObject({
      id: 'b',
      held: true,
      column: 'todo',
      position: 2,
      count: 3,
      previous: null,
      next: 'doing',
      phase: 'lifted',
    })
    key('ArrowRight')
    expect(last(steps)).toMatchObject({ column: 'doing', position: 2, count: 2, phase: 'moved' })
    key('ArrowRight')
    // The column after holds no card, so the card goes to its end, the first place.
    expect(last(steps)).toMatchObject({ column: 'done', position: 1, count: 1, next: null })
    expect(commits).toEqual([])
    handle('b').click()
    expect(commits).toEqual([
      {
        value: { todo: ['a', 'c'], doing: ['d'], done: ['b'] },
        move: { id: 'b', from: { column: 'todo', index: 1 }, to: { column: 'done', index: 0 } },
      },
    ])
    expect(last(steps)).toMatchObject({ held: false, column: 'done', phase: 'dropped' })
  })

  it('gives the column a card would land in room at its end while it is held', () => {
    const { board } = mount()
    handle('a').focus()
    handle('a').click()
    key('ArrowRight')
    const doing = board.querySelector<HTMLElement>('[data-board-column="doing"]') as HTMLElement
    expect(doing.hasAttribute('data-receiving')).toBe(true)
    expect(doing.querySelector<HTMLElement>('ul')?.style.paddingBlockEnd).toBe('48px')
    key('Escape')
    expect(doing.hasAttribute('data-receiving')).toBe(false)
    expect(doing.querySelector<HTMLElement>('ul')?.style.paddingBlockEnd).toBe('')
  })

  it('keeps a board of stacked columns as tall while a card is in another column', () => {
    const { board } = mount({ stacked: true })
    const before = board.getBoundingClientRect().height
    const todo = board.querySelector<HTMLElement>('[data-board-list="todo"]') as HTMLElement
    handle('a').focus()
    handle('a').click()
    key('ArrowRight')
    // To do gives back the card and its gap, which Doing is given.
    expect(todo.style.marginBlockEnd).toBe('-48px')
    expect(board.getBoundingClientRect().height).toBe(before)
    key('Escape')
    expect(todo.style.marginBlockEnd).toBe('')
  })

  it('keeps the end of the held card’s own column when the columns are side by side', () => {
    const { board } = mount()
    handle('a').focus()
    handle('a').click()
    key('ArrowRight')
    const todo = board.querySelector<HTMLElement>('[data-board-list="todo"]') as HTMLElement
    expect(todo.style.marginBlockEnd).toBe('')
    key('Escape')
  })

  it('draws the held card over its landing place in the other column', async () => {
    mount()
    handle('a').focus()
    handle('a').click()
    key('ArrowRight')
    key('ArrowDown')
    const card = document.querySelector('[data-board-item="a"]') as HTMLElement
    const d = document.querySelector('[data-board-item="d"]') as HTMLElement
    await vi.waitFor(() => {
      const box = card.getBoundingClientRect()
      const below = d.getBoundingClientRect()
      expect(Math.abs(box.left - below.left)).toBeLessThan(1)
      expect(Math.abs(box.top - (below.bottom + 8))).toBeLessThan(1)
    })
  })

  it('moves within a column with the arrows, Home and End', () => {
    const { steps, commits } = mount()
    handle('a').focus()
    handle('a').click()
    key('End')
    expect(last(steps)).toMatchObject({ column: 'todo', position: 3, count: 3 })
    key('ArrowDown')
    expect(last(steps)).toMatchObject({ position: 3 })
    key('Home')
    expect(last(steps)).toMatchObject({ position: 1 })
    key('ArrowDown')
    handle('a').click()
    expect(commits[0]?.value).toEqual({ todo: ['b', 'a', 'c'], doing: ['d'], done: [] })
    expect(commits[0]?.move).toEqual({
      id: 'a',
      from: { column: 'todo', index: 0 },
      to: { column: 'todo', index: 1 },
    })
  })

  it('puts the card back with Escape and commits nothing', () => {
    const { steps, commits } = mount()
    handle('c').focus()
    handle('c').click()
    key('ArrowRight')
    key('Escape')
    expect(last(steps)).toMatchObject({
      held: false,
      column: 'todo',
      position: 3,
      phase: 'cancelled',
    })
    expect(commits).toEqual([])
  })

  it('commits nothing for a card dropped where it was', () => {
    const { commits } = mount()
    handle('a').focus()
    handle('a').click()
    key('ArrowRight')
    key('ArrowLeft')
    handle('a').click()
    expect(commits).toEqual([])
  })

  it('passes over a column that takes no card', () => {
    const { steps } = mount({ closed: ['doing'] })
    handle('a').focus()
    handle('a').click()
    expect(last(steps)).toMatchObject({ next: 'done' })
    key('ArrowRight')
    expect(last(steps)).toMatchObject({ column: 'done', position: 1, previous: 'todo' })
  })

  it('reads ArrowLeft as the next column where the board reads right to left', () => {
    const { steps } = mount({ dir: 'rtl' })
    handle('a').focus()
    handle('a').click()
    key('ArrowLeft')
    expect(last(steps)).toMatchObject({ column: 'doing' })
    key('ArrowRight')
    expect(last(steps)).toMatchObject({ column: 'todo' })
  })

  it('lifts no card whose handle is disabled', () => {
    const { steps } = mount({ fixed: ['b'] })
    handle('b').click()
    expect(steps).toEqual([])
  })
})

describe('a pointer drag', () => {
  it('is put back by Escape, and the moves after it lift nothing until the pointer lifts', () => {
    const { steps, commits } = mount()
    const { grip, x, y } = drag('a', 60)
    expect(last(steps)).toMatchObject({ id: 'a', held: true, dragging: true })
    grip.focus()
    key('Escape')
    expect(last(steps)).toMatchObject({ id: 'a', held: false, phase: 'cancelled' })
    const said = steps.length
    pointer(grip, 'pointermove', x, y + 40)
    pointer(grip, 'pointerup', x, y + 40)
    // The click the press ends with is the drag's, and lifts nothing.
    pointerClick(grip)
    expect(steps).toHaveLength(said)
    expect(commits).toEqual([])
  })

  it('hears Escape when focus is outside the board, as after a mouse press in Safari', () => {
    const field = document.createElement('input')
    document.body.append(field)
    const { steps } = mount()
    const { grip, x, y } = drag('b', 60)
    // A mouse press does not focus a button in Safari, so focus stays where it was.
    field.focus()
    key('Escape')
    expect(last(steps)).toMatchObject({ id: 'b', held: false, phase: 'cancelled' })
    pointer(grip, 'pointermove', x, y + 40)
    expect(last(steps)?.held).toBe(false)
  })

  it('puts back a card held by a press on Escape where no element has focus', async () => {
    const { steps } = mount()
    // A real press: Safari gives the handle no focus, and Escape goes to the body.
    await userEvent.click(handle('c'))
    expect(last(steps)).toMatchObject({ id: 'c', held: true, dragging: false })
    await userEvent.keyboard('{Escape}')
    expect(last(steps)).toMatchObject({ id: 'c', held: false, phase: 'cancelled' })
  })

  it('leaves Escape in a field outside the board to the field while a card is held by a press', () => {
    const field = document.createElement('input')
    document.body.append(field)
    const { steps } = mount()
    // A press that leaves focus in the field, as a mouse press in Safari does.
    field.focus()
    handle('a').click()
    expect(last(steps)).toMatchObject({ id: 'a', held: true })
    key('Escape')
    expect(last(steps)).toMatchObject({ id: 'a', held: true })
    handle('a').click()
    expect(last(steps)).toMatchObject({ held: false, phase: 'dropped' })
  })

  it('lifts on a finger’s press only past a finger’s slop, so a tap that drifts is a press', () => {
    const { steps } = mount()
    const grip = handle('a')
    const box = grip.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    // Six pixels is past a mouse's slop and inside a finger's.
    pointer(grip, 'pointerdown', x, y, 'touch')
    pointer(grip, 'pointermove', x, y + 6, 'touch')
    pointer(grip, 'pointerup', x, y + 6, 'touch')
    expect(steps).toEqual([])
    pointerClick(grip)
    expect(last(steps)).toMatchObject({ id: 'a', held: true, dragging: false, phase: 'lifted' })
    grip.click()
    steps.length = 0
    pointer(grip, 'pointerdown', x, y, 'mouse')
    pointer(grip, 'pointermove', x, y + 6, 'mouse')
    expect(last(steps)).toMatchObject({ id: 'a', held: true, dragging: true })
    pointer(grip, 'pointerup', x, y + 6, 'mouse')
  })

  it('keeps a dragged card inside a board that scrolls sideways, and lets it past one that does not', () => {
    const { board } = mount()
    board.style.overflowX = 'auto'
    const outer = board.getBoundingClientRect()
    const { grip, x } = drag('a', -300)
    let box = (
      document.querySelector('[data-board-item="a"]') as HTMLElement
    ).getBoundingClientRect()
    expect(box.top).toBeCloseTo(outer.top, 0)
    pointer(grip, 'pointermove', x - 400, outer.bottom + 300)
    box = (document.querySelector('[data-board-item="a"]') as HTMLElement).getBoundingClientRect()
    expect(box.bottom).toBeCloseTo(outer.top + board.clientHeight, 0)
    expect(box.left).toBeCloseTo(outer.left, 0)
    // Nothing passes the board's box, so it has nothing to scroll up and down.
    expect(board.scrollHeight).toBe(board.clientHeight)
    pointer(grip, 'pointerup', x - 400, outer.bottom + 300)

    // Without a scroller, nothing cuts the card off, and it follows the pointer past the board.
    board.style.overflowX = ''
    const loose = drag('b', -300)
    box = (document.querySelector('[data-board-item="b"]') as HTMLElement).getBoundingClientRect()
    expect(box.top).toBeLessThan(outer.top - 100)
    pointer(loose.grip, 'pointerup', loose.x, loose.y)
  })
})

describe('a redraw', () => {
  it('springs the moved card from where it was and gives its new handle focus', async () => {
    const { commits } = mount({ redraw: true })
    handle('a').focus()
    handle('a').click()
    key('ArrowRight')
    handle('a').click()
    expect(commits).toHaveLength(1)
    // The card is a new element in the column it moved to, and focus follows it.
    await vi.waitFor(() => expect(document.activeElement).toBe(handle('a')))
    expect(handle('a').closest('[data-board-column]')?.getAttribute('data-board-column')).toBe(
      'doing',
    )
    const card = handle('a').closest('li') as HTMLElement
    await vi.waitFor(() => expect(card.style.translate).toBe(''))
  })
})

describe('an agent', () => {
  it('moves a card to the place of another card, or to a column’s end', () => {
    const { board, commits } = mount()
    moveBoardCard(board, ['a', 'd'])
    expect(commits[0]).toEqual({
      value: { todo: ['b', 'c'], doing: ['a', 'd'], done: [] },
      move: { id: 'a', from: { column: 'todo', index: 0 }, to: { column: 'doing', index: 0 } },
    })
    moveBoardCard(board, ['b', 'done'])
    expect(commits[1]?.move).toEqual({
      id: 'b',
      from: { column: 'todo', index: 1 },
      to: { column: 'done', index: 0 },
    })
    moveBoardCard(board, ['a', 'c'])
    expect(commits[2]?.value.todo).toEqual(['b', 'c', 'a'])
  })

  it('puts back the card a person holds, says so, and moves the card it was asked to', () => {
    const { board, steps, commits } = mount()
    handle('a').focus()
    handle('a').click()
    key('ArrowRight')
    moveBoardCard(board, ['c', 'done'])
    expect(last(steps)).toMatchObject({
      id: 'a',
      held: false,
      column: 'todo',
      position: 1,
      phase: 'cancelled',
    })
    expect(commits).toHaveLength(1)
    expect(commits[0]?.move).toEqual({
      id: 'c',
      from: { column: 'todo', index: 2 },
      to: { column: 'done', index: 0 },
    })
  })

  it('ends a drag a person makes, and the pointer’s next move lifts nothing', () => {
    const { board, steps } = mount()
    const { grip, x, y } = drag('a', 60)
    moveBoardCard(board, ['d', 'done'])
    expect(last(steps)).toMatchObject({ id: 'a', held: false, phase: 'cancelled' })
    const said = steps.length
    pointer(grip, 'pointermove', x, y + 40)
    pointer(grip, 'pointerup', x, y + 40)
    expect(steps).toHaveLength(said)
  })

  it('changes nothing for a card already at the end of the column it is sent to', () => {
    const { board, commits } = mount()
    moveBoardCard(board, ['c', 'todo'])
    expect(commits).toEqual([])
  })

  it('refuses what a person could not do, with why', () => {
    const { board } = mount({ closed: ['done'], fixed: ['c'] })
    expect(() => moveBoardCard(board, ['a'])).toThrow(/two ids/)
    expect(() => moveBoardCard(board, ['x', 'todo'])).toThrow(/no card/)
    expect(() => moveBoardCard(board, ['a', 'nowhere'])).toThrow(/no card and no column/)
    expect(() => moveBoardCard(board, ['a', 'done'])).toThrow(/takes no cards/)
    expect(() => moveBoardCard(board, ['c', 'doing'])).toThrow(/cannot be moved/)
    expect(() => moveBoardCard(board, ['a', 'c'])).toThrow(/not taken/)
  })
})

describe('an agent opening a card', () => {
  /** Gives card `id` a title of `kind` after its handle, and returns the title. */
  function title(id: string, kind: 'a' | 'button' | 'span'): HTMLElement {
    const element = document.createElement(kind)
    element.textContent = id
    if (kind !== 'span') element.setAttribute('data-board-part', 'title')
    if (element instanceof HTMLAnchorElement) element.href = `#${id}`
    handle(id).after(element)
    return element
  }

  it('presses the link or the button of the card its id names', () => {
    const { board, steps } = mount()
    const link = title('a', 'a')
    const button = title('b', 'button')
    const pressed: string[] = []
    link.addEventListener('click', (event) => {
      event.preventDefault()
      pressed.push('a')
    })
    button.addEventListener('click', () => pressed.push('b'))
    chooseBoardCard(board, 'a')
    chooseBoardCard(board, 'b')
    expect(pressed).toEqual(['a', 'b'])
    // A press on a title lifts nothing: only the handle moves a card.
    expect(steps).toEqual([])
  })

  it('stops the click of a press on a title that moved, and lets a still one through', () => {
    const { board, steps } = mount()
    const link = title('a', 'a')
    const opened: string[] = []
    link.addEventListener('click', (event) => {
      event.preventDefault()
      opened.push('a')
    })
    const box = link.getBoundingClientRect()
    const at = (type: string, x: number) =>
      link.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          isPrimary: true,
          button: 0,
          clientX: x,
          clientY: box.top + 2,
        }),
      )
    const click = () =>
      link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
    // A press that moves past the slop, as a person who tries to move the card by its body.
    at('pointerdown', box.left + 2)
    at('pointermove', box.left + 30)
    at('pointerup', box.left + 30)
    click()
    expect(opened).toEqual([])
    expect(steps).toEqual([])
    // A press that does not move opens the card.
    at('pointerdown', box.left + 2)
    at('pointerup', box.left + 3)
    click()
    expect(opened).toEqual(['a'])
    // A click from a key carries no pointer, and always opens it.
    at('pointerdown', box.left + 2)
    at('pointermove', box.left + 30)
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }))
    expect(opened).toEqual(['a', 'a'])
    board.remove()
  })

  it('opens a card on a finger’s tap that drifts less than a finger’s slop', () => {
    const { board } = mount()
    const link = title('a', 'a')
    const opened: string[] = []
    link.addEventListener('click', (event) => {
      event.preventDefault()
      opened.push('a')
    })
    const box = link.getBoundingClientRect()
    const y = box.top + 2
    // Six pixels is past a mouse's slop and inside a finger's.
    pointer(link, 'pointerdown', box.left + 2, y, 'touch')
    pointer(link, 'pointermove', box.left + 8, y, 'touch')
    pointer(link, 'pointerup', box.left + 8, y, 'touch')
    pointerClick(link)
    expect(opened).toEqual(['a'])
    // Past a finger's slop it is not a press.
    pointer(link, 'pointerdown', box.left + 2, y, 'touch')
    pointer(link, 'pointermove', box.left + 14, y, 'touch')
    pointer(link, 'pointerup', box.left + 14, y, 'touch')
    pointerClick(link)
    expect(opened).toEqual(['a'])
    board.remove()
  })

  it('refuses an id that names no card, and a card that only reads', () => {
    const { board } = mount()
    title('c', 'span')
    expect(() => chooseBoardCard(board, 'x')).toThrow(/no card/)
    expect(() => chooseBoardCard(board, 'c')).toThrow(/only reads/)
    expect(() => chooseBoardCard(null, 'a')).toThrow(/not drawn/)
  })
})
