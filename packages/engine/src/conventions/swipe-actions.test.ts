import { afterEach, describe, expect, it, vi } from 'vitest'

import { listActionMenus, listActions, runListAction } from './list-items'
import { attachSwipeActions, swipeTrayActions, type SwipeAction } from './swipe-actions'

/**
 * How a touch swipe shows a List row's actions (`design/components/list.md`, Actions on a row),
 * on a row drawn as the member draws it: content beside two trays placed at the row's edges.
 * The document carries no theme, so every settle is drawn at once, as under reduced motion, and
 * each assertion reads where the row rests.
 */

const detach: (() => void)[] = []

afterEach(() => {
  while (detach.length > 0) detach.pop()?.()
  document.body.replaceChildren()
  document.documentElement.removeAttribute('dir')
})

const TRAY_STYLE = 'position: absolute; inset-block: 0; display: flex;'
const BUTTON_STYLE = 'inline-size: 60px; border: 0; padding: 0;'

interface Drawn {
  list: HTMLUListElement
  row: HTMLLIElement
  title: HTMLAnchorElement
  leading: HTMLElement | null
  trailing: HTMLElement | null
}

/** A list of one row 320 pixels wide, with a tray for each edge that has a button. */
function draw(
  options: { leading?: readonly string[]; trailing?: readonly string[]; dir?: 'rtl' } = {},
): Drawn {
  const { leading = ['Pin'], trailing = ['Archive', 'Delete'] } = options
  const list = document.createElement('ul')
  list.style.cssText = 'margin: 0; padding: 0; list-style: none; inline-size: 320px;'
  if (options.dir) list.dir = options.dir
  const row = document.createElement('li')
  row.style.cssText = 'position: relative; display: flex; block-size: 48px; overflow: clip;'
  const title = document.createElement('a')
  title.href = '#ada'
  title.textContent = 'Ada Okafor'
  const text = document.createElement('span')
  text.append(title)
  row.append(text)
  const tray = (edge: 'leading' | 'trailing', labels: readonly string[]) => {
    if (labels.length === 0) return null
    const element = document.createElement('span')
    element.setAttribute('data-swipe-tray', edge)
    element.setAttribute('aria-hidden', 'true')
    element.style.cssText = `${TRAY_STYLE} inset-inline-${edge === 'leading' ? 'start' : 'end'}: 0;`
    for (const label of labels) {
      const button = document.createElement('button')
      button.type = 'button'
      button.tabIndex = -1
      button.textContent = label
      button.style.cssText = BUTTON_STYLE
      element.append(button)
    }
    row.append(element)
    return element
  }
  const drawn = {
    list,
    row,
    title,
    leading: tray('leading', leading),
    trailing: tray('trailing', trailing),
  }
  list.append(row)
  document.body.append(list)
  return drawn
}

function attach(
  row: HTMLElement,
  actions: Partial<Record<'leading' | 'trailing', SwipeAction[]>> = {},
) {
  detach.push(
    attachSwipeActions(row, {
      title: () => row.querySelector('a')?.textContent ?? '',
      leading: () => actions.leading,
      trailing: () => actions.trailing,
    }),
  )
}

let pointer = 20

/** How far apart, in milliseconds, a swipe's moves are. */
const MOVE_MS = 8

/**
 * An event that carries `at` as its time. A release's speed is read from its events' times, and
 * the events a test dispatches one after another carry the times the browser dispatched them at,
 * which are equal or far apart depending on the machine's load. So each event is given the time a
 * finger's would have.
 */
function at<Type extends Event>(event: Type, time: number): Type {
  Object.defineProperty(event, 'timeStamp', { value: time })
  return event
}

/**
 * A finger's press at `x`, moved through `moves` a few milliseconds apart, lifted after `rest`
 * milliseconds still.
 */
async function swipe(
  target: Element,
  x: number,
  moves: readonly number[],
  options: { rest?: number; type?: string; y?: readonly number[] } = {},
): Promise<void> {
  const { rest = 150, type = 'touch' } = options
  pointer += 1
  const init = (clientX: number, clientY = 24): PointerEventInit => ({
    bubbles: true,
    cancelable: true,
    isPrimary: true,
    pointerId: pointer,
    pointerType: type,
    button: 0,
    clientX,
    clientY,
  })
  let time = performance.now()
  target.dispatchEvent(at(new PointerEvent('pointerdown', init(x)), time))
  let last = x
  moves.forEach((to, index) => {
    last = to
    time += MOVE_MS
    target.dispatchEvent(at(new PointerEvent('pointermove', init(to, options.y?.[index])), time))
  })
  // A finger held still before it lifts carries no speed into the release.
  if (rest > 0) await new Promise((resolve) => setTimeout(resolve, rest))
  time = Math.max(time + Math.max(rest, MOVE_MS), performance.now())
  target.dispatchEvent(at(new PointerEvent('pointerup', init(last, options.y?.at(-1))), time))
  // The settle's promise ends a task later, when the row is cleaned.
  await new Promise((resolve) => setTimeout(resolve, 0))
}

/** The horizontal `translate` written on an element, in pixels, or 0 when none is. */
const shift = (element: Element | null): number => {
  const value = (element as HTMLElement | null)?.style.translate ?? ''
  return value === '' ? 0 : Number.parseFloat(value)
}

describe('a touch swipe', () => {
  it('toward the row’s start, past half of the tray, leaves the trailing tray open', async () => {
    const { row, title, trailing } = draw()
    attach(row)
    await swipe(title, 200, [190, 170, 130, 90])
    expect(row.getAttribute('data-swipe')).toBe('trailing')
    // The content rests one tray's width toward the start, and the tray at the row's end.
    expect(shift(title.parentElement)).toBe(-120)
    expect(shift(trailing)).toBe(0)
  })

  it('toward the row’s end shows the leading tray', async () => {
    const { row, title, leading } = draw()
    attach(row)
    await swipe(title, 100, [110, 130, 160, 190])
    expect(row.getAttribute('data-swipe')).toBe('leading')
    expect(shift(title.parentElement)).toBe(60)
    expect(shift(leading)).toBe(0)
  })

  it('released short of half of the tray closes it, and the row is drawn as before', async () => {
    const { row, title, trailing } = draw()
    attach(row)
    await swipe(title, 200, [190, 170, 160])
    expect(row.hasAttribute('data-swipe')).toBe(false)
    expect(title.parentElement?.style.translate).toBe('')
    expect(trailing?.style.translate).toBe('')
  })

  it('flicked toward the tray opens it short of half', async () => {
    const { row, title } = draw()
    attach(row)
    await swipe(title, 200, [190, 180, 170], { rest: 0 })
    expect(row.getAttribute('data-swipe')).toBe('trailing')
  })

  it('moves no further than the tray is wide', async () => {
    const { row, title } = draw()
    attach(row)
    await swipe(title, 300, [290, 200, 100, 10])
    expect(shift(title.parentElement)).toBe(-120)
  })

  it('does not move toward an edge with no tray', async () => {
    const { row, title } = draw({ leading: [] })
    attach(row)
    await swipe(title, 100, [110, 150, 250])
    expect(row.hasAttribute('data-swipe')).toBe(false)
    expect(title.parentElement?.style.translate ?? '').toMatch(/^(|0px 0px|0px)$/)
  })

  it('that moves more down than across is the page’s scroll, and the row stays', async () => {
    const { row, title } = draw()
    attach(row)
    await swipe(title, 200, [196, 190, 150], { y: [40, 80, 120] })
    expect(row.hasAttribute('data-swipe')).toBe(false)
    expect(title.parentElement?.style.translate).toBe('')
  })

  it('with a pen swipes as a finger does', async () => {
    const { row, title } = draw()
    attach(row)
    await swipe(title, 200, [190, 150, 90], { type: 'pen' })
    expect(row.getAttribute('data-swipe')).toBe('trailing')
  })

  it('with a mouse moves nothing: the menu is the mouse’s path', async () => {
    const { row, title } = draw()
    attach(row)
    await swipe(title, 200, [190, 150, 90], { type: 'mouse' })
    expect(row.hasAttribute('data-swipe')).toBe(false)
  })

  it('mirrors right to left: toward the row’s start is toward the right', async () => {
    const { row, title, trailing } = draw({ dir: 'rtl' })
    attach(row)
    await swipe(title, 100, [110, 150, 190, 230])
    expect(row.getAttribute('data-swipe')).toBe('trailing')
    expect(shift(title.parentElement)).toBe(120)
    // The trailing tray is at the row's left edge, drawn in place.
    expect(shift(trailing)).toBe(0)
    expect(trailing!.getBoundingClientRect().left).toBe(row.getBoundingClientRect().left)
  })

  it('on an open row moves it from where it rests', async () => {
    const { row, title } = draw()
    attach(row)
    await swipe(title, 200, [190, 150, 90])
    await swipe(title, 100, [110, 150, 200, 240])
    expect(row.hasAttribute('data-swipe')).toBe(false)
  })
})

describe('the click a swipe ends with', () => {
  it('is not a press on the row', async () => {
    const { row, title } = draw()
    attach(row)
    const pressed = vi.fn((event: MouseEvent) => event.preventDefault())
    title.addEventListener('click', pressed)
    await swipe(title, 200, [190, 150, 90], { rest: 0 })
    title.click()
    expect(pressed).not.toHaveBeenCalled()
  })

  it('after a tap that closes the open row is not a press on the row either', async () => {
    const { row, title } = draw()
    attach(row)
    await swipe(title, 200, [190, 150, 90])
    const pressed = vi.fn((event: MouseEvent) => event.preventDefault())
    title.addEventListener('click', pressed)
    await swipe(title, 50, [], { rest: 0 })
    title.click()
    expect(pressed).not.toHaveBeenCalled()
    expect(row.hasAttribute('data-swipe')).toBe(false)
    // The next press is the row's.
    title.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    title.click()
    expect(pressed).toHaveBeenCalledTimes(1)
  })

  it('leaves a tap on a closed row to the row', async () => {
    const { row, title } = draw()
    attach(row)
    const pressed = vi.fn((event: MouseEvent) => event.preventDefault())
    title.addEventListener('click', pressed)
    await swipe(title, 50, [], { rest: 0 })
    title.click()
    expect(pressed).toHaveBeenCalledTimes(1)
  })
})

describe('an open tray', () => {
  async function opened() {
    const drawn = draw()
    attach(drawn.row)
    await swipe(drawn.title, 200, [190, 150, 90])
    expect(drawn.row.getAttribute('data-swipe')).toBe('trailing')
    return drawn
  }

  const settled = () => new Promise((resolve) => setTimeout(resolve, 0))

  it('closes after a press on one of its buttons, which takes its own click', async () => {
    const { row, trailing } = await opened()
    const archive = trailing!.querySelector('button') as HTMLButtonElement
    const ran = vi.fn()
    archive.addEventListener('click', ran)
    archive.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, pointerType: 'touch' }),
    )
    archive.click()
    await settled()
    expect(ran).toHaveBeenCalledTimes(1)
    expect(row.hasAttribute('data-swipe')).toBe(false)
  })

  it('keeps focus where it was on a press of its buttons', async () => {
    const { trailing } = await opened()
    const archive = trailing!.querySelector('button') as HTMLButtonElement
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    archive.dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
  })

  it('closes on a press outside the row', async () => {
    const { row } = await opened()
    document.body.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, pointerType: 'touch' }),
    )
    await settled()
    expect(row.hasAttribute('data-swipe')).toBe(false)
  })

  it('closes on Escape', async () => {
    const { row } = await opened()
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await settled()
    expect(row.hasAttribute('data-swipe')).toBe(false)
  })

  it('closes when the page scrolls', async () => {
    const { row } = await opened()
    document.dispatchEvent(new Event('scroll'))
    await settled()
    expect(row.hasAttribute('data-swipe')).toBe(false)
  })

  it('closes when focus moves outside the row', async () => {
    const { row } = await opened()
    const elsewhere = document.createElement('button')
    document.body.append(elsewhere)
    elsewhere.focus()
    await settled()
    expect(row.hasAttribute('data-swipe')).toBe(false)
  })

  it('closes on a mouse press on the row, which is not a press on the row', async () => {
    const { row, title } = await opened()
    const pressed = vi.fn((event: MouseEvent) => event.preventDefault())
    title.addEventListener('click', pressed)
    title.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, pointerType: 'mouse' }),
    )
    title.click()
    await settled()
    expect(pressed).not.toHaveBeenCalled()
    expect(row.hasAttribute('data-swipe')).toBe(false)
  })
})

describe('what stops', () => {
  it('draws the row closed and takes no more swipes', async () => {
    const { row, title } = draw()
    const stop = attachSwipeActions(row, {
      title: () => 'Ada Okafor',
      leading: () => [],
      trailing: () => [],
    })
    await swipe(title, 200, [190, 150, 90])
    expect(row.getAttribute('data-swipe')).toBe('trailing')
    stop()
    expect(row.hasAttribute('data-swipe')).toBe(false)
    await swipe(title, 200, [190, 150, 90])
    expect(row.hasAttribute('data-swipe')).toBe(false)
  })
})

describe('swipeTrayActions', () => {
  it('is the first three enabled actions of an edge', () => {
    const action = (id: string, disabled?: boolean): SwipeAction => ({
      id,
      label: id,
      ...(disabled ? { disabled } : {}),
    })
    expect(
      swipeTrayActions([action('a'), action('b', true), action('c'), action('d'), action('e')]).map(
        (entry) => entry.id,
      ),
    ).toEqual(['a', 'c', 'd'])
    expect(swipeTrayActions(undefined)).toEqual([])
  })
})

describe('what an agent reads and runs', () => {
  function rows(titles: readonly string[]) {
    const list = document.createElement('ul')
    for (const title of titles) {
      const row = document.createElement('li')
      row.innerHTML = `<a href="#">${title}</a><span data-list-part="more"></span>`
      list.append(row)
    }
    document.body.append(list)
    return list
  }

  it('lists each row’s actions by its title and the action’s id, leading first', () => {
    const list = rows(['Ada Okafor', 'Bao Tran', 'Ada Okafor', 'Carmen Ruiz'])
    const [ada, bao, again] = Array.from(list.children) as HTMLElement[]
    const archive = vi.fn()
    attach(ada!, {
      leading: [{ id: 'pin', label: 'Pin' }],
      trailing: [
        { id: 'archive', label: 'Archive', onSelect: archive },
        { id: 'delete', label: 'Delete', tone: 'danger' },
      ],
    })
    attach(bao!, { trailing: [{ id: 'archive', label: 'Archive', disabled: true }] })
    attach(again!, { trailing: [{ id: 'archive', label: 'Archive' }] })
    expect(listActions(list)).toEqual([
      { id: 'Ada Okafor / pin', label: 'Pin' },
      { id: 'Ada Okafor / archive', label: 'Archive' },
      { id: 'Ada Okafor / delete', label: 'Delete', destructive: true },
      { id: 'Bao Tran / archive', label: 'Archive', disabled: true },
      { id: 'Ada Okafor / archive (2)', label: 'Archive' },
    ])
    runListAction(list, 'Ada Okafor / archive')
    expect(archive).toHaveBeenCalledTimes(1)
    expect(() => runListAction(list, 'Ada Okafor / reply')).toThrow(/no action/i)
  })

  it('reads the rows of this list, not of a list inside one', () => {
    const outer = rows(['Ada Okafor'])
    const inner = rows(['Bao Tran'])
    outer.firstElementChild?.append(inner)
    attach(inner.firstElementChild as HTMLElement, {
      trailing: [{ id: 'archive', label: 'Archive' }],
    })
    expect(listActions(outer)).toEqual([])
    expect(listActionMenus(outer)).toHaveLength(1)
    expect(listActionMenus(inner)).toHaveLength(1)
    expect(listActions(null)).toEqual([])
  })
})
