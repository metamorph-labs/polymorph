import { lowerScreen, type LowerOptions } from '@polymorph/spec/lower'
import type { ScreenSpec } from '@polymorph/spec/schema'
import { describe, expect, it } from 'vitest'

import {
  blockReach,
  detachPlacement,
  nearCopies,
  placeBlock,
  placementsOf,
  readAddress,
  saveAsBlock,
  spotAfter,
  throughBlocks,
} from './blocks'
import type { Project, Screen, ScreenElement } from './model'
import { applyAll, type Operation } from './ops'
import { counterIds, deepFreeze, REGISTRY, starterProject, wholeProjectFaults } from './ops.fixture'
import { placeOf } from './places'

/**
 * Blocks as a designer works with them: a selection saved as a block, placed twice, changed once
 * where it is placed so that every placement changes, and detached into plain elements; the
 * arrows and threads on its elements following each move; what a change to a block reaches; and
 * the copies that differ from a block only in their text.
 */

const WELCOME = 'scr_welcome0'
const SETTINGS = 'scr_settings'

const ctx = (start = 9000) => ({ registry: REGISTRY, newId: counterIds(start) })

function applied(project: Project, ops: readonly Operation[]): Project {
  const result = applyAll(project, ops, { registry: REGISTRY })
  if (!result.ok) throw new Error(JSON.stringify(result.faults, null, 2))
  expect(wholeProjectFaults(result.project)).toEqual([])
  return result.project
}

/** The words a screen draws, with its blocks inlined, in document order. */
function wordsOn(project: Project, screen: string): string[] {
  const spec = lowerScreen(project.screens[screen] as unknown as ScreenSpec, {
    // A block's root is a project element, which lowering reads as a spec element.
    blocks: project.blocks as unknown as NonNullable<LowerOptions['blocks']>,
    assets: Object.fromEntries(
      Object.values(project.assets).map((asset) => [asset.id, asset.file]),
    ),
  })
  const words: string[] = []
  const walk = (value: unknown) => {
    if (typeof value === 'string') words.push(value)
    else if (Array.isArray(value)) value.forEach(walk)
    else if (typeof value === 'object' && value !== null) {
      const element = value as { children?: unknown }
      if (element.children !== undefined) walk(element.children)
      for (const [key, field] of Object.entries(value)) {
        if (key === 'props') walk(Object.values(field as object))
      }
    }
  }
  walk(spec.root)
  return words
}

describe('a block from save to detach', () => {
  it('is saved, placed twice, changed once where it is placed, and detached', () => {
    const start = deepFreeze(starterProject())

    // Save the heading as a block. It keeps its id, inside the block, and the thread on it
    // follows it through the placement.
    const saved = saveAsBlock(start, WELCOME, ['n_heading0'], { name: 'Page title' }, ctx())
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    let project = applied(start, saved.ops)
    const block = project.blocks[saved.block]!
    expect(block.name).toBe('Page title')
    expect(block.root.id).toBe('n_heading0')
    const welcome = project.screens[WELCOME]!
    expect(placeOf(welcome.root, saved.placement)?.seat).toEqual({ kind: 'children', index: 0 })
    expect(placeOf(welcome.root, 'n_heading0')).toBeUndefined()
    expect(project.comments[0]?.on).toEqual({
      screen: WELCOME,
      element: `${saved.placement}/n_heading0`,
    })

    // Place it again after the placement, and once on another screen.
    const second = placeBlock(project, saved.block, { screen: WELCOME, after: saved.placement })
    const third = placeBlock(project, saved.block, { screen: SETTINGS }, ctx(9100))
    if (!second.ok || !third.ok) throw new Error('placing refused')
    project = applied(project, [...second.ops, ...third.ops])
    expect(placementsOf(project, saved.block).map((place) => place.screen)).toEqual([
      WELCOME,
      WELCOME,
      SETTINGS,
    ])
    expect(blockReach(project, saved.block)).toMatchObject({
      count: 3,
      screens: [
        { screen: WELCOME, count: 2 },
        { screen: SETTINGS, count: 1 },
      ],
    })

    // Change its text where it is placed: every placement draws the new text.
    const edit = throughBlocks(
      project,
      [
        {
          type: 'element.setText',
          screen: WELCOME,
          id: `${second.placement}/n_heading0`,
          index: 0,
          text: 'Hello again',
        },
      ],
      ctx(),
    )
    expect(edit).toMatchObject({ ok: true, blocks: [saved.block] })
    if (!edit.ok) return
    expect(edit.ops.map((op) => op.type)).toEqual(['block.set'])
    project = applied(project, edit.ops)
    expect(wordsOn(project, WELCOME).filter((word) => word === 'Hello again')).toHaveLength(2)
    expect(wordsOn(project, SETTINGS)).toContain('Hello again')
    expect(wordsOn(project, WELCOME)).not.toContain('Welcome')

    // Detach the first placement: a copy with ids of its own, and the thread follows it.
    const detached = detachPlacement(project, WELCOME, saved.placement, ctx(9200))
    expect(detached.ok).toBe(true)
    if (!detached.ok) return
    project = applied(project, detached.ops)
    const copy = placeOf(project.screens[WELCOME]!.root, detached.element)
    expect(copy?.seat).toEqual({ kind: 'children', index: 0 })
    expect(copy?.node).toMatchObject({ component: 'Heading', children: ['Hello again'] })
    expect(detached.element).not.toBe('n_heading0')
    expect(project.comments[0]?.on).toEqual({ screen: WELCOME, element: detached.element })
    expect(blockReach(project, saved.block).count).toBe(2)

    // The copy differs from the block in nothing yet; once its words are its own, it is a near
    // copy, the sign the block wants an option.
    expect(nearCopies(project, saved.block, REGISTRY)).toEqual([])
    project = applied(project, [
      { type: 'element.setText', screen: WELCOME, id: detached.element, index: 0, text: 'Hi' },
    ])
    expect(nearCopies(project, saved.block, REGISTRY)).toEqual([
      { screen: WELCOME, element: detached.element, differs: ['Heading'] },
    ])
  })

  it('saves siblings next to each other in a holder laid out as their parent', () => {
    const start = starterProject()
    const text = (start.screens[WELCOME]!.root.children![1] as ScreenElement).id
    const saved = saveAsBlock(start, WELCOME, [text, 'n_heading0'], { name: 'Intro' }, ctx())
    if (!saved.ok) throw new Error(JSON.stringify(saved.faults))
    const project = applied(start, saved.ops)
    const root = project.blocks[saved.block]!.root
    expect(root).toMatchObject({ component: 'Stack', props: { gap: 4 } })
    expect(root.children?.map((child) => (child as ScreenElement).id)).toEqual(['n_heading0', text])
  })

  it('refuses what cannot be a block, with the reason', () => {
    const start = starterProject()
    const reason = (ids: string[], name = 'Part') => {
      const saved = saveAsBlock(start, WELCOME, ids, { name }, ctx())
      return saved.ok ? 'saved' : saved.faults[0]?.message
    }
    expect(reason(['n_heading0', 'n_actions0'])).toMatch(/next to each other/)
    expect(reason(['n_heading0', 'n_start000'])).toMatch(/share a parent/)
    expect(reason(['n_welcome0'])).toMatch(/whole screen/)
    expect(reason(['n_placed00'])).toMatch(/placed block already/)
    expect(reason(['n_actions0'])).toMatch(/only in some states/)
    expect(reason(['n_placed00/n_promotxt'])).toMatch(/inside a block already/)
    expect(reason(['n_heading0'], ' ! ')).toMatch(/letter or a digit/)
  })

  it('names a block a name no other block writes to the same file', () => {
    const start = starterProject()
    const saved = saveAsBlock(start, WELCOME, ['n_heading0'], { name: 'promo card' }, ctx())
    if (!saved.ok) throw new Error('refused')
    const added = saved.ops.find((op) => op.type === 'block.add')
    expect(added).toMatchObject({ block: { name: 'promo card 2' } })
  })
})

describe('a change made where a block is placed', () => {
  const project = deepFreeze(starterProject())

  it('reads an address down to the block that holds the element', () => {
    expect(readAddress(project, WELCOME, 'n_placed00/n_promotxt')).toEqual({
      placement: 'n_placed00',
      chain: ['n_placed00'],
      block: 'blk_promo000',
      element: 'n_promotxt',
    })
    expect(readAddress(project, WELCOME, 'n_heading0/n_promotxt')).toEqual([
      { path: 'id', message: '`n_heading0` is no placed block on the screen' },
    ])
  })

  it('acts on the placement when the block’s root is removed', () => {
    const through = throughBlocks(
      project,
      [{ type: 'element.remove', screen: WELCOME, id: 'n_placed00/n_promo000' }],
      ctx(),
    )
    expect(through).toEqual({
      ok: true,
      ops: [{ type: 'element.remove', screen: WELCOME, id: 'n_placed00' }],
      blocks: [],
    })
  })

  it('refuses to move a part of a block out of it', () => {
    const through = throughBlocks(
      project,
      [
        {
          type: 'element.move',
          screen: WELCOME,
          id: 'n_placed00/n_promotxt',
          parent: 'n_welcome0',
          index: 0,
        },
      ],
      ctx(),
    )
    expect(through.ok).toBe(false)
    if (!through.ok) expect(through.faults[0]?.message).toMatch(/detach the block first/)
  })

  it('passes operations on the screen’s own elements as they are', () => {
    const ops: Operation[] = [
      {
        type: 'element.setProp',
        screen: WELCOME,
        id: 'n_start000',
        name: 'variant',
        value: 'soft',
      },
    ]
    expect(throughBlocks(project, ops, ctx())).toEqual({ ok: true, ops, blocks: [] })
  })

  it('names the spot after a node, or after the element around a lone prop', () => {
    const screen: Screen = {
      ...project.screens[WELCOME]!,
      root: {
        id: 'n_rootcard',
        component: 'Card',
        props: { leading: { id: 'n_leadicon', component: 'Icon', props: { name: 'confirm' } } },
        children: [{ id: 'n_cardtext', component: 'Text', children: ['Hi'] }],
      },
    }
    expect(spotAfter(screen, 'n_cardtext')).toEqual({ parent: 'n_rootcard', index: 1 })
    expect(spotAfter(screen, 'n_leadicon')).toEqual({ parent: 'n_rootcard', index: 1 })
    expect(spotAfter(screen)).toEqual({ parent: 'n_rootcard', index: 1 })
    expect(spotAfter(project.screens[WELCOME]!, 'n_placed00/n_promotxt')).toEqual({
      parent: 'n_welcome0',
      index: 4,
    })
  })
})
