import { describe, expect, it } from 'vitest'

import { impact, memberOf, wearing } from './impact'
import { applyAll } from './ops'
import { deepFreeze, REGISTRY, starterProject } from './testing/starter'

/**
 * The reach of a change to a system: the tokens, the members that read them, the screens that
 * wear the system and the elements and placed blocks in them that draw a reached member.
 */

const start = deepFreeze(starterProject())
const WELCOME = 'scr_welcome0'

describe('the reach of a change', () => {
  it('lists the screens that wear a system, by their own pairing or the main one', () => {
    expect(wearing(start, 'pastel')).toEqual([WELCOME])
    expect(wearing(start, 'plain')).toEqual(['scr_settings'])
  })

  it('reaches every member that reads a family, and the elements that draw them', () => {
    const reach = impact(start, 'pastel', { kind: 'family', family: 'radius' }, REGISTRY)
    expect(reach.tokens).toContain('--pm-radius-control')
    expect(reach.tokens.every((name) => name.startsWith('--pm-radius-'))).toBe(true)
    expect(reach.members).toEqual(expect.arrayContaining(['Button', 'Card']))
    expect(reach.members).not.toContain('Heading')
    expect(reach.wearing).toEqual([WELCOME])
    expect(reach.screens).toEqual([
      {
        screen: WELCOME,
        name: 'WelcomeView',
        elements: expect.arrayContaining(['n_start000', 'n_settings']),
        placements: ['n_placed00'],
      },
    ])
    expect(reach.blocks).toEqual(['blk_promo000'])
  })

  it('reaches one member through an exception, and none when it does not read the class', () => {
    const card = impact(
      start,
      'pastel',
      { kind: 'exception', component: 'card', family: 'radius', class: 'surface' },
      REGISTRY,
    )
    expect(card.members).toEqual(['Card'])
    expect(card.tokens).toEqual(['--pm-radius-surface'])
    expect(card.screens).toEqual([
      { screen: WELCOME, name: 'WelcomeView', elements: [], placements: ['n_placed00'] },
    ])
    const button = impact(
      start,
      'pastel',
      { kind: 'exception', component: 'Button', family: 'radius', class: 'surface' },
      REGISTRY,
    )
    expect(button.members).toEqual([])
    expect(button.screens).toEqual([])
  })

  it('reaches no screen of a system no screen wears, but lists a frame that previews one in it', () => {
    const previewed = applyAll(
      start,
      [
        {
          type: 'frame.set',
          id: 'frm_settings',
          field: 'theme',
          value: { system: 'pastel', palette: 'azure' },
        },
      ],
      { registry: REGISTRY },
    )
    if (!previewed.ok) throw new Error(JSON.stringify(previewed.faults))
    const reach = impact(
      previewed.project,
      'pastel',
      { kind: 'tokens', names: ['--pm-inset-surface'] },
      REGISTRY,
    )
    expect(reach.members).toEqual(expect.arrayContaining(['Card', 'SettingsRow']))
    expect(reach.frames).toEqual(['frm_settings'])
    expect(impact(start, 'pastel', [], REGISTRY)).toMatchObject({
      tokens: [],
      members: [],
      screens: [],
    })
  })

  it('reads a part as its owner', () => {
    expect(memberOf('SettingsRow.Group')).toBe('SettingsRow')
    expect(memberOf('Card')).toBe('Card')
  })
})
