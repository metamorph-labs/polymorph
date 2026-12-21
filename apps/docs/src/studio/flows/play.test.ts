import { applyAll, type Project } from '@polymorph/project'
import { MOTION_VALUES } from '@polymorph/react/motion'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { loadStarter } from '../starter/starter'
import { START, type StudioView } from '../state/view-store'
import { canvasSelection, selectOnCanvas, selectedArrows } from './canvas-selection'
import { pointElement } from './flows'
import { motionOf, screenMotion, temperamentOf } from './motion'
import { firstStep, leadsOf, nextStep, playStartOf, viewLook } from './play'

const starter: Project = await loadStarter()

const SIGN_IN = 'scr_signin00'
const SIGN_IN_FRAME = 'frm_signin00'
const SIGN_IN_BUTTON = 'n_umck6cv2'
const CODE_BUTTON = 'n_yb02l9fy'
const PASSWORD_BUTTON = 'n_q66iipip'
const OVERVIEW = 'scr_overvw00'

const LOOK = { width: 1280, mode: 'light', dir: 'ltr' } as const

/** The project after a step, which the core must accept. */
function applied(project: Project, ops: Parameters<typeof applyAll>[1]): Project {
  const result = applyAll(project, ops, { registry: REGISTRY })
  if (!result.ok) throw new Error(result.faults.map((fault) => fault.message).join('; '))
  return result.project
}

/** The starter with Sign in's two buttons leading on: to Overview, and to its own second state. */
const wired = (() => {
  const toOverview = pointElement(
    starter,
    { screen: SIGN_IN, element: SIGN_IN_BUTTON },
    { screen: OVERVIEW },
  )
  const once = applied(starter, toOverview?.ops ?? [])
  const toCode = pointElement(
    once,
    { screen: SIGN_IN, element: CODE_BUTTON },
    { screen: SIGN_IN, state: 'st_signin02' },
  )
  return applied(once, toCode?.ops ?? [])
})()

const view = (change: Partial<StudioView> = {}): StudioView => ({ ...START, ...change })

describe('where a play starts', () => {
  it('starts from the frame selected on the canvas, with its width and state', () => {
    const start = playStartOf(starter, view(selectOnCanvas([SIGN_IN_FRAME])))
    expect(start).toEqual({ screen: SIGN_IN, frame: SIGN_IN_FRAME })
    const step = firstStep(starter, start!, LOOK)
    expect(step).toMatchObject({ screen: SIGN_IN, frame: SIGN_IN_FRAME, width: 390 })
  })

  it('starts from the screen on show in its state, else from the first screen', () => {
    expect(playStartOf(starter, view({ screen: SIGN_IN, state: 'st_signin02' }))).toEqual({
      screen: SIGN_IN,
      state: 'st_signin02',
    })
    expect(playStartOf(starter, view({ screen: null }))).toEqual({
      screen: starter.manifest.screens[0],
    })
  })

  it('draws a screen as a frame of it that shows the state, or as the preview would', () => {
    const step = firstStep(starter, { screen: SIGN_IN, state: 'st_signin02' }, LOOK)
    expect(step).toMatchObject({ screen: SIGN_IN, state: 'st_signin02', width: 390 })
    const unframed: Project = {
      ...starter,
      canvas: {
        ...starter.canvas,
        frames: starter.canvas.frames.filter((frame) => frame.screen !== SIGN_IN),
      },
    }
    expect(firstStep(unframed, { screen: SIGN_IN }, LOOK)).toEqual({ screen: SIGN_IN, ...LOOK })
    expect(firstStep(starter, { screen: 'scr_missing0' }, LOOK)).toBeNull()
  })

  it('reads the preview’s device, mode and direction as the look of a screen with no frame', () => {
    expect(viewLook(view({ device: 'phone', mode: 'dark', dir: 'rtl' }))).toEqual({
      width: 390,
      mode: 'dark',
      dir: 'rtl',
    })
  })
})

describe('what a screen leads to in a play', () => {
  it('lists the elements the state on show shows that have an arrow', () => {
    const first = firstStep(wired, { screen: SIGN_IN }, LOOK)!
    expect(leadsOf(wired, first).map((lead) => lead.element)).toEqual([
      SIGN_IN_BUTTON,
      CODE_BUTTON,
    ])
    const code = nextStep(wired, first, { screen: SIGN_IN, state: 'st_signin02' })
    expect(code).toMatchObject({ screen: SIGN_IN, state: 'st_signin02', width: 390 })
    // The code button is not shown in the second state.
    expect(leadsOf(wired, code).map((lead) => lead.element)).toEqual([SIGN_IN_BUTTON])
    expect(leadsOf(wired, code).some((lead) => lead.element === PASSWORD_BUTTON)).toBe(false)
  })

  it('opens the next screen as its frame on the canvas', () => {
    const first = firstStep(wired, { screen: SIGN_IN }, LOOK)!
    const next = nextStep(wired, first, { screen: OVERVIEW })
    const frame = wired.canvas.frames.find((each) => each.id === next.frame)
    expect(frame?.screen).toBe(OVERVIEW)
    expect(next.width).toBe(frame?.width)
  })
})

describe('the canvas’s selection', () => {
  it('reads ids under the view’s field and leaves out anything else', () => {
    expect(canvasSelection(view())).toEqual([])
    const held = view(selectOnCanvas(['frm_a', 'arw_b', 'arw_c']))
    expect(canvasSelection(held)).toEqual(['frm_a', 'arw_b', 'arw_c'])
    expect(selectedArrows(held)).toEqual(['arw_b', 'arw_c'])
  })
})

describe('the motion of a screen change', () => {
  it('runs for the system’s overlay time and travels its large distance', () => {
    const standard = motionOf('standard', false)
    const scale = MOTION_VALUES.temperaments.standard
    expect(standard.enter.duration).toBe(
      Math.round(MOTION_VALUES.durationsMs.overlay * scale.durationScale),
    )
    expect(standard.exit.duration).toBeLessThan(standard.enter.duration)
    expect(standard.distance).toBe(MOTION_VALUES.distancesPx.lg * scale.distanceScale)
    expect(standard.enter.easing).toMatch(/^cubic-bezier\(/)
  })

  it('only fades when less motion is asked for, and is instant for a system with none', () => {
    expect(motionOf('standard', true).distance).toBe(0)
    expect(motionOf('standard', true).enter.duration).toBeGreaterThan(0)
    const none = motionOf('none', false)
    expect(none.enter.duration).toBe(0)
    expect(none.distance).toBe(0)
  })

  it('reads the temperament of the screen’s system', () => {
    const pairing = starter.manifest.main
    const temperament = temperamentOf(starter, pairing)
    expect(Object.keys(MOTION_VALUES.temperaments)).toContain(temperament)
    expect(screenMotion(starter, pairing, false)).toEqual(motionOf(temperament, false))
    expect(temperamentOf(starter, { system: 'missing', palette: 'missing' })).toBe('standard')
  })
})
