import { accessibilityFaults } from '@polymorph/engine/testing'
import { applyAll, type Operation, type Project } from '@polymorph/project'
import { setMode } from '@polymorph/theme'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import { loadTestStarter } from '../starter/starter.fixture'
import { STUDIO_PAIRING } from '../StudioPage'
import { pointElement } from './flows'
import { PrototypePlayer } from './PrototypePlayer'

/**
 * Play in a real browser, over the starter project with Sign in's button leading to Overview and
 * its one-time code button to its own second state: the screen is drawn live in its frame, a
 * press where an arrow starts opens the next screen and says so, Back and Start again return,
 * the list beside the screen follows an arrow by keyboard, the rest of the page is inert while it
 * is open, and Escape closes it.
 */

const SIGN_IN = 'scr_signin00'
const SIGN_IN_BUTTON = 'n_umck6cv2'
const CODE_BUTTON = 'n_yb02l9fy'
const OVERVIEW = 'scr_overvw00'

function applied(project: Project, ops: readonly Operation[]): Project {
  const result = applyAll(project, ops, { registry: REGISTRY })
  if (!result.ok) throw new Error(result.faults.map((fault) => fault.message).join('; '))
  return result.project
}

const wired: Project = await (async () => {
  const starter = await loadTestStarter()
  const once = applied(
    starter,
    pointElement(starter, { screen: SIGN_IN, element: SIGN_IN_BUTTON }, { screen: OVERVIEW })!.ops,
  )
  return applied(
    once,
    pointElement(
      once,
      { screen: SIGN_IN, element: CODE_BUTTON },
      { screen: SIGN_IN, state: 'st_signin02' },
    )!.ops,
  )
})()

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

afterEach(() => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
})

function play(onClose: () => void = () => {}) {
  host = document.createElement('main')
  host.textContent = 'Studio'
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() =>
    drawn.render(
      <PrototypePlayer
        project={wired}
        start={{ screen: SIGN_IN }}
        look={{ width: 1280, mode: 'light', dir: 'ltr' }}
        pairing={STUDIO_PAIRING}
        onClose={onClose}
      />,
    ),
  )
  return page.getByRole('dialog', { name: 'Play' })
}

const said = () => document.querySelector('[data-player] [role="status"]')?.textContent ?? ''
const spot = (element: string) =>
  document.querySelector<HTMLElement>(`[data-player] [data-spot="${element}"]`)
const heading = (name: string) => page.getByRole('heading', { level: 2, name, exact: true })

/** Waits for the screen on show to be drawn and its presses placed, and for it to be said. */
async function shows(place: string, element: string | null) {
  await expect.element(heading(place.split(',')[0] ?? place)).toBeVisible()
  await vi.waitFor(() => expect(said()).toBe(`Now showing ${place}`), { timeout: 20_000 })
  if (element !== null) await vi.waitFor(() => expect(spot(element)).not.toBeNull())
}

describe('Play', () => {
  it('draws the screen over the page, with the rest of the page inert', async () => {
    const dialog = play()
    await expect.element(dialog).toBeVisible()
    await vi.waitFor(() => expect(document.activeElement?.hasAttribute('data-player')).toBe(true))
    expect(host?.inert).toBe(true)
    await shows('Sign in', SIGN_IN_BUTTON)
    const frame = document.querySelector('[data-player] iframe')
    expect(frame?.getAttribute('title')).toBe('Sign in, in Play')
    expect(
      await accessibilityFaults(document.querySelector<HTMLElement>('[data-player]')!),
    ).toEqual([])
    root?.unmount()
    root = null
    expect(host?.inert).toBe(false)
  })

  it('opens the screen an arrow leads to when its element is pressed, and goes back', async () => {
    play()
    await shows('Sign in', SIGN_IN_BUTTON)
    spot(SIGN_IN_BUTTON)!.click()
    await shows('Overview', null)
    await userEvent.click(page.getByRole('button', { name: 'Back' }))
    await shows('Sign in', CODE_BUTTON)
    expect(page.getByRole('button', { name: 'Back' }).query()?.hasAttribute('disabled')).toBe(true)
  })

  it('follows an arrow to another state, which shows what it shows', async () => {
    play()
    await shows('Sign in', CODE_BUTTON)
    spot(CODE_BUTTON)!.click()
    await shows('Sign in, One-time code', SIGN_IN_BUTTON)
    // The one-time code button is not shown in that state, so nothing there leads by it.
    expect(spot(CODE_BUTTON)).toBeNull()
    await userEvent.click(page.getByRole('button', { name: 'Start again' }))
    await shows('Sign in', CODE_BUTTON)
  })

  it('follows an arrow from the list by keyboard, and goes back with Backspace', async () => {
    play()
    await shows('Sign in', SIGN_IN_BUTTON)
    const list = page.getByRole('list', { name: 'Where this screen leads' })
    await expect.element(list).toHaveTextContent(/Button “Sign in”.*Opens Overview/)
    await userEvent.click(list.getByText('Button “Sign in”'))
    await shows('Overview', null)
    await expect
      .element(page.getByText('Nothing on this screen leads anywhere yet.', { exact: false }))
      .toBeVisible()
    document.querySelector<HTMLElement>('[data-player]')!.focus()
    await userEvent.keyboard('{Backspace}')
    await shows('Sign in', SIGN_IN_BUTTON)
  })

  it('shows where a press leads while it is asked, with H or the switch', async () => {
    play()
    await shows('Sign in', SIGN_IN_BUTTON)
    expect(spot(SIGN_IN_BUTTON)?.hasAttribute('data-shown')).toBe(false)
    await userEvent.click(page.getByRole('switch', { name: 'Show where you can go' }))
    expect(spot(SIGN_IN_BUTTON)?.hasAttribute('data-shown')).toBe(true)
    document.querySelector<HTMLElement>('[data-player]')!.focus()
    await userEvent.keyboard('h')
    expect(spot(SIGN_IN_BUTTON)?.hasAttribute('data-shown')).toBe(false)
  })

  it('closes with Escape and with Close', async () => {
    const onClose = vi.fn()
    play(onClose)
    await vi.waitFor(() => expect(document.activeElement?.hasAttribute('data-player')).toBe(true))
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
    await userEvent.click(page.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('says what is wrong when the screen it starts from is gone', async () => {
    host = document.createElement('main')
    document.body.append(host)
    const drawn = createRoot(host)
    root = drawn
    flushSync(() =>
      drawn.render(
        <PrototypePlayer
          project={wired}
          start={{ screen: 'scr_missing0' }}
          look={{ width: 1280, mode: 'light', dir: 'ltr' }}
          pairing={STUDIO_PAIRING}
          onClose={() => {}}
        />,
      ),
    )
    await expect.element(page.getByText('There is nothing to play')).toBeVisible()
  })
})
