import { afterEach, describe, expect, it, vi } from 'vitest'

import { brandIconLaw } from '@polymorph/conformance/icon-brand'
import { mirrorIconLaw } from '@polymorph/conformance/icon-mirror'
import { unknownIconLaw } from '@polymorph/conformance/icon-unknown'
import { create, defineIcons, type IconDrawing } from '@polymorph/elements'
import { resetIcons } from '@polymorph/engine/testing'

import '../controls/Button'
import { mountNodes } from '../mount'

/**
 * `<poly-icon>` given a name that is not an icon role
 * (`design/components/icon.md`), as `@polymorph/conformance/icon-unknown`
 * states it for every web shell, and drawn from a product's brand set, as
 * `@polymorph/conformance/icon-brand` states it. A page writes the name as an
 * attribute, which no type reads. An element renders its Solid member, whose
 * gateway draws again when a page registers its set after the element drew.
 */
unknownIconLaw({
  shell: 'Elements',
  async mount(name) {
    await mountNodes(create('poly-icon', { name }))
  },
})

brandIconLaw({
  shell: 'Elements',
  redraws: true,
  async mount(name) {
    await mountNodes(create('poly-icon', { name }))
  },
})

// A right-to-left layout, in which a role that points along the line is drawn mirrored.
mirrorIconLaw({
  shell: 'Elements',
  async mount(name) {
    await mountNodes(create('poly-icon', { name }))
  },
})

/** A brand's trash can, drawn for the `delete` role. */
const TRASH: IconDrawing = [
  ['path', { d: 'M4 7h16' }],
  ['path', { d: 'M9.5 7V4.5h5V7' }],
]

/** The paths a Button's icon draws, once it has drawn one. */
async function iconPaths(host: HTMLElement): Promise<string[]> {
  return vi.waitFor(() => {
    const paths = [...host.querySelectorAll('svg[data-icon="delete"] path')].map((path) =>
      path.getAttribute('d'),
    )
    expect(paths.length).toBeGreaterThan(0)
    return paths as string[]
  })
}

describe('<poly-button> — an icon from a product’s brand set', () => {
  afterEach(resetIcons)

  it('draws the set’s drawing for its icon role', async () => {
    defineIcons({ delete: TRASH })
    const { host } = await mountNodes(create('poly-button', { label: 'Remove', icon: 'delete' }))
    expect(await iconPaths(host)).toEqual(['M4 7h16', 'M9.5 7V4.5h5V7'])
  })

  it('draws the set’s drawing when the page registers it after the element drew', async () => {
    const { host } = await mountNodes(create('poly-button', { label: 'Remove', icon: 'delete' }))
    const house = await iconPaths(host)
    expect(house).not.toEqual(['M4 7h16', 'M9.5 7V4.5h5V7'])
    defineIcons({ delete: TRASH })
    await vi.waitFor(async () =>
      expect(await iconPaths(host)).toEqual(['M4 7h16', 'M9.5 7V4.5h5V7']),
    )
  })
})
