import type { ScreenElement } from '@polymorph/project'
import { accessibilityFaults } from '@polymorph/engine/testing'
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
 * Insert into an element inside the screen, an element moved on the stage and in the layers, the
 * place under the pointer named while it is dragged, a place that refuses it, and the same moves
 * made by keys, each said in the live region.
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

async function open(screen = SIGN_IN): Promise<{ session: Session; page: HTMLElement }> {
  const { session } = testSession({ loadStarter })
  expect(await session.newProject({ kind: 'starter', name: 'Northbeam' })).toBe(true)
  session.view.set({ area: 'screens', screen })
  host = document.createElement('main')
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(<StudioPage session={session} />)
  })
  return { session, page: host }
}

/** What the live region says now. */
const said = () => document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? ''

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
      () =>
        browser.getByRole('searchbox', { name: 'Find something to add' }).element() as HTMLElement,
      'Insert’s search',
    ),
  )
  await userEvent.fill(search, name)
  return vi.waitFor(() =>
    found(
      () =>
        [...document.querySelectorAll<HTMLElement>('[aria-label="Found"] li')].find(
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
  end: 'drop' | 'escape' = 'drop',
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
  if (end === 'escape') {
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    return
  }
  window.dispatchEvent(new PointerEvent('pointerup', { ...init(last.x, last.y), buttons: 0 }))
}

describe('dragging onto a screen', () => {
  it('puts a member from Insert between two buttons inside the screen, as one step', async () => {
    const { session, page } = await open()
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
      expect(await accessibilityFaults(page)).toEqual([])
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

  it('shows the selected element’s empty places in the layers, and takes a drop in one', async () => {
    const { session } = await open()
    const page = 'n_ppngxbqa'
    expect(document.querySelector(`[data-layer="place:${page}:footer"]`)).toBeNull()
    await userEvent.click(await row(page))
    const footer = await row(`place:${page}:footer`)
    expect(footer.textContent).toContain('Nothing yet')
    const source = await insertRow('Text')
    // Typing in Insert's search scrolls the panel, so the row is measured after it.
    footer.scrollIntoView({ block: 'center' })
    const box = footer.getBoundingClientRect()
    await drag(source, [{ x: box.left + box.width / 2, y: box.top + box.height / 2 }])
    await vi.waitFor(() => expect(labels(session)).toEqual(['Insert Text']))
    const held = placesById(project(session).screens[SIGN_IN]!)
    const [added = ''] = session.view.getSnapshot().selection
    expect(held.get(added)?.parent?.id).toBe(page)
    expect(held.get(added)?.seat).toMatchObject({ kind: 'prop', slot: 'footer' })
    // Once the footer holds the Text, its row is a place like any other.
    expect((await row(`place:${page}:footer`)).textContent).not.toContain('Nothing yet')
  })

  it('moves a row of the layers to another place, as one step', async () => {
    const { session } = await open()
    const second = await row(SECOND_BUTTON)
    const first = await row(SIGN_IN_BUTTON)
    const box = first.getBoundingClientRect()
    // The top quarter of the first button's row is the gap before it.
    await drag(second, [{ x: box.left + box.width / 2, y: box.top + 2 }], async () => {
      await vi.waitFor(() => expect(first.querySelector('[data-edge="before"]')).not.toBeNull())
    })
    await vi.waitFor(() => expect(labels(session)).toEqual(['Move Button']))
    expect(childrenOf(session, ACTIONS).slice(0, 2)).toEqual([SECOND_BUTTON, SIGN_IN_BUTTON])
  })

  it('scrolls the layers while a drag is held at the panel’s edge, to a row that was out of view', async () => {
    // A window too short for the layers, so the panel has more to show.
    await browser.viewport(1440, 520)
    try {
      await open()
      const held = await row(SIGN_IN_BUTTON)
      held.scrollIntoView({ block: 'center' })
      let panel: HTMLElement | null = held.parentElement
      while (panel !== null && getComputedStyle(panel).overflowY !== 'auto') {
        panel = panel.parentElement
      }
      const scroller = found(() => panel, 'panel that scrolls')
      const before = scroller.scrollTop
      expect(before).toBeGreaterThan(0)
      const box = scroller.getBoundingClientRect()
      const x = box.left + box.width / 2
      await drag(
        held,
        [{ x, y: box.top + 4 }],
        async () => {
          await vi.waitFor(() => expect(scroller.scrollTop).toBeLessThan(before - 20))
        },
        'escape',
      )
      // The drag has ended, so nothing scrolls any more.
      const after = scroller.scrollTop
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(scroller.scrollTop).toBe(after)
    } finally {
      await browser.viewport(1440, 900)
    }
  })

  it('says why a place refuses what is dragged, and Escape ends the drag with no change', async () => {
    const { session } = await open('scr_onboard0')
    // The Stack inside the onboarding screen's Card.
    await userEvent.click(await row('n_5pd9vx13'))
    const inCard = await clientPointOf('n_5pd9vx13', 0.5, 0.5)
    await userEvent.click(await row('n_p66693t5'))
    const source = await insertRow('Card')
    let chip = ''
    await drag(
      source,
      [inCard],
      async () => {
        await mark('refused')
        chip = document.querySelector('[data-drag-chip]')?.textContent ?? ''
      },
      'escape',
    )
    // The chip names what is dragged, where it would go instead, and why it can’t go inside.
    expect(chip).toContain('Card')
    expect(chip).toContain('cards do not nest')
    await vi.waitFor(() => expect(document.querySelector('[data-drag-chip]')).toBeNull())
    expect(document.querySelector('[data-mark="refused"]')).toBeNull()
    expect(labels(session)).toEqual([])
  })
})

describe('moving by keys', () => {
  it('picks up the selection with Space, walks the places with the arrows and drops with Enter', async () => {
    const { session, page } = await open()
    await userEvent.click(await row(SIGN_IN_BUTTON))
    await userEvent.keyboard(' ')
    await vi.waitFor(() => expect(said()).toContain('Picked up Button'))
    expect(said()).toContain('where it is now')
    expect(said()).toContain('Arrow keys choose the place')
    // The place is drawn on the stage and in the layers while it is carried.
    await mark('drop')
    expect(await accessibilityFaults(page)).toEqual([])

    await userEvent.keyboard('{ArrowDown}')
    await vi.waitFor(() => expect(said()).toContain('In Stack, after Button'))
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(labels(session)).toEqual(['Move Button']))
    expect(childrenOf(session, ACTIONS).slice(0, 2)).toEqual([SECOND_BUTTON, SIGN_IN_BUTTON])
    await vi.waitFor(() => expect(said()).toContain('Button put in Stack'))
    expect(document.querySelector('[data-mark="drop"]')).toBeNull()
  })

  it('puts it back with Escape, and changes nothing', async () => {
    const { session } = await open()
    await userEvent.click(await row(SIGN_IN_BUTTON))
    await userEvent.keyboard(' ')
    await vi.waitFor(() => expect(said()).toContain('Picked up Button'))
    await userEvent.keyboard('{ArrowUp}{ArrowUp}')
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(said()).toBe('Button stays where it was.'))
    expect(labels(session)).toEqual([])
    // Escape went to the walk alone: the selection is as it was.
    expect(session.view.getSnapshot().selection).toEqual([SIGN_IN_BUTTON])
  })

  it('inserts from Insert by keys, starting just after the selection', async () => {
    const { session } = await open()
    await userEvent.click(await row(SIGN_IN_BUTTON))
    const source = await insertRow('Text')
    source.querySelector('button')!.focus()
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(said()).toContain('Picked up Text'))
    expect(said()).toContain('In Stack, after Button')
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(labels(session)).toEqual(['Insert Text']))
    const children = childrenOf(session, ACTIONS)
    expect(children[0]).toBe(SIGN_IN_BUTTON)
    expect(children[2]).toBe(SECOND_BUTTON)
  })

  it('inserts at once just after the selection when a member is pressed', async () => {
    const { session } = await open()
    await userEvent.click(await row(SIGN_IN_BUTTON))
    const source = await insertRow('Text')
    await userEvent.click(source.querySelector('button')!)
    await vi.waitFor(() => expect(labels(session)).toEqual(['Insert Text']))
    expect(childrenOf(session, ACTIONS)[0]).toBe(SIGN_IN_BUTTON)
    expect(childrenOf(session, ACTIONS)[2]).toBe(SECOND_BUTTON)
  })

  it('picks up the selection from the inspector’s Move', async () => {
    await open()
    await userEvent.click(await row(SECOND_BUTTON))
    const move = await vi.waitFor(() =>
      found(
        () => browser.getByRole('button', { name: 'Move', exact: true }).element() as HTMLElement,
        'the inspector’s Move',
      ),
    )
    await userEvent.click(move)
    await vi.waitFor(() => expect(said()).toContain('Picked up Button'))
    await userEvent.keyboard('{Escape}')
  })
})
