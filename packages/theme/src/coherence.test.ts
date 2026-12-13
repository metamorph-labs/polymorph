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

/**
 * The outline constraints, each on tokens changed to break it: the outline's width follows the
 * depth, and an outlined system's shadows are hard.
 */
describe('the coherence audit on outlines', () => {
  const outlined = { ...exampleQuietTheme.axes, depth: 'outlined' as const }

  it('finds nothing in what the derivation writes', () => {
    expect(auditCoherence(outlined, deriveNonColorTokens(outlined))).toEqual([])
  })

  it('fails on a hairline under outlined and a heavy outline under another depth', () => {
    const hairline = { ...deriveNonColorTokens(outlined), border: { width: '1px' } }
    expect(auditCoherence(outlined, hairline).map((violation) => violation.rule)).toEqual([
      'outline-follows-depth',
    ])
    const axes = exampleQuietTheme.axes
    const heavy = { ...deriveNonColorTokens(axes), border: { width: '2px' } }
    expect(auditCoherence(axes, heavy).map((violation) => violation.rule)).toEqual([
      'outline-follows-depth',
    ])
  })

  it('fails on a blurred shadow under outlined', () => {
    const derived = deriveNonColorTokens(outlined)
    const soft = {
      ...derived,
      shadow: { ...derived.shadow, raised: '4px 4px 8px rgb(0 0 0 / 0.9)' },
      shadowLayers: {
        ...derived.shadowLayers,
        raised: derived.shadowLayers.raised.map((layer) => ({ ...layer, blur: 8 })),
      },
    }
    expect(auditCoherence(outlined, soft).map(coherenceMessage)).toEqual([
      'outlined-casts-hard: depth: outlined derived shadow.raised = "4px 4px 8px rgb(0 0 0 / 0.9)". ' +
        'An outlined surface casts a hard copy of itself, offset with no blur.',
    ])
  })
})
