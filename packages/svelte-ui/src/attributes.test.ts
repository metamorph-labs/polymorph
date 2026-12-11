import { describe, expect, it } from 'vitest'

import { SVG_ATTRIBUTES } from '@polymorph/engine'
import { attributes, normalizeProps } from '@polymorph/svelte'

/**
 * The Svelte foundation's normaliser (`packages/svelte/src/conventions/attributes.ts`), which
 * gives a machine's props the description's spelling. An SVG attribute takes the name the
 * engine's one table gives it, as Angular's normaliser does, and every other name its lower case.
 */
describe('normalizeProps', () => {
  it('gives every SVG attribute the engine lists its DOM name', () => {
    const named = normalizeProps.element(
      Object.fromEntries(Object.keys(SVG_ATTRIBUTES).map((name) => [name, '1'])),
    ) as Record<string, unknown>
    expect(Object.keys(named).sort()).toEqual(Object.values(SVG_ATTRIBUTES).sort())
  })

  it('lower-cases any other name, and spells a handler as the description does', () => {
    const named = normalizeProps.element({
      tabIndex: 0,
      htmlFor: 'field',
      onKeyDown: () => undefined,
    }) as Record<string, unknown>
    expect(Object.keys(named).sort()).toEqual(['for', 'onKeydown', 'tabindex'])
  })

  it('writes the names as Svelte takes them, so an SVG element draws them', () => {
    const named = attributes(
      normalizeProps.element({ viewBox: '0 0 40 20', strokeWidth: 3 }) as object,
    )
    expect(named).toEqual({ viewBox: '0 0 40 20', 'stroke-width': 3 })
  })
})
