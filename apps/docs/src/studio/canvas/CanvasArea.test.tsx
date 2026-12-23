import { accessibilityFaults } from '@polymorph/engine/testing'
import { Text, toast } from '@polymorph/react-ui'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page as browser, userEvent } from 'vitest/browser'

import { installThemes } from '../../themes'
import type { StudioSlotProps } from '../shell/slots'
import type { Session } from '../state/session'
import { cleanUp, testSession } from '../state/session.fixture'
import { loadTestStarterFiles } from '../starter/starter.fixture'
import { StudioPage } from '../StudioPage'
import { CANVAS_LAYERS, type CanvasLayerProps } from './layers'
import { TOUR_TARGETS } from '../commands/tour'

/**
 * The Canvas area in a real browser, over the starter project's ten frames: the canvas a project
 * opens on and its list of frames, selecting with a press, Shift and a box, moving by dragging,
 * the keys, opening a frame and coming back, the frame's menu, the layers drawn over the frames,
 * and frames drawn live once they are seen near full size. Zoomed out to show every frame, no
 * frame is live, and one hidden frame makes every still picture.
 */

const SIGN_IN = 'frm_signin00'
const ONBOARDING = 'frm_onboard0'
const INBOX = 'frm_inbox000'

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

function PreviewProbe({ project, view }: StudioSlotProps) {
  return <Text>{`Previewing ${project.screens[view.screen ?? '']?.name ?? 'nothing'}`}</Text>
}

async function open(): Promise<{ session: Session; page: HTMLElement }> {
  const { session } = testSession({ loadStarter: loadTestStarterFiles })
  expect(await session.newProject({ kind: 'starter', name: 'Northbeam' })).toBe(true)
  host = document.createElement('main')
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(<StudioPage session={session} preview={PreviewProbe} />)
  })
  await vi.waitFor(() => expect(canvas().getAttribute('data-zoom')).not.toBe('1'))
  return { session, page: host }
}

function found<T>(find: () => T | null | undefined, what: string): T {
  const thing = find()
  if (thing === null || thing === undefined) throw new Error(`There is no ${what} yet.`)
  return thing
}

const canvas = () =>
  found(() => document.querySelector<HTMLElement>('[aria-roledescription="canvas"]'), 'canvas')
const item = (frame: string) =>
  found(
    () => document.querySelector<HTMLElement>(`li[id$="${frame}"]`),
    `the frame ${frame} in the list`,
  )
const said = () => document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? ''
const project = (session: Session) => session.store.getSnapshot().project!
const labels = (session: Session) =>
  session.store.getSnapshot().history.past.map((entry) => entry.label)
const selected = (session: Session) => session.view.getSnapshot().canvasSelection
const frameOf = (session: Session, id: string) =>
  project(session).canvas.frames.find((frame) => frame.id === id)!
const zoom = () => Number(canvas().getAttribute('data-zoom'))

/** A press at a point of the window, as a mouse makes it, held and moved through `path`. */
async function press(
  at: { x: number; y: number },
  path: readonly { x: number; y: number }[] = [],
  { shift = false, during }: { shift?: boolean; during?: () => Promise<void> } = {},
) {
  const init = (x: number, y: number, buttons = 1): PointerEventInit => ({
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerId: 3,
    pointerType: 'mouse',
    isPrimary: true,
    button: 0,
    buttons,
    shiftKey: shift,
    clientX: x,
    clientY: y,
  })
  const target = document.elementFromPoint(at.x, at.y) ?? canvas()
  target.dispatchEvent(new PointerEvent('pointerdown', init(at.x, at.y)))
  for (const point of path) {
    window.dispatchEvent(new PointerEvent('pointermove', init(point.x, point.y)))
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
  await during?.()
  const last = path.at(-1) ?? at
  window.dispatchEvent(new PointerEvent('pointerup', init(last.x, last.y, 0)))
  await new Promise((resolve) => requestAnimationFrame(resolve))
}

const centre = (element: Element) => {
  const box = element.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

describe('the Canvas area', () => {
  it('is where a project opens: a labelled canvas with a list of its frames', async () => {
    const { page, session } = await open()
    expect(session.view.getSnapshot().area).toBe('canvas')
    const viewport = canvas()
    expect(viewport.getAttribute('role')).toBe('application')
    expect(viewport.getAttribute('aria-label')).toBe('Canvas')
    const list = found(() => page.querySelector('ul[aria-label="Frames"]'), 'list of frames')
    expect(list.querySelectorAll('li')).toHaveLength(10)
    expect(item(SIGN_IN).getAttribute('aria-label')).toBe('Sign in, on a phone')
    // Every frame is in view, so the canvas shows them all below half size, and none is live.
    expect(zoom()).toBeLessThan(0.5)
    expect(page.querySelectorAll('li iframe')).toHaveLength(0)
    // The start panel lists the screens and groups.
    expect(browser.getByRole('list', { name: 'Screens' }).element()).toBeTruthy()
    expect(browser.getByRole('list', { name: 'Groups' }).element()).toBeTruthy()
    expect(await accessibilityFaults(page)).toEqual([])
    // Once the view rests, every frame shows a still picture of its screen.
    const area = page.querySelector('[data-canvas-area]')!
    await vi.waitFor(() => expect(area.hasAttribute('data-busy')).toBe(false), { timeout: 60_000 })
    expect(page.querySelectorAll('li canvas')).toHaveLength(10)
    const picture = item(SIGN_IN).querySelector('canvas')!
    expect(picture.width).toBe(195)
    expect(picture.height).toBe(422)
  }, 90_000)

  it('selects with a press, Shift and a box, and shows what is selected in the inspector', async () => {
    const { page, session } = await open()
    await press(centre(item(SIGN_IN)))
    expect(selected(session)).toEqual([SIGN_IN])
    await vi.waitFor(() => expect(said()).toBe('Sign in, on a phone, selected.'))
    await vi.waitFor(() =>
      expect(browser.getByRole('heading', { name: 'Sign in', level: 3 }).element()).toBeTruthy(),
    )
    expect(item(SIGN_IN).getAttribute('aria-label')).toBe('Sign in, on a phone, selected')

    await press(centre(item(ONBOARDING)), [], { shift: true })
    expect(selected(session)).toEqual([SIGN_IN, ONBOARDING])
    await vi.waitFor(() =>
      expect(browser.getByRole('heading', { name: '2 frames' }).element()).toBeTruthy(),
    )

    // A press on the empty canvas clears the selection, and a box dragged there selects what
    // it touches.
    const inbox = item(INBOX).getBoundingClientRect()
    const ticket = item('frm_ticket00').getBoundingClientRect()
    const empty = { x: inbox.left - 30, y: inbox.top - 30 }
    await press(empty, [
      { x: empty.x + 10, y: empty.y + 10 },
      { x: ticket.left + 10, y: inbox.top + 10 },
    ])
    expect(selected(session)).toEqual([INBOX, 'frm_ticket00'])
    expect(page.querySelector('[data-mark="marquee"]')).toBeNull()
    await press(empty)
    expect(selected(session)).toEqual([])
  })

  it('moves frames by dragging, on the grid, as one step', async () => {
    const { session } = await open()
    const from = centre(item(SIGN_IN))
    const scale = zoom()
    await press(from, [
      { x: from.x + 5, y: from.y },
      { x: from.x + 101 * scale, y: from.y + 143 * scale },
    ])
    await vi.waitFor(() => expect(labels(session)).toEqual(['Move the frame “Sign in”']))
    const moved = frameOf(session, SIGN_IN)
    expect(moved.x % 8).toBe(0)
    expect(moved.y % 8).toBe(0)
    expect(Math.abs(moved.x - 101)).toBeLessThanOrEqual(8)
    expect(Math.abs(moved.y - (3840 + 143))).toBeLessThanOrEqual(8)
  })

  it('lines a dragged frame up on the frame near it, with a guide while it drags', async () => {
    const { session } = await open()
    const from = centre(item(SIGN_IN))
    const scale = zoom()
    // Right by 545 leaves Sign in's left edge 5 short of Onboarding's, at 550, which is off the
    // grid: the frame lines up on the edge rather than on the grid.
    await press(
      from,
      [
        { x: from.x + 5, y: from.y },
        { x: from.x + 545 * scale, y: from.y },
      ],
      {
        during: () =>
          vi.waitFor(() =>
            expect(document.querySelectorAll('[data-axis="x"]').length).toBeGreaterThan(0),
          ),
      },
    )
    await vi.waitFor(() => expect(labels(session)).toEqual(['Move the frame “Sign in”']))
    expect(frameOf(session, SIGN_IN).x).toBe(550)
    expect(document.querySelectorAll('[data-axis]')).toHaveLength(0)
  })

  it('moves between frames by keys in reading order, opens one, and comes back to it', async () => {
    const { session } = await open()
    const viewport = canvas()
    viewport.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(selected(session)).toEqual([INBOX])
    expect(viewport.getAttribute('aria-activedescendant')).toBe(item(INBOX).id)
    await vi.waitFor(() => expect(said()).toBe('Inbox, on a desktop, 1 of 10.'))
    await userEvent.keyboard('{ArrowRight}{ArrowDown}')
    expect(selected(session)).toEqual(['frm_billing0'])
    await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}')
    expect(selected(session)).toEqual(['frm_billing0', 'frm_overvw00'])
    await userEvent.keyboard('{Escape}')
    expect(selected(session)).toEqual([])
    await userEvent.keyboard('{End}')
    expect(selected(session)).toEqual(['frm_assist00'])

    const place = session.view.getSnapshot().canvas
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(session.view.getSnapshot().area).toBe('screens'))
    expect(session.view.getSnapshot()).toMatchObject({ screen: 'scr_assist00', device: 'desktop' })
    await vi.waitFor(() => expect(document.body.textContent).toContain('Previewing Assistant'))
    // A frame opened from the keyboard leaves focus on the page, not lost.
    expect(document.activeElement).not.toBeNull()

    // The Screen area's own way back is drawn by the preview, which this page draws as a probe;
    // the bar's Canvas command goes back the same way.
    const back = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Canvas',
    )!
    await userEvent.click(back)
    await vi.waitFor(() => expect(session.view.getSnapshot().area).toBe('canvas'))
    expect(session.view.getSnapshot().canvas).toEqual(place)
    expect(selected(session)).toEqual(['frm_assist00'])
  })

  it('arranges a frame from its menu and the keys, each change one step', async () => {
    const { session } = await open()
    await press(centre(item(SIGN_IN)))
    await userEvent.click(browser.getByRole('button', { name: 'More for “Sign in”' }))
    await userEvent.click(browser.getByRole('menuitem', { name: 'Show beside it' }))
    await userEvent.click(browser.getByRole('menuitem', { name: 'In dark' }))
    await vi.waitFor(() => expect(labels(session)).toEqual(['Show “Sign in” in dark']))
    const [added] = selected(session)
    expect(frameOf(session, added!)).toMatchObject({ screen: 'scr_signin00', mode: 'dark' })
    // It joins its frame's group.
    expect(
      project(session).canvas.groups.find((group) => group.frames.includes(SIGN_IN))?.frames,
    ).toContain(added)

    // The menu hands focus back to its button once it has closed, which may come after a focus
    // moved now; the keys go to the canvas once that has happened.
    await vi.waitFor(() => {
      expect(document.querySelector('[role="menu"]')).toBeNull()
      canvas().focus()
      expect(document.activeElement).toBe(canvas())
    })
    await new Promise((settle) => requestAnimationFrame(() => requestAnimationFrame(settle)))
    canvas().focus()
    await userEvent.keyboard('{Alt>}{ArrowRight}{ArrowRight}{/Alt}')
    await vi.waitFor(() => expect(labels(session)).toHaveLength(2))
    expect(labels(session)[1]).toBe('Move the frame “Sign in · Dark”')

    await userEvent.keyboard('{Delete}')
    await vi.waitFor(() => expect(labels(session)).toHaveLength(3))
    expect(project(session).canvas.frames.some((frame) => frame.id === added)).toBe(false)
    expect(project(session).screens.scr_signin00).toBeDefined()
    expect(selected(session)).toEqual([])
  })

  it('offers a new screen on an empty canvas, and shows the new screen’s frame selected', async () => {
    const { session } = testSession({ loadStarter: loadTestStarterFiles })
    await session.newProject({ kind: 'look', name: 'Fresh', system: 'plain', palette: 'neutral' })
    host = document.createElement('main')
    document.body.append(host)
    const drawn = createRoot(host)
    root = drawn
    flushSync(() => {
      drawn.render(<StudioPage session={session} preview={PreviewProbe} />)
    })
    await vi.waitFor(() =>
      expect(browser.getByRole('heading', { name: 'No screens yet' }).element()).toBeTruthy(),
    )
    // With no frames, the tour's canvas step points at the message.
    expect(
      browser
        .getByRole('heading', { name: 'No screens yet' })
        .element()
        .closest(`[data-tour-target="${TOUR_TARGETS.canvas}"]`),
    ).not.toBeNull()
    await userEvent.click(browser.getByRole('button', { name: 'New screen' }).first())
    const dialog = browser.getByRole('dialog', { name: 'New screen' })
    await userEvent.fill(dialog.getByRole('textbox', { name: 'Name' }), 'Projects')
    await userEvent.click(dialog.getByRole('button', { name: 'Add screen' }))
    const [frame] = await vi.waitFor(() => {
      const frames = project(session).canvas.frames
      expect(frames).toHaveLength(1)
      return frames
    })
    expect(selected(session)).toEqual([frame!.id])
    // The frame is brought into view.
    await vi.waitFor(() => {
      const box = item(frame!.id).getBoundingClientRect()
      const room = canvas().getBoundingClientRect()
      expect(box.left).toBeGreaterThanOrEqual(room.left)
      expect(box.right).toBeLessThanOrEqual(room.right)
      expect(box.width).toBeGreaterThan(100)
    })
  })

  it('offers a new screen below the frames, and selects the new frame there', async () => {
    const { session } = await open()
    const before = project(session).canvas.frames.length
    const button = await vi.waitFor(() => {
      const area = document.querySelector('[data-canvas-area]')
      const named = [...(area?.querySelectorAll('button') ?? [])].find(
        (each) => each.textContent === 'New screen',
      )
      expect(named).toBeDefined()
      return named!
    })
    // The tour's canvas step points at it, where no panel covers the canvas.
    expect(button.closest(`[data-tour-target="${TOUR_TARGETS.canvas}"]`)).not.toBeNull()
    await userEvent.click(button)
    const dialog = browser.getByRole('dialog', { name: 'New screen' })
    await userEvent.fill(dialog.getByRole('textbox', { name: 'Name' }), 'Projects')
    await userEvent.click(dialog.getByRole('button', { name: 'Add screen' }))
    await vi.waitFor(() => expect(project(session).canvas.frames).toHaveLength(before + 1))
    const added = project(session).canvas.frames.at(-1)!
    expect(selected(session)).toEqual([added.id])
    expect(session.view.getSnapshot().area).toBe('canvas')
  })

  it('draws each layer over the frames, handed where the canvas and every frame are', async () => {
    const heard: CanvasLayerProps[] = []
    function Probe(props: CanvasLayerProps) {
      heard.push(props)
      return null
    }
    CANVAS_LAYERS.push({ id: 'probe', Layer: Probe })
    try {
      await open()
      const last = await vi.waitFor(() => found(() => heard.at(-1), 'a drawn layer'))
      expect(last.zoom).toBe(zoom())
      expect(last.frameBoxes.size).toBe(10)
      expect(last.elementBoxes(SIGN_IN)).toBeNull()
      // A canvas point drawn at `origin + p × zoom`, from the canvas's corner, lands on the
      // frame the canvas draws.
      const box = last.frameBoxes.get(SIGN_IN)!
      const corner = canvas().getBoundingClientRect()
      const frame = item(SIGN_IN).getBoundingClientRect()
      expect(corner.left + last.origin.x + box.x * last.zoom).toBeCloseTo(frame.left, 0)
      expect(corner.top + last.origin.y + box.y * last.zoom).toBeCloseTo(frame.top, 0)
      expect(box.width * last.zoom).toBeCloseTo(frame.width, 0)
    } finally {
      CANVAS_LAYERS.splice(
        CANVAS_LAYERS.findIndex((layer) => layer.id === 'probe'),
        1,
      )
    }
  })

  it('draws the frames seen near full size live, and hands their elements to the layers', async () => {
    const heard: CanvasLayerProps[] = []
    function Probe(props: CanvasLayerProps) {
      heard.push(props)
      return null
    }
    CANVAS_LAYERS.push({ id: 'probe', Layer: Probe })
    try {
      const { session } = await open()
      await press(centre(item(SIGN_IN)))
      canvas().focus()
      await userEvent.keyboard('{Shift>}[Digit2]{/Shift}')
      await vi.waitFor(() => expect(zoom()).toBeGreaterThanOrEqual(0.5))
      const frame = await vi.waitFor(
        () => found(() => item(SIGN_IN).querySelector('iframe'), 'a live frame'),
        { timeout: 20_000 },
      )
      expect(frame.closest('[inert]')).not.toBeNull()
      await vi.waitFor(
        () => {
          const boxes = heard.at(-1)?.elementBoxes(SIGN_IN)
          expect(boxes?.size ?? 0).toBeGreaterThan(0)
        },
        { timeout: 20_000 },
      )
      // Each element's box is in canvas units, inside its frame's box.
      const boxes = heard.at(-1)!.elementBoxes(SIGN_IN)!
      const shown = frameOf(session, SIGN_IN)
      for (const box of boxes.values()) {
        expect(box.x).toBeGreaterThanOrEqual(shown.x - 1)
        expect(box.x + box.width).toBeLessThanOrEqual(shown.x + shown.width + 1)
      }
      // Only frames in view are live.
      const shownBox = canvas().getBoundingClientRect()
      for (const live of document.querySelectorAll('li iframe')) {
        const drawn = live.closest('li')!.getBoundingClientRect()
        expect(drawn.right > shownBox.left && drawn.left < shownBox.right).toBe(true)
        expect(drawn.bottom > shownBox.top && drawn.top < shownBox.bottom).toBe(true)
      }
    } finally {
      CANVAS_LAYERS.splice(
        CANVAS_LAYERS.findIndex((layer) => layer.id === 'probe'),
        1,
      )
    }
  })
})
