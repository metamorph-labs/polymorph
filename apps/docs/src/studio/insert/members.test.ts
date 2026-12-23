import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { found, KINDS, membersOf } from './members'
import { firstSentence, PLAIN_NAMES, plainWords } from './plain'

/** What Insert offers, read from the registry. */

describe('the plain words a component is described in', () => {
  it('names only components there are, in a few words each', () => {
    const names = new Set(REGISTRY.components.map((component) => component.name))
    expect(PLAIN_NAMES.filter((name) => !names.has(name))).toEqual([])
    const long = REGISTRY.components.filter(
      (component) =>
        PLAIN_NAMES.includes(component.name) && plainWords(component).split(' ').length > 7,
    )
    expect(long.map((component) => component.name)).toEqual([])
  })
})

describe('Insert’s members', () => {
  it('lists every member of the vocabulary under one kind, once', () => {
    const listed = KINDS.flatMap((kind) =>
      membersOf(REGISTRY, kind.tier).map((offer) => offer.member),
    )
    expect(new Set(listed).size).toBe(listed.length)
    const names = REGISTRY.components.map((component) => component.name)
    expect([...listed].sort()).toEqual([...names].sort())
    for (const kind of KINDS) expect(membersOf(REGISTRY, kind.tier).length).toBeGreaterThan(0)
  })

  it('offers no exception primitive', () => {
    const listed = new Set(
      KINDS.flatMap((kind) => membersOf(REGISTRY, kind.tier)).map((offer) => offer.member),
    )
    const primitives = REGISTRY.exceptions.primitives.map((primitive) => primitive.name)
    expect(primitives.length).toBeGreaterThan(0)
    for (const primitive of primitives) expect(listed.has(primitive)).toBe(false)
  })

  it('finds a member by another system’s word, and a part by its name', () => {
    expect(found(REGISTRY, 'modal').map((offer) => offer.member)).toContain('Dialog')
    expect(found(REGISTRY, 'NavItem').map((offer) => offer.member)).toContain('AppShell.NavItem')
    expect(found(REGISTRY, 'zzqx')).toEqual([])
    // A part named in full, as the layers name it, comes first.
    expect(found(REGISTRY, 'SettingsRow.Group')[0]?.member).toBe('SettingsRow.Group')
    expect(found(REGISTRY, 'appshell.navgroup')[0]?.member).toBe('AppShell.NavGroup')
  })

  it('describes a member by its purpose’s first sentence', () => {
    expect(firstSentence('A button. It presses.')).toBe('A button')
    expect(firstSentence('Groups related content: a card')).toBe('Groups related content')
  })
})
