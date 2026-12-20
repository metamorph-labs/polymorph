import type { Registry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import registryJson from '../../../../../registry/registry.json'
import {
  CATEGORIES,
  DECISIONS,
  exceptionFor,
  filterMembers,
  impactWords,
  memberDecisions,
  sheetMembers,
  stateDrawing,
  stepChoices,
  stepLabel,
} from './members'

/**
 * What the system sheet reads of the vocabulary: every member with a states fixture, in a
 * category the sheet names, the states each can be drawn in, and the member exceptions each can
 * take, in plain words.
 */

const REGISTRY = registryJson as unknown as Registry
const MEMBERS = sheetMembers(REGISTRY)
const member = (name: string) => MEMBERS.find((each) => each.name === name)!

describe('sheetMembers', () => {
  it('lists every member with a states fixture, each in a category the sheet names', () => {
    const withStates = REGISTRY.components.filter((component) => component.states.length > 0)
    expect(MEMBERS.map((each) => each.name).sort()).toEqual(
      withStates.map((component) => component.name).sort(),
    )
    const tiers = new Set(CATEGORIES.map((category) => category.tier))
    expect(MEMBERS.filter((each) => !tiers.has(each.tier))).toEqual([])
  })

  it('lists the categories in the sheet’s order', () => {
    const order = CATEGORIES.map((category) => category.tier)
    const seen = MEMBERS.map((each) => order.indexOf(each.tier))
    expect(seen).toEqual([...seen].sort((a, b) => a - b))
  })

  it('finds a member by its name or its purpose, in a category', () => {
    expect(filterMembers(MEMBERS, 'button', 'controls').map((each) => each.name)).toContain(
      'Button',
    )
    expect(filterMembers(MEMBERS, 'button', 'overlays').map((each) => each.name)).not.toContain(
      'Button',
    )
    expect(filterMembers(MEMBERS, 'no member says this', null)).toEqual([])
  })
})

describe('stateDrawing', () => {
  it('forces hover, focus and pressed where the stylesheet draws them', () => {
    const button = member('Button')
    expect(stateDrawing(button, 'rest')).toEqual({})
    expect(stateDrawing(button, 'hover')).toEqual({ force: 'hover' })
    expect(stateDrawing(button, 'focus')).toEqual({ force: 'focus' })
    expect(stateDrawing(button, 'pressed')).toEqual({ force: 'pressed' })
  })

  it('draws the disabled and error entries alone, and says when there are none', () => {
    const button = member('Button')
    expect(stateDrawing(button, 'disabled')).toEqual({ match: 'disabled' })
    expect(stateDrawing(button, 'error')).toBe(null)
    expect(stateDrawing(member('Input'), 'error')).toEqual({ match: 'error' })
  })
})

describe('member exceptions', () => {
  it('offers the decisions a member reads, in plain words', () => {
    expect(memberDecisions(member('Card')).map((decision) => decision.label)).toEqual([
      'Corners of cards and panels',
      'Shadow of cards',
      'Shadow of floating panels',
      'Padding of cards and dialogs',
      'Padding of small panels',
    ])
    expect(DECISIONS).toHaveLength(9)
  })

  it('makes an exception the theme’s schema takes, and says its step plainly', () => {
    const card = member('Card')
    const [corners, , , padding] = memberDecisions(card)
    const round = exceptionFor(card, corners!, 'lg', '  Cards sit apart ')
    expect(round).toEqual({
      component: 'card',
      family: 'radius',
      class: 'surface',
      step: 'lg',
      because: 'Cards sit apart',
    })
    expect(stepLabel(round)).toBe('Large')
    const inset = exceptionFor(card, padding!, '4', 'Dense')
    expect(inset.step).toBe(4)
    const rows = [
      { name: '--pm-space-4', value: 'four steps', family: 'space', source: 'derived' as const },
    ]
    expect(stepLabel(inset, rows)).toBe('Step 4 · four steps')
    expect(stepChoices('shadow').map((choice) => choice.label)).toEqual(['Faint', 'Soft', 'Strong'])
  })

  it('says how far a change reaches', () => {
    expect(impactWords('Card', [], 0)).toBe('No screen wears this system yet.')
    expect(impactWords('Card', [], 2)).toBe('No screen draws a Card yet.')
    expect(impactWords('Card', [{ name: 'A' }, { name: 'B' }], 2)).toBe('Card on 2 screens')
  })
})
