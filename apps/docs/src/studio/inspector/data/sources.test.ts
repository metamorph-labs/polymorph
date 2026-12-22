import {
  applyAll,
  placeOf,
  type Project,
  type Screen,
  type ScreenElement,
} from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../../registry'
import { loadStarter } from '../../starter/starter'
import { memberTypes } from './DataDialog'
import { memberTypeWords } from './words'
import {
  dataSources,
  fromWritten,
  inputSources,
  mayShowData,
  shapeAt,
  sourceValue,
  toWritten,
  valueAt,
  withValueAt,
  writeSource,
} from './sources'

/**
 * Where an element's data comes from and how a change to it is written, over the starter
 * project's inbox: rows and columns bound to the screen's data, a stat's label bound to a path
 * inside an input, and a select's options the element holds itself.
 */

const starter: Project = await loadStarter()
const INBOX = 'scr_inbox000'
const DEFAULT = 'st_ic97vaku'
const inbox = (project: Project = starter): Screen => project.screens[INBOX] as Screen
const element = (id: string, screen = inbox()): ScreenElement =>
  placeOf(screen.root, id)?.node as ScreenElement

describe('plain data and the way a prop holds it', () => {
  it('reads a structured object as data, and nothing that holds an element or a binding', () => {
    const written = toWritten([{ label: 'Open', value: 'open' }])
    expect(written).toEqual([{ $object: { label: 'Open', value: 'open' } }])
    expect(fromWritten(written)).toEqual([{ label: 'Open', value: 'open' }])
    expect(fromWritten({ $: 'tickets' })).toBeUndefined()
    expect(fromWritten({ $object: { action: { id: 'n_x0000000', component: 'Button' } } })).toBe(
      undefined,
    )
  })

  it('reads and writes a value at a path, making what is missing', () => {
    const data = { summary: { open: { label: 'Open' } }, rows: [{ id: 'a' }, { id: 'b' }] }
    expect(valueAt(data, ['summary', 'open', 'label'])).toBe('Open')
    expect(valueAt(data, ['rows', '1', 'id'])).toBe('b')
    expect(withValueAt(data, ['summary', 'urgent', 'label'], 'Urgent')).toEqual({
      summary: { open: { label: 'Open' }, urgent: { label: 'Urgent' } },
      rows: data.rows,
    })
    expect(withValueAt(data, ['rows', '0'], undefined)['rows']).toEqual([{ id: 'b' }])
    expect(data.summary).toEqual({ open: { label: 'Open' } })
  })
})

describe('an element’s sources', () => {
  it('are a table’s rows and columns, bound to the screen’s data and typed by its inputs', () => {
    const sources = dataSources(inbox(), element('n_tickettb'), REGISTRY)
    expect(sources.map((source) => [source.kind, source.label])).toEqual([
      ['state', 'Columns'],
      ['state', 'Data'],
      ['state', 'Loading'],
      ['state', 'Sort'],
    ])
    const rows = sources[1]!
    expect(rows.shape.kind).toBe('list')
    expect(shapeAt(rows.shape, ['0', 'status'])).toEqual({ kind: 'string' })
    expect((sourceValue(inbox(), rows, DEFAULT) as unknown[]).length).toBeGreaterThan(2)
  })

  it('are a path inside an input, typed by the input’s type there', () => {
    const [label] = dataSources(inbox(), element('n_41ealv92'), REGISTRY)
    expect(label).toMatchObject({
      kind: 'state',
      label: 'Footer',
      path: ['summary', 'open', 'footer'],
    })
    const all = dataSources(inbox(), element('n_41ealv92'), REGISTRY)
    const value = all.find((source) => source.label === 'Value')!
    expect(value.shape).toEqual({ kind: 'string' })
    expect(sourceValue(inbox(), value, DEFAULT)).toEqual(expect.any(String))
  })

  it('are options an element holds itself, written into the element', () => {
    const screen = inbox()
    const select = element('n_7nxp475r')
    const held: Screen = {
      ...screen,
      root: JSON.parse(
        JSON.stringify(screen.root).replace(
          '"options":{"$":"statusOptions"}',
          '"options":[{"$object":{"label":"Open","value":"open"}}]',
        ),
      ) as Screen['root'],
    }
    const own = element('n_7nxp475r', held)
    expect(mayShowData(held, own)).toBe(true)
    const [options] = dataSources(held, own, REGISTRY)
    expect(options).toMatchObject({
      kind: 'prop',
      prop: 'options',
      value: [{ label: 'Open', value: 'open' }],
    })
    const ops = writeSource(held, options!, [{ label: 'Closed', value: 'closed' }], {
      states: [],
      element: own,
    })
    expect(ops).toEqual([
      {
        type: 'element.setProp',
        screen: INBOX,
        id: select.id,
        name: 'options',
        value: [{ $object: { label: 'Closed', value: 'closed' } }],
      },
    ])
  })

  it('leave out actions, and a list an element repeats over is its source', () => {
    const screen = inbox()
    expect(inputSources(screen, REGISTRY).map((source) => source.label)).not.toContain(
      'onNewTicket',
    )
    const repeated: Screen = {
      ...screen,
      root: {
        id: 'n_list0000',
        component: 'Stack',
        children: [
          {
            $each: 'tickets',
            as: 'ticket',
            element: { id: 'n_item0000', component: 'Text', children: [{ $: 'ticket.subject' }] },
          },
        ],
      } as Screen['root'],
    }
    const item = { id: 'n_item0000', component: 'Text', children: [] } as ScreenElement
    expect(mayShowData(repeated, item)).toBe(true)
    expect(dataSources(repeated, item, REGISTRY)).toMatchObject([
      { kind: 'state', path: ['tickets'], label: 'Tickets (the list this repeats over)' },
    ])
  })
})

describe('a change to state data', () => {
  it('is written into the states named, and the checker takes it', () => {
    const rows = dataSources(inbox(), element('n_tickettb'), REGISTRY)[1]!
    const ops = writeSource(inbox(), rows, [], { states: [DEFAULT, 'st_jlwffxfz'] })
    expect(ops.map((op) => op.type)).toEqual(['state.set', 'state.set'])
    const result = applyAll(starter, ops, { registry: REGISTRY })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(sourceValue(inbox(result.project), rows, DEFAULT)).toEqual([])
  })

  it('fills what a group of fields needs and leaves out from samples, so it is typed a field at a time', () => {
    const summary = inputSources(inbox(), REGISTRY).find((source) => source.label === 'Summary')!
    const ops = writeSource(
      inbox(),
      summary,
      { open: { label: 'Open now' } },
      { states: [DEFAULT] },
    )
    const result = applyAll(starter, ops, { registry: REGISTRY })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const written = sourceValue(inbox(result.project), summary, DEFAULT) as Record<
      string,
      Record<string, unknown>
    >
    expect(Object.keys(written).sort()).toEqual(['open', 'response', 'solved', 'urgent'])
    expect(written['open']?.['label']).toBe('Open now')
    expect(typeof written['open']?.['value']).toBe('string')
    // A field the type may leave out stays out.
    expect('trend' in written['open']!).toBe(false)
  })

  it('that does not fit the type is refused by the checker with the field it does not fit', () => {
    const rows = dataSources(inbox(), element('n_tickettb'), REGISTRY)[1]!
    const ops = writeSource(inbox(), rows, [{ id: 3 }], { states: [DEFAULT] })
    const result = applyAll(starter, ops, { registry: REGISTRY })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.faults[0]?.message).toContain('`tickets[0].id`')
  })
})

describe('the kinds of data made for an element', () => {
  const words = (held?: Parameters<typeof memberTypes>[1]) =>
    memberTypes(REGISTRY, held).map((each) => memberTypeWords(each.type, each.list))

  it('leaves out what a product sets in code, and names each list in the plural', () => {
    const offered = words()
    expect(offered).toContain('Chart data')
    expect(offered).toContain('List of timeline events')
    expect(offered).toContain('List of chart series')
    expect(offered).toContain('List of radar axes')
    expect(offered.filter((each) => /messages$|patch$/.test(each))).toEqual([])
  })

  it('keeps the kind the data has already', () => {
    expect(words({ kind: 'member', type: 'BoardMessages', list: false })).toContain(
      'Board messages',
    )
  })
})
