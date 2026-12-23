import {
  composeTheme,
  emitThemeCSS,
  parsePalette,
  parseSystem,
  resolveTheme,
} from '@polymorph/engine'
import { accessibilityFaults } from '@polymorph/engine/testing'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page as browser } from 'vitest/browser'

import neutral from '../../../../../design/palettes/neutral.json'
import plain from '../../../../../design/systems/plain.json'
import type { LookDrawn } from '../../frame-look'
import { FORCE_ATTRIBUTES } from '../../frame-states'
// The specimen page's code runs in the frame, outside this document's imports. It is imported
// here too, so a change to it runs this file when a plan runs only the tests a change reaches.
import '../../frame-look'
import '../../frame-states'
import { GalleryFrame, type GalleryFrameProps, type GalleryLook } from './GalleryFrame'

/**
 * A member's states drawn in the specimen page under a look this page sends, in a real browser:
 * the frame wears the look's pairing and mode, draws the entries it is asked for, holds a forced
 * state on its controls, takes its height from its document, and has a name a screen reader
 * reads.
 */

/** The house system and palette under names the site does not install, as the sheet sends them. */
const LOOK: GalleryLook = (() => {
  const system = parseSystem({ ...plain, name: 'sheet-test' })
  const palette = parsePalette({ ...neutral, name: 'sheet-test-palette' })
  return {
    pairing: { system: system.name, palette: palette.name },
    themeCSS: emitThemeCSS(resolveTheme(composeTheme(system, palette))),
    fonts: [],
    icons: {},
  }
})()

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await browser.viewport(1200, 900)
})

afterEach(() => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
})

function draw(props: Partial<GalleryFrameProps> = {}): {
  frame: () => HTMLIFrameElement
  drawn: LookDrawn[]
  rerender: (next: Partial<GalleryFrameProps>) => void
} {
  host = document.createElement('div')
  document.body.append(host)
  const drawn: LookDrawn[] = []
  const made = createRoot(host)
  root = made
  const render = (next: Partial<GalleryFrameProps>) =>
    flushSync(() => {
      made.render(
        <GalleryFrame
          component="Button"
          title="Button, light"
          look={LOOK}
          mode="light"
          onDrawn={(answer) => drawn.push(answer)}
          {...props}
          {...next}
        />,
      )
    })
  render({})
  return { frame: () => host!.querySelector('iframe')!, drawn, rerender: render }
}

const settle = (drawn: LookDrawn[], count: number) =>
  expect.poll(() => drawn.length, { timeout: 30000, interval: 50 }).toBeGreaterThanOrEqual(count)

describe('GalleryFrame', () => {
  it('draws the gallery under the look it sends, in its mode', async () => {
    const { frame, drawn } = draw()
    await settle(drawn, 1)
    const inner = frame().contentDocument!
    const html = inner.documentElement
    expect(html.getAttribute('data-system')).toBe('sheet-test')
    expect(html.getAttribute('data-palette')).toBe('sheet-test-palette')
    expect(html.getAttribute('data-mode')).toBe('light')
    // The look's sheet is what the members read: a token resolves under its names.
    const button = inner.querySelector('button')!
    expect(button).not.toBe(null)
    expect(getComputedStyle(button).getPropertyValue('--pm-radius-control').trim()).not.toBe('')
    // The frame's height is its document's: more than the first height a gallery is given.
    expect(drawn[0]!.height).toBeGreaterThan(0)
    expect(Number(frame().getAttribute('height'))).toBeGreaterThan(240)
  }, 60000)

  it('draws only the entries its match names, and again in the other mode', async () => {
    const { frame, drawn, rerender } = draw({ match: 'disabled' })
    await settle(drawn, 1)
    const inner = frame().contentDocument!
    const titles = () => [...inner.querySelectorAll('section h2')].map((title) => title.textContent)
    expect(titles().length).toBeGreaterThan(0)
    expect(titles().every((title) => /disabled/i.test(title ?? ''))).toBe(true)
    rerender({ mode: 'dark', match: undefined })
    await settle(drawn, 2)
    await expect.poll(() => inner.documentElement.getAttribute('data-mode')).toBe('dark')
    await expect.poll(() => titles().length).toBeGreaterThan(10)
  }, 60000)

  it('holds a forced state on every control', async () => {
    const { frame, drawn, rerender } = draw({ force: 'pressed' })
    await settle(drawn, 1)
    const inner = frame().contentDocument!
    const button = inner.querySelector('button:not([disabled])')!
    expect(button.hasAttribute(FORCE_ATTRIBUTES.active)).toBe(true)
    expect(button.hasAttribute(FORCE_ATTRIBUTES.hover)).toBe(true)
    rerender({ force: undefined })
    await expect.poll(() => button.hasAttribute(FORCE_ATTRIBUTES.active)).toBe(false)
  }, 60000)

  it('has the name it is given, and no accessibility faults', async () => {
    const { frame, drawn } = draw()
    await settle(drawn, 1)
    expect(frame().title).toBe('Button, light')
    expect(await accessibilityFaults(host!)).toEqual([])
  }, 60000)
})
