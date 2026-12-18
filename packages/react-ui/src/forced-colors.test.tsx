import { cleanup, render } from '@testing-library/react'
import { cdp, page, userEvent } from 'vitest/browser'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { gallerySlug } from '@polymorph/react'
import { installTestTheme } from '@polymorph/engine/testing'
import { NO_MEDIA_EMULATION } from '@polymorph/conformance/engines'
import { expectWarnings } from '@polymorph/conformance/warnings'

import { GALLERIES } from './galleries'
import { Slider } from './controls/Slider'
import { Meter } from './structure/Meter'
import { Pagination } from './structure/Pagination'
import { Progress } from './structure/Progress'
import { Stepper } from './structure/Stepper'

/**
 * Forced colours keep every state a member draws.
 *
 * In a contrast theme the browser replaces a recipe's colours with the theme's:
 * text and borders take `CanvasText`, backgrounds `Canvas`, and shadows and
 * gradients are dropped. A state drawn by colour alone then draws the same
 * pixels as the part at rest. `conventions/forced.module.css` answers each kind
 * of state with system colours, and `polymorph/forced-colors-states` refuses a
 * state rule without an answer. This file checks the drawing itself.
 *
 * Over every states fixture, each element that carries a state (highlighted,
 * selected, current, today, a range day, checked, on, active, pressed) is drawn
 * with the state and with the state's attributes set to their rest values. Where
 * the two drawings differ without forced colours, the state is drawn, and they
 * must differ under forced colours too. The rest drawing is made by changing the
 * attributes, not by changing the member's props, so it isolates what the state
 * attribute paints: a glyph the member renders only in the state is in both
 * drawings.
 *
 * A second pass focuses the first focusable elements of each fixture. Where
 * focus changes the drawing around an element without forced colours, it must
 * change it under forced colours too: the focus mark is an outline, which forced
 * colours keep.
 *
 * Transitions and animations are stopped, so a drawing is the state's end
 * value. A drawing that changes between two takes is left out, because it is
 * moving. The emulation goes through Chromium's DevTools session, which
 * Playwright opens only in Chromium (`NO_MEDIA_EMULATION` in
 * `packages/conformance/src/engines.ts`).
 */

const devtools = () =>
  cdp() as unknown as { send(method: string, params: Record<string, unknown>): Promise<unknown> }

async function forced(on: boolean): Promise<void> {
  await devtools().send('Emulation.setEmulatedMedia', {
    features: [{ name: 'forced-colors', value: on ? 'active' : 'none' }],
  })
}

const still = document.createElement('style')
still.textContent =
  '*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }'

beforeAll(() => {
  installTestTheme()
  document.head.append(still)
})

afterAll(() => still.remove())

afterEach(async () => {
  cleanup()
  if (!NO_MEDIA_EMULATION) await forced(false)
})

/** A state attribute, the values that mean the state is on, and its value at rest. */
const STATES: { name: string; on: (value: string) => boolean; rest: string | null }[] = [
  { name: 'data-highlighted', on: () => true, rest: null },
  { name: 'data-selected', on: (value) => value !== 'false', rest: null },
  { name: 'data-current', on: (value) => value !== 'false', rest: null },
  { name: 'data-today', on: () => true, rest: null },
  { name: 'data-range-start', on: () => true, rest: null },
  { name: 'data-range-middle', on: () => true, rest: null },
  { name: 'data-range-end', on: () => true, rest: null },
  { name: 'data-reacted', on: () => true, rest: null },
  { name: 'aria-current', on: (value) => value !== 'false', rest: null },
  { name: 'aria-selected', on: (value) => value === 'true', rest: 'false' },
  { name: 'aria-pressed', on: (value) => value === 'true' || value === 'mixed', rest: 'false' },
  { name: 'aria-checked', on: (value) => value === 'true' || value === 'mixed', rest: 'false' },
]

const DATA_STATE_REST: Record<string, string> = {
  checked: 'unchecked',
  indeterminate: 'unchecked',
  on: 'off',
  active: 'inactive',
}

/** The attributes of `element` that say it is in a state, each with its rest value. */
function stateOf(element: Element): [string, string | null][] {
  const found: [string, string | null][] = []
  for (const { name, on, rest } of STATES) {
    const value = element.getAttribute(name)
    if (value !== null && on(value)) found.push([name, rest])
  }
  const dataState = element.getAttribute('data-state')
  const rest = dataState === null ? undefined : DATA_STATE_REST[dataState]
  if (rest !== undefined) found.push(['data-state', rest])
  return found
}

function set(element: Element, attributes: [string, string | null][]): void {
  for (const [name, value] of attributes) {
    if (value === null) element.removeAttribute(name)
    else element.setAttribute(name, value)
  }
}

async function draw(element: Element): Promise<string> {
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  return (await page.screenshot({ element, save: false })) as string
}

function drawable(element: Element): boolean {
  const box = element.getBoundingClientRect()
  if (box.width < 2 || box.height < 2) return false
  return element.checkVisibility({ visibilityProperty: true, opacityProperty: true })
}

function describeElement(element: Element): string {
  const name =
    element.getAttribute('aria-label') ??
    element.textContent?.trim().replace(/\s+/g, ' ').slice(0, 24) ??
    ''
  return `<${element.tagName.toLowerCase()} ${stateOf(element)
    .map(([attribute]) => `${attribute}="${element.getAttribute(attribute)}"`)
    .join(' ')}> "${name}"`
}

/**
 * Whether the state `element` carries survives forced colours: `'kept'` when
 * the drawings with and without it differ under forced colours, `'lost'` when
 * they differ only without forced colours, and `'undrawn'` when the state
 * changes nothing on screen or the drawing is moving.
 */
async function survives(element: Element): Promise<'kept' | 'lost' | 'undrawn'> {
  const state = stateOf(element)
  const saved = state.map(([name]) => [name, element.getAttribute(name)] as [string, string | null])
  try {
    await forced(false)
    const on = await draw(element)
    if ((await draw(element)) !== on) return 'undrawn'
    set(element, state)
    const rest = await draw(element)
    set(element, saved)
    if (rest === on) return 'undrawn'

    await forced(true)
    const forcedOn = await draw(element)
    set(element, state)
    const forcedRest = await draw(element)
    return forcedOn === forcedRest ? 'lost' : 'kept'
  } finally {
    set(element, saved)
    await forced(false)
  }
}

/** The part of the page around `rect`, with room for a mark drawn outside it. */
function regionAround(rect: DOMRect): HTMLElement {
  const top = Math.max(0, rect.top - 8)
  const left = Math.max(0, rect.left - 8)
  const region = document.createElement('div')
  Object.assign(region.style, {
    position: 'fixed',
    top: `${top}px`,
    left: `${left}px`,
    width: `${Math.max(2, Math.min(window.innerWidth, rect.right + 8) - left)}px`,
    height: `${Math.max(2, Math.min(window.innerHeight, rect.bottom + 8) - top)}px`,
    pointerEvents: 'none',
  })
  document.body.append(region)
  return region
}

function union(a: DOMRect, b: DOMRect): DOMRect {
  const left = Math.min(a.left, b.left)
  const top = Math.min(a.top, b.top)
  return new DOMRect(
    left,
    top,
    Math.max(a.right, b.right) - left,
    Math.max(a.bottom, b.bottom) - top,
  )
}

/**
 * The box of `target` and of each ancestor inside `within` that draws an
 * outline, read while `target` has focus: a member may draw the focus mark on a
 * part that holds the focused control, as ChoiceCard draws it on the card.
 */
function markedBox(target: HTMLElement, within: Element): DOMRect {
  let box = target.getBoundingClientRect()
  for (let node = target.parentElement; node && node !== within; node = node.parentElement) {
    const style = getComputedStyle(node)
    if (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) {
      box = union(box, node.getBoundingClientRect())
    }
  }
  return box
}

/**
 * Whether focusing `target` changes what the page draws around it: `null` when
 * the element does not keep the focus or does not match `:focus-visible` (a
 * roving group hands focus to its current item). The drawing covers the element
 * at rest and while focused, because a part such as a skip link moves into view
 * when it takes focus, and the part that draws its mark.
 */
async function focusSeen(target: HTMLElement, within: Element): Promise<boolean | null> {
  const release = () => (document.activeElement as HTMLElement | null)?.blur()
  // A part taller than the window is scrolled to its top edge, where its mark is drawn.
  const tall = target.getBoundingClientRect().height > window.innerHeight
  target.scrollIntoView({ block: tall ? 'start' : 'nearest', inline: 'nearest' })
  const rest = target.getBoundingClientRect()
  target.focus({ preventScroll: true })
  const shown = document.activeElement === target && target.matches(':focus-visible')
  const marked = markedBox(target, within)
  release()
  if (!shown) return null
  const region = regionAround(union(rest, marked))
  try {
    const before = await draw(region)
    target.focus({ preventScroll: true })
    return (await draw(region)) !== before
  } finally {
    release()
    region.remove()
  }
}

/**
 * States a member shows by what it renders, which the rest drawing keeps because
 * it changes only attributes. Each is named by its gallery and the attribute, with
 * where the state is shown under forced colours.
 */
const SHOWN_BY_CONTENT: Record<string, { attributes: string[]; shown: string }> = {
  'multi-select': {
    attributes: ['aria-selected', 'data-state'],
    shown: 'a chosen option renders its check glyph, and an option that is not chosen renders none',
  },
  menu: {
    attributes: ['aria-checked', 'data-state'],
    shown: 'a checked item renders its check glyph, and an unchecked item renders none',
  },
  menubar: {
    attributes: ['aria-checked', 'data-state'],
    shown: 'a checked item renders its check glyph, and an unchecked item renders none',
  },
  breadcrumbs: {
    attributes: ['aria-current'],
    shown:
      'the current page is text, and every other crumb is a link, which forced colours draw in `LinkText`',
  },
}

function shownByContent(slug: string, element: Element): boolean {
  const known = SHOWN_BY_CONTENT[slug]
  return known !== undefined && stateOf(element).every(([name]) => known.attributes.includes(name))
}

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])'

/**
 * A gallery's budget. Each state takes several screenshots, so a gallery takes
 * seconds alone and several times that late in a full run on a loaded machine.
 */
const GALLERY_MS = 300_000

describe.skipIf(NO_MEDIA_EMULATION)('forced colours', () => {
  for (const states of GALLERIES) {
    it(
      `${gallerySlug(states.component)}: every drawn state is drawn under forced colours`,
      async () => {
        const lost: string[] = []
        const slug = gallerySlug(states.component)
        for (const entry of states.entries) {
          expectWarnings(entry.warns)
          const { unmount } = render(<>{entry.render()}</>)
          const elements = [...document.body.querySelectorAll('*')].filter(
            (element) =>
              stateOf(element).length > 0 && drawable(element) && !shownByContent(slug, element),
          )
          for (const element of elements.slice(0, 12)) {
            if ((await survives(element)) === 'lost') {
              lost.push(`${entry.name}: ${describeElement(element)}`)
            }
          }
          unmount()
        }
        expect(lost).toEqual([])
      },
      GALLERY_MS,
    )
  }

  for (const states of GALLERIES) {
    it(
      `${gallerySlug(states.component)}: focus is drawn under forced colours`,
      async () => {
        const unseen: string[] = []
        for (const entry of states.entries) {
          expectWarnings(entry.warns)
          const { container, unmount } = render(<>{entry.render()}</>)
          const targets = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(drawable)
          for (const target of targets.slice(0, 4)) {
            // Focus that no drawing shows without forced colours is not a loss to them.
            if (!(await focusSeen(target, container))) continue
            await forced(true)
            const seen = await focusSeen(target, container)
            await forced(false)
            if (seen === false) unseen.push(`${entry.name}: ${describeElement(target)}`)
          }
          unmount()
        }
        expect(unseen).toEqual([])
      },
      GALLERY_MS,
    )
  }
})

/** The drawing of `element` under forced colours. */
async function forcedDrawing(element: Element): Promise<string> {
  await forced(true)
  try {
    return await draw(element)
  } finally {
    await forced(false)
  }
}

const noop = () => {}

/**
 * The parts the fixtures pass hold no state attribute for the wide check to
 * take away: a quantity is a width, the current page is a Button that names
 * itself current without changing its look, and a step's state is its own
 * value. Each is drawn in its two states here.
 */
describe.skipIf(NO_MEDIA_EMULATION)('forced colours: quantities, the current page, a step', () => {
  it('draws how far a Progress bar has gone', async () => {
    const { container, rerender } = render(<Progress label="Upload" value={0} />)
    const none = await forcedDrawing(container)
    rerender(<Progress label="Upload" value={60} />)
    expect(await forcedDrawing(container)).not.toBe(none)
  })

  it('draws where a Meter stands', async () => {
    const { container, rerender } = render(<Meter label="Disk" value={0} />)
    const none = await forcedDrawing(container)
    rerender(<Meter label="Disk" value={60} />)
    expect(await forcedDrawing(container)).not.toBe(none)
  })

  it('draws the range a Slider has filled', async () => {
    // The thumb moves with the value, so it is hidden: what is left to differ is the range.
    const hideThumb = () => {
      const thumb = container.querySelector<HTMLElement>('[role="slider"]')
      if (thumb) thumb.style.visibility = 'hidden'
    }
    const { container, rerender } = render(<Slider aria-label="Volume" value={0} onChange={noop} />)
    hideThumb()
    const none = await forcedDrawing(container)
    rerender(<Slider aria-label="Volume" value={60} onChange={noop} />)
    hideThumb()
    expect(await forcedDrawing(container)).not.toBe(none)
  })

  it('marks the current page of a Pagination', async () => {
    const { container } = render(<Pagination page={2} pageCount={5} onPageChange={noop} />)
    const current = container.querySelector('[aria-current="page"]') as HTMLElement
    const marked = await forcedDrawing(current)
    current.removeAttribute('aria-current')
    const plain = await forcedDrawing(current)
    current.setAttribute('aria-current', 'page')
    expect(marked).not.toBe(plain)
  })

  it('tells the active step of a Stepper from an upcoming one', async () => {
    const steps = [{ label: 'Account' }, { label: 'Plan' }, { label: 'Pay' }]
    const { container, rerender } = render(<Stepper steps={steps} activeIndex={1} />)
    const second = () => container.querySelectorAll('[data-state]')[1] as HTMLElement
    expect(second().getAttribute('data-state')).toBe('active')
    const active = await forcedDrawing(second())
    rerender(<Stepper steps={steps} activeIndex={0} />)
    expect(second().getAttribute('data-state')).toBe('upcoming')
    expect(await forcedDrawing(second())).not.toBe(active)
  })
})

/**
 * The open lists whose fixtures render no highlighted row, because a list
 * highlights a row only when a pointer or the keyboard reaches it. Each is
 * opened from its fixture, a row is highlighted with the arrow key, and the row's
 * highlight must be drawn under forced colours.
 */
async function highlightedRow(slug: string): Promise<Element | null> {
  const states = GALLERIES.find((gallery) => gallerySlug(gallery.component) === slug)
  for (const entry of states?.entries ?? []) {
    expectWarnings(entry.warns)
    const { container } = render(<>{entry.render()}</>)
    const trigger = container.querySelector<HTMLElement>(
      '[aria-haspopup="menu"], [aria-haspopup="listbox"], [role="combobox"]',
    )
    if (slug === 'context-menu' && container.firstElementChild) {
      await userEvent.click(container.firstElementChild, { button: 'right' })
    } else if (trigger && trigger.getAttribute('aria-expanded') !== 'true') {
      await userEvent.click(trigger)
    }
    if (!document.querySelector('[data-highlighted]')) {
      document.querySelector<HTMLElement>('[role="dialog"] input, [role="menu"]')?.focus()
      await userEvent.keyboard('{ArrowDown}')
    }
    const row = document.querySelector('[data-highlighted]')
    if (row && drawable(row)) return row
    cleanup()
  }
  return null
}

describe.skipIf(NO_MEDIA_EMULATION)('forced colours: the highlighted row of an open list', () => {
  for (const slug of ['select', 'menu', 'context-menu', 'command', 'split-button']) {
    it(`${slug}: the highlighted row is drawn`, async () => {
      const row = await highlightedRow(slug)
      expect(row, `${slug} highlights no row`).not.toBeNull()
      expect(await survives(row as Element)).toBe('kept')
    })
  }
})
