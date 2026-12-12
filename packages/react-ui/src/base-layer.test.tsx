import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { expectWarnings } from '@polymorph/conformance/warnings'
import { installTestTheme } from '@polymorph/engine/testing'
import { GALLERIES } from './galleries'

/**
 * The base layer beside an application's own stylesheets.
 *
 * `@polymorph/recipes/base.css` and every theme sheet put their rules in the
 * cascade layer `polymorph-base`. An application that moves to the vocabulary
 * one screen at a time loads them beside its own stylesheets, and these laws
 * hold what the layer gives it: the screens not yet moved keep the
 * application's own rules, and a member keeps its recipe's. Only a browser's
 * cascade decides that, so they run here and not on the stylesheets' text.
 *
 * An application's sheet goes first in `<head>`, before every Polymorph sheet,
 * where an unlayered base layer would have outweighed it by coming later.
 */

/** The elements whose margins the base layer removes. */
const FLOW = 'h1, h2, h3, h4, h5, h6, p, figure, blockquote, dl, dd, pre, ul, ol'

const sheets: HTMLStyleElement[] = []

/** An application's stylesheet, first in `<head>` or last. */
function appSheet(css: string, where: 'first' | 'last' = 'first'): void {
  const style = document.createElement('style')
  style.textContent = css
  if (where === 'first') document.head.prepend(style)
  else document.head.append(style)
  sheets.push(style)
}

function bare<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string) {
  const element = document.createElement(tag)
  if (className !== undefined) element.className = className
  element.textContent = 'Words'
  document.body.append(element)
  return element
}

beforeAll(() => {
  installTestTheme()
})

afterEach(() => {
  for (const style of sheets.splice(0)) style.remove()
  cleanup()
  document.body.replaceChildren()
})

describe('the base layer under an application’s own rules', () => {
  // The test runner's own page sets the body's margin, so the body is read for its type.
  it('sets the page’s box model, margins and type where the application sets none', () => {
    expect(getComputedStyle(document.body).fontFamily).not.toMatch(/^"?Times/)
    expect(getComputedStyle(bare('p')).marginBlockEnd).toBe('0px')
    expect(getComputedStyle(bare('h2')).marginBlockStart).toBe('0px')
    expect(getComputedStyle(bare('div')).boxSizing).toBe('border-box')
  })

  it('yields to the application’s rules for the page and its bare elements, wherever they load', () => {
    appSheet(
      'body { line-height: 31px; font-family: serif } ' +
        'p { margin: 9px } h2 { margin: 9px } div { box-sizing: content-box }',
    )
    const body = getComputedStyle(document.body)
    expect(body.lineHeight).toBe('31px')
    expect(body.fontFamily).toBe('serif')
    expect(getComputedStyle(bare('p')).marginBlockEnd).toBe('9px')
    expect(getComputedStyle(bare('h2')).marginBlockStart).toBe('9px')
    expect(getComputedStyle(bare('div')).boxSizing).toBe('content-box')
  })

  it('stays under the application’s own layers when the application names it first', () => {
    // Tailwind's order statement, and one of its utilities on a paragraph.
    const layers =
      '@layer theme, base, components, utilities; ' +
      '@layer utilities { .mt-1 { margin-top: 11px } }'
    appSheet(layers)
    // Named after the application's layers, the base layer outweighs them.
    expect(getComputedStyle(bare('p', 'mt-1')).marginTop).toBe('0px')
    appSheet(`@layer polymorph-base; ${layers}`)
    expect(getComputedStyle(bare('p', 'mt-1')).marginTop).toBe('11px')
  })

  it('leaves the application’s own colour scheme on the page', () => {
    // The theme sheet names the mode for the browser on `<html>`; the page's own rule outweighs it.
    expect(getComputedStyle(document.documentElement).colorScheme).toBe('light')
    appSheet(':root { color-scheme: dark }')
    expect(getComputedStyle(document.documentElement).colorScheme).toBe('dark')
  })
})

describe('a member under an application’s rules for bare elements', () => {
  it('keeps the margins its recipe sets on every heading, paragraph and list it renders', () => {
    // Last, so an application rule that ties with a recipe's would win on order.
    appSheet(`${FLOW} { margin: 13px }`, 'last')
    const reached = new Set<string>()
    for (const states of GALLERIES) {
      for (const entry of states.entries) {
        expectWarnings(entry.warns)
        render(<>{entry.render()}</>)
        // A member's element carries its recipe's class. A fixture's own paragraph carries none.
        for (const element of document.body.querySelectorAll(FLOW)) {
          if (element.classList.length === 0) continue
          const style = getComputedStyle(element)
          if (style.display === 'contents') continue
          const sides = [style.marginTop, style.marginRight, style.marginBottom, style.marginLeft]
          if (sides.includes('13px')) {
            reached.add(`${states.component}: <${element.localName}> ${sides.join(' ')}`)
          }
        }
        cleanup()
      }
    }
    expect([...reached]).toEqual([])
  }, 120_000)
})
