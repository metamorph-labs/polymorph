import { describe, expect, it } from 'vitest'

import { VOCABULARY } from './vocabulary'
import { createScreen } from './walk'

/**
 * A `null` in the data, where an optional prop or a structured object's optional field takes no
 * `null`, is read as no value, as JSON writes a field left out: the member draws its default. A
 * `null` that a prop's type takes, or one a required prop is bound to, is handed on as it is.
 */

const DOCUMENT = {
  spec: 'polymorph-screen/1',
  name: 'SummaryView',
  purpose: 'The day’s open tickets as one number.',
  types: { '@polymorph/react-ui': ['StatProps'] },
  inputs: [
    { name: 'summary', type: '{ open: StatProps }' },
    { name: 'choice', type: 'string | null' },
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
        component: 'Select',
        props: {
          'aria-label': 'Status',
          options: [{ $object: { value: 'open', label: 'Open' } }],
          value: { $: 'choice' },
        },
      },
      {
        component: 'EmptyState',
        props: {
          title: 'Nothing here',
          description: { $: 'summary.open.description' },
        },
      },
    ],
  },
}

const drawn = (data: Record<string, unknown>) => {
  const screen = createScreen({ document: DOCUMENT, vocabulary: VOCABULARY, data })
  const [stat, select, empty] = screen.root?.children ?? []
  const props = (node: typeof stat) => (node?.kind === 'node' ? node.node.props : {})
  return { screen, stat: props(stat), select: props(select), empty: props(empty) }
}

describe('a null in the data', () => {
  it('where an optional prop takes none, is no value', () => {
    const { screen, stat, empty } = drawn({
      summary: { open: { label: 'Open', value: '18', trend: null, description: null } },
      choice: null,
    })
    expect(stat['trend']).toBeUndefined()
    expect(stat['label']).toEqual({ kind: 'value', value: 'Open', from: 'data' })
    expect(empty['description']).toBeUndefined()
    expect(screen.faults).toEqual([])
  })

  it('where the prop takes null, is handed on', () => {
    const { select } = drawn({ summary: { open: { label: 'Open', value: '18' } }, choice: null })
    expect(select['value']).toEqual({ kind: 'value', value: null, from: 'data' })
  })

  it('bound to a required prop, is handed on for the member to refuse', () => {
    const { stat } = drawn({ summary: { open: { label: null, value: '18' } }, choice: null })
    expect(stat['label']).toEqual({ kind: 'value', value: null, from: 'data' })
  })
})
