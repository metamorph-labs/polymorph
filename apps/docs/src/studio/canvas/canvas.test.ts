import { applyAll, type Frame, type IdKind, type Operation, type Project } from '@polymorph/project'
import { VOCABULARY } from '@polymorph/screen/vocabulary'
import { describe, expect, it } from 'vitest'

import { loadTestStarter } from '../starter/starter.fixture'
import { screenFrom, TEMPLATES } from '../templates/templates'
import { START } from '../state/view-store'
import {
  addFrame,
  alignFrames,
  distributeFrames,
  duplicateFrames,
  freeSpot,
  groupFrames,
  moveFrames,
  nudgeFrames,
  removeFromCanvas,
  renameGroup,
  showBeside,
  ungroupFrames,
  type Arranged,
} from './arrange'
import { frameModes, letLoad, LIVE_MOST, LOADING_MOST, pictureOrder } from './budget'
import { frameEveryScreen, unframed, withFrames } from './framing'
import { ZOOM_MIN } from '../../harness/studio/view'
import { fitView, frameBox, onCanvas, onScreen, revealView } from './geometry'
import { canvasView, deviceOf, openedView } from './open'
import { readingOrder, stepTo } from './order'
import { frameRequests } from './requests'
import { kindOf, liveCanvasSelection, selectedFrames } from './selection'
import { canvasSpace, STANDARD_SPACE } from './space'
import { frameName, frameWords } from './words'

/**
 * The canvas's own logic, over the starter project: where frames are drawn and found, the order
 * the keys move in, every change a designer makes to the canvas as the operations it dispatches,
 * which frames are live, still or not drawn, and the move between the canvas and a screen.
 */

const starter: Project = await loadTestStarter()
const space = canvasSpace(starter)

/** Ids made in order, as a test can name them. */
function maker() {
  let n = 0
  return (kind: IdKind) => {
    n += 1
    return `${kind === 'frame' ? 'frm' : 'grp'}_made${String(n).padStart(4, '0')}`
  }
}

/** Applies a change's operations, as the store does; a refusal fails the test. */
function applied(change: Arranged, project: Project = starter): Project {
  if (!change.ok) throw new Error(`no change: ${change.reason}`)
  return apply(change.ops, project)
}
function apply(ops: Operation[], project: Project = starter): Project {
  const result = applyAll(project, ops, { registry: VOCABULARY })
  if (!result.ok) throw new Error(result.faults.map((fault) => fault.message).join('; '))
  return result.project
}

const frame = (project: Project, id: string) =>
  project.canvas.frames.find((each) => each.id === id) as Frame

/** A canvas of frames in a grid, for the budget: `across` × `down`, each 390 by 844. */
function grid(across: number, down: number) {
  return Array.from({ length: across * down }, (_, n) => ({
    id: `f${String(n)}`,
    box: { x: (n % across) * 500, y: Math.floor(n / across) * 1000, width: 390, height: 844 },
  }))
}

describe('the canvas’s geometry', () => {
  it('draws a canvas point at the origin plus the point times the zoom, and finds it again', () => {
    const view = { x: 40, y: -20, zoom: 0.5 }
    const box = onScreen({ x: 100, y: 200, width: 390, height: 844 }, view)
    expect(box).toEqual({ x: 90, y: 80, width: 195, height: 422 })
    expect(onCanvas({ x: 90, y: 80 }, view)).toEqual({ x: 100, y: 200 })
  })

  it('fits a box in the middle of the viewport, never above full size', () => {
    const fitted = fitView({ x: 0, y: 0, width: 2000, height: 1000 }, { width: 1000, height: 800 })
    expect(fitted.zoom).toBeCloseTo(0.46)
    expect(fitted.x + 1000 * fitted.zoom).toBeCloseTo(500)
    expect(
      fitView({ x: 0, y: 0, width: 100, height: 100 }, { width: 1000, height: 800 }).zoom,
    ).toBe(1)
  })

  it('starts at the top left of a box too large for the least zoom', () => {
    const fitted = fitView(
      { x: 500, y: 300, width: 40_000, height: 400 },
      { width: 1000, height: 800 },
    )
    expect(fitted.zoom).toBe(ZOOM_MIN)
    // The margin is a share of the shorter side.
    expect(fitted.x + 500 * fitted.zoom).toBeCloseTo(800 * 0.04)
    expect(fitted.y + 500 * fitted.zoom).toBeCloseTo(400)
  })

  it('brings a box into view with the least move, at the same zoom', () => {
    const view = { x: 0, y: 0, zoom: 1 }
    const size = { width: 1000, height: 800 }
    expect(revealView(view, { x: 100, y: 100, width: 200, height: 200 }, size)).toEqual(view)
    const moved = revealView(view, { x: 2000, y: 100, width: 200, height: 200 }, size)
    expect(moved.zoom).toBe(1)
    expect(moved.y).toBe(0)
    expect(moved.x + 2200).toBeLessThanOrEqual(1000)
  })
})

describe('the order the keys move in', () => {
  const items = starter.canvas.frames.map((each) => ({ id: each.id, box: frameBox(each) }))

  it('reads frames in rows, left to right, top to bottom', () => {
    expect(readingOrder(items).slice(0, 5)).toEqual([
      'frm_inbox000',
      'frm_ticket00',
      'frm_settings',
      'frm_overvw00',
      'frm_billing0',
    ])
  })

  it('moves to the next and previous frame, up and down a row, and to either end', () => {
    expect(stepTo(items, 'frm_ticket00', 'next')).toBe('frm_settings')
    expect(stepTo(items, 'frm_settings', 'next')).toBe('frm_overvw00')
    expect(stepTo(items, 'frm_ticket00', 'previous')).toBe('frm_inbox000')
    expect(stepTo(items, 'frm_ticket00', 'down')).toBe('frm_billing0')
    expect(stepTo(items, 'frm_billing0', 'up')).toBe('frm_ticket00')
    expect(stepTo(items, 'frm_inbox000', 'up')).toBe('frm_inbox000')
    expect(stepTo(items, 'frm_billing0', 'first')).toBe('frm_inbox000')
    expect(stepTo(items, null, 'last')).toBe('frm_assist00')
    // With nothing to start from, a step starts at the first frame.
    expect(stepTo(items, null, 'next')).toBe('frm_inbox000')
  })
})

describe('the canvas’s lengths', () => {
  it('come from the project’s system: a grid of one space step and a gap of a large one', () => {
    expect(space.grid).toBeGreaterThan(0)
    expect(space.gap).toBeGreaterThan(space.grid)
    expect(STANDARD_SPACE).toEqual({ grid: 8, gap: 96 })
  })
})

describe('changes to the canvas', () => {
  it('move the selected frames, and those of a selected group, as one step', () => {
    const change = moveFrames(starter, ['grp_row00001'], 16, -8)
    expect(change.ok && change.label).toBe('Move 2 frames')
    const moved = applied(change)
    expect(frameBox(frame(moved, 'frm_overvw00'))).toMatchObject({ x: 16, y: 1272 })
    expect(frameBox(frame(moved, 'frm_billing0'))).toMatchObject({ x: 1456, y: 1272 })
    expect(moveFrames(starter, [], 8, 0).ok).toBe(false)
  })

  it('nudge a grid step at a time, landing an off-grid frame on the grid first', () => {
    const moved = applied(nudgeFrames(starter, ['frm_signin00'], { x: 1, y: 0 }, 1, space))
    expect(frame(moved, 'frm_signin00').x).toBe(space.grid)
    const off = applied(moveFrames(starter, ['frm_signin00'], 3, 0))
    const landed = applied(nudgeFrames(off, ['frm_signin00'], { x: 1, y: 0 }, 1, space), off)
    expect(frame(landed, 'frm_signin00').x).toBe(space.grid)
    const back = applied(nudgeFrames(off, ['frm_signin00'], { x: -1, y: 0 }, 1, space), off)
    expect(frame(back, 'frm_signin00').x).toBe(0)
    const far = applied(nudgeFrames(starter, ['frm_signin00'], { x: 0, y: 1 }, 8, space))
    expect(frame(far, 'frm_signin00').y).toBe(3840 + 8 * space.grid)
  })

  it('line frames up along an edge or a centre, and space three or more evenly', () => {
    const lined = applied(alignFrames(starter, ['frm_signin00', 'frm_onboard0'], 'right'))
    expect(frame(lined, 'frm_signin00').x + 390).toBe(550 + 1280)
    const middles = applied(alignFrames(starter, ['frm_signin00', 'frm_onboard0'], 'middle'))
    const signIn = frame(middles, 'frm_signin00')
    const onboarding = frame(middles, 'frm_onboard0')
    expect(signIn.y + signIn.height / 2).toBeCloseTo(onboarding.y + onboarding.height / 2, 0)
    expect(alignFrames(starter, ['frm_signin00'], 'left').ok).toBe(false)

    const spread = apply([
      { type: 'frame.set', id: 'frm_ticket00', field: 'x', value: 1500 },
      { type: 'frame.set', id: 'frm_settings', field: 'x', value: 3200 },
    ])
    const even = applied(distributeFrames(spread, ['grp_row00000'], 'across'), spread)
    const [a, b, c] = ['frm_inbox000', 'frm_ticket00', 'frm_settings'].map((id) => frame(even, id))
    expect((b as Frame).x - ((a as Frame).x + 1280)).toBe((c as Frame).x - ((b as Frame).x + 1280))
    expect(distributeFrames(starter, ['frm_signin00', 'frm_onboard0'], 'across').ok).toBe(false)
  })

  it('show a frame beside itself another way, in a free place, in its group', () => {
    const make = maker()
    const change = showBeside(
      starter,
      'frm_inbox000',
      { kind: 'state', state: 'st_f6xk1iqs' },
      space,
      make,
    )
    expect(change.ok && change.label).toBe('Show “Inbox” in “Empty”')
    const shown = applied(change)
    const added = frame(shown, 'frm_made0001')
    expect(added).toMatchObject({ screen: 'scr_inbox000', state: 'st_f6xk1iqs', width: 1280, y: 0 })
    // The place to the right is taken by the next frames of the row, so it goes past them.
    expect(added.x).toBeGreaterThanOrEqual(2880 + 1280 + space.gap)
    expect(shown.canvas.groups.find((group) => group.id === 'grp_row00000')?.frames).toContain(
      'frm_made0001',
    )
    expect(change.ok && change.select).toEqual(['frm_made0001'])

    const phone = applied(
      showBeside(
        starter,
        'frm_inbox000',
        { kind: 'size', width: 390, height: 844, words: 'phone' },
        space,
        maker(),
      ),
    )
    expect(frame(phone, 'frm_made0001')).toMatchObject({ width: 390, height: 844 })
    const dark = applied(
      showBeside(starter, 'frm_signin00', { kind: 'mode', mode: 'dark' }, space, maker()),
    )
    expect(frame(dark, 'frm_made0001').mode).toBe('dark')
    const theme = { system: 'plain', palette: 'neutral' }
    const worn = applied(
      showBeside(starter, 'frm_signin00', { kind: 'theme', theme }, space, maker()),
    )
    expect(frame(worn, 'frm_made0001').theme).toEqual(theme)
  })

  it('duplicate frames beside the box that holds them, and select the copies', () => {
    const change = duplicateFrames(starter, ['frm_signin00', 'frm_onboard0'], space, maker())
    const copied = applied(change)
    expect(copied.canvas.frames).toHaveLength(starter.canvas.frames.length + 2)
    const first = frame(copied, 'frm_made0001')
    const second = frame(copied, 'frm_made0002')
    expect(second.x - first.x).toBe(550)
    expect(first.x).toBeGreaterThanOrEqual(550 + 1280 + space.gap)
    expect(change.ok && change.select).toEqual(['frm_made0001', 'frm_made0002'])
  })

  it('group frames, which leave the group they were in, and ungroup them', () => {
    const change = groupFrames(starter, ['frm_billing0', 'frm_signin00'], maker())
    expect(change.ok && change.label).toBe('Group 2 frames')
    const grouped = applied(change)
    const made = grouped.canvas.groups.find((group) => group.id === 'grp_made0001')
    expect(made?.frames).toEqual(['frm_billing0', 'frm_signin00'])
    expect(made?.name).toBe('Group 6')
    expect(grouped.canvas.groups.find((group) => group.id === 'grp_row00001')?.frames).toEqual([
      'frm_overvw00',
    ])
    // A group every frame leaves goes.
    const whole = applied(groupFrames(starter, ['frm_assist00', 'frm_signin00'], maker()))
    expect(whole.canvas.groups.some((group) => group.id === 'grp_row00004')).toBe(false)

    const apart = ungroupFrames(grouped, ['grp_made0001'])
    expect(apart.ok && apart.select).toEqual(['frm_billing0', 'frm_signin00'])
    expect(applied(apart, grouped).canvas.groups.some((group) => group.id === 'grp_made0001')).toBe(
      false,
    )
    expect(renameGroup(starter, 'grp_row00000', ' ').ok).toBe(false)
    expect(applied(renameGroup(starter, 'grp_row00000', 'Relay app')).canvas.groups[0]?.name).toBe(
      'Relay app',
    )
  })

  it('take frames and groups off the canvas, and keep their screens', () => {
    const one = applied(removeFromCanvas(starter, ['frm_ticket00']))
    expect(one.canvas.frames.some((each) => each.id === 'frm_ticket00')).toBe(false)
    expect(one.screens.scr_ticket00).toBeDefined()
    expect(one.canvas.groups.find((group) => group.id === 'grp_row00000')?.frames).toEqual([
      'frm_inbox000',
      'frm_settings',
    ])
    const group = applied(removeFromCanvas(starter, ['grp_row00001']))
    expect(group.canvas.groups.some((each) => each.id === 'grp_row00001')).toBe(false)
    expect(group.canvas.frames.some((each) => each.id === 'frm_overvw00')).toBe(false)
    const last = applied(removeFromCanvas(starter, ['frm_assist00']))
    expect(last.canvas.groups.some((each) => each.id === 'grp_row00004')).toBe(false)
  })

  it('add a frame for a screen in a free place, at the size of its other frames', () => {
    const change = addFrame(starter, 'scr_signin00', { x: 0, y: 3840 }, space, maker())
    const added = frame(applied(change), 'frm_made0001')
    expect(added).toMatchObject({ screen: 'scr_signin00', width: 390, height: 844, y: 3840 })
    expect(added.x).toBeGreaterThanOrEqual(550 + 1280 + space.gap)
    expect(addFrame(starter, 'scr_nothing0', { x: 0, y: 0 }, space).ok).toBe(false)
  })

  it('find a free place to the right of what is in the way', () => {
    const frames = [{ x: 0, y: 0, width: 100, height: 100 }]
    expect(freeSpot(frames, { x: 50, y: 0, width: 100, height: 100 }, 10)).toEqual({ x: 110, y: 0 })
    expect(freeSpot(frames, { x: 0, y: 500, width: 100, height: 100 }, 10)).toEqual({
      x: 0,
      y: 500,
    })
  })
})

describe('screens and their frames', () => {
  const screen = screenFrom(TEMPLATES[0] as (typeof TEMPLATES)[number], 'Another')

  it('give a screen added in Studio a frame in the same step', () => {
    const ops = withFrames(
      starter,
      [{ type: 'screen.add', screen } as Operation],
      { width: 390, height: 844 },
      space,
      maker(),
    )
    expect(ops.map((op) => op.type)).toEqual(['screen.add', 'frame.add'])
    const added = frame(apply(ops), 'frm_made0001')
    expect(added).toMatchObject({ screen: screen.id, width: 390, y: 0 })
    // A screen added with its own frame keeps it alone, and other changes pass as they are.
    const own: Operation[] = [
      { type: 'screen.add', screen } as Operation,
      { type: 'frame.add', frame: { ...added, id: 'frm_own00000' } },
    ]
    expect(withFrames(starter, own, { width: 390, height: 844 }, space)).toBe(own)
    const other: Operation[] = [{ type: 'frame.set', id: 'frm_signin00', field: 'x', value: 8 }]
    expect(withFrames(starter, other, { width: 390, height: 844 }, space)).toBe(other)
  })

  it('put every screen with no frame on the canvas in one step', () => {
    const bare = apply(
      starter.canvas.frames
        .map((each) => ({ type: 'frame.remove', id: each.id }) as Operation)
        .concat([]),
      {
        ...starter,
        canvas: { ...starter.canvas, groups: [] },
      },
    )
    expect(unframed(bare)).toHaveLength(starter.manifest.screens.length)
    const change = frameEveryScreen(bare, { width: 1280, height: 800 }, space, maker())
    expect(change?.label).toBe(
      `Put ${String(starter.manifest.screens.length)} screens on the canvas`,
    )
    expect(unframed(apply(change?.ops ?? [], bare))).toEqual([])
  })
})

describe('the frames drawn live, still or not at all', () => {
  const size = { width: 1600, height: 1000 }

  it('draws frames in view at half size or more live, at most twelve, the most in view first', () => {
    const frames = grid(10, 10)
    const { modes, live } = frameModes(frames, { x: 0, y: 0, zoom: 0.5 }, size)
    expect(live.length).toBeLessThanOrEqual(LIVE_MOST)
    expect(live.length).toBeGreaterThan(0)
    expect(live).toContain('f0')
    expect(modes.get('f0')).toBe('live')
    // Further out, a frame shows its picture, and further still it is not drawn.
    expect(modes.get('f99')).toBe('none')
    expect([...modes.values()].filter((mode) => mode === 'still').length).toBeGreaterThan(0)
  })

  it('draws no frame live below half size', () => {
    const { live, modes } = frameModes(grid(3, 3), { x: 0, y: 0, zoom: 0.25 }, size)
    expect(live).toEqual([])
    expect(modes.get('f0')).toBe('still')
  })

  it('caps the live frames at twelve however many are in view', () => {
    const many = Array.from({ length: 30 }, (_, n) => ({
      id: `f${String(n)}`,
      box: { x: (n % 6) * 300, y: Math.floor(n / 6) * 300, width: 200, height: 200 },
    }))
    const { live } = frameModes(many, { x: 0, y: 0, zoom: 0.5 }, { width: 4000, height: 4000 })
    expect(live).toHaveLength(LIVE_MOST)
  })

  it('lets a few load at a time, keeps the ones let before, and lets more as they draw', () => {
    const wanted = Array.from({ length: 12 }, (_, n) => `f${String(n)}`)
    const first = letLoad(wanted, new Set(), new Set())
    expect([...first]).toEqual(wanted.slice(0, LOADING_MOST))
    const after = letLoad(wanted, first, new Set(['f0', 'f1']))
    expect(after.size).toBe(LOADING_MOST + 2)
    // A frame no longer wanted is let go.
    expect(letLoad(['f1'], first, new Set()).has('f0')).toBe(false)
  })

  it('makes the pictures in view first, nearest the middle first, then the live frames', () => {
    const frames = grid(4, 1)
    const view = { x: 0, y: 0, zoom: 0.5 }
    const modes = new Map([
      ['f0', 'live' as const],
      ['f1', 'still' as const],
      ['f2', 'still' as const],
      ['f3', 'none' as const],
    ])
    expect(pictureOrder(frames, modes, view, { width: 600, height: 600 })).toEqual([
      'f1',
      'f2',
      'f0',
    ])
  })
})

describe('what each frame sends its screen frame', () => {
  it('keeps a frame’s request while nothing it is made from changes', () => {
    const keeper = frameRequests()
    const first = keeper.of(starter, starter.canvas.frames)
    const again = keeper.of(starter, starter.canvas.frames)
    expect(again.get('frm_inbox000')).toBe(first.get('frm_inbox000'))
    expect(first.get('frm_inbox000')).toMatchObject({ mode: 'light', dir: 'ltr' })

    const dark = apply([{ type: 'frame.set', id: 'frm_inbox000', field: 'mode', value: 'dark' }])
    const changed = keeper.of(dark, dark.canvas.frames)
    expect(changed.get('frm_inbox000')).not.toBe(first.get('frm_inbox000'))
    expect(changed.get('frm_inbox000')).toMatchObject({ mode: 'dark' })
    expect(changed.get('frm_ticket00')).toBe(first.get('frm_ticket00'))
  })
})

describe('the canvas’s selection and words', () => {
  it('names what each id is, and drops what the canvas no longer holds', () => {
    expect(kindOf('frm_inbox000')).toBe('frame')
    expect(kindOf('grp_row00000')).toBe('group')
    expect(kindOf('nte_abcdefgh')).toBe('note')
    expect(kindOf('arw_abcdefgh')).toBe('arrow')
    expect(kindOf('scr_inbox000')).toBe(null)
    const kept = ['frm_inbox000']
    expect(liveCanvasSelection(starter, kept)).toBe(kept)
    expect(liveCanvasSelection(starter, ['frm_gone0000', 'frm_inbox000'])).toEqual(['frm_inbox000'])
    expect(
      selectedFrames(starter, ['grp_row00001', 'frm_signin00']).map((each) => each.id),
    ).toEqual(['frm_overvw00', 'frm_billing0', 'frm_signin00'])
  })

  it('names a frame by its screen and how it differs from it', () => {
    const shown = apply([
      { type: 'frame.set', id: 'frm_inbox000', field: 'state', value: 'st_f6xk1iqs' },
      { type: 'frame.set', id: 'frm_inbox000', field: 'mode', value: 'dark' },
    ])
    expect(frameName(shown, frame(shown, 'frm_inbox000'))).toBe('Inbox · Empty · Dark')
    expect(frameWords(shown, frame(shown, 'frm_signin00'))).toBe('Sign in, on a phone')
    expect(frameWords(shown, frame(shown, 'frm_inbox000'))).toBe('Inbox, Empty, Dark, on a desktop')
  })
})

describe('the move between the canvas and a screen', () => {
  it('opens a frame’s screen as the frame shows it, with the frame kept selected', () => {
    expect(deviceOf(390)).toBe('phone')
    expect(deviceOf(700)).toBe(700)
    const opened = openedView({ ...frame(starter, 'frm_signin00'), mode: 'dark' })
    expect(opened).toMatchObject({
      area: 'screens',
      screen: 'scr_signin00',
      device: 'phone',
      mode: 'dark',
      canvasSelection: ['frm_signin00'],
      selection: [],
    })
  })

  it('returns to the frame opened, or to a frame of the screen shown since', () => {
    const view = {
      ...START,
      area: 'screens' as const,
      screen: 'scr_signin00',
      canvasSelection: ['frm_signin00'],
    }
    expect(canvasView(starter, view)).toEqual({ area: 'canvas' })
    expect(canvasView(starter, { ...view, screen: 'scr_ticket00' })).toEqual({
      area: 'canvas',
      canvasSelection: ['frm_ticket00'],
    })
  })
})
