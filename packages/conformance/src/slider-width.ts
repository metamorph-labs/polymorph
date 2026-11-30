import { afterEach, describe, expect, it } from 'vitest'

import type { MountAdapter, Mounted } from './run'

/**
 * The law for the width a Slider asks for (`design/components/slider.md`, Recipes): its track
 * asks for `--pm-space-10` × 2, so a FormField holding it in a row that sizes its items to their
 * content, as a wrapping filter row does, is that wide and not its label's width, and in a box
 * narrower than that the slider shrinks to the box. A contract statement cannot state a width, so
 * the law mounts the fixture entry whose Slider sits in a FormField through the shell's own
 * adapter, and lays the box it rendered into out as such a row. `conformanceLaw` calls it for
 * every generated shell, and the React shell's law calls it beside its contract statements.
 */

const FIELD = 'in a FormField — the label names it and the field is as wide as the slider asks'

/** The row's width: wide enough that nothing in it wraps. */
const ROW = 800

/** A box narrower than the width the slider asks for at every density. */
const NARROW = 120

/**
 * The first element from `element` down that draws a box: a framework's host element or a
 * custom element can be `display: contents`, and its rendering is then the row's item.
 */
function drawn(element: Element | null): HTMLElement {
  let current = element
  while (current !== null && getComputedStyle(current).display === 'contents') {
    current = current.firstElementChild
  }
  expect(current, 'the entry draws a box').not.toBeNull()
  return current as HTMLElement
}

export function sliderWidthLaw(shell: string, adapter: MountAdapter): void {
  describe(`Slider asks for its own width, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
    })

    /** The entry, the field it rendered (the box's one child) and the width the track asks for. */
    async function field() {
      const shown = await adapter.mount('Slider', { state: FIELD })
      mounted = shown
      const probe = document.createElement('div')
      probe.style.inlineSize = 'calc(var(--pm-space-10) * 2)'
      shown.root.append(probe)
      const asked = probe.getBoundingClientRect().width
      probe.remove()
      expect(asked, 'the theme sets --pm-space-10').toBeGreaterThan(0)
      const item = drawn(shown.root.firstElementChild)
      expect(item.querySelector('[role="slider"]'), 'the field holds the slider').not.toBeNull()
      return { box: shown.root, item, asked }
    }

    it('keeps a field in a wrapping row as wide as the slider asks', async () => {
      const { box, item, asked } = await field()
      box.style.display = 'flex'
      box.style.flexWrap = 'wrap'
      box.style.inlineSize = `${ROW}px`
      expect(item.getBoundingClientRect().width).toBeGreaterThanOrEqual(asked - 0.5)
    })

    it('shrinks to a box narrower than that', async () => {
      const { box, item } = await field()
      box.style.display = 'block'
      box.style.inlineSize = `${NARROW}px`
      expect(item.getBoundingClientRect().width).toBeLessThanOrEqual(NARROW + 0.5)
      expect(box.scrollWidth).toBeLessThanOrEqual(NARROW)
    })
  })
}
