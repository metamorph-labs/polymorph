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
 * A new screen from a template, in a real browser: the dialog the preview's New screen opens,
 * its templates drawn small and chosen by pointer or keys, and the screen it adds as one step.
 */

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

async function open(): Promise<{ session: Session }> {
  const { session } = testSession({ loadStarter })
  expect(await session.newProject({ kind: 'starter', name: 'Northbeam' })).toBe(true)
  session.view.set({ area: 'screens', screen: 'scr_signin00' })
  host = document.createElement('main')
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(<StudioPage session={session} />)
  })
  return { session }
}

const labels = (session: Session) =>
  session.store.getSnapshot().history.past.map((entry) => entry.label)

describe('a new screen', () => {
  it('starts from a template chosen in the dialog, and is added and shown as one step', async () => {
    const { session } = await open()
    await userEvent.click(browser.getByRole('button', { name: 'New screen' }).first())
    const dialog = browser.getByRole('dialog', { name: 'New screen' })
    await expect.element(dialog).toBeVisible()
    const choices = browser.getByRole('radiogroup', { name: 'Start from' })
    await expect
      .element(choices.getByRole('radio', { name: 'Empty' }))
      .toHaveAttribute('aria-checked', 'true')
    // The first templates are drawn small, two at a time.
    await vi.waitFor(() => expect(choices.element().querySelector('img')).not.toBeNull(), {
      timeout: 10_000,
    })
    expect(await accessibilityFaults(dialog.element() as HTMLElement)).toEqual([])

    // The arrow keys move the choice; a press chooses too.
    ;(choices.getByRole('radio', { name: 'Empty' }).element() as HTMLElement).focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect
      .element(choices.getByRole('radio', { name: 'App with a sidebar' }))
      .toHaveAttribute('aria-checked', 'true')
    await userEvent.click(choices.getByRole('radio', { name: 'List', exact: true }))
    await expect
      .element(choices.getByRole('radio', { name: 'List', exact: true }))
      .toHaveAttribute('aria-checked', 'true')

    const name = dialog.getByRole('textbox', { name: 'Name' })
    await expect.element(name).toHaveValue('Untitled')
    await userEvent.fill(name, 'Sign in')
    await userEvent.click(dialog.getByRole('button', { name: 'Add screen' }))
    await expect.element(dialog.getByText('Another screen is called “Sign in”.')).toBeVisible()
    await userEvent.fill(name, 'Projects')
    await userEvent.click(dialog.getByRole('button', { name: 'Add screen' }))

    await vi.waitFor(() => expect(labels(session)).toEqual(['Add the screen “Projects”']))
    const project = session.store.getSnapshot().project!
    const added = Object.values(project.screens).find((screen) => screen.name === 'Projects')!
    expect(added.root.component).toBe('ListPage')
    expect(session.view.getSnapshot().screen).toBe(added.id)
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())
  })
})
