import { accessibilityFaults } from '@polymorph/engine/testing'
import { toast } from '@polymorph/react-ui'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page as browser, userEvent } from 'vitest/browser'

import { installThemes } from '../../themes'
import type { Session } from '../state/session'
import { cleanUp, testSession } from '../state/session.fixture'
import { loadStarter } from '../state/starter'
import { StudioPage } from '../StudioPage'

/**
 * Insert, in a real browser: the members by kind, the parts of the members around the selection
 * first, and a search by name or by another system's word.
 */

const ONBOARDING = 'scr_onboard0'
const APP_SHELL = 'n_i58eit0x'

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await browser.viewport(1440, 900)
  installThemes()
})

afterEach(async () => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
  toast.dismiss()
  await cleanUp()
})

async function open(): Promise<{ session: Session; panel: () => HTMLElement }> {
  const { session } = testSession({ loadStarter })
  expect(await session.newProject({ kind: 'starter', name: 'Northbeam' })).toBe(true)
  session.view.set({ area: 'screens', screen: ONBOARDING })
  host = document.createElement('main')
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(<StudioPage session={session} />)
  })
  const search = browser.getByRole('searchbox', { name: 'Find something to add' })
  await expect.element(search).toBeVisible()
  // The panel is the search's part of the design panel: the nearest section around it.
  const panel = () =>
    (search.element() as HTMLElement).closest('section, [role="region"]') as HTMLElement
  return { session, panel }
}

const listNames = () =>
  Array.from(document.querySelectorAll('[role="list"], ul')).map(
    (list) => list.getAttribute('aria-label') ?? '',
  )

describe('Insert', () => {
  it('lists the members by kind, and the parts of the members around the selection first', async () => {
    const { session, panel } = await open()
    // Every member by kind is one press away, so the layers under Add stay in view.
    await userEvent.click(browser.getByRole('button', { name: 'Browse everything' }))
    for (const kind of ['Pages', 'Layout', 'Content', 'Controls', 'Overlays and menus']) {
      await expect.element(browser.getByRole('button', { name: kind, exact: true })).toBeVisible()
    }
    expect(await accessibilityFaults(panel())).toEqual([])

    session.view.set({ selection: [APP_SHELL] })
    await expect
      .element(browser.getByRole('button', { name: 'Inside App shell', exact: true }))
      .toBeVisible()
    await userEvent.click(browser.getByRole('button', { name: 'Inside App shell', exact: true }))
    await vi.waitFor(() => expect(listNames()).toContain('Inside App shell'))
    const parts = document.querySelector('[aria-label="Inside App shell"]') as HTMLElement
    expect(parts.textContent).toContain('Nav item')
  })

  it('finds a member by its name or by another system’s word, and says when nothing matches', async () => {
    const { panel } = await open()
    const search = browser.getByRole('searchbox', { name: 'Find something to add' })
    await userEvent.fill(search, 'modal')
    await vi.waitFor(() => expect(listNames()).toContain('Found'))
    const hits = document.querySelector('[aria-label="Found"]') as HTMLElement
    expect(hits.textContent).toContain('Dialog')
    expect(await accessibilityFaults(panel())).toEqual([])

    await userEvent.fill(search, 'zzqx')
    await expect
      .element(browser.getByText('Nothing is called “zzqx”.', { exact: false }))
      .toBeVisible()
  })
})
