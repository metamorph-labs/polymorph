import { describe, expect, it } from 'vitest'

import { NOT_SIMULATED, namesSimulated, simulatedMedia } from './media'

/**
 * The media conditions a view answers in place of the browser: reduced motion, and forced colours
 * with the more contrast that comes with them. Every other feature stays the browser's.
 */

const ALWAYS = '(grid: 0)'
const NEVER = '(grid: 1)'
const MOTION = { ...NOT_SIMULATED, reducedMotion: true }
const FORCED = { ...NOT_SIMULATED, forcedColors: true }

describe('a media condition a view answers', () => {
  it('names the features a view answers, and no other', () => {
    expect(namesSimulated('(prefers-reduced-motion: reduce)')).toBe(true)
    expect(namesSimulated('(forced-colors: active)')).toBe(true)
    expect(namesSimulated('(prefers-contrast: more), (hover: hover)')).toBe(true)
    expect(namesSimulated('(hover: hover)')).toBe(false)
    expect(namesSimulated('(prefers-color-scheme: dark)')).toBe(false)
  })

  it('makes reduced motion always match and motion never, while the view is on', () => {
    expect(simulatedMedia('(prefers-reduced-motion: reduce)', MOTION)).toBe(ALWAYS)
    expect(simulatedMedia('(prefers-reduced-motion)', MOTION)).toBe(ALWAYS)
    expect(simulatedMedia('(prefers-reduced-motion: no-preference)', MOTION)).toBe(NEVER)
    expect(simulatedMedia('not all and (prefers-reduced-motion: reduce)', MOTION)).toBe(
      `not all and ${ALWAYS}`,
    )
    // Forced colours are the browser's while only reduced motion is on.
    expect(simulatedMedia('(forced-colors: active)', MOTION)).toBe('(forced-colors: active)')
  })

  it('makes forced colours and more contrast match while forced colours are on', () => {
    expect(simulatedMedia('(forced-colors: active)', FORCED)).toBe(ALWAYS)
    expect(simulatedMedia('(forced-colors: none)', FORCED)).toBe(NEVER)
    expect(simulatedMedia('(prefers-contrast: more), (forced-colors: active)', FORCED)).toBe(
      `${ALWAYS}, ${ALWAYS}`,
    )
    expect(simulatedMedia('(prefers-contrast: less)', FORCED)).toBe(NEVER)
    expect(simulatedMedia('(hover: hover) and (forced-colors: active)', FORCED)).toBe(
      `(hover: hover) and ${ALWAYS}`,
    )
  })

  it('leaves every condition as it is while no view is on', () => {
    for (const condition of [
      '(prefers-reduced-motion: reduce)',
      '(forced-colors: active)',
      '(prefers-contrast: more)',
    ]) {
      expect(simulatedMedia(condition, NOT_SIMULATED)).toBe(condition)
    }
  })
})
