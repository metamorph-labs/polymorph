import type { Project } from '@polymorph/project'
import { setMode } from '@polymorph/theme'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'

import { installThemes } from '../../themes'
import { clear, drawPart, type Drawn } from '../blocks/parts.fixture'
import { CANVAS_LAYERS, type Rect } from '../canvas/layers'
import type { StudioSlotProps } from '../shell/slots'
import { loadTestStarter } from '../starter/starter.fixture'
import { ARROW_KEYS, ArrowsLayer } from './ArrowsLayer'
import { canvasSelection, selectOnCanvas } from './canvas-selection'
import { frameBox } from './flows'

/**
 * The arrows layer in a real browser, over the starter project's canvas: the inbox's arrow is
 * drawn from its table's box to the ticket's frame, or from the frame's edge when the frame has no
 * boxes, a press selects it and Shift with a press takes it out again, and Delete removes the
 * selected arrow as one step.
 */

const starter: Project = await loadTestStarter()

const ARROW = 'arw_inbox001'
const INBOX_FRAME = 'frm_inbox000'
const TICKET_FRAME = 'frm_ticket00'
const TABLE = 'n_tickettb'
const TABLE_BOX: Rect = { x: 240, y: 200, width: 900, height: 400 }

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

afterEach(clear)

const frameBoxes = new Map(starter.canvas.frames.map((frame) => [frame.id, frameBox(frame)]))

function draw(live: boolean): Drawn {
  const layer = (slot: StudioSlotProps) => (
    <ArrowsLayer
      {...slot}
      // Points are drawn at `origin + point × zoom`, outside the canvas's transform.
      zoom={0.25}
      origin={{ x: 0, y: 0 }}
      frameBoxes={frameBoxes}
      elementBoxes={(frame) =>
        live && frame === INBOX_FRAME ? new Map([[TABLE, TABLE_BOX]]) : null
      }
    />
  )
  return drawPart(layer, starter)
}

const lines = () => [...document.querySelectorAll<SVGGElement>('[data-arrow]')]
const firstPoint = (group: SVGGElement) => {
  const d = group.querySelector('path')?.getAttribute('d') ?? ''
  const [x, y] = /^M\s*([-\d.]+)[ ,]([-\d.]+)/.exec(d)?.slice(1).map(Number) ?? []
  return { x, y }
}

function press(group: SVGGElement, shiftKey = false) {
  const hit = group.querySelectorAll('path')
  hit[hit.length - 1]?.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, button: 0, shiftKey }),
  )
}

describe('the arrows layer', () => {
  it('is one of the canvas’s layers', () => {
    expect(CANVAS_LAYERS.map((layer) => layer.id)).toContain('arrows')
  })

  it('draws an arrow from its element’s box to the frame it opens, hidden from a reader', async () => {
    draw(true)
    await expect.poll(() => lines().length).toBe(1)
    const [line] = lines()
    expect(line?.getAttribute('data-arrow')).toBe(ARROW)
    expect(line?.closest('svg')?.getAttribute('aria-hidden')).toBe('true')
    // The ticket's frame is to the right, so the arrow leaves the table's right side.
    const start = firstPoint(line!)
    expect(start.x).toBe((TABLE_BOX.x + TABLE_BOX.width) * 0.25)
    expect(start.y).toBe((TABLE_BOX.y + TABLE_BOX.height / 2) * 0.25)
    const ticket = frameBoxes.get(TICKET_FRAME)!
    const d = line!.querySelector('path')!.getAttribute('d')!
    expect(
      d.endsWith(`${String(ticket.x * 0.25)} ${String((ticket.y + ticket.height / 2) * 0.25)}`),
    ).toBe(true)
  })

  it('starts at the frame’s edge when the frame is a still picture', async () => {
    draw(false)
    await expect.poll(() => lines().length).toBe(1)
    const inbox = frameBoxes.get(INBOX_FRAME)!
    expect(firstPoint(lines()[0]!).x).toBe((inbox.x + inbox.width) * 0.25)
  })

  it('selects an arrow on a press, and Shift with a press takes it out', async () => {
    const drawn = draw(false)
    await expect.poll(() => lines().length).toBe(1)
    press(lines()[0]!)
    expect(canvasSelection(drawn.views.getSnapshot())).toEqual([ARROW])
    await expect.poll(() => lines()[0]?.hasAttribute('data-selected')).toBe(true)
    press(lines()[0]!, true)
    expect(canvasSelection(drawn.views.getSnapshot())).toEqual([])
    drawn.views.set(selectOnCanvas([INBOX_FRAME]))
    // The layer reads the selection it was drawn with, so it is drawn again first.
    await new Promise(requestAnimationFrame)
    press(lines()[0]!, true)
    expect(canvasSelection(drawn.views.getSnapshot())).toEqual([INBOX_FRAME, ARROW])
  })

  it('removes the selected arrows with Delete, as one step, and leaves the key alone otherwise', async () => {
    const drawn = draw(false)
    const slot = () => ({
      project: drawn.project(),
      writable: true,
      dispatch: drawn.dispatch,
      view: drawn.views.getSnapshot(),
      setView: drawn.views.set,
      registry: undefined as never,
    })
    const keys = (key: string) => ({
      key,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
    })
    expect(ARROW_KEYS.run(keys('Delete'), document.body, slot())).toBe(false)
    drawn.views.set(selectOnCanvas([INBOX_FRAME, ARROW]))
    const field = document.createElement('input')
    expect(ARROW_KEYS.run(keys('Delete'), field, slot())).toBe(false)
    expect(ARROW_KEYS.run(keys('x'), document.body, slot())).toBe(false)

    expect(ARROW_KEYS.run(keys('Backspace'), document.body, slot())).toBe(true)
    expect(drawn.project().canvas.arrows).toEqual([])
    expect(drawn.sent.at(-1)?.details.label).toBe(
      'Remove the arrow from Data table “Tickets” on Inbox',
    )
    expect(canvasSelection(drawn.views.getSnapshot())).toEqual([INBOX_FRAME])
    await expect.poll(() => lines().length).toBe(0)
  })
})
