import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { parseDefaults } from './defaults'
import { memberFields, memberOf, readType, unionParts, valueWords } from './fields'

const spec = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../../../../../${path}`, import.meta.url)), 'utf8')

describe('the inspector’s fields', () => {
  it('reads a prop’s control from its type', () => {
    expect(readType('"sm" | "md" | "lg"')).toEqual({ kind: 'choice', options: ['sm', 'md', 'lg'] })
    expect(readType('false | true')).toEqual({ kind: 'switch' })
    expect(readType('false | true | "indeterminate" | undefined')).toEqual({ kind: 'switch' })
    expect(readType('string | undefined')).toEqual({ kind: 'text' })
    expect(readType('number | undefined')).toEqual({ kind: 'number' })
    expect(readType('0 | 1 | 2 | 10')).toEqual({ kind: 'choice', options: [0, 1, 2, 10] })
    expect(readType('ReactNode')).toBe('place')
    expect(readType('(() => void) | undefined')).toBeNull()
    expect(readType('ButtonCount | undefined')).toBeNull()
    expect(unionParts('"a" | ((x: "b" | "c") => void)')).toEqual([
      '"a"',
      '((x: "b" | "c") => void)',
    ])
  })

  it('gives Button its props as controls, in its spec’s order, and no handler', () => {
    const button = memberOf(REGISTRY, 'Button')
    if (button === undefined) throw new Error('the registry has a Button')
    const { fields, places } = memberFields(button)
    const names = fields.map((field) => field.name)
    expect(names.slice(0, 3)).toEqual(['variant', 'tone', 'size'])
    expect(names).not.toContain('onClick')
    expect(names).not.toContain('count')
    expect(places).toEqual([])
    const label = fields.find((field) => field.name === 'label')
    expect(label).toMatchObject({ control: { kind: 'text' }, required: true, group: 'content' })
    expect(fields.find((field) => field.name === 'icon')?.control.kind).toBe('search')
    expect(fields.find((field) => field.name === 'aria-label')?.group).toBe('accessibility')
    expect(fields.find((field) => field.name === 'type')?.group).toBe('behaviour')
  })

  it('lists a node-typed prop as a place for other elements', () => {
    const card = memberOf(REGISTRY, 'AuthPage')
    if (card === undefined) throw new Error('the registry has an AuthPage')
    const { places } = memberFields(card)
    expect(places.map((place) => place.name)).toContain('brand')
  })

  it('reads a part’s own props, with no spec of its own', () => {
    const item = memberOf(REGISTRY, 'AppShell.NavItem')
    if (item === undefined) throw new Error('the registry has AppShell’s NavItem')
    expect(item.spec).toBeNull()
    const { fields, places } = memberFields(item)
    expect(fields.find((field) => field.name === 'current')?.control.kind).toBe('switch')
    expect(fields.find((field) => field.name === 'icon')?.control.kind).toBe('search')
    expect(places.map((place) => place.name)).toContain('end')
    expect(memberOf(REGISTRY, 'AppShell.Nothing')).toBeUndefined()
    expect(memberOf(REGISTRY, 'Nothing.NavItem')).toBeUndefined()
  })

  it('reads a member’s defaults from its spec’s API table', () => {
    const defaults = parseDefaults(spec('design/components/button.md'))
    expect(defaults.get('variant')).toBe('solid')
    expect(defaults.get('size')).toBe('md')
    expect(defaults.get('loading')).toBe('false')
    expect(defaults.has('label')).toBe(false)
  })

  it('finds a default for most props the registry types', () => {
    const button = memberOf(REGISTRY, 'Button')
    const defaults = parseDefaults(spec('design/components/button.md'))
    const choices = memberFields(button!).fields.filter((field) => field.control.kind === 'choice')
    expect(choices.every((field) => defaults.has(field.name))).toBe(true)
  })

  it('says a value in words', () => {
    expect(valueWords('sm')).toBe('Small')
    expect(valueWords('soft')).toBe('Soft')
    expect(valueWords('sort-asc')).toBe('Sort asc')
    expect(valueWords(true)).toBe('on')
    expect(valueWords(4)).toBe('4')
  })
})
