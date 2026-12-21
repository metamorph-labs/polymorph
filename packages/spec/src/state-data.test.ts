import { resolve } from 'node:path'

import { loadRegistry, type Registry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import { emitScreen } from './emit'
import { validateSpec } from './lawful'
import type { ScreenSpec } from './schema'

/**
 * A screen's states are data for its inputs, and the check reads that data against the types it
 * fills: the input's own type, and the type of each prop the data is bound to. A `null` where a
 * field that may be left out takes no `null` is read as left out, and the emitted states constant
 * leaves it out. A structured object written where a prop draws something is refused with the
 * element to write instead.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = loadRegistry(ROOT)
const faultsOf = (spec: unknown) => validateSpec(registry, spec).faults

/** A screen of four Stats bound into one input, in two states. */
function summary(open: Record<string, unknown>, extra: Record<string, unknown> = {}): ScreenSpec {
  return {
    spec: 'polymorph-screen/1',
    name: 'SummaryView',
    purpose: 'The day’s open tickets as one number.',
    types: { '@polymorph/react-ui': ['StatProps'] },
    inputs: [
      { name: 'summary', type: '{ open: StatProps }' },
      { name: 'count', type: 'number' },
      { name: 'rows', type: '{ name: string; tone: "info" | "danger" }[]' },
    ],
    states: [
      { id: 'st_default1', name: 'Default', data: { summary: { open }, count: 3, ...extra } },
      { id: 'st_empty001', name: 'Empty', data: {} },
    ],
    root: {
      component: 'Stack',
      children: [
        {
          component: 'Stat',
          props: {
            label: { $: 'summary.open.label' },
            value: { $: 'summary.open.value' },
            trend: { $: 'summary.open.trend' },
          },
        },
        {
          $each: 'rows',
          as: 'row',
          element: {
            component: 'Badge',
            props: { tone: { $: 'row.tone' } },
            children: [{ $: 'row.name' }],
          },
        },
      ],
    },
  }
}

describe('a state’s data', () => {
  it('that fits every type it fills is lawful', () => {
    expect(
      faultsOf(
        summary(
          { label: 'Open', value: '18', trend: { direction: 'up', label: '+3' } },
          { rows: [{ name: 'Urgent', tone: 'danger' }] },
        ),
      ),
    ).toEqual([])
  })

  it('is read against the input’s type', () => {
    expect(faultsOf(summary({ label: 'Open', value: '18' }, { count: 'three' }))).toEqual([
      {
        path: '$.states[0].data.count',
        message:
          'the state “Default” holds `"three"` at `count`, and the input `count`, `number`, wants a number there — change the value, or leave it out',
      },
    ])
    expect(faultsOf(summary({ value: '18' }))).toEqual([
      {
        path: '$.states[0].data.summary.open.label',
        message:
          'the state “Default” leaves out `summary.open.label`, which the input `summary`, `{ open: StatProps }`, requires (text) — give it a value',
      },
    ])
  })

  it('is read against the type of each prop it is bound to, through a list’s items', () => {
    const spec = summary({ label: 'Open', value: '18' })
    spec.inputs[2] = { name: 'rows', type: '{ name: string; tone: string }[]' }
    ;(spec.states as { data: Record<string, unknown> }[])[0]!.data['rows'] = [
      { name: 'Urgent', tone: 'danger' },
      { name: 'Odd', tone: 'purple' },
    ]
    expect(faultsOf(spec)).toEqual([
      {
        path: '$.states[0].data.rows[1].tone',
        message:
          'the state “Default” holds `"purple"` at `rows[1].tone`, and `Badge`’s `tone`, which it is bound to, wants "info", "warning", "success", "accent", "danger" or "neutral" there — change the value, or leave it out',
      },
    ])
  })

  it('reads a null where an optional prop takes none as left out, and a required one as a fault', () => {
    expect(faultsOf(summary({ label: 'Open', value: '18', trend: null }))).toEqual([])
    const faults = faultsOf(summary({ label: 'Open', value: null }))
    expect(faults.map((fault) => fault.path)).toEqual(['$.states[0].data.summary.open.value'])
    expect(faults[0]?.message).toContain('wants text there')
  })

  it('leaves such a null out of the emitted states constant', async () => {
    const code = await emitScreen(summary({ label: 'Open', value: '18', trend: null }), {
      registry,
    })
    expect(code).toContain('summary: { open: { label: "Open", value: "18" } }')
    expect(code).not.toContain('trend: null')
  })
})

describe('a structured object where a prop draws something', () => {
  it('is refused, naming the element to write instead', () => {
    const spec: ScreenSpec = {
      spec: 'polymorph-screen/1',
      name: 'ThreadView',
      purpose: 'A conversation with nothing in it yet.',
      inputs: [],
      root: {
        component: 'ChatThread',
        props: {
          label: 'Conversation',
          empty: { $object: { title: 'No messages yet', description: 'Say hello.' } },
        },
      },
    }
    expect(faultsOf(spec)).toEqual([
      {
        path: '$.root.props.empty',
        message:
          '`empty` takes something drawn, and a structured object is data, which no member draws — write the element it shows in its place: `{ "component": "EmptyState", "props": { … } }` with these fields as its props',
      },
    ])
    const fixed = structuredClone(spec)
    fixed.root.props = {
      label: 'Conversation',
      empty: {
        component: 'EmptyState',
        props: { title: 'No messages yet', description: 'Say hello.' },
      },
    }
    expect(faultsOf(fixed)).toEqual([])
  })
})
