import { autoHeightLaw } from '@polymorph/conformance/auto-height'

import { mountElement } from '../mount'
import './AutoHeight'

/** A row of the content the law names: a block of `height` pixels. */
function row(height: number): HTMLElement {
  const made = document.createElement('div')
  made.setAttribute('data-row', '')
  made.style.height = `${height}px`
  return made
}

/**
 * AutoHeight's motion as `@polymorph/conformance/auto-height` states it for every shell. The test
 * sets `when` as a page's script does, through the element's property, or through its attribute in
 * Chromium, which gives every element a `when()` method. It then changes the content through the
 * element, so the element reads the height change its slotted children make a microtask later.
 */
autoHeightLaw({
  shell: 'Elements',
  async mount(props) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = 'Press'
    const rows = props.rows.map(row)
    const { element, set } = await mountElement(
      'poly-auto-height',
      { when: props.when },
      { children: [button, ...rows] },
    )
    return {
      set(next) {
        if (next.when !== undefined) set({ when: next.when })
        if (next.rows === undefined) return
        next.rows.forEach((height, index) => {
          const kept = rows[index]
          if (kept === undefined) {
            rows.push(row(height))
            ;(element as unknown as HTMLElement).append(rows[index] as HTMLElement)
          } else kept.style.height = `${height}px`
        })
        for (const gone of rows.splice(next.rows.length)) {
          ;(element as unknown as HTMLElement).removeChild(gone)
        }
      },
    }
  },
})
