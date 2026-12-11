import { userEvent } from 'vitest/browser'
import { afterEach, describe, expect, it } from 'vitest'

import { attachSortable, moveSortableRow, type SortableStep } from './sortable'

/**
 * `attachSortable` and `moveSortableRow`, which every framework's SortableList takes its moves
 * from: how a drag and a held row end, and how far a pointer moves before a press is a drag. The
 * list here is plain DOM in the member's shape: rows of a fixed height, each with a handle. A
 * commit leaves the rows as they are, as a caller that keeps its order does.
 */

afterEach(() => {
  document.body.replaceChildren()
})

interface Fixture {
  list: HTMLElement
  steps: SortableStep[]
  commits: string[][]
}

/** A list of the rows `ids`, each 40px tall, with a handle. */
function mount(ids: readonly string[] = ['a', 'b', 'c']): Fixture {
  const list = document.createElement('ul')
  list.style.cssText =
    'position: relative; display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; width: 320px;'
  for (const id of ids) {
    const row = document.createElement('li')
    row.setAttribute('data-sortable-item', id)
    row.style.cssText = 'position: relative; height: 40px;'
    const handle = document.createElement('button')
    handle.type = 'button'
    handle.setAttribute('data-sortable-list-part', 'handle')
    handle.textContent = `Move ${id}`
    row.append(handle)
    list.append(row)
  }
  document.body.append(list)
  const steps: SortableStep[] = []
  const commits: string[][] = []
  attachSortable(
    list,
    null,
    (step) => steps.push(step),
    (order) => commits.push(order),
  )
  return { list, steps, commits }
}

const handle = (id: string) =>
  document.querySelector<HTMLButtonElement>(
    `[data-sortable-item="${id}"] [data-sortable-list-part="handle"]`,
  ) as HTMLButtonElement

const last = (steps: SortableStep[]) => steps[steps.length - 1]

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

/** Presses row `id`'s handle with a mouse and drags it `by` pixels down, without letting go. */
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

describe('a pointer drag', () => {
  it('is put back by Escape, and the moves after it lift nothing until the pointer lifts', () => {
    const { steps, commits } = mount()
    const { grip, x, y } = drag('a', 60)
    expect(last(steps)).toMatchObject({ id: 'a', held: true, dragging: true })
    grip.focus()
    key('Escape')
    expect(last(steps)).toMatchObject({ id: 'a', held: false, position: 1, phase: 'cancelled' })
    const said = steps.length
    pointer(grip, 'pointermove', x, y + 20)
    pointer(grip, 'pointerup', x, y + 20)
    // The click the press ends with is the drag's, and lifts nothing.
    pointerClick(grip)
    expect(steps).toHaveLength(said)
    expect(commits).toEqual([])
  })

  it('hears Escape when focus is outside the list, as after a mouse press in Safari', () => {
    const field = document.createElement('input')
    document.body.append(field)
    const { steps } = mount()
    const { grip, x, y } = drag('b', 40)
    // A mouse press does not focus a button in Safari, so focus stays where it was.
    field.focus()
    key('Escape')
    expect(last(steps)).toMatchObject({ id: 'b', held: false, phase: 'cancelled' })
    pointer(grip, 'pointermove', x, y + 20)
    expect(last(steps)?.held).toBe(false)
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
})

describe('a row held by a press', () => {
  it('is put back on Escape where no element has focus', async () => {
    const { steps } = mount()
    // A real press: Safari gives the handle no focus, and Escape goes to the body.
    await userEvent.click(handle('c'))
    expect(last(steps)).toMatchObject({ id: 'c', held: true, dragging: false })
    await userEvent.keyboard('{Escape}')
    expect(last(steps)).toMatchObject({ id: 'c', held: false, phase: 'cancelled' })
  })

  it('leaves Escape in a field outside the list to the field', () => {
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
})

describe('an agent', () => {
  it('puts back the row a person holds, says so, and moves the row it was asked to', () => {
    const { list, steps, commits } = mount()
    handle('a').focus()
    handle('a').click()
    key('ArrowDown')
    moveSortableRow(list, ['c', 'b'])
    expect(last(steps)).toMatchObject({ id: 'a', held: false, position: 1, phase: 'cancelled' })
    expect(commits).toEqual([['a', 'c', 'b']])
  })

  it('ends a drag a person makes, and the pointer’s next move lifts nothing', () => {
    const { list, steps } = mount()
    const { grip, x, y } = drag('a', 40)
    moveSortableRow(list, ['c', 'b'])
    expect(last(steps)).toMatchObject({ id: 'a', held: false, phase: 'cancelled' })
    const said = steps.length
    pointer(grip, 'pointermove', x, y + 20)
    pointer(grip, 'pointerup', x, y + 20)
    expect(steps).toHaveLength(said)
  })
})
