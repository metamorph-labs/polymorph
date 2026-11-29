import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../registry'
import { queryFor, testingReference } from './testing'

/**
 * The testing page's reference, read from each member's behaviour contract. It holds a row for
 * exactly the members whose contract states a role, and each row says what the statements say.
 */

const reference = testingReference(REGISTRY.components)
const row = (member: string) => reference.rows.find((each) => each.member === member)

describe('the testing reference', () => {
  it('has a row for each member whose contract states a role, and lists the rest', () => {
    const stated = REGISTRY.components
      .filter((component) => component.behaviour.some((statement) => statement.kind === 'role'))
      .map((component) => component.name)

    expect(reference.rows.map((each) => each.member)).toEqual(stated)
    expect([...reference.rows.map((each) => each.member), ...reference.unstated].sort()).toEqual(
      REGISTRY.components.map((component) => component.name).sort(),
    )
  })

  it('reads a select as a combobox that opens a listbox', () => {
    const select = row('Select')

    expect(select?.parts).toEqual([
      { part: 'trigger', role: 'combobox', name: null, when: null },
      { part: 'panel', role: 'listbox', name: null, when: 'open' },
    ])
    expect(select?.drives).toContainEqual({ input: 'Enter', effect: 'opens' })
    expect(select?.drives).toContainEqual({ input: 'Escape', effect: 'closes' })
    expect(select?.focus).toEqual({ opens: 'option', closes: 'trigger' })
  })

  it('takes a part’s name from the statement that names it', () => {
    const named = reference.rows.flatMap((each) => each.parts).filter((part) => part.name !== null)
    const statements = REGISTRY.components.flatMap((component) =>
      component.behaviour.filter((statement) => statement.kind === 'name'),
    )

    expect(named.length).toBeGreaterThan(0)
    for (const part of named) {
      expect(statements.some((statement) => statement.part === part.part)).toBe(true)
    }
  })

  it('lists each key once for each effect and part, however many entries state it', () => {
    for (const each of reference.rows) {
      const ids = each.drives.map((drive) => `${drive.input} ${drive.effect} ${drive.on ?? ''}`)
      expect(new Set(ids).size, each.member).toBe(ids.length)
    }
  })

  it('writes the query a test finds a part with', () => {
    expect(queryFor({ part: 'trigger', role: 'combobox', name: null, when: null })).toBe(
      "getByRole('combobox')",
    )
    expect(queryFor({ part: 'panel', role: 'dialog', name: { prop: 'title' }, when: 'open' })).toBe(
      "getByRole('dialog', { name: title })",
    )
    expect(queryFor({ part: 'root', role: 'button', name: 'content', when: null })).toBe(
      "getByRole('button', { name: text })",
    )
  })
})
