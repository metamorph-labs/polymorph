import { accessibilityFaults, installTestTheme } from '@polymorph/engine/testing'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { Canvas } from './Canvas'
import { ZOOM_MAX, ZOOM_MIN, type CanvasView } from './view'

/**
 * Studio's canvas, in a real browser: its name and description, the keys, the wheel and the drag
 * that move and zoom it, the zoom it shows and says, and its accessibility. The canvas is drawn
 * in a box 800 by 600 pixels, so its centre is at (400, 300).
 */

const WIDTH = 800
const HEIGHT = 600
const DESCRIPTION = 'Drag or use the arrow keys to move around.'

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(() => {
  installTestTheme()
})

afterEach(() => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
})

/** Draws the canvas, and returns its viewport and the views it reports. */
function draw(children?: ReactNode, defaultView?: CanvasView) {
  host = document.createElement('div')
  host.style.position = 'relative'
  host.style.width = `${String(WIDTH)}px`
  host.style.height = `${String(HEIGHT)}px`
  document.body.append(host)
  const onViewChange = vi.fn<(view: CanvasView) => void>()
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(
      <Canvas
        label="Screens"
        description={DESCRIPTION}
        zoomLabel="Zoom"
        onViewChange={onViewChange}
        {...(defaultView === undefined ? {} : { defaultView })}
      >
        {children}
      </Canvas>,
    )
  })
  const viewport = host.querySelector<HTMLElement>('[role="application"]')
  if (viewport === null) throw new Error('the canvas drew no viewport')
  /** The last view the canvas reported. */
  const view = () => onViewChange.mock.lastCall?.[0]
  return { viewport, onViewChange, view }
}

/** Holds a reported view to the one expected, to a millionth of a pixel. */
function expectView(actual: CanvasView | undefined, expected: CanvasView) {
  expect(actual).toBeDefined()
  expect(actual!.x).toBeCloseTo(expected.x, 6)
  expect(actual!.y).toBeCloseTo(expected.y, 6)
  expect(actual!.zoom).toBeCloseTo(expected.zoom, 6)
}

/** The zoom the canvas shows at its bottom end. */
const shown = () => host?.querySelector('[aria-hidden="true"]')?.textContent

/** A wheel turned over the viewport, at a point of it. */
function wheel(target: HTMLElement, init: WheelEventInit & { at?: [number, number] }): WheelEvent {
  const box = target.getBoundingClientRect()
  const [x, y] = init.at ?? [WIDTH / 2, HEIGHT / 2]
  const event = new WheelEvent('wheel', {
    bubbles: true,
    cancelable: true,
    clientX: box.left + x,
    clientY: box.top + y,
    ...init,
  })
  target.dispatchEvent(event)
  return event
}

/** A pointer pressed, moved and lifted, from one point of the viewport to another. */
function dragFrom(
  target: Element,
  viewport: HTMLElement,
  from: [number, number],
  to: [number, number],
  button = 0,
) {
  const box = viewport.getBoundingClientRect()
  const at = ([x, y]: [number, number]) => ({ clientX: box.left + x, clientY: box.top + y })
  const init = { bubbles: true, cancelable: true, pointerId: 7, button, isPrimary: true }
  target.dispatchEvent(new PointerEvent('pointerdown', { ...init, ...at(from) }))
  target.dispatchEvent(new PointerEvent('pointermove', { ...init, ...at(to) }))
  target.dispatchEvent(new PointerEvent('pointerup', { ...init, ...at(to) }))
}

describe('the canvas', () => {
  it('is a focusable application named by what it holds and described by its keys', () => {
    const { viewport } = draw()
    expect(viewport.getAttribute('aria-label')).toBe('Screens')
    expect(viewport.getAttribute('aria-roledescription')).toBe('canvas')
    expect(viewport.tabIndex).toBe(0)
    const description = document.getElementById(viewport.getAttribute('aria-describedby') ?? '')
    expect(description?.textContent).toBe(DESCRIPTION)
    expect(shown()).toBe('100%')
  })

  it('zooms by steps with + and - around its centre, and 0 returns to 100%', async () => {
    const { viewport, view } = draw()
    viewport.focus()
    await userEvent.keyboard('+')
    await vi.waitFor(() => expectView(view(), { x: -40, y: -30, zoom: 1.1 }))
    expect(shown()).toBe('110%')
    await userEvent.keyboard('--')
    await vi.waitFor(() => expect(view()?.zoom).toBe(0.9))
    expect(shown()).toBe('90%')
    await userEvent.keyboard('0')
    await vi.waitFor(() => expectView(view(), { x: 0, y: 0, zoom: 1 }))
  })

  // Each bound is reached from a view that starts on it, so a test types two keys, not fifty. A run
  // of keys that outlasts its test goes on typing into the next test's canvas.
  it('stops at its most zoom', async () => {
    const { viewport, view } = draw(undefined, { x: 0, y: 0, zoom: ZOOM_MAX })
    viewport.focus()
    await userEvent.keyboard('==')
    await vi.waitFor(() => expect(view()?.zoom).toBe(ZOOM_MAX))
  })

  it('stops at its least zoom', async () => {
    const { viewport, view } = draw(undefined, { x: 0, y: 0, zoom: ZOOM_MIN })
    viewport.focus()
    await userEvent.keyboard('--')
    await vi.waitFor(() => expect(view()?.zoom).toBe(ZOOM_MIN))
    expect(shown()).toBe('10%')
  })

  it('moves with the arrow keys the way a page scrolls, further with Shift', async () => {
    const { viewport, view } = draw()
    viewport.focus()
    await userEvent.keyboard('{ArrowRight}')
    await vi.waitFor(() => expect(view()).toEqual({ x: -40, y: 0, zoom: 1 }))
    await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}')
    await vi.waitFor(() => expect(view()).toEqual({ x: -40, y: -200, zoom: 1 }))
    await userEvent.keyboard('{ArrowLeft}{ArrowUp}')
    await vi.waitFor(() => expect(view()).toEqual({ x: 0, y: -160, zoom: 1 }))
  })

  it('leaves a key pressed with control, command or option to the browser', () => {
    const { viewport, onViewChange } = draw()
    for (const modifier of ['ctrlKey', 'metaKey', 'altKey'] as const) {
      const event = new KeyboardEvent('keydown', {
        key: '=',
        bubbles: true,
        cancelable: true,
        [modifier]: true,
      })
      viewport.dispatchEvent(event)
      expect(event.defaultPrevented, modifier).toBe(false)
    }
    expect(onViewChange).not.toHaveBeenCalled()
  })

  it('moves with the wheel, and keeps the page from scrolling', async () => {
    const { viewport, view } = draw()
    const event = wheel(viewport, { deltaX: 30, deltaY: 50 })
    expect(event.defaultPrevented).toBe(true)
    await vi.waitFor(() => expect(view()).toEqual({ x: -30, y: -50, zoom: 1 }))
    // A wheel in lines travels sixteen pixels a line.
    wheel(viewport, { deltaY: 2, deltaMode: 1 })
    await vi.waitFor(() => expect(view()).toEqual({ x: -30, y: -82, zoom: 1 }))
  })

  it('moves sideways with a vertical wheel turned with Shift held', async () => {
    const { viewport, view } = draw()
    wheel(viewport, { deltaY: 50, shiftKey: true })
    await vi.waitFor(() => expect(view()).toEqual({ x: -50, y: 0, zoom: 1 }))
  })

  it('zooms with the wheel and control or command held, around the pointer', async () => {
    const { viewport, view } = draw()
    const pointer: [number, number] = [200, 150]
    const event = wheel(viewport, { deltaY: -100, ctrlKey: true, at: pointer })
    expect(event.defaultPrevented).toBe(true)
    await vi.waitFor(() => expect(view()?.zoom).toBeCloseTo(Math.E, 5))
    // The canvas point under the pointer is the one that was there before: (200, 150).
    const after = view()!
    expect((pointer[0] - after.x) / after.zoom).toBeCloseTo(200, 6)
    expect((pointer[1] - after.y) / after.zoom).toBeCloseTo(150, 6)
    wheel(viewport, { deltaY: 100, metaKey: true, at: pointer })
    await vi.waitFor(() => expect(view()?.zoom).toBeCloseTo(1, 6))
  })

  it('pans with a drag on its empty surface, and marks the drag while it lasts', async () => {
    const { viewport, view } = draw()
    const box = viewport.getBoundingClientRect()
    const init = { bubbles: true, cancelable: true, pointerId: 3, button: 0 }
    viewport.dispatchEvent(
      new PointerEvent('pointerdown', { ...init, clientX: box.left + 100, clientY: box.top + 100 }),
    )
    await vi.waitFor(() => expect(viewport.hasAttribute('data-panning')).toBe(true))
    viewport.dispatchEvent(
      new PointerEvent('pointermove', { ...init, clientX: box.left + 160, clientY: box.top + 130 }),
    )
    await vi.waitFor(() => expect(view()).toEqual({ x: 60, y: 30, zoom: 1 }))
    viewport.dispatchEvent(new PointerEvent('pointerup', { ...init }))
    await vi.waitFor(() => expect(viewport.hasAttribute('data-panning')).toBe(false))
  })

  it('pans from its content with the middle button only', async () => {
    const { viewport, onViewChange, view } = draw(<p>A screen</p>)
    const content = viewport.querySelector('p')!
    dragFrom(content, viewport, [10, 10], [50, 40])
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(onViewChange).not.toHaveBeenCalled()
    dragFrom(content, viewport, [10, 10], [50, 40], 1)
    await vi.waitFor(() => expect(view()).toEqual({ x: 40, y: 30, zoom: 1 }))
  })

  it('draws its content at the view’s place and scale, from its top left corner', async () => {
    const { viewport } = draw(<p style={{ margin: 0, width: 100, height: 50 }}>A screen</p>, {
      x: 20,
      y: 10,
      zoom: 2,
    })
    const content = viewport.querySelector('p')!.getBoundingClientRect()
    const box = viewport.getBoundingClientRect()
    expect(content.left - box.left).toBeCloseTo(20, 3)
    expect(content.top - box.top).toBeCloseTo(10, 3)
    expect(content.width).toBeCloseTo(200, 3)
    expect(content.height).toBeCloseTo(100, 3)
    expect(shown()).toBe('200%')
  })

  it('says the zoom once it has come to rest, and not before it changes', async () => {
    const { viewport } = draw()
    const status = host!.querySelector('[role="status"]')!
    expect(status.textContent).toBe('')
    viewport.focus()
    await userEvent.keyboard('++')
    await vi.waitFor(() => expect(status.textContent).toBe('Zoom 125%'))
  })

  it('hands an owner the primary presses, and still pans with Space held', async () => {
    host = document.createElement('div')
    host.style.position = 'relative'
    host.style.width = `${String(WIDTH)}px`
    host.style.height = `${String(HEIGHT)}px`
    document.body.append(host)
    const onPress = vi.fn()
    const onViewChange = vi.fn<(view: CanvasView) => void>()
    const drawn = createRoot(host)
    root = drawn
    flushSync(() => {
      drawn.render(
        <Canvas
          label="Screens"
          description={DESCRIPTION}
          zoomLabel="Zoom"
          onPress={onPress}
          onViewChange={onViewChange}
          overlay={<button type="button">Over</button>}
        />,
      )
    })
    const viewport = host.querySelector<HTMLElement>('[role="application"]')!
    dragFrom(viewport, viewport, [100, 100], [160, 130])
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(onPress.mock.lastCall?.[1]).toEqual({ x: 100, y: 100 })
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(onViewChange).not.toHaveBeenCalled()
    // A control drawn over the content takes its own press.
    dragFrom(host.querySelector('button')!, viewport, [10, 10], [20, 20])
    expect(onPress).toHaveBeenCalledTimes(1)
    // Space held turns the drag back into a pan.
    viewport.focus()
    await userEvent.keyboard('{ >}')
    await vi.waitFor(() => expect(viewport.hasAttribute('data-hand')).toBe(true))
    dragFrom(viewport, viewport, [100, 100], [160, 130])
    await vi.waitFor(() =>
      expect(onViewChange.mock.lastCall?.[0]).toEqual({ x: 60, y: 30, zoom: 1 }),
    )
    expect(onPress).toHaveBeenCalledTimes(1)
    await userEvent.keyboard('{/ }')
    await vi.waitFor(() => expect(viewport.hasAttribute('data-hand')).toBe(false))
  })

  it('follows a view its owner holds, and hands it keys first', async () => {
    host = document.createElement('div')
    host.style.position = 'relative'
    host.style.width = `${String(WIDTH)}px`
    host.style.height = `${String(HEIGHT)}px`
    document.body.append(host)
    const onViewChange = vi.fn<(view: CanvasView) => void>()
    const onKey = vi.fn((event: { key: string }) => event.key === 'ArrowRight')
    const onResize = vi.fn()
    const drawn = createRoot(host)
    root = drawn
    const render = (view: CanvasView) =>
      flushSync(() => {
        drawn.render(
          <Canvas
            label="Screens"
            description={DESCRIPTION}
            zoomLabel="Zoom"
            view={view}
            onViewChange={onViewChange}
            onKey={onKey}
            onResize={onResize}
            notice={<p>Nothing here yet</p>}
          />,
        )
      })
    render({ x: 10, y: 20, zoom: 2 })
    const viewport = host.querySelector<HTMLElement>('[role="application"]')!
    expect(viewport.getAttribute('data-zoom')).toBe('2')
    expect(onResize).toHaveBeenCalledWith({ width: WIDTH, height: HEIGHT })
    expect(host.textContent).toContain('Nothing here yet')
    viewport.focus()
    // The owner takes the right arrow; the left arrow is the canvas's, which reports the move.
    await userEvent.keyboard('{ArrowRight}')
    expect(onViewChange).not.toHaveBeenCalled()
    await userEvent.keyboard('{ArrowLeft}')
    expect(onViewChange.mock.lastCall?.[0]).toEqual({ x: 50, y: 20, zoom: 2 })
    // It keeps no view of its own: it shows the owner's until the owner moves it.
    expect(viewport.getAttribute('data-zoom')).toBe('2')
    render({ x: 0, y: 0, zoom: 0.5 })
    expect(viewport.getAttribute('data-zoom')).toBe('0.5')
  })

  it('has no accessibility fault', async () => {
    draw(<p>A screen</p>)
    expect(await accessibilityFaults(host!, { skip: ['region', 'page-has-heading-one'] })).toEqual(
      [],
    )
  })
})
