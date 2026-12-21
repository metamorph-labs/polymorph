import { readDataType } from '@polymorph/spec/validate'
import { describe, expect, it } from 'vitest'

import type { Project, Screen } from './model'
import { counterIds, REGISTRY, starterProject } from './ops.fixture'
import { applyAll, newElement, type Operation } from './ops'
import { newElementWithData, sampleData, SAMPLE_ROW_TYPE, TYPES_MODULE } from './samples'

/**
 * A new element that starts with sample data: every member of the vocabulary can be put on a
 * screen, the ones that need data or a handler through inputs of the screen, its states' data and
 * its actions, all in one lawful group with the insert.
 */

const ctx = { registry: REGISTRY }
const WELCOME = 'scr_welcome0'

/** The group that puts a new element of `member` first in the welcome screen's stack. */
function placed(
  project: Project,
  member: string,
  start = 90_000,
  screen = WELCOME,
  parent = 'n_welcome0',
) {
  const made = newElementWithData(project, screen, member, REGISTRY, { newId: counterIds(start) })
  if (!made.ok) return { made, result: null }
  const insert: Operation = {
    type: 'element.insert',
    screen,
    parent,
    index: 0,
    node: made.element,
  }
  return { made, result: applyAll(project, [...made.ops, insert], ctx) }
}

const screenOf = (project: Project, id = WELCOME): Screen => project.screens[id] as Screen

describe('every member', () => {
  it('can be put on a screen, with sample data where it needs data or a handler', () => {
    const start = starterProject()
    const refused: string[] = []
    let needed = 0
    for (const member of REGISTRY.components) {
      if (!newElement(member.name, REGISTRY).ok) needed += 1
      const { made, result } = placed(start, member.name)
      if (!made.ok || result === null || !result.ok) {
        refused.push(
          `${member.name}: ${JSON.stringify(made.ok ? (result as { faults: unknown }).faults : made.faults)}`,
        )
        continue
      }
    }
    expect(refused).toEqual([])
    // The members a plain new element cannot be made of, which this path exists for.
    expect(needed).toBeGreaterThan(60)
  })
})

describe('a member that needs a list', () => {
  it('binds it to a new input, imports its type and fills it in every state', () => {
    const { made, result } = placed(starterProject(), 'Select')
    expect(made.ok && result?.ok).toBe(true)
    if (!made.ok || result === null || !result.ok) return
    expect(made.element.props?.['options']).toEqual({ $: 'selectOptions' })
    const screen = screenOf(result.project)
    expect(screen.inputs.at(-1)).toEqual({
      name: 'selectOptions',
      type: '(SelectOption | SelectOptionGroup)[]',
    })
    expect(screen.types?.[TYPES_MODULE]).toEqual(['SelectOption', 'SelectOptionGroup'])
    for (const state of screen.states ?? []) {
      expect(state.data['selectOptions']).toEqual([
        { label: 'First', value: 'first' },
        { label: 'Second', value: 'second' },
        { label: 'Third', value: 'third' },
      ])
    }
  })

  it('takes a free name when the screen already has it, and keeps the data each state had', () => {
    const once = placed(starterProject(), 'Select').result
    if (once === null || !once.ok) throw new Error('the first Select was refused')
    const { made, result } = placed(once.project, 'Select', 91_000)
    expect(made.ok && made.inputs).toEqual(['selectOptions2'])
    const states = screenOf(result?.ok ? result.project : once.project).states ?? []
    expect(states.map((state) => Object.keys(state.data).sort())).toEqual([
      ['selectOptions', 'selectOptions2', 'signedIn'],
      ['selectOptions', 'selectOptions2', 'signedIn'],
    ])
  })

  it('adds a Default state to hold the data on a screen with none', () => {
    const plain: Screen = {
      spec: 'polymorph-screen/1',
      id: 'scr_plain000',
      name: 'PlainView',
      purpose: 'A screen with no states yet.',
      inputs: [],
      root: { id: 'n_plain000', component: 'Stack', children: [] },
    }
    const added = applyAll(starterProject(), [{ type: 'screen.add', screen: plain }], ctx)
    if (!added.ok) throw new Error('the plain screen was refused')
    const { made, result } = placed(added.project, 'RadioGroup', 90_000, plain.id, 'n_plain000')
    expect(made.ok).toBe(true)
    expect(result?.ok ? screenOf(result.project, plain.id).states : result?.faults).toEqual([
      {
        id: expect.stringMatching(/^st_/),
        name: 'Default',
        data: { radioGroupOptions: expect.any(Array) },
      },
    ])
  })
})

describe('a member whose props agree', () => {
  it('gives a table rows, columns and a key that read one row type', () => {
    const { made, result } = placed(starterProject(), 'DataTable')
    expect(made.ok && result?.ok).toBe(true)
    if (!made.ok || result === null || !result.ok) return
    const inputs = screenOf(result.project).inputs
    expect(inputs.slice(-3)).toEqual([
      { name: 'dataTableColumns', type: `DataTableColumn<${SAMPLE_ROW_TYPE}>[]` },
      { name: 'dataTableRows', type: `${SAMPLE_ROW_TYPE}[]` },
      { name: 'getRowId', type: `(row: ${SAMPLE_ROW_TYPE}) => string` },
    ])
    expect(made.element.props).toMatchObject({
      label: 'DataTable',
      emptyState: { $object: { title: 'Nothing here yet' } },
      getRowId: { $: 'getRowId' },
    })
  })

  it('gives a chart rows that hold the keys its axis and series name', () => {
    const { made, result } = placed(starterProject(), 'BarChart')
    if (!made.ok || result === null || !result.ok) throw new Error('BarChart was refused')
    const state = screenOf(result.project).states?.[0]
    expect(made.element.props?.['x']).toEqual({ $object: { key: 'month' } })
    const rows = state?.data['barChartRows'] as Record<string, unknown>[]
    const series = state?.data['barChartSeries'] as { key: string }[]
    for (const row of rows) {
      expect(Object.keys(row).sort()).toEqual(['month', ...series.map((each) => each.key)].sort())
    }
  })
})

describe('a member that needs a handler', () => {
  it('binds it to a new action of the screen', () => {
    const { made, result } = placed(starterProject(), 'ConfirmDialog')
    expect(made.ok && made.element.props?.['onConfirm']).toEqual({ $: 'onConfirm' })
    expect(result?.ok && screenOf(result.project).inputs.at(-1)).toEqual({
      name: 'onConfirm',
      type: '() => void | Promise<void>',
    })
  })

  it('writes items that hold a handler in the prop, each bound to one action', () => {
    const { made, result } = placed(starterProject(), 'Menu')
    expect(result?.ok).toBe(true)
    if (!made.ok) return
    const items = made.element.props?.['items'] as { $object: Record<string, unknown> }[]
    expect(items).toHaveLength(3)
    expect(items[0]).toEqual({ $object: { label: 'First', onSelect: { $: 'onMenuSelect' } } })
    expect(made.inputs).toEqual(['onMenuSelect'])
  })

  it('binds the handler a member’s default form requires, which the registry reads as optional', () => {
    const { made } = placed(starterProject(), 'CursorPagination')
    expect(made.ok && made.inputs).toEqual(['onNext', 'onPrevious'])
  })

  it('needs nothing for a member a design can write, which is made as `newElement` makes it', () => {
    const made = newElementWithData(starterProject(), WELCOME, 'Button', REGISTRY)
    expect(made.ok && made.ops).toEqual([])
  })

  it('is refused for a screen the project does not hold', () => {
    expect(newElementWithData(starterProject(), 'scr_missing0', 'Select', REGISTRY)).toEqual({
      ok: false,
      faults: [{ path: 'screen', message: 'the project has no such screen' }],
    })
  })
})

describe('a sample', () => {
  it('fills what a type requires, with words by the field it fills', () => {
    const shape = readDataType('PlanStep[]', REGISTRY.dataTypes)
    const steps = sampleData(shape, { name: 'steps' }) as { id: string; title: string }[]
    expect(steps.map((step) => step.id)).toEqual(['first', 'second', 'third'])
    expect(sampleData(readDataType('number', REGISTRY.dataTypes), { name: 'count' })).toBe(12)
    expect(sampleData(readDataType('Ticket', REGISTRY.dataTypes))).toBeUndefined()
    // A list whose items cannot be written holds none.
    expect(sampleData(readDataType('EventCalendarEvent[]', REGISTRY.dataTypes))).toEqual([])
  })
})
