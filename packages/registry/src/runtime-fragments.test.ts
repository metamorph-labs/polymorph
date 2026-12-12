import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { loadRegistry } from './cache'
import {
  renderElementsVocabularyLoader,
  renderReactScreenMembers,
  renderVocabularyModule,
  vocabularyCatalogue,
  vocabularyFragment,
} from './runtime-fragments'
import { compactTable, expandTable } from './screen-table'

/**
 * The run-time vocabulary's fragments: one module for each member, a
 * catalogue of every member's name, the React members a host selects from and
 * the elements' loader. `pnpm registry` writes them, so each file on disk is
 * what its generator renders from the registry as it is now.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry = loadRegistry(ROOT)
const table = expandTable(compactTable(registry))
const names = [
  ...table.components.map(({ name }) => name),
  ...table.exceptions.primitives.map(({ name }) => name),
]
const read = (file: string) => readFileSync(resolve(ROOT, file), 'utf8')

describe('a member’s fragment', () => {
  it('holds that member alone, with its props', () => {
    const fragment = vocabularyFragment(table, 'Button')
    expect(fragment.components.map(({ name }) => name)).toEqual(['Button'])
    expect(fragment.exceptions.primitives).toEqual([])
    expect(fragment.components[0]?.props.map(({ name }) => name)).toContain('label')
    expect(fragment.icons).toEqual({ roles: [], trailing: [] })
  })

  it('holds the data types its props name, and the types those name, and no other', () => {
    const all = new Set((table.dataTypes ?? []).map(({ name }) => name))
    for (const name of names) {
      const fragment = vocabularyFragment(table, name)
      const types = fragment.dataTypes ?? []
      const held = new Set(types.map((type) => type.name))
      expect(held.size, name).toBe(types.length)
      for (const type of held) expect(all.has(type), `${name}: ${type}`).toBe(true)
    }
    // Some member reaches a data type, and none reaches every one.
    const sizes = names.map((name) => vocabularyFragment(table, name).dataTypes?.length ?? 0)
    expect(Math.max(...sizes)).toBeGreaterThan(0)
    expect(Math.max(...sizes)).toBeLessThan(table.dataTypes?.length ?? 0)
  })

  it('is a primitive’s when the name is one', () => {
    const [primitive] = table.exceptions.primitives
    expect(primitive).toBeDefined()
    const fragment = vocabularyFragment(table, primitive?.name as string)
    expect(fragment.components).toEqual([])
    expect(fragment.exceptions.primitives.map(({ name }) => name)).toEqual([primitive?.name])
  })

  it('refuses a name the table does not hold', () => {
    expect(() => vocabularyFragment(table, 'Buton')).toThrow('no run-time member called Buton')
  })
})

describe('the catalogue', () => {
  it('names every member and primitive, and holds no prop, purpose or data type', () => {
    const catalogue = vocabularyCatalogue(table)
    expect(catalogue.components.map(({ name }) => name)).toEqual(
      table.components.map(({ name }) => name),
    )
    expect(catalogue.exceptions.primitives.map(({ name }) => name)).toEqual(
      table.exceptions.primitives.map(({ name }) => name),
    )
    for (const entry of [...catalogue.components, ...catalogue.exceptions.primitives]) {
      expect(entry.props, entry.name).toEqual([])
      expect(entry.purpose, entry.name).toBe('')
    }
    for (const entry of catalogue.components) {
      for (const part of entry.parts) expect(part.props, `${entry.name}.${part.name}`).toEqual([])
    }
    expect(catalogue.dataTypes).toEqual([])
    expect(catalogue.icons).toEqual(table.icons)
  })
})

describe('the generated files are what the generators render now', () => {
  it('the catalogue', () => {
    expect(read('packages/screen/src/vocabulary-catalogue.gen.ts')).toBe(
      renderVocabularyModule(vocabularyCatalogue(table), 'CATALOGUE'),
    )
  })

  it('a fragment for each member, and no other file', () => {
    const directory = 'packages/screen/src/vocabulary-members'
    expect(readdirSync(resolve(ROOT, directory)).sort()).toEqual(
      names.map((name) => `${name}.gen.ts`).sort(),
    )
    for (const name of names) {
      expect(read(`${directory}/${name}.gen.ts`), name).toBe(
        renderVocabularyModule(vocabularyFragment(table, name), 'VOCABULARY', '../members'),
      )
    }
  })

  it('the React members a host selects from, each from a source file that exists', () => {
    const rendered = renderReactScreenMembers(registry, table)
    expect(read('packages/react-ui/src/screen.gen.ts')).toBe(rendered)
    const sources = [...rendered.matchAll(/ from "(\.\/[^"]+)"/g)].map((match) => match[1])
    expect(sources.length).toBeGreaterThan(0)
    for (const source of sources) {
      const file = resolve(ROOT, 'packages/react-ui/src', source as string)
      expect(existsSync(`${file}.tsx`) || existsSync(`${file}.ts`), source).toBe(true)
    }
  })

  it('the elements’ loader, which names a fragment for each member', () => {
    const rendered = renderElementsVocabularyLoader(table)
    expect(read('packages/elements-ui/src/screen/vocabulary.gen.ts')).toBe(rendered)
    for (const name of names) {
      expect(rendered).toContain(`"@polymorph/screen/vocabulary/${name}"`)
    }
  })
})
