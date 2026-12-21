import { resolve } from 'node:path'

import { loadRegistry, type Registry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import {
  absentNulls,
  admitsNull,
  dataMisfit,
  describeShape,
  readDataType,
  typeAdmitsNull,
  type DataShape,
} from './data-type'

/**
 * The reader of printed types: what each form reads as, the vocabulary's named data types and
 * their arguments, values against shapes, and `null` read as a field left out. A type it cannot
 * read takes any value, so the reader is never stricter than the compiler.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = loadRegistry(ROOT)
const read = (type: string): DataShape => readDataType(type, registry.dataTypes)

describe('a printed type', () => {
  it('reads scalars, literals and unions, leaving `undefined` out', () => {
    expect(read('string')).toEqual({ kind: 'string' })
    expect(read('number | undefined')).toEqual({ kind: 'number' })
    expect(read('"up" | "down"')).toEqual({
      kind: 'union',
      parts: [
        { kind: 'literal', value: 'up' },
        { kind: 'literal', value: 'down' },
      ],
    })
    expect(read('2 | 3 | -4 | true')).toMatchObject({
      parts: [{ value: 2 }, { value: 3 }, { value: -4 }, { value: true }],
    })
    expect(read('string | null')).toEqual({
      kind: 'union',
      parts: [{ kind: 'string' }, { kind: 'null' }],
    })
  })

  it('reads lists in each of their spellings', () => {
    for (const type of [
      'string[]',
      'readonly string[]',
      'Array<string>',
      'ReadonlyArray<string>',
    ]) {
      expect(read(type), type).toEqual({ kind: 'list', item: { kind: 'string' } })
    }
    expect(read('(SelectOption | SelectOptionGroup)[]')).toMatchObject({
      kind: 'list',
      item: { kind: 'union', parts: [{ name: 'SelectOption' }, { name: 'SelectOptionGroup' }] },
    })
  })

  it('reads an object type written out, with optional fields and methods', () => {
    expect(
      read('{ id: string; count?: number; readonly done: boolean, label(x: string): string }'),
    ).toEqual({
      kind: 'object',
      fields: [
        { name: 'id', optional: false, shape: { kind: 'string' } },
        { name: 'count', optional: true, shape: { kind: 'number' } },
        { name: 'done', optional: false, shape: { kind: 'boolean' } },
        { name: 'label', optional: false, shape: { kind: 'function' } },
      ],
    })
    expect(read('Readonly<Record<string, string | number | null>>')).toEqual({
      kind: 'object',
      fields: [],
      rest: { kind: 'union', parts: [{ kind: 'string' }, { kind: 'number' }, { kind: 'null' }] },
    })
    expect(read("Record<'a' | 'b', number>")).toMatchObject({
      fields: [{ name: 'a' }, { name: 'b' }],
    })
  })

  it('reads the vocabulary’s data types with their arguments', () => {
    const column = read('DataTableColumn<{ id: string }>[]')
    expect(column).toMatchObject({
      kind: 'list',
      item: { kind: 'object', name: 'DataTableColumn' },
    })
    const fields = (column as unknown as { item: { fields: { name: string; shape: DataShape }[] } })
      .item.fields
    expect(fields.find((field) => field.name === 'cell')?.shape).toEqual({ kind: 'function' })
    expect(fields.find((field) => field.name === 'header')?.shape).toEqual({ kind: 'string' })
    expect(read('MenuEntry')).toMatchObject({ kind: 'union' })
    // A type parameter with no argument is nothing the reader knows.
    expect(read('Row[]')).toEqual({ kind: 'list', item: { kind: 'unknown', text: 'Row' } })
  })

  it('reads functions, nodes and what it cannot read', () => {
    expect(read('(row: Row) => string')).toEqual({ kind: 'function' })
    expect(read('((value: string) => void) | undefined')).toEqual({ kind: 'function' })
    expect(read('<T>(value: T) => void')).toEqual({ kind: 'function' })
    expect(read('ReactNode')).toEqual({ kind: 'node' })
    expect(read('keyof Row & string')).toEqual({ kind: 'string' })
    expect(read('`${number}px`')).toMatchObject({ kind: 'unknown' })
    expect(read('Ticket')).toEqual({ kind: 'unknown', text: 'Ticket' })
    for (const broken of ['{ a: ', 'Array<', ')(', '"open', 'a b']) {
      expect(read(broken).kind, broken).toBe('unknown')
    }
  })

  it('stops at a depth for a data type that holds itself', () => {
    const tree = read('TreeItem[]')
    expect(tree.kind).toBe('list')
    expect(() => JSON.stringify(tree)).not.toThrow()
  })
})

describe('a value against a shape', () => {
  it('fits, or says where it does not and what is wanted there', () => {
    expect(dataMisfit('Open', read('string'))).toBeNull()
    expect(dataMisfit({ direction: 'up', label: '+3' }, read('StatTrend'))).toBeNull()
    expect(dataMisfit({ direction: 'sideways', label: '+3' }, read('StatTrend'))).toEqual({
      at: ['direction'],
      wants: '"up" or "down"',
      holds: 'sideways',
    })
    expect(dataMisfit({ direction: 'up' }, read('StatTrend'))).toEqual({
      at: ['label'],
      wants: 'text',
      holds: undefined,
    })
    expect(dataMisfit([{ value: 'a', label: 'A', colour: 'red' }], read('SelectOption[]'))).toEqual(
      {
        at: [0, 'colour'],
        wants: 'no field `colour`',
        holds: 'red',
      },
    )
    expect(dataMisfit('12', read('number'))).toMatchObject({ wants: 'a number' })
  })

  it('takes any value where the type cannot be read', () => {
    expect(dataMisfit({ anything: [1, 'two'] }, read('Ticket'))).toBeNull()
    expect(dataMisfit([{ id: 1 }], read('Row[]'))).toBeNull()
  })

  it('reads a null in a field that may be left out as left out', () => {
    const stat = read('StatProps')
    expect(dataMisfit({ label: 'Open', value: '18', trend: null }, stat)).toBeNull()
    expect(dataMisfit({ label: null, value: '18' }, stat)).toMatchObject({ at: ['label'] })
    expect(admitsNull(read('StatTrend'))).toBe(false)
    expect(typeAdmitsNull('EmptyStateProps | null', registry.dataTypes)).toBe(true)
    expect(typeAdmitsNull('Ticket')).toBe(true)
  })

  it('leaves those nulls out, and keeps one the type takes', () => {
    const summary = read('{ open: StatProps; note: string | null }')
    const data = { open: { label: 'Open', value: '18', trend: null }, note: null }
    expect(absentNulls(data, summary)).toEqual({ open: { label: 'Open', value: '18' }, note: null })
    const clean = { open: { label: 'Open', value: '18' }, note: 'x' }
    expect(absentNulls(clean, summary)).toBe(clean)
  })
})

describe('the words for a shape', () => {
  it('are short and plain', () => {
    expect(describeShape(read('boolean'))).toBe('true or false')
    expect(describeShape(read('"sm" | "md" | "lg"'))).toBe('"sm", "md" or "lg"')
    expect(describeShape(read('SelectOption'))).toBe('a SelectOption')
    expect(describeShape(read('StatProps["icon"]'))).toBe('anything')
  })
})
