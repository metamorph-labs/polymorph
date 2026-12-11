import { describe, expect, it } from 'vitest'

import { clickNavigatesHere, type LinkClick } from './app-navigation'

/**
 * The one test of whether a click on a link navigates this tab (`app-navigation.ts`), which
 * React's `routeClick` and every generated member that routes its clicks ask before they call a
 * router. The link law (`@polymorph/conformance/link`) presses a Link in every renderer.
 */

function anchor(target?: string): HTMLAnchorElement {
  const link = document.createElement('a')
  link.href = '/billing'
  if (target !== undefined) link.target = target
  return link
}

function click(overrides: Partial<LinkClick> = {}): LinkClick {
  return {
    defaultPrevented: false,
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    currentTarget: anchor(),
    ...overrides,
  }
}

describe('clickNavigatesHere', () => {
  it('holds for a plain primary click on a link that opens here', () => {
    expect(clickNavigatesHere(click())).toBe(true)
    expect(clickNavigatesHere(click({ currentTarget: anchor('_self') }))).toBe(true)
    expect(clickNavigatesHere(click({ currentTarget: anchor('') }))).toBe(true)
  })

  it('leaves a click with a modifier key, another button or a taken default to the browser', () => {
    for (const key of ['metaKey', 'ctrlKey', 'shiftKey', 'altKey'] as const) {
      expect(clickNavigatesHere(click({ [key]: true }))).toBe(false)
    }
    expect(clickNavigatesHere(click({ button: 1 }))).toBe(false)
    expect(clickNavigatesHere(click({ defaultPrevented: true }))).toBe(false)
  })

  it('leaves a link that opens in another tab or frame to the browser', () => {
    expect(clickNavigatesHere(click({ currentTarget: anchor('_blank') }))).toBe(false)
    expect(clickNavigatesHere(click({ currentTarget: anchor('preview') }))).toBe(false)
  })

  it('reads an element with no target, and none, as opening here', () => {
    expect(clickNavigatesHere(click({ currentTarget: document.createElement('div') }))).toBe(true)
    expect(clickNavigatesHere(click({ currentTarget: null }))).toBe(true)
  })

  it('reads a DOM event as it is dispatched', () => {
    const plain = anchor()
    const blank = anchor('_blank')
    const heard: boolean[] = []
    for (const link of [plain, blank]) {
      link.addEventListener('click', (event) => {
        heard.push(clickNavigatesHere(event))
        event.preventDefault()
      })
      document.body.append(link)
      link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
      link.remove()
    }
    expect(heard).toEqual([true, false])
  })
})
