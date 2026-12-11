import { describe, expect, it } from 'vitest'

import { auditCoherence, coherenceMessage } from './coherence'
import { deriveNonColorTokens } from './derive'
import { exampleQuietTheme } from './examples'

/**
 * The motion constraints of the coherence audit, each on tokens changed to break it. The law over
 * every combination of axes (`laws.test.ts`) shows that the derivation breaks none of them, which
 * says nothing of whether the audit would report one.
 */
describe('the coherence audit on motion', () => {
  const axes = exampleQuietTheme.axes
  const derived = deriveNonColorTokens(axes)

  it('finds nothing in what the derivation writes', () => {
    expect(auditCoherence(axes, derived)).toEqual([])
  })

  it('fails on a duration under motion "none", and names the roles that move', () => {
    const none = derived.motion.none
    const role = Object.keys(none.duration)[0] as keyof typeof none.duration
    const moving = {
      ...derived,
      motion: {
        ...derived.motion,
        none: { ...none, duration: { ...none.duration, [role]: '120ms' } },
      },
    }

    const found = auditCoherence(axes, moving)
    expect(found.map((violation) => violation.rule)).toEqual(['none-means-none'])
    expect(coherenceMessage(found[0]!)).toBe(
      `none-means-none: motion "none" derived non-zero durations: ${role}.`,
    )
  })

  it('fails on a stagger under motion "none", because a delay is motion', () => {
    const none = derived.motion.none
    const staggered = {
      ...derived,
      motion: { ...derived.motion, none: { ...none, stagger: { ...none.stagger, step: '20ms' } } },
    }

    expect(auditCoherence(axes, staggered).map(coherenceMessage)).toEqual([
      `none-means-none: motion "none" derived a stagger of 20ms/${none.stagger.max}.`,
    ])
  })

  it('fails on an overshoot easing of its own outside "expressive"', () => {
    const calm = Object.keys(derived.motion).find(
      (name) => name !== 'expressive' && name !== 'none',
    ) as keyof typeof derived.motion
    const sprung = {
      ...derived,
      motion: {
        ...derived.motion,
        [calm]: {
          ...derived.motion[calm],
          easing: { ...derived.motion[calm].easing, overshoot: 'cubic-bezier(0.3, 1.6, 0.6, 1)' },
        },
      },
    }

    expect(auditCoherence(axes, sprung).map((violation) => violation.rule)).toEqual([
      'overshoot-only-where-expressive',
    ])
  })
})
