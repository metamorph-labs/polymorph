import { accessibilityFaults } from '@polymorph/engine/testing'
import { DATA_ATTRS, setMode } from '@polymorph/theme'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page as browser } from 'vitest/browser'

import { findSystem, installThemes, SYSTEMS } from '../themes'
import { STUDIO_PAIRING, StudioPage } from './StudioPage'

/**
 * Studio's page, in a real browser, under the site's own themes: what its bar, canvas and panel
 * say, the pairing it wears whatever pairing the document wears, and its accessibility. The
 * document wears another system than Studio's, so a page that took the document's look would
 * fail here.
 */

let root: Root | null = null
let host: HTMLElement | null = null

/** A system other than the one Studio wears, with its own palette. */
const OTHER = SYSTEMS.find((system) => system.name !== STUDIO_PAIRING.system)!

beforeAll(async () => {
  await browser.viewport(1200, 720)
  installThemes()
  const html = document.documentElement
  html.setAttribute(DATA_ATTRS.system, OTHER.name)
  html.setAttribute(DATA_ATTRS.palette, OTHER.defaultPalette)
  setMode('light')
})

afterEach(() => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
})

/**
 * Draws the page in a `main` landmark, as the shell's content region holds it. No container is
 * around it, so the frame takes the window's height, as it takes the region's in the shell.
 */
function draw(): HTMLElement {
  host = document.createElement('main')
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(<StudioPage />)
  })
  return host
}

/** The page's theme scope: the element that names Studio's pairing. */
const scope = (page: HTMLElement) => page.querySelector<HTMLElement>(`[${DATA_ATTRS.system}]`)!

describe('the Studio page', () => {
  it('names itself Studio, in beta, with the project commands shown and disabled', () => {
    const page = draw()
    expect(page.querySelector('h1')?.textContent).toBe('Studio')
    expect(page.textContent).toContain('Beta')
    const toolbar = page.querySelector('[role="toolbar"]')!
    expect(toolbar.getAttribute('aria-label')).toBe('Project')
    const commands = [...toolbar.querySelectorAll('button')].filter(
      (button) => button.closest('[data-overflowed]') === null,
    )
    expect(commands.map((button) => button.textContent)).toEqual(['New', 'Open', 'Save'])
    for (const command of commands) expect(command.disabled, command.textContent).toBe(true)
  })

  it('draws an empty canvas and the design panel, which says what it will hold', () => {
    const page = draw()
    const canvas = page.querySelector('[role="application"]')!
    expect(canvas.getAttribute('aria-label')).toBe('Screens')
    expect(canvas.textContent).toBe('')
    const panel = page.querySelector('section')!
    expect(panel.querySelector('h2')?.textContent).toBe('Design')
    expect(panel.querySelector('[data-member="empty-state"] h3')?.textContent).toBe(
      'No project open yet',
    )
  })

  it('fills the height it is given, with the canvas under the bar', () => {
    const page = draw()
    const frame = scope(page).getBoundingClientRect()
    expect(frame.height).toBe(window.innerHeight)
    const bar = page.querySelector('h1')!.getBoundingClientRect()
    const canvas = page.querySelector('[role="application"]')!.getBoundingClientRect()
    expect(canvas.top).toBeGreaterThan(bar.bottom)
    expect(canvas.bottom).toBe(frame.bottom)
    expect(canvas.width).toBe(frame.width)
  })

  it('wears the site’s default pairing whatever the document wears, in the document’s mode', async () => {
    const page = draw()
    const frame = scope(page)
    expect(STUDIO_PAIRING.palette).toBe(findSystem(STUDIO_PAIRING.system).defaultPalette)
    expect(frame.getAttribute(DATA_ATTRS.system)).toBe(STUDIO_PAIRING.system)
    expect(frame.getAttribute(DATA_ATTRS.palette)).toBe(STUDIO_PAIRING.palette)
    expect(frame.getAttribute(DATA_ATTRS.mode)).toBe('light')

    // The frame's page colour is the default pairing's, not the document's.
    const probe = document.createElement('div')
    probe.setAttribute(DATA_ATTRS.system, STUDIO_PAIRING.system)
    probe.setAttribute(DATA_ATTRS.palette, STUDIO_PAIRING.palette)
    probe.setAttribute(DATA_ATTRS.mode, 'light')
    document.body.append(probe)
    const own = getComputedStyle(probe).getPropertyValue('--pm-bg-app')
    probe.remove()
    expect(getComputedStyle(frame).getPropertyValue('--pm-bg-app')).toBe(own)

    setMode('dark')
    await vi.waitFor(() => expect(frame.getAttribute(DATA_ATTRS.mode)).toBe('dark'))
    setMode('light')
    await vi.waitFor(() => expect(frame.getAttribute(DATA_ATTRS.mode)).toBe('light'))
  })

  it('titles the document Studio', async () => {
    draw()
    await vi.waitFor(() => expect(document.title).toBe('Studio · Polymorph'))
  })

  it('has no accessibility fault', async () => {
    const page = draw()
    expect(await accessibilityFaults(page)).toEqual([])
  })
})
