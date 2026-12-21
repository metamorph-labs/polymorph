import { accessibilityFaults, installTestTheme } from '@polymorph/engine/testing'
import { useState, type ComponentProps } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { OverlayPanel } from './OverlayPanel'

/**
 * The panel that floats over Studio's canvas, in a real browser: its names, its fold, its
 * separator by key and by pointer, both directions of text, a space too narrow for it, hiding
 * it, and its accessibility. The space it floats in is a container, as Studio's frame makes it.
 */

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

function draw({
  width = 1600,
  dir = 'ltr',
  panel: props = {},
}: {
  width?: number
  dir?: 'ltr' | 'rtl'
  panel?: Partial<ComponentProps<typeof OverlayPanel>>
} = {}) {
  host = document.createElement('div')
  host.dir = dir
  host.style.position = 'relative'
  host.style.containerType = 'size'
  host.style.width = `${String(width)}px`
  host.style.height = '600px'
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(
      <OverlayPanel
        title="Design"
        collapseLabel="Hide the design panel"
        expandLabel="Show the design panel"
        resizeLabel="Resize the design panel"
        {...props}
      >
        <p>What the panel holds.</p>
      </OverlayPanel>,
    )
  })
  const panel = host.querySelector('section')!
  const toggle = () => host!.querySelector('button')!
  const separator = () => host!.querySelector<HTMLElement>('[role="separator"]')
  const width_ = () => Math.round(panel.getBoundingClientRect().width)
  return { panel, toggle, separator, width: width_ }
}

/** A spacing step in pixels, as the test theme sets it. */
function space(step: number): number {
  return parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue(`--pm-space-${String(step)}`),
  )
}

describe('the overlay panel', () => {
  it('is a region named by its heading, with a control that folds it', () => {
    const { panel, toggle } = draw()
    const heading = panel.querySelector('h2')!
    expect(heading.textContent).toBe('Design')
    expect(panel.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(toggle().getAttribute('aria-label')).toBe('Hide the design panel')
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    const body = document.getElementById(toggle().getAttribute('aria-controls') ?? '')
    expect(body?.textContent).toBe('What the panel holds.')
  })

  it('folds to its header and opens again', async () => {
    const { panel, toggle, separator } = draw()
    const open = panel.getBoundingClientRect().height
    await userEvent.click(toggle())
    await vi.waitFor(() => expect(toggle().getAttribute('aria-expanded')).toBe('false'))
    expect(toggle().getAttribute('aria-label')).toBe('Show the design panel')
    expect(document.getElementById(toggle().getAttribute('aria-controls')!)?.hidden).toBe(true)
    expect(separator()).toBeNull()
    expect(panel.getBoundingClientRect().height).toBeLessThan(open / 2)
    await userEvent.click(toggle())
    await vi.waitFor(() => expect(toggle().getAttribute('aria-expanded')).toBe('true'))
    expect(separator()).not.toBeNull()
  })

  it('says its width and its bounds on its separator, from the stylesheet’s tokens', async () => {
    const { separator, width } = draw()
    const handle = separator()!
    expect(handle.getAttribute('aria-orientation')).toBe('vertical')
    expect(handle.getAttribute('aria-label')).toBe('Resize the design panel')
    expect(handle.tabIndex).toBe(0)
    const tenth = space(10)
    expect(width()).toBe(Math.round(tenth * 3.5))
    await vi.waitFor(() => {
      expect(handle.getAttribute('aria-valuenow')).toBe(String(width()))
      expect(handle.getAttribute('aria-valuemin')).toBe(String(Math.round(tenth * 2.5)))
      expect(handle.getAttribute('aria-valuemax')).toBe(String(Math.round(tenth * 6)))
    })
  })

  it('takes a quarter of a narrower space by default, and never less than its least width', async () => {
    const tenth = space(10)
    const { width } = draw({ width: 1100 })
    expect(width()).toBe(Math.round(Math.max(1100 * 0.24, tenth * 2.5)))
    expect(width()).toBeLessThan(Math.round(tenth * 3.5))
  })

  it('takes its width from the arrow keys, Home and End, within its bounds', async () => {
    const { separator, width } = draw()
    const start = width()
    separator()!.focus()
    await userEvent.keyboard('{ArrowRight}')
    await vi.waitFor(() => expect(width()).toBe(start + 16))
    await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}')
    await vi.waitFor(() => expect(width()).toBe(start + 16 - 64))
    await userEvent.keyboard('{Home}')
    await vi.waitFor(() => expect(width()).toBe(Math.round(space(10) * 2.5)))
    await userEvent.keyboard('{ArrowLeft}')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(width()).toBe(Math.round(space(10) * 2.5))
    await userEvent.keyboard('{End}')
    await vi.waitFor(() => expect(width()).toBe(Math.round(space(10) * 6)))
    await vi.waitFor(() => expect(separator()!.getAttribute('aria-valuenow')).toBe(String(width())))
  })

  it('takes its width from a drag on its separator', async () => {
    const { separator, width } = draw()
    const start = width()
    const handle = separator()!
    const box = handle.getBoundingClientRect()
    const init = { bubbles: true, cancelable: true, pointerId: 5, button: 0 }
    const y = box.top + 50
    handle.dispatchEvent(
      new PointerEvent('pointerdown', { ...init, clientX: box.left, clientY: y }),
    )
    handle.dispatchEvent(
      new PointerEvent('pointermove', { ...init, clientX: box.left + 50, clientY: y }),
    )
    await vi.waitFor(() => expect(width()).toBe(start + 50))
    handle.dispatchEvent(new PointerEvent('pointerup', { ...init, clientX: box.left + 50 }))
    expect(document.activeElement).toBe(handle)
  })

  it('widens with the left arrow in a right-to-left document, where its end edge is on the left', async () => {
    const { panel, separator, width } = draw({ dir: 'rtl' })
    const space4 = space(4)
    // Docked at the start edge, which is the right.
    const box = panel.getBoundingClientRect()
    expect(Math.round(host!.getBoundingClientRect().right - box.right)).toBe(Math.round(space4))
    const start = width()
    separator()!.focus()
    await userEvent.keyboard('{ArrowLeft}')
    await vi.waitFor(() => expect(width()).toBe(start + 16))
  })

  it('docks at the end edge when asked, and widens towards the start', async () => {
    const { panel, separator, width } = draw({ panel: { edge: 'end' } })
    const box = panel.getBoundingClientRect()
    expect(Math.round(host!.getBoundingClientRect().right - box.right)).toBe(Math.round(space(4)))
    // The separator is on the panel's start edge, which faces the canvas.
    const handle = separator()!.getBoundingClientRect()
    expect(handle.left).toBeLessThan(box.left)
    expect(handle.right).toBeGreaterThan(box.left)
    const start = width()
    separator()!.focus()
    await userEvent.keyboard('{ArrowLeft}')
    await vi.waitFor(() => expect(width()).toBe(start + 16))
    const y = handle.top + 50
    const init = { bubbles: true, cancelable: true, pointerId: 6, button: 0, clientY: y }
    const from = handle.left + handle.width / 2
    separator()!.dispatchEvent(new PointerEvent('pointerdown', { ...init, clientX: from }))
    separator()!.dispatchEvent(new PointerEvent('pointermove', { ...init, clientX: from - 30 }))
    await vi.waitFor(() => expect(width()).toBe(start + 16 + 30))
    separator()!.dispatchEvent(new PointerEvent('pointerup', { ...init, clientX: from - 30 }))
  })

  it('docks at the end edge on the left in a right-to-left document', () => {
    const { panel } = draw({ dir: 'rtl', panel: { edge: 'end' } })
    const box = panel.getBoundingClientRect()
    expect(Math.round(box.left - host!.getBoundingClientRect().left)).toBe(Math.round(space(4)))
  })

  it('folds as its owner says, and tells the owner when a person folds it', async () => {
    const heard: boolean[] = []
    function Owned() {
      const [collapsed, setCollapsed] = useState(true)
      return (
        <OverlayPanel
          title="History"
          collapseLabel="Hide the history"
          expandLabel="Show the history"
          resizeLabel="Resize the history"
          collapsed={collapsed}
          onCollapsedChange={(next) => {
            heard.push(next)
            setCollapsed(next)
          }}
        >
          <p>Steps.</p>
        </OverlayPanel>
      )
    }
    host = document.createElement('div')
    host.style.position = 'relative'
    host.style.containerType = 'size'
    host.style.width = '1000px'
    host.style.height = '600px'
    document.body.append(host)
    const drawn = createRoot(host)
    root = drawn
    flushSync(() => drawn.render(<Owned />))
    const button = host.querySelector('button')!
    expect(button.getAttribute('aria-expanded')).toBe('false')
    await userEvent.click(button)
    await vi.waitFor(() => expect(button.getAttribute('aria-expanded')).toBe('true'))
    expect(heard).toEqual([false])
  })

  it('folds from its separator with Enter, and gives focus to the control that opens it', async () => {
    const { separator, toggle } = draw()
    separator()!.focus()
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(separator()).toBeNull())
    await vi.waitFor(() => expect(document.activeElement).toBe(toggle()))
    expect(toggle().getAttribute('aria-label')).toBe('Show the design panel')
  })

  it('spans a space too narrow to float beside the canvas, with no width of its own to set', () => {
    const { width, separator } = draw({ width: 400 })
    expect(width()).toBe(Math.round(400 - space(4) * 2))
    expect(getComputedStyle(separator()!).display).toBe('none')
  })

  it('draws nothing while its owner hides it, and draws at its width once shown', () => {
    const { panel, width } = draw({ panel: { hidden: true } })
    expect(panel.hidden).toBe(true)
    expect(panel.getBoundingClientRect().height).toBe(0)
    flushSync(() => {
      root!.render(
        <OverlayPanel
          title="Design"
          collapseLabel="Hide the design panel"
          expandLabel="Show the design panel"
          resizeLabel="Resize the design panel"
        >
          <p>What the panel holds.</p>
        </OverlayPanel>,
      )
    })
    expect(panel.hidden).toBe(false)
    expect(width()).toBe(Math.round(space(10) * 3.5))
  })

  it('has no accessibility fault, open or folded', async () => {
    const { toggle } = draw()
    const skip = ['region', 'page-has-heading-one']
    expect(await accessibilityFaults(host!, { skip })).toEqual([])
    await userEvent.click(toggle())
    await vi.waitFor(() => expect(toggle().getAttribute('aria-expanded')).toBe('false'))
    expect(await accessibilityFaults(host!, { skip })).toEqual([])
  })
})
