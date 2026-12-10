import { DATA_ATTRS, MOTION_TEMPERAMENTS } from '@polymorph/theme'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { installTestTheme } from '../testing'
import { motionDuration, readMotionEnvironment, type MotionDurationName } from './environment'

/**
 * `motionDuration`: one duration class's current value, for an animation a
 * `<Bespoke>` zone starts itself. It reads the token the stylesheets read, so
 * it follows the temperament as a transition written with the token does.
 */

beforeAll(installTestTheme)

afterEach(() => {
  document.documentElement.removeAttribute(DATA_ATTRS.motion)
  document.body.replaceChildren()
})

const NAMES: MotionDurationName[] = [
  'control',
  'controlExit',
  'surface',
  'surfaceExit',
  'overlay',
  'overlayExit',
]

describe('motionDuration', () => {
  it('reads each class at the standard temperament', () => {
    document.documentElement.setAttribute(DATA_ATTRS.motion, 'standard')
    expect(NAMES.map((name) => motionDuration(name))).toEqual([140, 91, 220, 143, 260, 169])
  })

  it('agrees with the environment at every temperament, and is 0 at none', () => {
    for (const temperament of MOTION_TEMPERAMENTS) {
      document.documentElement.setAttribute(DATA_ATTRS.motion, temperament)
      const { durations } = readMotionEnvironment()
      for (const name of NAMES) {
        expect(motionDuration(name), `${name} @ ${temperament}`).toBe(durations[name])
      }
    }
    document.documentElement.setAttribute(DATA_ATTRS.motion, 'none')
    expect(NAMES.map((name) => motionDuration(name))).toEqual([0, 0, 0, 0, 0, 0])
  })

  it('reads the temperament that applies to an element', () => {
    document.documentElement.setAttribute(DATA_ATTRS.motion, 'standard')
    const scope = document.createElement('div')
    scope.setAttribute(DATA_ATTRS.motion, 'expressive')
    const inside = document.createElement('span')
    scope.append(inside)
    document.body.append(scope)
    expect(motionDuration('surface', inside)).toBe(readMotionEnvironment(inside).durations.surface)
    expect(motionDuration('surface', inside)).toBeGreaterThan(motionDuration('surface'))
  })

  it('is 0 on an element no theme reaches', () => {
    expect(motionDuration('overlay', document.createElement('div'))).toBe(0)
  })
})
