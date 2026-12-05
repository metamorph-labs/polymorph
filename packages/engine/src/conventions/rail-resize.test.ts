import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { installTestTheme } from '../testing'
import {
  beginRailDrag,
  endRailDrag,
  markRailHandle,
  railDragWidth,
  railPress,
  railSpan,
  railWidthForKey,
} from './rail-resize'

/**
 * How a resizable AppShell's rail moves (`design/archetypes/app-shell.md`, The rail's handle),
 * read from a frame a thousand pixels wide whose rail is two hundred, with bounds of a hundred
 * and fifty and four hundred, which the boxes the recipe would size give.
 */

beforeAll(installTestTheme)

afterEach(() => {
  document.body.replaceChildren()
})

const REGION = 1000
const WIDTH = 200
const LEAST = 150
const MOST = 400
const FOLDED = 48

const BOUNDS = { least: 'test-rail-least', most: 'test-rail-most' }

function shell(options: { direction?: 'ltr' | 'rtl'; folded?: boolean } = {}) {
  const style = document.createElement('style')
  style.textContent = `
    .test-rail-least, .test-rail-most { position: absolute; visibility: hidden }
    .test-rail-least { inline-size: ${LEAST}px }
    .test-rail-most { inline-size: ${MOST}px }`
  const frame = document.createElement('div')
  frame.dir = options.direction ?? 'ltr'
  frame.style.inlineSize = `${REGION}px`
  if (options.folded === true) frame.setAttribute('data-collapsed', '')
  const rail = document.createElement('nav')
  rail.style.display = 'block'
  rail.style.inlineSize = `${options.folded === true ? FOLDED : WIDTH}px`
  const handle = document.createElement('div')
  frame.append(rail, handle)
  document.body.append(style, frame)
  return { frame, handle }
}

const key = (name: string) => new KeyboardEvent('keydown', { key: name })
const pointer = (type: string, clientX: number) =>
  new PointerEvent(type, { clientX, button: 0, pointerId: 1 })

describe('a rail’s handle', () => {
  it('reads the rail as drawn and its bounds from the recipe’s boxes, and leaves none behind', () => {
    const { frame, handle } = shell()
    expect(railSpan(frame, BOUNDS)).toEqual({
      width: WIDTH,
      least: LEAST,
      most: MOST,
      folded: false,
      region: REGION,
    })
    expect(frame.children).toHaveLength(2)
    markRailHandle(frame, handle, BOUNDS)
    expect(handle.getAttribute('aria-valuenow')).toBe(String(WIDTH))
    expect(handle.getAttribute('aria-valuemin')).toBe(String(LEAST))
    expect(handle.getAttribute('aria-valuemax')).toBe(String(MOST))
  })

  it('gives a folded rail its folded width as its value and its least', () => {
    const { frame, handle } = shell({ folded: true })
    markRailHandle(frame, handle, BOUNDS)
    expect(handle.getAttribute('aria-valuenow')).toBe(String(FOLDED))
    expect(handle.getAttribute('aria-valuemin')).toBe(String(FOLDED))
    expect(handle.getAttribute('aria-valuemax')).toBe(String(MOST))
  })

  it('moves by SplitPane’s steps, toward the end with the arrow that points there', () => {
    const { frame } = shell()
    expect(railWidthForKey(frame, key('ArrowRight'), BOUNDS)).toBe(WIDTH + REGION * 0.02)
    expect(railWidthForKey(frame, key('ArrowLeft'), BOUNDS)).toBe(WIDTH - REGION * 0.02)
    expect(railWidthForKey(frame, key('PageUp'), BOUNDS)).toBe(WIDTH + REGION * 0.1)
    expect(railWidthForKey(frame, key('PageDown'), BOUNDS)).toBe(LEAST)
    expect(railWidthForKey(frame, key('Home'), BOUNDS)).toBe(LEAST)
    expect(railWidthForKey(frame, key('End'), BOUNDS)).toBe(MOST)
    expect(railWidthForKey(frame, key('ArrowUp'), BOUNDS)).toBeNull()
    expect(railWidthForKey(frame, key('Enter'), BOUNDS)).toBeNull()

    const rtl = shell({ direction: 'rtl' })
    expect(railWidthForKey(rtl.frame, key('ArrowLeft'), BOUNDS)).toBe(WIDTH + REGION * 0.02)
  })

  it('takes no key that narrows a folded rail, and opens it at the least with one that widens', () => {
    const { frame } = shell({ folded: true })
    expect(railWidthForKey(frame, key('ArrowLeft'), BOUNDS)).toBeNull()
    expect(railWidthForKey(frame, key('Home'), BOUNDS)).toBeNull()
    expect(railWidthForKey(frame, key('PageDown'), BOUNDS)).toBeNull()
    expect(railWidthForKey(frame, key('ArrowRight'), BOUNDS)).toBe(LEAST)
    expect(railWidthForKey(frame, key('End'), BOUNDS)).toBe(MOST)
  })

  it('follows a drag past the slop, within the bounds, and refuses the click its release makes', () => {
    const { frame, handle } = shell()
    expect(railDragWidth(frame, pointer('pointermove', 50), handle)).toBeNull()
    beginRailDrag(frame, pointer('pointerdown', 300), handle, BOUNDS)
    expect(railDragWidth(frame, pointer('pointermove', 302), handle)).toBeNull()
    expect(railDragWidth(frame, pointer('pointermove', 330), handle)).toBe(WIDTH + 30)
    // Once a drag, it follows the pointer back inside the slop.
    expect(railDragWidth(frame, pointer('pointermove', 302), handle)).toBe(WIDTH + 2)
    expect(railDragWidth(frame, pointer('pointermove', -5000), handle)).toBe(LEAST)
    expect(railDragWidth(frame, pointer('pointermove', 5000), handle)).toBe(MOST)
    expect(endRailDrag(frame, pointer('pointerup', 260), handle)).toBe(WIDTH - 40)
    expect(endRailDrag(frame, pointer('pointerup', 260), handle)).toBeNull()
    expect(railPress(handle)).toBe(false)
    expect(railPress(handle)).toBe(true)
  })

  it('takes a press that stays within the slop as a press', () => {
    const { frame, handle } = shell()
    beginRailDrag(frame, pointer('pointerdown', 300), handle, BOUNDS)
    expect(railDragWidth(frame, pointer('pointermove', 302), handle)).toBeNull()
    expect(endRailDrag(frame, pointer('pointerup', 302), handle)).toBeNull()
    expect(railPress(handle)).toBe(true)
  })

  it('opens a folded rail with a drag toward its end, and not toward its start', () => {
    const { frame, handle } = shell({ folded: true })
    beginRailDrag(frame, pointer('pointerdown', 48), handle, BOUNDS)
    expect(railDragWidth(frame, pointer('pointermove', 20), handle)).toBeNull()
    expect(railDragWidth(frame, pointer('pointermove', 60), handle)).toBe(LEAST)
    expect(railDragWidth(frame, pointer('pointermove', 248), handle)).toBe(FOLDED + 200)
    endRailDrag(frame, pointer('pointercancel', 248), handle)
    // A cancelled drag makes no click, so the next one is a press.
    expect(railPress(handle)).toBe(true)
  })
})
