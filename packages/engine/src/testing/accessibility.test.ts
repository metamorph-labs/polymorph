import { afterEach, describe, expect, it } from 'vitest'

import { accessibilityFaults, ACCESSIBILITY_SKIPPED } from '../testing'

/** `accessibilityFaults`: axe, loaded when the check runs, its faults one line each. */

afterEach(() => {
  document.body.replaceChildren()
})

function fragment(html: string): HTMLElement {
  const root = document.createElement('div')
  root.innerHTML = html
  document.body.append(root)
  return root
}

const FRAGMENT = { skip: ['region', 'page-has-heading-one'] }

describe('accessibilityFaults', () => {
  it('returns no fault for a fragment that names what it holds', async () => {
    const root = fragment('<button>Save</button><label>Email <input type="email"></label>')

    expect(await accessibilityFaults(root, FRAGMENT)).toEqual([])
  })

  it('returns each fault as one line: the rule, what it asks, how many and the first', async () => {
    const root = fragment(
      '<button></button><button></button><img src="data:," width="4" height="4">',
    )

    expect(await accessibilityFaults(root, FRAGMENT)).toEqual([
      'button-name: Buttons must have discernible text (2 elements): <button></button>',
      'image-alt: Images must have alternative text (1 element): <img src="data:," width="4" height="4">',
    ])
  })

  it('leaves out the rules it skips by default and the ones a test names', async () => {
    const root = fragment(
      '<p style="color: #777; background: #888">Faint, which the theme laws measure</p>' +
        '<button></button>',
    )

    expect(ACCESSIBILITY_SKIPPED).toContain('color-contrast')
    expect(await accessibilityFaults(root, FRAGMENT)).toEqual([
      'button-name: Buttons must have discernible text (1 element): <button></button>',
    ])
    expect(await accessibilityFaults(root, { skip: [...FRAGMENT.skip, 'button-name'] })).toEqual([])
  })
})
