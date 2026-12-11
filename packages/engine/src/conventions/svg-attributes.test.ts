import { afterEach, describe, expect, it } from 'vitest'

import { SVG_ATTRIBUTES, svgAttributeName } from './svg-attributes'

/**
 * The one table of SVG attribute names (`svg-attributes.ts`), which the Svelte and Angular
 * normalisers read. Each name is drawn on a real SVG element, because SVG matches an attribute by
 * its exact case.
 */

afterEach(() => {
  document.body.replaceChildren()
})

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

describe('SVG_ATTRIBUTES', () => {
  it('lists only names whose DOM name is not their lower case', () => {
    for (const [name, dom] of Object.entries(SVG_ATTRIBUTES)) {
      expect(dom, name).not.toBe(name.toLowerCase())
      expect([name, kebab(name)], name).toContain(dom)
    }
  })

  it('gives names SVG reads: a camelCase name sizes the drawing, a hyphenated one styles it', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    svg.append(path)
    document.body.append(svg)
    svg.setAttribute(SVG_ATTRIBUTES['viewBox'] as string, '0 0 40 20')
    path.setAttribute(SVG_ATTRIBUTES['strokeWidth'] as string, '3')
    path.setAttribute(SVG_ATTRIBUTES['strokeLinecap'] as string, 'round')
    expect(svg.viewBox.baseVal.width).toBe(40)
    expect(getComputedStyle(path).strokeWidth).toBe('3px')
    expect(getComputedStyle(path).strokeLinecap).toBe('round')
  })
})

describe('svgAttributeName', () => {
  it('gives a listed name its DOM name, and nothing for any other', () => {
    expect(svgAttributeName('viewBox')).toBe('viewBox')
    expect(svgAttributeName('strokeWidth')).toBe('stroke-width')
    expect(svgAttributeName('tabIndex')).toBeUndefined()
    expect(svgAttributeName('toString')).toBeUndefined()
  })
})
