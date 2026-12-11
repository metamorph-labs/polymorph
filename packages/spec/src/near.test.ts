import { resolve } from 'node:path'

import { buildRegistry, type Registry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import { ALIASES, aliasesOf, distance, either, fold, nearest } from './near'

/**
 * The near answer a fault offers, and the alias table it reads
 * (`design/aliases.json`).
 *
 * The table is data another tool reads too, so its law is held here: every
 * name it offers is one the vocabulary has, and no name it maps from is one.
 * A target the vocabulary renames or drops fails this test before a fault
 * offers a name that does not exist.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = buildRegistry(ROOT)

const MEMBERS = new Set([
  ...registry.components.map(({ name }) => name),
  ...registry.exceptions.primitives.map(({ name }) => name),
])
const PROPS = new Set(registry.components.flatMap(({ props }) => props.map(({ name }) => name)))
/** Every string literal a member's prop type holds: the values a prop can be given. */
const VALUES = new Set(
  registry.components.flatMap(({ props }) =>
    props.flatMap(({ type }) => [...type.matchAll(/"([^"]+)"/g)].map(([, value]) => value)),
  ),
)
const ROLES = new Set(registry.icons.roles.map(({ name }) => name))

describe('the alias table', () => {
  const known = { members: MEMBERS, props: PROPS, values: VALUES, icons: ROLES } as const

  for (const kind of ['members', 'props', 'values', 'icons'] as const) {
    it(`offers only ${kind} the vocabulary has`, () => {
      const missing = Object.entries(ALIASES[kind]).flatMap(([written, targets]) =>
        targets
          .filter((target) => !known[kind].has(target))
          .map((target) => `${written} → ${target}`),
      )
      expect(missing).toEqual([])
    })
  }

  it('maps from names the vocabulary does not have, so an alias never hides a member or a role', () => {
    const named = [
      ...Object.keys(ALIASES.members).filter((written) => MEMBERS.has(written)),
      ...Object.keys(ALIASES.icons).filter((written) => ROLES.has(written)),
    ]
    expect(named).toEqual([])
  })

  it('holds each written name once, however it is spelled', () => {
    for (const kind of ['members', 'props', 'values', 'icons'] as const) {
      const folded = Object.keys(ALIASES[kind]).map(fold)
      expect(folded.filter((name, index) => folded.indexOf(name) !== index)).toEqual([])
    }
  })

  it('is read with case and separators folded', () => {
    expect(aliasesOf('drop-down', 'members')).toEqual(['Menu', 'Select'])
    expect(aliasesOf('Eye-Off', 'icons')).toEqual(['hidden'])
    expect(aliasesOf('Modal', 'props')).toEqual([])
  })
})

describe('the nearest name', () => {
  const members = [...MEMBERS]

  it('finds a misspelt name by its edits', () => {
    expect(nearest('Buton', members, 'members')[0]).toBe('Button')
    expect(nearest('Swich', members, 'members')[0]).toBe('Switch')
  })

  it('finds what another system calls a member through the alias table', () => {
    expect(nearest('Modal', members, 'members')[0]).toBe('Dialog')
    expect(nearest('VStack', members, 'members')).toContain('Stack')
  })

  it('offers only names the caller passes, so an alias target a member lacks is never offered', () => {
    expect(nearest('padding', ['gap', 'align'], 'props')).toEqual([])
    expect(nearest('padding', ['gap', 'p', 'px'], 'props')).toEqual(['p'])
  })

  it('meets one name spelled two ways first', () => {
    expect(nearest('icon-only', ['iconOnly', 'icon'], 'props')).toEqual(['iconOnly', 'icon'])
  })

  it('offers a contained name only at four letters or more', () => {
    expect(nearest('className', ['as', 'gap'], 'props')).toEqual([])
    expect(nearest('labelText', ['label', 'as'], 'props')).toEqual(['label'])
  })

  it('answers a short word with nothing rather than an unrelated one', () => {
    expect(nearest('xl', ['sm', 'md', 'lg'], 'values')).toEqual([])
    expect(nearest('xs', ['sm', 'md', 'lg'], 'values')).toEqual([])
  })

  it('offers at most the limit, nearest first', () => {
    expect(nearest('Buton', ['Button', 'Badge', 'Banner', 'Bottom'], 'members', 1)).toEqual([
      'Button',
    ])
  })
})

describe('the distance and the list', () => {
  it('counts a swap of two neighbours as one edit', () => {
    expect(distance('butotn', 'button')).toBe(1)
    expect(distance('dialog', 'dialog')).toBe(0)
  })

  it('stops past the limit', () => {
    expect(distance('a', 'abcdef', 2)).toBe(3)
  })

  it('writes names as a list a sentence reads', () => {
    expect(either([])).toBe('')
    expect(either(['p'])).toBe('`p`')
    expect(either(['p', 'px'])).toBe('`p` or `px`')
    expect(either(['p', 'px', 'py'])).toBe('`p`, `px` or `py`')
  })
})
