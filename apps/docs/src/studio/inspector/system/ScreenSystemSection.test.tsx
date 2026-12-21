import { accessibilityFaults } from '@polymorph/engine/testing'
import { setMode } from '@polymorph/theme'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { installThemes } from '../../../themes'
import {
  clear,
  drawPart,
  inspectedOf,
  inspecting,
  partsProject,
  WELCOME,
} from '../../blocks/parts.fixture'
import { createViewStore } from '../../state/view-store'
import { SCREEN_SYSTEM_SECTION } from '../sections'
import { ScreenSystemSection } from './ScreenSystemSection'

/**
 * The screen's system in the inspector, in a real browser: a screen picks a system of its own and
 * goes back to the project's, is duplicated next to itself, and is copied into another system to
 * compare the two, each copy then on show.
 */

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

afterEach(clear)

const draw = () =>
  drawPart(inspecting(ScreenSystemSection), partsProject(), { screen: WELCOME, selection: [] })

async function choose(field: string, option: string) {
  await userEvent.click(page.getByRole('combobox', { name: field, exact: true }))
  await userEvent.click(page.getByRole('option', { name: option, exact: true }))
}

describe('the screen’s system', () => {
  it('shows while the screen itself is inspected', () => {
    const project = partsProject()
    const view = createViewStore({ screen: WELCOME }).getSnapshot()
    const shows = (selection: string[]) =>
      SCREEN_SYSTEM_SECTION.when(inspectedOf(project, { ...view, selection })!, project)
    expect(shows([])).toBe(true)
    expect(shows(['n_hello000'])).toBe(false)
  })

  it('picks a system for one screen, and goes back to the project’s', async () => {
    const drawn = draw()
    await choose('System', 'Calm')
    expect(drawn.project().screens[WELCOME]?.theme).toEqual({ system: 'calm', palette: 'neutral' })
    expect(drawn.sent.at(-1)?.details.label).toBe('Welcome view: system Calm')
    await choose('System', 'Same as the project (Plain)')
    expect(drawn.project().screens[WELCOME]?.theme).toBeUndefined()
    expect(await accessibilityFaults(drawn.host)).toEqual([])
  })

  it('duplicates the screen next to itself, and shows the copy', async () => {
    const drawn = draw()
    await userEvent.click(page.getByRole('button', { name: 'Duplicate this screen' }))
    const order = drawn.project().manifest.screens
    expect(order.indexOf(drawn.views.getSnapshot().screen!)).toBe(order.indexOf(WELCOME) + 1)
    expect(drawn.project().screens[drawn.views.getSnapshot().screen!]?.name).toBe('WelcomeViewCopy')
  })

  it('copies the screen into another system, to compare them', async () => {
    const drawn = draw()
    await expect
      .element(page.getByRole('combobox', { name: 'Copy into another system' }))
      .toHaveTextContent('Calm')
    await userEvent.click(page.getByRole('button', { name: 'Make the copy' }))
    const shown = drawn.views.getSnapshot().screen!
    expect(shown).not.toBe(WELCOME)
    expect(drawn.project().screens[shown]).toMatchObject({
      name: 'WelcomeViewCalm',
      theme: { system: 'calm', palette: 'neutral' },
    })
    // The original keeps the project's system.
    expect(drawn.project().screens[WELCOME]?.theme).toBeUndefined()
    expect(drawn.sent.at(-1)?.details.label).toBe('Copy “Welcome view” into Calm')
  })
})
