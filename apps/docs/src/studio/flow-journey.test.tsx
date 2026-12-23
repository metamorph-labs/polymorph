import { toast } from '@polymorph/react-ui'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { installThemes } from '../themes'
import type { Session } from './state/session'
import { cleanUp, testSession } from './state/session.fixture'
import { loadTestStarterFiles } from './starter/starter.fixture'
import { StudioPage } from './StudioPage'

/**
 * A designer's flow from start to end, on the whole page over the starter project: Sign in leads
 * to the Overview dashboard and its Billing item to the Billing settings, both linked in the
 * inspector, one by the pointer and one by the keyboard. The arrows are drawn on the canvas, Play
 * follows them by a press and by the keyboard, a comment is left on the dashboard's frame with C,
 * and the three frames are handed off as code and saved as a PDF from the keyboard.
 */

const SIGN_IN = 'scr_signin00'
const SIGN_IN_BUTTON = 'n_umck6cv2'
const OVERVIEW = 'scr_overvw00'
const BILLING_ITEM = 'n_p0a1c4bk'
const BILLING = 'scr_billing0'
const FRAMES = ['frm_signin00', 'frm_overvw00', 'frm_billing0']

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await page.viewport(1440, 900)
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

async function open(): Promise<Session> {
  const { session } = testSession({ loadStarter: loadTestStarterFiles })
  expect(await session.newProject({ kind: 'starter', name: 'Northbeam' })).toBe(true)
  session.view.set({ area: 'screens', screen: SIGN_IN })
  host = document.createElement('main')
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(<StudioPage session={session} />)
  })
  return session
}

const row = (id: string) =>
  vi.waitFor(() => {
    const found = document.querySelector<HTMLElement>(`[data-layer="${id}"]`)
    if (found === null) throw new Error(`There is no layer ${id} yet.`)
    return found
  })

const project = (session: Session) => session.store.getSnapshot().project!
const leadsTo = (session: Session, element: string) =>
  project(session).canvas.arrows.find((arrow) => arrow.from.element === element)?.to.screen

const canvas = () => document.querySelector<HTMLElement>('[aria-roledescription="canvas"]')!
const player = () => page.getByRole('dialog', { name: 'Play' })
const playing = (name: string) =>
  expect.element(player().getByRole('heading', { level: 2, name, exact: true })).toBeVisible()

describe('a flow from sign-in to settings', () => {
  it('is linked, drawn, played, commented on and handed off, by pointer and keyboard', async () => {
    const session = await open()

    // Sign in leads to the dashboard, chosen with the pointer.
    await userEvent.click(await row(SIGN_IN_BUTTON))
    await userEvent.click(page.getByRole('combobox', { name: 'Opens', exact: true }))
    await userEvent.click(page.getByRole('option', { name: 'Overview', exact: true }))
    await vi.waitFor(() => expect(leadsTo(session, SIGN_IN_BUTTON)).toBe(OVERVIEW))

    // The dashboard's Billing item leads to Billing, chosen with the keyboard.
    session.view.set({ screen: OVERVIEW, selection: [] })
    await userEvent.click(await row(BILLING_ITEM))
    const opens = page.getByRole('combobox', { name: 'Opens', exact: true })
    await expect.element(opens).toBeVisible()
    opens.element().focus()
    await userEvent.keyboard('{Enter}')
    await expect.element(page.getByRole('option', { name: 'Billing', exact: true })).toBeVisible()
    await userEvent.keyboard('Billing')
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(leadsTo(session, BILLING_ITEM)).toBe(BILLING))

    // On the canvas both arrows are drawn between the frames.
    session.view.set({ area: 'canvas', canvasSelection: [] })
    await vi.waitFor(() => {
      const drawn = [...document.querySelectorAll('[data-arrow]')].map((arrow) =>
        arrow.getAttribute('data-arrow'),
      )
      expect(new Set(drawn).size).toBe(3)
    })

    // Play from the sign-in frame follows a press, then the keyboard, and goes back.
    session.view.set({ canvasSelection: ['frm_signin00'] })
    await userEvent.click(page.getByRole('button', { name: 'Play', exact: true }))
    await playing('Sign in')
    const leads = page.getByRole('list', { name: 'Where this screen leads' })
    await userEvent.click(leads.getByText('Button “Sign in”'))
    await playing('Overview')
    await vi.waitFor(() => expect(leads.element().textContent).toContain('Billing'))
    const next = leads.getByRole('button', { name: /Billing/ }).first()
    next.element().focus()
    await userEvent.keyboard('{Enter}')
    await playing('Billing')
    document.querySelector<HTMLElement>('[data-player]')!.focus()
    await userEvent.keyboard('{Backspace}')
    await playing('Overview')
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(player().query()).toBeNull())

    // C comments on the dashboard's frame.
    session.view.set({ canvasSelection: ['frm_overvw00'] })
    canvas().focus()
    await userEvent.keyboard('c')
    const field = page.getByRole('textbox', { name: 'Comment' })
    await expect.element(field).toBeVisible()
    await userEvent.click(field)
    await userEvent.keyboard('Show the plan name beside Billing.')
    await userEvent.click(page.getByRole('button', { name: 'Comment', exact: true }))
    await userEvent.click(page.getByRole('textbox', { name: 'Name' }))
    await userEvent.keyboard('Ana')
    await userEvent.click(page.getByRole('button', { name: 'Keep this name' }))
    await vi.waitFor(() =>
      expect(
        project(session).comments.some(
          (thread) => 'screen' in thread.on && thread.on.screen === OVERVIEW,
        ),
      ).toBe(true),
    )

    // Shift with D hands the three frames off as code.
    session.view.set({ canvasSelection: FRAMES })
    canvas().focus()
    await userEvent.keyboard('{Shift>}D{/Shift}')
    await expect.element(page.getByRole('heading', { name: 'Handoff' })).toBeVisible()
    await expect.element(page.getByRole('tab', { name: 'Code' })).toBeVisible()
    await expect.element(page.getByText('3 screens are handed off.')).toBeVisible()
    // The code of the screen last on show, once the engine has loaded on first use.
    await expect
      .element(page.getByText('Overview.tsx', { exact: true }), { timeout: 30_000 })
      .toBeVisible()

    // Command or Control with Shift and E saves them as one PDF.
    canvas().focus()
    await userEvent.keyboard('{Control>}{Shift>}E{/Shift}{/Control}')
    await expect
      .element(page.getByRole('dialog', { name: 'Save 3 screens as a PDF' }))
      .toBeVisible()
    await userEvent.click(page.getByRole('button', { name: 'Cancel' }))
  }, 90_000)
})
