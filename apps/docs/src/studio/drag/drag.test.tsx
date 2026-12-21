import type { ScreenElement } from '@polymorph/project'
import { toast } from '@polymorph/react-ui'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page as browser, userEvent } from 'vitest/browser'

import { installThemes } from '../../themes'
import { placesById } from '../screen/layers'
import type { Session } from '../state/session'
import { cleanUp, testSession } from '../state/session.fixture'
import { loadStarter } from '../state/starter'
import { StudioPage } from '../StudioPage'

/**
 * Dragging onto a screen, in a real browser, on the starter's Sign in screen: a member from
 * Insert into an element inside the screen, an element of the screen moved on the stage, and the
 * place under the pointer named while it is dragged.
 */

const SIGN_IN = 'scr_signin00'
const ACTIONS = 'n_ms928xvo'
const SIGN_IN_BUTTON = 'n_umck6cv2'
const SECOND_BUTTON = 'n_yb02l9fy'
const EMAIL_FIELD = 'n_mq60tj44'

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
  session.view.set({ screen: SIGN_IN })
  host = document.createElement('main')
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(<StudioPage session={session} />)
  })
  return { session }
}

function found<T>(find: () => T | null | undefined, what: string): T {
  const thing = find()
  if (thing === null || thing === undefined) throw new Error(`There is no ${what} yet.`)
  return thing
}

const row = (id: string) =>
  vi.waitFor(() =>
    found(() => document.querySelector<HTMLElement>(`[data-layer="${id}"]`), `layer ${id}`),
  )

const mark = (id: string) =>
  vi.waitFor(() =>
    found(() => document.querySelector<HTMLElement>(`[data-mark="${id}"]`), `mark of ${id}`),
  )

const marks = () =>
  vi.waitFor(() =>
    found(
      () => document.querySelector<HTMLElement>('[data-mark-layer]'),
      'the layer of marks over the screen',
    ),
  )

const project = (session: Session) => session.store.getSnapshot().project!
const labels = (session: Session) =>
  session.store.getSnapshot().history.past.map((entry) => entry.label)
const childrenOf = (session: Session, id: string) =>
  (
    (placesById(project(session).screens[SIGN_IN]!).get(id)?.node as ScreenElement | undefined)
      ?.children ?? []
  ).map((child) => (child as ScreenElement).id ?? null)

/** Where an element's mark is in the window: a share across and down its box. */
async function clientPointOf(id: string, across = 0.5, down = 0.5) {
  const box = (await mark(id)).getBoundingClientRect()
  return { x: box.left + box.width * across, y: box.top + box.height * down }
}

/** A row of Insert's search, found by typing its name. */
async function insertRow(name: string): Promise<HTMLElement> {
  const search = await vi.waitFor(() =>
    found(
      () => browser.getByRole('searchbox', { name: 'Find a member' }).element() as HTMLElement,
      'Insert’s search',
    ),
  )
  await userEvent.fill(search, name)
  return vi.waitFor(() =>
    found(
      () =>
        [...document.querySelectorAll<HTMLElement>('[aria-label="Members found"] li')].find(
          (item) => item.querySelector('button')?.textContent?.startsWith(name) === true,
        ),
      `Insert’s row for ${name}`,
    ),
  )
}

/**
 * A drag with the pointer held, as pointer events: pressed on `from`, moved past the distance
 * that starts a drag, then over each point in turn, and let go at the last. Each move waits for
 * the page to draw, so a test can read what it shows on the way.
 */
async function drag(
  from: HTMLElement,
  path: readonly { x: number; y: number }[],
  during?: (index: number) => Promise<void>,
) {
  const start = from.getBoundingClientRect()
  const at = { x: start.left + 12, y: start.top + start.height / 2 }
  const init = (x: number, y: number): PointerEventInit => ({
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerId: 7,
    pointerType: 'mouse',
    isPrimary: true,
    button: 0,
    buttons: 1,
    clientX: x,
    clientY: y,
  })
  from.dispatchEvent(new PointerEvent('pointerdown', init(at.x, at.y)))
  from.dispatchEvent(new PointerEvent('pointermove', init(at.x + 10, at.y + 10)))
  for (const [index, point] of path.entries()) {
    window.dispatchEvent(new PointerEvent('pointermove', init(point.x, point.y)))
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await during?.(index)
  }
  const last = path.at(-1) ?? at
  window.dispatchEvent(new PointerEvent('pointerup', { ...init(last.x, last.y), buttons: 0 }))
}

describe('dragging onto a screen', () => {
  it('puts a member from Insert between two buttons inside the screen, as one step', async () => {
    const { session } = await open()
    // Learn where the first two buttons are drawn by selecting each in the layers.
    await userEvent.click(await row(SIGN_IN_BUTTON))
    const first = await clientPointOf(SIGN_IN_BUTTON, 0.5, 0.95)
    await userEvent.click(await row(EMAIL_FIELD))
    const source = await insertRow('Text')

    await drag(source, [first], async () => {
      // The line is drawn between the buttons, and the chip names the place.
      await mark('drop')
      await mark('drop-parent')
      await vi.waitFor(() => expect(document.body.textContent).toContain('In Stack, after Button'))
    })

    await vi.waitFor(() => expect(labels(session)).toEqual(['Insert Text']))
    const children = childrenOf(session, ACTIONS)
    expect(children).toHaveLength(4)
    expect(children[0]).toBe(SIGN_IN_BUTTON)
    expect(children[2]).toBe(SECOND_BUTTON)
    const added = children[1]!
    expect(session.view.getSnapshot().selection).toEqual([added])
    expect(document.querySelector('[data-mark="drop"]')).toBeNull()
  })

  it('moves an element on the stage to another place, as one step', async () => {
    const { session } = await open()
    await userEvent.click(await row(SIGN_IN_BUTTON))
    const button = await clientPointOf(SIGN_IN_BUTTON)
    await userEvent.click(await row(SECOND_BUTTON))
    const below = await clientPointOf(SECOND_BUTTON, 0.5, 0.95)
    const layer = await marks()

    const init = (x: number, y: number): PointerEventInit => ({
      bubbles: true,
      cancelable: true,
      pointerId: 9,
      pointerType: 'mouse',
      isPrimary: true,
      button: 0,
      buttons: 1,
      clientX: x,
      clientY: y,
    })
    layer.dispatchEvent(new PointerEvent('pointerdown', init(button.x, button.y)))
    layer.dispatchEvent(new PointerEvent('pointermove', init(button.x, button.y + 6)))
    window.dispatchEvent(new PointerEvent('pointermove', init(below.x, below.y)))
    await vi.waitFor(() => expect(document.querySelector('[data-mark="drop"]')).not.toBeNull())
    window.dispatchEvent(new PointerEvent('pointerup', { ...init(below.x, below.y), buttons: 0 }))

    await vi.waitFor(() => expect(labels(session)).toEqual(['Move Button']))
    expect(childrenOf(session, ACTIONS).slice(0, 2)).toEqual([SECOND_BUTTON, SIGN_IN_BUTTON])
    expect(session.view.getSnapshot().selection).toEqual([SIGN_IN_BUTTON])
  })
})
