import { describe, expect, it } from 'vitest'

import type { Project, Screen, ScreenElement } from './model'
import { applyAll, type Operation } from './ops'
import { counterIds, REGISTRY, starterProject } from './ops.fixture'
import { placeOf } from './places'
import { TYPES_MODULE } from './samples'
import {
  actionsForProp,
  addCase,
  addCaseFrom,
  besideChoice,
  addData,
  changeCase,
  changeData,
  chooseElement,
  dataForProp,
  dataPaths,
  dataUses,
  deciders,
  formAround,
  readDataKind,
  removeData,
  removeDrawn,
  renameItem,
  repeatElement,
  repeatFromWords,
  stopChoosing,
  stopRepeating,
  typeForProp,
  writeDataKind,
  type DataKind,
} from './screen-data'

/**
 * A screen's data as a designer changes it: each change is a group of operations the project's
 * check takes, and undoing the group gives back the project it started from.
 */

const ctx = { registry: REGISTRY }
const WELCOME = 'scr_welcome0'
const TYPES = REGISTRY.dataTypes ?? []

const TICKETS = [
  { id: 'a', subject: 'Late parcel', isOpen: true },
  { id: 'b', subject: 'Refund', isOpen: false },
]
const TICKET_TYPE = '{ id: string; subject: string; isOpen: boolean }[]'

/** The project after a group of operations, which must be taken and must undo. */
function after(project: Project, ops: readonly Operation[]): Project {
  const done = applyAll(project, ops, ctx)
  if (!done.ok) throw new Error(done.faults.map((fault) => fault.message).join('; '))
  const back = applyAll(done.project, done.inverse, ctx)
  expect(back.ok && back.project.screens).toEqual(project.screens)
  return done.project
}

const built = (
  made: { ok: true; ops: Operation[] } | { ok: false; faults: { message: string }[] },
) => {
  if (!made.ok) throw new Error(made.faults.map((fault) => fault.message).join('; '))
  return made.ops
}

const screenOf = (project: Project): Screen => project.screens[WELCOME] as Screen
const element = (project: Project, id: string) =>
  placeOf(screenOf(project).root, id)?.node as ScreenElement

/** The welcome screen with a list of tickets, a status and two actions. */
function withData(): Project {
  let project = starterProject()
  for (const data of [
    { name: 'tickets', type: TICKET_TYPE, value: TICKETS },
    { name: 'status', type: "'open' | 'solved'", value: 'open' },
    { name: 'onOpen', type: '(id: string) => void' },
    { name: 'onStart', type: '() => void' },
  ]) {
    project = after(project, addData(screenOf(project), data, REGISTRY, counterIds(5000)))
  }
  return project
}

describe('kinds', () => {
  const kinds: [string, DataKind][] = [
    ['string', { kind: 'words' }],
    ['string | null', { kind: 'words', empty: true }],
    ['number', { kind: 'number' }],
    ['boolean', { kind: 'yes-no' }],
    ['string[]', { kind: 'words-list' }],
    ["'open' | 'solved'", { kind: 'one-of', options: ['open', 'solved'] }],
    [
      TICKET_TYPE,
      {
        kind: 'list',
        fields: [
          { name: 'id', kind: 'words' },
          { name: 'subject', kind: 'words' },
          { name: 'isOpen', kind: 'yes-no' },
        ],
      },
    ],
    ['{ open: number }', { kind: 'group', fields: [{ name: 'open', kind: 'number' }] }],
    ['TimelineEvent[]', { kind: 'member', type: 'TimelineEvent', list: true }],
    ['ChartDatum[]', { kind: 'member', type: 'ChartDatum', list: true }],
    ['() => void', { kind: 'action', tells: [] }],
    ['(text: string) => void', { kind: 'action', tells: [{ name: 'text', kind: 'words' }] }],
    [
      '(id: string, count: number) => void',
      {
        kind: 'action',
        tells: [
          { name: 'id', kind: 'words' },
          { name: 'count', kind: 'number' },
        ],
      },
    ],
  ]

  it.each(kinds)('reads %s and writes it back', (type, kind) => {
    expect(readDataKind(type, TYPES)).toEqual(kind)
    expect(writeDataKind(kind)).toBe(type)
  })

  it('reads no kind where one would lose part of the type', () => {
    for (const type of [
      'DataTableColumn<{ id: string }>[]',
      '{ open: StatProps }',
      '(row: { id: string }) => string',
      'Ticket[]',
      'string | number',
    ]) {
      expect(readDataKind(type, TYPES), type).toBeNull()
    }
  })
})

describe('the screen’s data', () => {
  it('adds data to every state, and the types it names', () => {
    const start = starterProject()
    const next = after(
      start,
      addData(screenOf(start), { name: 'history', type: 'TimelineEvent[]', value: [] }, REGISTRY),
    )
    expect(screenOf(next).types?.[TYPES_MODULE]).toEqual(['TimelineEvent'])
    expect(screenOf(next).states?.map((state) => state.data['history'])).toEqual([[], []])
    const gone = after(next, built(removeData(next, screenOf(next), ['history'], REGISTRY)))
    expect(screenOf(gone)).toEqual(screenOf(start))
  })

  it('gives a screen with no states one to hold a value', () => {
    const start = starterProject()
    const { states: _states, ...bare } = screenOf(start)
    const ops = addData(
      bare as Screen,
      { name: 'email', type: 'string', value: 'ada@example.com' },
      REGISTRY,
      counterIds(),
    )
    expect(ops.at(-1)).toMatchObject({
      type: 'state.add',
      state: { name: 'Default', data: { email: 'ada@example.com' } },
    })
  })

  it('says what uses each piece, and takes out only what nothing uses', () => {
    let project = withData()
    project = after(project, [
      {
        type: 'element.setProp',
        screen: WELCOME,
        id: 'n_start000',
        name: 'onClick',
        value: { $: 'onStart' },
      },
    ])
    expect(dataUses(project, screenOf(project)).get('onStart')).toEqual([
      { how: 'runs', element: 'n_start000', component: 'Button', prop: 'onClick' },
    ])
    expect(removeData(project, screenOf(project), ['onStart'], REGISTRY).ok).toBe(false)
    const gone = after(project, built(removeData(project, screenOf(project), ['status'], REGISTRY)))
    expect(screenOf(gone).inputs.map((input) => input.name)).not.toContain('status')
  })

  it('renames data and its fields wherever they are read, and keeps what still fits', () => {
    let project = withData()
    project = after(
      project,
      built(repeatElement(screenOf(project), 'n_heading0', 'tickets', REGISTRY)),
    )
    project = after(project, [
      {
        type: 'element.setChildren',
        screen: WELCOME,
        id: 'n_heading0',
        children: [{ $: 'ticket.subject' }],
      },
    ])
    project = after(
      project,
      built(
        changeData(
          project,
          screenOf(project),
          'tickets',
          {
            name: 'cases',
            type: '{ id: string; title: string; replies: number }[]',
            fields: { subject: 'title' },
          },
          REGISTRY,
        ),
      ),
    )
    expect(formAround(screenOf(project).root, 'n_heading0')).toMatchObject({
      form: { $each: 'cases', as: 'ticket', key: 'id' },
    })
    expect(element(project, 'n_heading0').children).toEqual([{ $: 'ticket.title' }])
    expect(screenOf(project).states?.[0]?.data['cases']).toEqual([
      { id: 'a', title: 'Late parcel', replies: 1 },
      { id: 'b', title: 'Refund', replies: 2 },
    ])
    expect(screenOf(project).states?.[0]?.data).not.toHaveProperty('tickets')
  })

  it('refuses a name the screen has given', () => {
    const project = withData()
    expect(changeData(project, screenOf(project), 'status', { name: 'tickets' }, REGISTRY).ok).toBe(
      false,
    )
  })
})

describe('what an element can show', () => {
  it('offers only data a prop takes, and the item of a list only inside it', () => {
    let project = withData()
    const paths = () =>
      dataForProp(
        screenOf(project),
        element(project, 'n_heading0'),
        { type: 'ReactNode' },
        REGISTRY,
      ).map((each) => each.path)
    expect(paths()).toEqual(['status'])
    project = after(
      project,
      built(repeatElement(screenOf(project), 'n_heading0', 'tickets', REGISTRY)),
    )
    expect(paths()).toEqual(['ticket.id', 'ticket.subject', 'status'])
    expect(
      dataForProp(
        screenOf(project),
        element(project, 'n_heading0'),
        { type: 'boolean | undefined' },
        REGISTRY,
      ).map((each) => each.path),
    ).toEqual(['ticket.isOpen', 'signedIn'])
    expect(
      dataPaths(screenOf(project), 'n_actions0', REGISTRY).some((each) => each.from === 'item'),
    ).toBe(false)
  })

  it('offers a chart its points, and a table’s row event an action that takes a row', () => {
    let project = withData()
    for (const data of [
      { name: 'days', type: 'ChartDatum[]' },
      { name: 'onRow', type: '(row: { id: string }) => void' },
    ]) {
      project = after(project, addData(screenOf(project), data, REGISTRY))
    }
    expect(screenOf(project).types?.[TYPES_MODULE]).toEqual(['ChartDatum'])
    const of = (component: string, name: string) =>
      REGISTRY.components
        .find((each) => each.name === component)
        ?.props.find((each) => each.name === name) as { type: string }
    expect(
      dataForProp(
        screenOf(project),
        { id: 'n_heading0', component: 'BarChart' },
        of('BarChart', 'data'),
        REGISTRY,
      ).map((each) => each.path),
    ).toEqual(['days'])
    const table: ScreenElement = { id: 'n_table000', component: 'DataTable', props: {} }
    const screen = screenOf(project)
    const withTable = { ...screen, root: { ...screen.root, children: [table] } } as Screen
    expect(
      actionsForProp(withTable, 'n_table000', of('DataTable', 'onRowClick'), REGISTRY).map(
        (each) => each.name,
      ),
    ).toContain('onRow')
  })

  it('types new data by the prop it fills', () => {
    const project = withData()
    const table: ScreenElement = {
      id: 'n_table000',
      component: 'DataTable',
      props: { data: { $: 'tickets' } },
    }
    const prop = (component: string, name: string) => {
      const found = REGISTRY.components
        .find((member) => member.name === component)
        ?.props.find((each) => each.name === name)
      if (found === undefined) throw new Error(`${component} has no ${name}`)
      return found
    }
    const typed = (element: ScreenElement, name: string) =>
      typeForProp(screenOf(project), element, prop(element.component, name), REGISTRY)
    expect(typed(table, 'columns')).toBe(
      'DataTableColumn<{ id: string; subject: string; isOpen: boolean }>[]',
    )
    expect(
      dataForProp(screenOf(project), table, prop('DataTable', 'data'), REGISTRY).map(
        (each) => each.path,
      ),
    ).toEqual(['tickets'])
    const of = (component: string): ScreenElement => ({ id: 'n_one00000', component })
    expect(typed(of('Input'), 'value')).toBe('string')
    expect(typed(of('Switch'), 'checked')).toBe('boolean')
    expect(typed(of('Badge'), 'tone')).toMatch(/^'\w+'( \| '\w+')+$/)
    expect(typed(of('Card'), 'trailing')).toBe('string')
  })

  it('offers an event the actions it can run, and what of the item to tell them', () => {
    let project = withData()
    const click = {
      type: '((event: MouseEvent<HTMLButtonElement, MouseEvent>) => void) | undefined',
    }
    expect(actionsForProp(screenOf(project), 'n_start000', click, REGISTRY)).toEqual([
      { name: 'onStart', tells: [] },
    ])
    project = after(
      project,
      built(repeatElement(screenOf(project), 'n_actions0', 'tickets', REGISTRY)),
    )
    expect(actionsForProp(screenOf(project), 'n_start000', click, REGISTRY)).toEqual([
      { name: 'onOpen', tells: ['ticket.id', 'ticket.subject'] },
      { name: 'onStart', tells: [] },
    ])
    expect(
      actionsForProp(
        screenOf(project),
        'n_heading0',
        { type: '((value: string) => void) | undefined' },
        REGISTRY,
      ),
    ).toEqual([
      { name: 'onOpen', tells: [] },
      { name: 'onStart', tells: [] },
    ])
  })
})

describe('repeating', () => {
  it('draws an element for each item, and once again with what the first item held', () => {
    let project = withData()
    project = after(
      project,
      built(repeatElement(screenOf(project), 'n_actions0', 'tickets', REGISTRY)),
    )
    project = after(project, [
      {
        type: 'element.setProp',
        screen: WELCOME,
        id: 'n_start000',
        name: 'label',
        value: { $: 'ticket.subject' },
      },
      {
        type: 'element.setProp',
        screen: WELCOME,
        id: 'n_start000',
        name: 'onClick',
        value: { $: 'onOpen', with: ['ticket.id'] },
      },
    ])
    project = after(project, built(renameItem(screenOf(project), 'n_actions0', 'request')))
    expect(element(project, 'n_start000').props?.['onClick']).toEqual({
      $: 'onOpen',
      with: ['request.id'],
    })
    project = after(
      project,
      built(stopRepeating(screenOf(project), 'n_actions0', 'st_signedou', REGISTRY)),
    )
    expect(formAround(screenOf(project).root, 'n_actions0')).toBeUndefined()
    expect(element(project, 'n_start000').props).toMatchObject({
      label: 'Late parcel',
      onClick: { $: 'onOpen' },
    })
  })

  it('names an item apart from the words a language has taken', () => {
    let project = starterProject()
    project = after(
      project,
      addData(screenOf(project), { name: 'cases', type: 'string[]', value: ['a'] }, REGISTRY),
    )
    const made = repeatElement(screenOf(project), 'n_heading0', 'cases', REGISTRY)
    expect(made).toMatchObject({ ok: true, as: 'casesItem' })
    after(project, built(made))
  })

  it('makes a list from the words an element shows', () => {
    let project = starterProject()
    const made = repeatFromWords(
      screenOf(project),
      'n_heading0',
      'offers',
      REGISTRY,
      counterIds(7000),
    )
    project = after(project, built(made))
    expect(screenOf(project).inputs.at(-1)).toEqual({
      name: 'offers',
      type: '{ id: string; heading: string }[]',
    })
    expect(element(project, 'n_heading0').children).toEqual([{ $: 'offer.heading' }])
    expect(screenOf(project).states?.[1]?.data['offers']).toEqual([
      { id: 'first', heading: 'Welcome' },
      { id: 'second', heading: 'Welcome 2' },
      { id: 'third', heading: 'Welcome 3' },
    ])
  })

  it('refuses the outermost element, one drawn from data, and one with no words', () => {
    const project = withData()
    const screen = screenOf(project)
    expect(repeatElement(screen, 'n_welcome0', 'tickets', REGISTRY).ok).toBe(false)
    expect(repeatElement(screen, 'n_heading0', 'status', REGISTRY).ok).toBe(false)
    expect(repeatFromWords(screen, 'n_actions0', 'buttons', REGISTRY).ok).toBe(false)
    const once = after(project, built(repeatElement(screen, 'n_heading0', 'tickets', REGISTRY)))
    expect(repeatElement(screenOf(once), 'n_heading0', 'tickets', REGISTRY).ok).toBe(false)
  })
})

describe('choosing', () => {
  it('draws an element for a value, another for the next, and one always', () => {
    let project = withData()
    expect(
      deciders(screenOf(project), 'n_heading0', REGISTRY).map((each) => [each.path, each.values]),
    ).toEqual([
      ['signedIn', ['true', 'false']],
      ['status', ['open', 'solved']],
    ])
    project = after(
      project,
      built(chooseElement(screenOf(project), 'n_heading0', 'status', 'open', REGISTRY)),
    )
    const other = addCase(screenOf(project), 'n_heading0', 'solved', counterIds(8000))
    project = after(project, built(other))
    const copy = (other as { id: string }).id
    expect(formAround(screenOf(project).root, copy)).toMatchObject({
      kind: 'choose',
      value: 'solved',
    })
    expect(changeCase(screenOf(project), copy, 'open').ok).toBe(false)
    project = after(project, built(stopChoosing(project, screenOf(project), copy)))
    expect(placeOf(screenOf(project).root, 'n_heading0')).toBeUndefined()
    expect(placeOf(screenOf(project).root, copy)?.seat).toEqual({ kind: 'children', index: 0 })
  })

  it('draws the element beside a chosen one for another value', () => {
    let project = withData()
    project = after(
      project,
      built(chooseElement(screenOf(project), 'n_heading0', 'signedIn', 'true', REGISTRY)),
    )
    const count = screenOf(project).root.children?.length ?? 0
    const [next] = besideChoice(screenOf(project), 'n_heading0')
    const id = next?.id as string
    project = after(project, built(addCaseFrom(screenOf(project), 'n_heading0', 'false', id)))
    expect(screenOf(project).root.children).toHaveLength(count - 1)
    expect(formAround(screenOf(project).root, id)).toMatchObject({ kind: 'choose', value: 'false' })
    expect(addCaseFrom(screenOf(project), 'n_heading0', 'false', id).ok).toBe(false)
  })

  it('removes an element drawn from data, and the form when nothing is left in it', () => {
    let project = withData()
    project = after(
      project,
      built(chooseElement(screenOf(project), 'n_heading0', 'status', 'open', REGISTRY)),
    )
    const count = screenOf(project).root.children?.length ?? 0
    project = after(project, built(removeDrawn(project, screenOf(project), 'n_heading0')))
    expect(screenOf(project).root.children).toHaveLength(count - 1)
  })
})
