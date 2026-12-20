import { accessibilityFaults } from '@polymorph/engine/testing'
import { Button } from '@polymorph/react-ui'
import { DATA_ATTRS, setMode } from '@polymorph/theme'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { findSystem, installThemes, SYSTEMS } from '../../themes'
import { PairingSample } from './PairingSample'

/**
 * A sample of a pairing in a real browser: it wears the pairing it names in the mode it is given,
 * paints that pairing's page, takes no focus and no press, and is hidden from assistive
 * technology.
 */

let root: Root | null = null
let host: HTMLElement | null = null

/** Two of the site's systems, so the sample wears another pairing than the page around it. */
const [OUTER, INNER] = SYSTEMS as [(typeof SYSTEMS)[number], (typeof SYSTEMS)[number]]

beforeAll(() => {
  installThemes()
  setMode('light')
})

afterEach(() => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
})

/** Draws the sample in both modes, side by side. */
function draw(): { light: HTMLElement; dark: HTMLElement } {
  host = document.createElement('main')
  host.setAttribute(DATA_ATTRS.system, OUTER.name)
  host.setAttribute(DATA_ATTRS.palette, OUTER.defaultPalette)
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  const attributes = {
    [DATA_ATTRS.system]: INNER.name,
    [DATA_ATTRS.palette]: findSystem(INNER.name).defaultPalette,
  }
  flushSync(() => {
    drawn.render(
      <>
        <PairingSample attributes={attributes} mode="light">
          <Button label="Save" />
        </PairingSample>
        <PairingSample attributes={attributes} mode="dark">
          <Button label="Save" />
        </PairingSample>
      </>,
    )
  })
  const [light, dark] = [...host.children] as [HTMLElement, HTMLElement]
  return { light, dark }
}

const pageColour = (element: Element) =>
  getComputedStyle(element).getPropertyValue('--pm-bg-app').trim()

describe('a pairing sample', () => {
  it('wears the pairing it names, in its mode, and paints that pairing’s page', () => {
    const { light, dark } = draw()
    expect(dark.getAttribute(DATA_ATTRS.system)).toBe(INNER.name)
    expect(dark.getAttribute('data-mode')).toBe('dark')
    expect(getComputedStyle(dark).backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
    expect(pageColour(light)).not.toBe(pageColour(dark))
  })

  it('takes no focus, and is hidden from assistive technology', async () => {
    const { light: sample } = draw()
    const button = sample.querySelector('button')!
    button.focus()
    expect(document.activeElement).not.toBe(button)
    expect(sample.getAttribute('aria-hidden')).toBe('true')
    expect(sample.inert).toBe(true)
    expect(await accessibilityFaults(host!, { skip: ['region', 'page-has-heading-one'] })).toEqual(
      [],
    )
  })
})
