import { VOCABULARY } from '@polymorph/screen/vocabulary'
import { createScreen, type Drawn, type ScreenNode } from '@polymorph/screen/walk'
import { describe, expect, it } from 'vitest'

import { assetPath, assetPaths, withAddresses } from './addresses'

/**
 * How a screen frame draws an asset from bytes: the walk is given a path it accepts, and the
 * drawing is given the frame's own address in its place.
 */

const LOGO = 'ast_logo0000'
const ADDRESS = 'blob:null/7d5c1f0e-0000-4000-8000-000000000000'

const SCREEN = {
  spec: 'polymorph-screen/1',
  name: 'Welcome',
  inputs: [],
  root: {
    id: 'n_stack000',
    component: 'Stack',
    children: [
      { id: 'n_image000', component: 'Image', props: { alt: 'Logo', src: { $asset: LOGO } } },
      { id: 'n_text0000', component: 'Text', children: ['Hello'] },
    ],
  },
}

const make = (document: unknown = SCREEN) =>
  createScreen({
    document,
    vocabulary: VOCABULARY,
    fill: 'sample',
    assets: assetPaths([LOGO]),
  })

const child = (node: ScreenNode | null, index: number): ScreenNode => {
  const drawn = node?.children[index] as Drawn | undefined
  if (drawn?.kind !== 'node') throw new Error(`no node at ${String(index)}`)
  return drawn.node
}

const valueOf = (drawn: Drawn | undefined) => (drawn?.kind === 'value' ? drawn.value : undefined)

describe('an asset drawn from bytes', () => {
  it('reaches the walk as a path it accepts', () => {
    const screen = make()
    expect(screen.faults).toEqual([])
    expect(valueOf(child(screen.root, 0).props['src'])).toBe(assetPath(LOGO))
  })

  it('reaches the drawing as the address the frame made', () => {
    const screen = withAddresses(make())
    screen.setAddresses(new Map([[assetPath(LOGO), ADDRESS]]))
    expect(valueOf(child(screen.root, 0).props['src'])).toBe(ADDRESS)
    expect(child(screen.root, 0).id).toBe('n_image000')
  })

  it('keeps each node’s object while neither the screen nor the addresses change', () => {
    const screen = withAddresses(make())
    screen.setAddresses(new Map([[assetPath(LOGO), ADDRESS]]))
    const first = screen.root
    expect(screen.root).toBe(first)
    // A node with no asset in it is the walk's own.
    const made = make()
    const plain = withAddresses(made)
    plain.setAddresses(new Map([[assetPath(LOGO), ADDRESS]]))
    expect(child(plain.root, 1)).toBe(child(made.root, 1))
  })

  it('tells its subscribers when the addresses change, and draws the new one', () => {
    const screen = withAddresses(make())
    let told = 0
    const stop = screen.subscribe(() => {
      told += 1
    })
    screen.setAddresses(new Map([[assetPath(LOGO), `${ADDRESS}1`]]))
    expect(told).toBe(1)
    expect(valueOf(child(screen.root, 0).props['src'])).toBe(`${ADDRESS}1`)
    stop()
    screen.setAddresses(new Map())
    expect(told).toBe(1)
    expect(valueOf(child(screen.root, 0).props['src'])).toBe(assetPath(LOGO))
  })

  it('gives a document no way to an address of its own: one it writes is refused by the walk', () => {
    const written = structuredClone(SCREEN)
    written.root.children[0] = {
      id: 'n_image000',
      component: 'Image',
      props: { alt: 'Logo', src: ADDRESS as unknown as { $asset: string } },
    }
    const screen = make(written)
    expect(screen.faults.map((fault) => fault.path)).toEqual(['$.root.children[0].props.src'])
  })
})
