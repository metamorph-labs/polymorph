import { accessibilityFaults } from '@polymorph/engine/testing'
import type { Project } from '@polymorph/project'
import { setMode } from '@polymorph/theme'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { installThemes } from '../../../themes'
import { loadTestStarter } from '../../starter/starter.fixture'
import { drawSection, inspect, type Drawn } from '../section.fixture'
import { INSPECTOR_SECTIONS } from '../sections'
import { FlowSection } from './FlowSection'

/**
 * The flow section in a real browser, over the starter project's sign-in screen: an element that
 * can lead somewhere is pointed at a screen and a state and then at nothing, each as one step, and
 * the screen lists what leads from it and to it, and removes an arrow.
 */

const starter: Project = await loadTestStarter()

const SIGN_IN = 'scr_signin00'
const SIGN_IN_BUTTON = 'n_umck6cv2'
const INBOX = 'scr_inbox000'
const TICKET_TABLE = 'n_tickettb'

let drawn: Drawn | null = null

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

afterEach(() => {
  drawn?.unmount()
  drawn = null
})

async function choose(field: string, option: string) {
  await userEvent.click(page.getByRole('combobox', { name: field, exact: true }))
  await userEvent.click(page.getByRole('option', { name: option, exact: true }))
}

const arrowsFrom = (project: Project, element: string) =>
  project.canvas.arrows.filter((arrow) => arrow.from.element === element)

describe('the flow section', () => {
  it('shows for the screen and for an element that can lead somewhere, and not otherwise', () => {
    const when = INSPECTOR_SECTIONS.find((section) => section.id === 'flow')!.when
    expect(when(inspect(starter, SIGN_IN), starter)).toBe(true)
    expect(when(inspect(starter, SIGN_IN, [SIGN_IN_BUTTON]), starter)).toBe(true)
    expect(when(inspect(starter, INBOX, [TICKET_TABLE]), starter)).toBe(true)
    const root = starter.screens[SIGN_IN]!.root.id
    expect(when(inspect(starter, SIGN_IN, [root]), starter)).toBe(false)
  })

  it('points a button at a screen and a state, then at nothing, one step each', async () => {
    drawn = drawSection(FlowSection, starter, SIGN_IN, [SIGN_IN_BUTTON])
    await expect.element(page.getByRole('heading', { name: 'When pressed' })).toBeVisible()
    await expect
      .element(page.getByText('When you play, pressing it does what it does on its own.'))
      .toBeVisible()

    await choose('Opens', 'Overview')
    const [arrow] = arrowsFrom(drawn.project(), SIGN_IN_BUTTON)
    expect(arrow?.to).toEqual({ screen: 'scr_overvw00' })
    expect(drawn.sent.at(-1)?.details.label).toBe('Button “Sign in” opens Overview')
    await expect.element(page.getByText('When you play, pressing it opens Overview.')).toBeVisible()

    await choose('In the state', 'Loading')
    expect(arrowsFrom(drawn.project(), SIGN_IN_BUTTON)[0]?.to.state).toBeDefined()
    await expect
      .element(page.getByText('When you play, pressing it opens Overview, Loading.'))
      .toBeVisible()
    expect(await accessibilityFaults(drawn.host)).toEqual([])

    await choose('Opens', 'Nothing')
    expect(arrowsFrom(drawn.project(), SIGN_IN_BUTTON)).toEqual([])
    expect(drawn.sent.at(-1)?.details.label).toBe('Button “Sign in” leads nowhere')
    expect(drawn.sent).toHaveLength(3)
  })

  it('names the screen it is on, and offers no state for a screen with one', async () => {
    drawn = drawSection(FlowSection, starter, SIGN_IN, [SIGN_IN_BUTTON])
    await userEvent.click(page.getByRole('combobox', { name: 'Opens', exact: true }))
    await expect
      .element(page.getByRole('option', { name: 'Sign in (this screen)', exact: true }))
      .toBeVisible()
    await userEvent.keyboard('{Escape}')
    expect(page.getByRole('combobox', { name: 'In the state' }).query()).toBeNull()
  })

  it('lists what leads from the screen and to it, and removes an arrow', async () => {
    drawn = drawSection(FlowSection, starter, INBOX)
    await expect.element(page.getByRole('heading', { name: 'Flow' })).toBeVisible()
    const leaving = page.getByRole('list', { name: 'Leads to' })
    await expect.element(leaving).toHaveTextContent(/Opens Ticket/)
    expect(await accessibilityFaults(drawn.host)).toEqual([])

    await userEvent.click(
      leaving.getByRole('button', { name: 'More actions for Data table “Tickets”' }),
    )
    await userEvent.click(page.getByRole('menuitem', { name: 'Remove the arrow' }))
    expect(drawn.project().canvas.arrows.some((arrow) => arrow.from.screen === INBOX)).toBe(false)
    await expect
      .element(page.getByText('Nothing on this screen leads anywhere yet.', { exact: false }))
      .toBeVisible()

    drawn.unmount()
    drawn = drawSection(FlowSection, starter, 'scr_ticket00')
    const arriving = page.getByRole('list', { name: 'Arrives from' })
    await expect.element(arriving).toHaveTextContent(/Inbox/)
    await userEvent.click(arriving.getByText('Inbox'))
    expect(drawn.view()).toMatchObject({ screen: INBOX, selection: [TICKET_TABLE] })
  })
})
