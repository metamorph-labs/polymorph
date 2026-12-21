import { describe, expect, it } from 'vitest'

import { throughBlocks } from './blocks'
import { decide, oneOffs, repeated, type Wish } from './decide'
import { foldOneOffs, undoOneOff, wishesOf } from './fold'
import type { Project, ScreenElement } from './model'
import { applyAll, type Operation } from './ops'
import { counterIds, deepFreeze, REGISTRY, starterProject, wholeProjectFaults } from './ops.fixture'
import { placeOf } from './places'

/**
 * What becomes of a one-off: undone, so the element draws as the system says, or folded into the
 * system, which then says for every element of the member what the one-off said, and the one-offs
 * that said it are undone.
 */

const WELCOME = 'scr_welcome0'
const SETTINGS = 'scr_settings'
const BECAUSE = 'The offer card sits on a photograph and needs softer corners.'

const ctx = (start = 6000) => ({ registry: REGISTRY, newId: counterIds(start) })

function applied(project: Project, ops: readonly Operation[]): Project {
  const result = applyAll(project, ops, ctx())
  if (!result.ok) throw new Error(JSON.stringify(result.faults, null, 2))
  expect(wholeProjectFaults(result.project)).toEqual([])
  return result.project
}

const card = (id: string, text: string): ScreenElement => ({
  id,
  component: 'Card',
  props: { label: 'Offer' },
  children: [{ id: text, component: 'Text', children: ['Ten days in Lisbon.'] }],
})

/** The starter with a card on each screen, and both screens in the main pairing. */
function withCards(): Project {
  const start = starterProject()
  const settings = start.screens[SETTINGS]!.root.id
  return applied(start, [
    { type: 'screen.set', id: WELCOME, field: 'theme' },
    {
      type: 'element.insert',
      screen: WELCOME,
      parent: 'n_welcome0',
      index: 1,
      node: card('n_cardone0', 'n_cardonet'),
    },
    {
      type: 'element.insert',
      screen: SETTINGS,
      parent: settings,
      index: 0,
      node: card('n_cardtwo0', 'n_cardtwot'),
    },
  ])
}

/** The project with the one-off a wish makes on an element. */
function withOneOff(project: Project, screen: string, id: string, wish: Wish): Project {
  const decision = decide(project, screen, id, wish, BECAUSE, ctx(6500))
  if (!decision.oneOff.ok) throw new Error(JSON.stringify(decision.oneOff.faults))
  return applied(project, decision.oneOff.ops)
}

describe('undoing a one-off', () => {
  it('removes a patch and its exception', () => {
    const project = withOneOff(withCards(), WELCOME, 'n_cardone0', { kind: 'radius', step: 'lg' })
    const [place] = oneOffs(project)
    expect(place).toMatchObject({ screen: WELCOME, element: 'n_cardone0', rung: 3 })
    const undone = undoOneOff(project, place!, ctx())
    if (!undone.ok) throw new Error(JSON.stringify(undone.faults))
    const next = applied(project, undone.ops)
    expect(placeOf(next.screens[WELCOME]!.root, 'n_cardone0')?.node).toEqual(
      card('n_cardone0', 'n_cardonet'),
    )
    expect(oneOffs(next)).toEqual([])
  })

  it('unwraps a scope, so what it held stands in its place', () => {
    const project = withOneOff(withCards(), WELCOME, 'n_heading0', {
      kind: 'density',
      value: 'compact',
    })
    const [place] = oneOffs(project)
    expect(place?.component).toBe('DensityScope')
    const undone = undoOneOff(project, place!, ctx())
    if (!undone.ok) throw new Error(JSON.stringify(undone.faults))
    const next = applied(project, undone.ops)
    expect(placeOf(next.screens[WELCOME]!.root, 'n_heading0')?.seat).toEqual({
      kind: 'children',
      index: 0,
    })
  })

  it('changes the block where a one-off is in a block', () => {
    const start = deepFreeze(withCards())
    // The promo card is a block: the one-off is made where it is placed, so it is the block's.
    const at = 'n_placed00/n_promo000'
    const inBlock: Operation[] = [
      {
        type: 'element.setProp',
        screen: WELCOME,
        id: at,
        name: 'patch',
        value: { $object: { radius: 'lg' } },
      },
      {
        type: 'element.setException',
        screen: WELCOME,
        id: at,
        exception: { rung: 3, because: BECAUSE },
      },
    ]
    const through = throughBlocks(start, inBlock, ctx())
    if (!through.ok) throw new Error(JSON.stringify(through.faults))
    const project = applied(start, through.ops)
    const place = oneOffs(project).find((each) => each.block !== undefined)
    expect(place).toMatchObject({ block: 'blk_promo000', element: 'n_promo000', rung: 3 })
    const undone = undoOneOff(project, place!, ctx())
    if (!undone.ok) throw new Error(JSON.stringify(undone.faults))
    expect(undone.ops.map((op) => op.type)).toEqual(['block.set'])
    expect(oneOffs(applied(project, undone.ops))).toEqual([])
  })
})

describe('folding one-offs into the system', () => {
  it('makes the system say it and undoes every one-off that said it', () => {
    let project = withCards()
    project = withOneOff(project, WELCOME, 'n_cardone0', { kind: 'radius', step: 'lg' })
    project = withOneOff(project, SETTINGS, 'n_cardtwo0', { kind: 'radius', step: 'lg' })
    const [group] = repeated(project)
    expect(group?.places).toHaveLength(2)
    expect(wishesOf(project, group!.places[0]!)).toEqual({
      ok: true,
      wishes: [{ kind: 'radius', step: 'lg' }],
    })
    const folded = foldOneOffs(project, group!.places, ctx())
    if (!folded.ok) throw new Error(JSON.stringify(folded.faults))
    expect(folded.system).toBe('plain')
    expect(folded.folded).toHaveLength(2)
    expect(folded.impact[0]?.screens.map((screen) => screen.screen)).toEqual([WELCOME, SETTINGS])
    const next = applied(project, folded.ops)
    expect(oneOffs(next)).toEqual([])
    expect(next.systems['plain']?.overrides?.exceptions).toEqual([
      { component: 'card', family: 'radius', class: 'surface', step: 'lg', because: BECAUSE },
    ])
  })

  it('leaves a one-off on a screen that wears another system', () => {
    let project = withCards()
    project = applied(project, [
      {
        type: 'screen.set',
        id: WELCOME,
        field: 'theme',
        value: { system: 'pastel', palette: 'amethyst' },
      },
    ])
    project = withOneOff(project, WELCOME, 'n_cardone0', { kind: 'radius', step: 'lg' })
    project = withOneOff(project, SETTINGS, 'n_cardtwo0', { kind: 'radius', step: 'lg' })
    const [group] = repeated(project)
    const folded = foldOneOffs(project, group!.places, ctx())
    if (!folded.ok) throw new Error(JSON.stringify(folded.faults))
    expect(folded.system).toBe('pastel')
    expect(folded.folded.map((place) => place.screen)).toEqual([WELCOME])
    expect(oneOffs(applied(project, folded.ops)).map((place) => place.screen)).toEqual([SETTINGS])
  })

  it('says why a one-off the system cannot say stays a one-off', () => {
    const project = withOneOff(withCards(), WELCOME, 'n_cardone0', {
      kind: 'tone',
      value: 'inverse',
    })
    const folded = foldOneOffs(project, oneOffs(project), ctx())
    expect(folded.ok).toBe(false)
    if (!folded.ok) expect(folded.faults[0]?.message).toMatch(/system does not decide/)
    const zone = withOneOff(withCards(), WELCOME, 'n_start000', { kind: 'radius', step: 'pill' })
    const place = oneOffs(zone)[0]!
    expect(place.component).toBe('Bespoke')
    expect(wishesOf(zone, place)).toMatchObject({ ok: false })
  })
})
