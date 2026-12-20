import { afterEach, describe, expect, it } from 'vitest'

import {
  copyForcedRules,
  FORCE_ATTRIBUTES,
  forcedSelector,
  holdForced,
  markForced,
} from './frame-states'

/**
 * Hover, focus and pressed drawn with no pointer and no key: each rule that names the
 * pseudo-class gains a copy that names an attribute instead, at the rule's own depth and under
 * its conditions, and the controls of a gallery carry the attribute. The rules set a custom
 * property, which the test reads back, so it reads the cascade and no colour.
 */

let style: HTMLStyleElement | null = null
let host: HTMLElement | null = null

afterEach(() => {
  style?.remove()
  host?.remove()
  style = null
  host = null
})

function sheet(text: string): void {
  style = document.createElement('style')
  style.textContent = text
  document.head.append(style)
}

function draw(markup: string): HTMLElement {
  host = document.createElement('div')
  host.innerHTML = markup
  document.body.append(host)
  return host
}

const said = (element: Element) => getComputedStyle(element).getPropertyValue('--said').trim()

describe('forcedSelector', () => {
  it('writes each pseudo-class as its attribute, and leaves others alone', () => {
    expect(forcedSelector('.b:hover')).toBe(
      '.b:is([data-pm-force-hover], :has([data-pm-force-hover]))',
    )
    expect(forcedSelector('.b:focus-visible')).toBe('.b[data-pm-force-focus]')
    expect(forcedSelector('.b:focus')).toBe('.b[data-pm-force-focus]')
    expect(forcedSelector('.g:focus-within .b')).toBe(
      '.g:is([data-pm-force-focus], :has([data-pm-force-focus])) .b',
    )
    expect(forcedSelector('.b:not(:active)')).toBe(
      '.b:not(:is([data-pm-force-active], :has([data-pm-force-active])))',
    )
    expect(forcedSelector('.b:hover-ish')).toBe(null)
    expect(forcedSelector('.b[data-disabled]')).toBe(null)
  })
})

describe('copyForcedRules', () => {
  it('draws hover, focus and pressed at every depth a rule sits at', () => {
    sheet(`
      .b { --said: rest; }
      .b:hover { --said: hover; }
      @media (min-width: 0) { .b:focus-visible { --said: focus; } }
      @layer sheet { .p:active { --said: pressed; } }
      .n { --said: rest; &:hover { --said: nested hover; } }
      .g:focus-within .inner { --said: inside focus; }
    `)
    const root = draw(
      '<button class="b">B</button><button class="p">P</button><button class="n">N</button>' +
        '<div class="g"><span class="inner">I</span><button>F</button></div>',
    )
    copyForcedRules(document)
    const [b, p, n] = [...root.querySelectorAll('button')]
    const inner = root.querySelector('.inner')!

    expect(said(b!)).toBe('rest')
    markForced(root, 'hover')
    expect(said(b!)).toBe('hover')
    expect(said(n!)).toBe('nested hover')

    markForced(root, 'focus')
    expect(said(b!)).toBe('focus')
    expect(said(inner)).toBe('inside focus')

    markForced(root, 'pressed')
    expect(said(p!)).toBe('pressed')
    expect(b!.hasAttribute(FORCE_ATTRIBUTES.hover)).toBe(true)

    markForced(root, null)
    expect(said(b!)).toBe('rest')
    expect(root.querySelector(`[${FORCE_ATTRIBUTES.hover}]`)).toBe(null)
  })

  it('copies a rule once however often it runs', () => {
    sheet('.b:hover { --said: hover; }')
    copyForcedRules(document)
    copyForcedRules(document)
    expect(style!.sheet!.cssRules.length).toBe(2)
  })

  it('marks only what a person can reach', () => {
    const root = draw(
      '<button>On</button><button disabled>Off</button><span>Text</span><a href="#a">Link</a>',
    )
    markForced(root, 'hover')
    const marked = [...root.querySelectorAll(`[${FORCE_ATTRIBUTES.hover}]`)].map(
      (element) => element.textContent,
    )
    expect(marked).toEqual(['On', 'Link'])
  })
})

describe('holdForced', () => {
  it('marks controls drawn after it starts, and unmarks all when it stops', async () => {
    sheet('.b:hover { --said: hover; }')
    const root = draw('<button class="b">B</button>')
    const stop = holdForced(document, root, 'hover')
    const later = document.createElement('button')
    later.className = 'b'
    root.append(later)
    await expect.poll(() => said(later)).toBe('hover')
    stop()
    expect(said(later)).toBe('')
  })
})
