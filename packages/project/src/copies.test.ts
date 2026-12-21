import { describe, expect, it } from 'vitest'

import { copyNodes, isFragment, pasteNodes, type Fragment } from './copies'
import type { Project, Screen, ScreenElement } from './model'
import { applyAll, type Operation } from './ops'
import { counterIds, deepFreeze, REGISTRY, starterProject, wholeProjectFaults } from './ops.fixture'
import { idsIn, placeOf } from './places'

/**
 * Copies of elements: copied with the blocks, inputs, types and states they need, put on the same
 * screen, another screen or another project's screen with fresh ids, and refused with the
 * checker's reason where the screen cannot hold them.
 */

const WELCOME = 'scr_welcome0'
const SETTINGS = 'scr_settings'
const ctx = (start = 8000) => ({ newId: counterIds(start) })

function applied(project: Project, ops: readonly Operation[]): Project {
  const result = applyAll(project, ops, { registry: REGISTRY })
  if (!result.ok) throw new Error(JSON.stringify(result.faults, null, 2))
  expect(wholeProjectFaults(result.project)).toEqual([])
  return result.project
}

function copied(project: Project, screen: string, ids: string[]): Fragment {
  const copy = copyNodes(project, screen, ids)
  if (!copy.ok) throw new Error(JSON.stringify(copy.faults))
  // A copy goes through the clipboard as JSON, and reads back as a copy.
  const read: unknown = JSON.parse(JSON.stringify(copy.fragment))
  expect(isFragment(read)).toBe(true)
  return read as Fragment
}

/** The starter with an offer card that holds a main Button, and a heading bound to an input. */
function withOffer(): Project {
  const start = starterProject()
  const welcome = start.screens[WELCOME] as Screen
  return deepFreeze(
    applied(start, [
      {
        type: 'screen.set',
        id: WELCOME,
        field: 'inputs',
        value: [...welcome.inputs, { name: 'traveller', type: 'string' }],
      },
      {
        type: 'element.insert',
        screen: WELCOME,
        parent: 'n_welcome0',
        index: 0,
        node: {
          id: 'n_offer000',
          component: 'Card',
          props: { label: 'Offer' },
          children: [
            { id: 'n_named000', component: 'Text', children: [{ $: 'traveller' }] },
            { id: 'n_book0000', component: 'Button', props: { label: 'Book' } },
          ],
        },
      },
    ]),
  )
}

describe('copying and pasting elements', () => {
  it('pastes after the selection with fresh ids, on the same screen', () => {
    const project = withOffer()
    const fragment = copied(project, WELCOME, ['n_heading0'])
    const pasted = pasteNodes(project, fragment, { screen: WELCOME, after: 'n_heading0' }, ctx())
    if (!pasted.ok) throw new Error(JSON.stringify(pasted.faults))
    const next = applied(project, pasted.ops)
    const [id] = pasted.ids
    expect(id).not.toBe('n_heading0')
    expect(placeOf(next.screens[WELCOME]!.root, id!)).toMatchObject({
      seat: { kind: 'children', index: 2 },
      node: { component: 'Heading', children: ['Welcome'] },
    })
  })

  it('brings the inputs its bindings read to a screen that lacks them', () => {
    const project = withOffer()
    const fragment = copied(project, WELCOME, ['n_named000'])
    expect(fragment.inputs).toEqual([{ name: 'traveller', type: 'string' }])
    const pasted = pasteNodes(project, fragment, { screen: SETTINGS }, ctx())
    if (!pasted.ok) throw new Error(JSON.stringify(pasted.faults))
    const next = applied(project, pasted.ops)
    expect(next.screens[SETTINGS]!.inputs.map((input) => input.name)).toContain('traveller')
  })

  it('keeps an element’s states on its own screen and lets them go on a screen without them', () => {
    const project = withOffer()
    const fragment = copied(project, WELCOME, ['n_settings'])
    expect(fragment.states).toEqual([{ id: 'st_signedin', name: 'Signed in' }])
    const here = pasteNodes(project, fragment, { screen: WELCOME, after: 'n_settings' }, ctx())
    if (!here.ok) throw new Error(JSON.stringify(here.faults))
    const there = pasteNodes(project, fragment, { screen: SETTINGS }, ctx(8100))
    if (!there.ok) throw new Error(JSON.stringify(there.faults))
    const next = applied(project, [...here.ops, ...there.ops])
    expect(placeOf(next.screens[WELCOME]!.root, here.ids[0]!)?.node).toMatchObject({
      states: ['st_signedin'],
    })
    expect(placeOf(next.screens[SETTINGS]!.root, there.ids[0]!)?.node).not.toHaveProperty('states')
  })

  it('places the same block in its own project and brings the block to another', () => {
    const project = withOffer()
    const fragment = copied(project, WELCOME, ['n_placed00'])
    expect(fragment.blocks.map((block) => block.id)).toEqual(['blk_promo000'])

    const same = pasteNodes(project, fragment, { screen: SETTINGS }, ctx())
    if (!same.ok) throw new Error(JSON.stringify(same.faults))
    expect(same.ops.map((op) => op.type)).toEqual(['element.insert'])
    applied(project, same.ops)

    // Another project, which has never held the block.
    const other = deepFreeze(
      applied(starterProject(), [
        { type: 'element.remove', screen: WELCOME, id: 'n_placed00' },
        { type: 'block.remove', id: 'blk_promo000' },
      ]),
    )
    const brought = pasteNodes(other, fragment, { screen: SETTINGS }, ctx(8200))
    if (!brought.ok) throw new Error(JSON.stringify(brought.faults))
    expect(brought.ops.map((op) => op.type)).toEqual(['block.add', 'element.insert'])
    const next = applied(other, brought.ops)
    const block = next.blocks['blk_promo000']!
    expect(block.name).toBe('Promo card')
    // The block's elements have ids of their own, so a second paste could not repeat them.
    expect(idsIn(block.root)).not.toContain('n_promo000')
  })

  it('copies a part of a placed block as plain elements', () => {
    const project = withOffer()
    const fragment = copied(project, WELCOME, ['n_placed00/n_promotxt'])
    expect(fragment.nodes).toEqual([
      {
        id: 'n_promotxt',
        component: 'Text',
        children: ['Ten percent off every booking this June.'],
      },
    ])
  })

  it('copies the outermost of a selection once', () => {
    const project = withOffer()
    const fragment = copied(project, WELCOME, ['n_book0000', 'n_offer000'])
    expect(fragment.nodes.map((node) => node.id)).toEqual(['n_offer000'])
  })

  it('is refused with the checker’s reason where the screen cannot hold it', () => {
    const project = withOffer()
    const fragment = copied(project, WELCOME, ['n_book0000'])
    const pasted = pasteNodes(project, fragment, { screen: WELCOME, after: 'n_book0000' }, ctx())
    if (!pasted.ok) throw new Error(JSON.stringify(pasted.faults))
    const result = applyAll(project, pasted.ops, { registry: REGISTRY })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.faults.map((fault) => fault.message).join(' ')).toMatch(
        /second main Button in this `Card`/,
      )
    }
  })

  it('reads only a copy’s shape as a copy', () => {
    expect(isFragment({ nodes: [], blocks: [], inputs: [], types: {}, states: [] })).toBe(false)
    expect(isFragment({ nodes: [{ component: 'Text' }] })).toBe(false)
    const node: ScreenElement = { id: 'n_aaaaaaaa', component: 'Text' }
    expect(isFragment({ nodes: [node], blocks: [], inputs: [], types: {}, states: [] })).toBe(true)
  })
})
