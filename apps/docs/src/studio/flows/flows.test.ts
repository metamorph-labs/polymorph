import { applyAll, type Project } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { loadTestStarter } from '../starter/starter.fixture'
import {
  arrowsFromFrame,
  arrowsIntoFrame,
  canLead,
  elementWords,
  elementOf,
  placeWords,
  pointElement,
  removeArrows,
  shownIn,
  targetFrame,
} from './flows'
import { arrowhead, arrowPath, exitSide, roundedPath, routeBetween, simplify } from './route'

const starter: Project = await loadTestStarter()

const SIGN_IN = 'scr_signin00'
const SIGN_IN_BUTTON = 'n_umck6cv2'
const CODE_BUTTON = 'n_yb02l9fy'
const OVERVIEW = 'scr_overvw00'

/** The project after a step, which the core must accept. */
function applied(project: Project, ops: Parameters<typeof applyAll>[1]): Project {
  const result = applyAll(project, ops, { registry: REGISTRY })
  if (!result.ok) throw new Error(result.faults.map((fault) => fault.message).join('; '))
  return result.project
}

describe('what can lead somewhere', () => {
  it('takes members and parts that are pressed, followed or picked from a list', () => {
    for (const component of [
      'Button',
      'Link',
      'Card',
      'DataTable',
      'AppShell.NavItem',
      'List.Item',
      'Table.Row',
      'BarChart',
    ]) {
      expect(canLead(REGISTRY, component), component).toBe(true)
    }
  })

  it('leaves out what only shows, holds or takes a value', () => {
    for (const component of ['Text', 'Stack', 'Badge', 'Input', 'Textarea', 'FormField', 'Nope']) {
      expect(canLead(REGISTRY, component), component).toBe(false)
    }
  })
})

describe('pointing an element at a screen', () => {
  const from = { screen: SIGN_IN, element: SIGN_IN_BUTTON }

  it('adds an arrow, points it elsewhere, and removes it, each as one step the core accepts', () => {
    const added = pointElement(starter, from, { screen: OVERVIEW })
    expect(added?.label).toBe('Button “Sign in” opens Overview')
    expect(added?.ops).toHaveLength(1)
    const once = applied(starter, added?.ops ?? [])
    const arrow = once.canvas.arrows.find((each) => each.from.element === SIGN_IN_BUTTON)
    expect(arrow?.id).toMatch(/^arw_[a-z0-9]{8}$/)
    expect(arrow?.to).toEqual({ screen: OVERVIEW })

    expect(pointElement(once, from, { screen: OVERVIEW })).toBeNull()

    const moved = pointElement(once, from, { screen: SIGN_IN, state: 'st_signin02' })
    expect(moved?.label).toBe('Button “Sign in” opens Sign in, One-time code')
    expect(moved?.ops).toEqual([
      { type: 'arrow.set', id: arrow?.id, to: { screen: SIGN_IN, state: 'st_signin02' } },
    ])
    const twice = applied(once, moved?.ops ?? [])

    const removed = pointElement(twice, from, null)
    expect(removed?.label).toBe('Button “Sign in” leads nowhere')
    const none = applied(twice, removed?.ops ?? [])
    expect(none.canvas.arrows).toEqual(starter.canvas.arrows)
    expect(pointElement(none, from, null)).toBeNull()
  })

  it('keeps one arrow from an element, removing the others in the same step', () => {
    const two = applied(starter, [
      {
        type: 'arrow.add',
        arrow: { id: 'arw_first000', from, to: { screen: OVERVIEW } },
      },
      {
        type: 'arrow.add',
        arrow: { id: 'arw_second00', from, to: { screen: 'scr_settings' } },
      },
    ])
    const edit = pointElement(two, from, { screen: OVERVIEW })
    expect(edit?.ops).toEqual([{ type: 'arrow.remove', id: 'arw_second00' }])
    const removed = removeArrows(two, ['arw_first000', 'arw_second00'])
    expect(removed?.label).toBe('Remove 2 arrows')
    expect(removeArrows(two, ['arw_gone0000'])).toBeNull()
  })

  it('names places and elements in a designer’s words', () => {
    expect(placeWords(starter, { screen: SIGN_IN })).toBe('Sign in')
    expect(placeWords(starter, { screen: SIGN_IN, state: 'st_signin01' })).toBe('Sign in, Default')
    expect(placeWords(starter, { screen: 'scr_settings' })).toBe('Settings')
    const screen = starter.screens[SIGN_IN]
    const link = screen === undefined ? undefined : elementOf(screen, 'n_amtrhp8k')
    expect(link === undefined ? null : elementWords(link)).toBe('Link “Create a workspace”')
  })
})

describe('arrows between frames', () => {
  const screen = starter.screens[SIGN_IN]

  it('knows which state shows an element', () => {
    if (screen === undefined) throw new Error('the starter has Sign in')
    expect(shownIn(screen, CODE_BUTTON, 'st_signin01')).toBe(true)
    expect(shownIn(screen, CODE_BUTTON, 'st_signin02')).toBe(false)
    expect(shownIn(screen, SIGN_IN_BUTTON, 'st_signin02')).toBe(true)
    expect(shownIn(screen, 'n_gone0000', undefined)).toBe(false)
  })

  it('draws an arrow from each frame that shows its element, to the nearest frame of its place', () => {
    const project = applied(starter, [
      {
        type: 'frame.add',
        frame: { id: 'frm_overvw01', screen: OVERVIEW, x: 0, y: 9000, width: 390, height: 844 },
      },
      {
        type: 'frame.add',
        frame: {
          id: 'frm_signin01',
          screen: SIGN_IN,
          x: 0,
          y: 8000,
          width: 390,
          height: 844,
          state: 'st_signin02',
        },
      },
      {
        type: 'arrow.add',
        arrow: {
          id: 'arw_code0000',
          from: { screen: SIGN_IN, element: CODE_BUTTON },
          to: { screen: OVERVIEW },
        },
      },
    ])
    const phone = project.canvas.frames.find((frame) => frame.id === 'frm_signin00')
    const codeFrame = project.canvas.frames.find((frame) => frame.id === 'frm_signin01')
    if (phone === undefined || codeFrame === undefined) throw new Error('the frames are there')
    // The button shows in the first state only, so only the frame in that state draws its arrow.
    expect(arrowsFromFrame(project, phone).map((drawn) => drawn.arrow.id)).toEqual(['arw_code0000'])
    expect(arrowsFromFrame(project, codeFrame)).toEqual([])
    // Of the two Overview frames, the arrow goes to the one nearer the frame it leaves.
    expect(arrowsFromFrame(project, phone)[0]?.to?.id).toBe('frm_overvw00')
    const lower = { x: 0, y: 8900, width: 390, height: 844 }
    expect(targetFrame(project, { screen: OVERVIEW }, lower)?.id).toBe('frm_overvw01')
    const overview = project.canvas.frames.find((frame) => frame.id === 'frm_overvw00')
    if (overview === undefined) throw new Error('Overview has a frame')
    expect(arrowsIntoFrame(project, overview).map((drawn) => drawn.from.id)).toEqual([
      'frm_signin00',
    ])
  })

  it('prefers a frame that shows the state the arrow opens', () => {
    const project = applied(starter, [
      {
        type: 'frame.add',
        frame: {
          id: 'frm_signin01',
          screen: SIGN_IN,
          x: 9000,
          y: 9000,
          width: 390,
          height: 844,
          state: 'st_signin02',
        },
      },
    ])
    const near = { x: 0, y: 3000, width: 10, height: 10 }
    expect(targetFrame(project, { screen: SIGN_IN, state: 'st_signin02' }, near)?.id).toBe(
      'frm_signin01',
    )
    expect(targetFrame(project, { screen: SIGN_IN }, near)?.id).toBe('frm_signin00')
    expect(targetFrame(project, { screen: 'scr_nothing0' }, near)).toBeNull()
  })
})

describe('the way an arrow runs', () => {
  const box = (x: number, y: number, width = 100, height = 100) => ({ x, y, width, height })

  it('leaves by the side that faces the larger gap', () => {
    expect(exitSide(box(0, 0), box(300, 0))).toBe('right')
    expect(exitSide(box(300, 0), box(0, 0))).toBe('left')
    expect(exitSide(box(0, 0), box(0, 400))).toBe('bottom')
    expect(exitSide(box(0, 400), box(0, 0))).toBe('top')
    expect(exitSide(box(0, 0), box(10, 10))).toBe('right')
  })

  it('runs straight between two frames side by side', () => {
    const from = box(0, 0, 400, 400)
    const to = box(600, 0, 400, 400)
    const points = arrowPath({ start: box(100, 180, 100, 40), from, to, frames: [from, to] })
    expect(points[0]).toEqual({ x: 200, y: 200 })
    expect(points[points.length - 1]).toEqual({ x: 600, y: 200 })
    expect(points).toHaveLength(2)
  })

  it('goes around a frame in the way, turning at right angles', () => {
    const from = box(0, 0, 400, 400)
    const wall = box(600, -200, 400, 800)
    const to = box(1200, 0, 400, 400)
    const points = arrowPath({ start: box(100, 180, 100, 40), from, to, frames: [from, wall, to] })
    for (let index = 1; index < points.length; index += 1) {
      const a = points[index - 1]
      const b = points[index]
      if (a === undefined || b === undefined) continue
      expect(a.x === b.x || a.y === b.y).toBe(true)
      // No line runs through the frame in the way.
      const level = a.y === b.y
      const through = level
        ? a.y > wall.y &&
          a.y < wall.y + wall.height &&
          Math.max(a.x, b.x) > wall.x &&
          Math.min(a.x, b.x) < wall.x + wall.width
        : a.x > wall.x &&
          a.x < wall.x + wall.width &&
          Math.max(a.y, b.y) > wall.y &&
          Math.min(a.y, b.y) < wall.y + wall.height
      expect(through).toBe(false)
    }
    expect(points[points.length - 1]?.x).toBe(1200)
  })

  it('comes back into the frame it leaves at the top, for a state shown there', () => {
    const frame = box(0, 0, 400, 400)
    const points = arrowPath({
      start: box(100, 180, 100, 40),
      from: frame,
      to: frame,
      frames: [frame],
    })
    const end = points[points.length - 1]
    expect(end?.y).toBe(0)
    expect(points.length).toBeGreaterThan(3)
  })

  it('finds no way through a closed ring and draws the plain way instead', () => {
    const ring = [
      box(-1000, -1000, 2000, 900),
      box(-1000, 100, 2000, 900),
      box(-1000, -100, 900, 200),
      box(100, -100, 900, 200),
    ]
    expect(routeBetween({ x: 0, y: 0 }, { x: 5000, y: 0 }, ring)).toBeNull()
  })

  it('draws rounded corners and an arrowhead along the last line', () => {
    expect(
      simplify([
        { x: 0, y: 0 },
        { x: 5, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ]),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ])
    expect(
      roundedPath(
        [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
          { x: 10, y: 10 },
        ],
        4,
      ),
    ).toBe('M 0 0 L 6 0 Q 10 0 10 4 L 10 10')
    const head = arrowhead(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      4,
    )
    expect(head[0]).toEqual({ x: 10, y: 0 })
    expect(head[1]?.x).toBe(6)
  })
})
