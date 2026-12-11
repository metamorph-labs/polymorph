import { describe, expect, it } from 'vitest'

import { SVG_ATTRIBUTES } from '@polymorph/engine'

import { writeValue } from './dom'
import { normalizeProps } from './normalize-props'

/**
 * The Angular foundation's normaliser (`normalize-props.ts`), which gives a machine's props the
 * description's spelling for `Spread`. An SVG attribute takes the name the engine's one table
 * gives it, as Svelte's normaliser does, and every other name its lower case.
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
      className: 'mark',
      onKeyDown: () => undefined,
    }) as Record<string, unknown>
    expect(Object.keys(named).sort()).toEqual(['class', 'for', 'onKeydown', 'tabindex'])
  })

  it('writes the names onto an SVG element as SVG reads them', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    svg.append(path)
    document.body.append(svg)
    try {
      const own = normalizeProps.element({ viewBox: '0 0 40 20' }) as Record<string, unknown>
      const drawn = normalizeProps.element({ strokeWidth: 3 }) as Record<string, unknown>
      for (const [key, value] of Object.entries(own)) writeValue(svg, key, value)
      for (const [key, value] of Object.entries(drawn)) writeValue(path, key, value)
      expect(svg.viewBox.baseVal.width).toBe(40)
      expect(getComputedStyle(path).strokeWidth).toBe('3px')
    } finally {
      svg.remove()
    }
  })
})
