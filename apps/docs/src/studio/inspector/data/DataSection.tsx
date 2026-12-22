import { sampleData, typeForProp } from '@polymorph/project'
import { Alert, Collapsible, Heading, Stack, Switch, Text } from '@polymorph/react-ui'
import { readDataType } from '@polymorph/spec/validate'
import { useState } from 'react'

import type { InspectorSectionProps } from '../sections'
import { propWords } from '../../screen/layers'
import { selectedElement, stateOnShow, type Selected } from '../target'
import { SourceField, useBinder } from './binding'
import { SampleChoice } from './SampleChoice'
import {
  dataProps,
  dataSources,
  sourceValue,
  toWritten,
  writeSource,
  type DataProp,
  type DataSource,
} from './sources'
import { ValueEditor } from './ValueEditor'

/**
 * The data a selected element shows, each value in the editor its type takes: a table's rows in a
 * grid, a list's items one under another, a chart's series as rows, a select's options as rows.
 *
 * Data bound to the screen's data is the state's: a change is written into the state on show, or
 * into every state. Data the element holds itself is the same in every state, and a change is
 * written into the element.
 */
export function DataSection(props: InspectorSectionProps) {
  const selected = selectedElement(props.selection)
  if (selected === undefined) return null
  return <ElementData {...props} selected={selected} />
}

function ElementData({
  project,
  writable,
  dispatch,
  view,
  registry,
  selected,
}: InspectorSectionProps & { selected: Selected }) {
  const [everyState, setEveryState] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)
  const { screen, element } = selected
  const states = screen.states ?? []
  const shown = stateOnShow(screen, view.state)
  const binder = useBinder({ project, screen, element, state: shown, registry, dispatch })
  const shownName = states.find((state) => state.id === shown)?.name
  const sources = dataSources(screen, element, registry)
  const props = dataProps(element.component, registry)
  const heading = (
    <Heading level={4} size="md">
      Data
    </Heading>
  )
  // A prop that has data, or needs some, is asked for first; the others are behind "More data".
  const first = props.filter((prop) => prop.required || element.props?.[prop.name] !== undefined)
  const rest = props.filter((prop) => !first.includes(prop))
  const from = (prop: DataProp) => (
    <SourceField
      key={prop.name}
      place={{
        prop: prop.name,
        words: propWords(prop.name),
        type: prop.type,
        required: prop.required,
      }}
      value={element.props?.[prop.name]}
      binder={binder}
      disabled={!writable}
      onOwn={() => {
        const type = typeForProp(screen, element, prop, registry)
        const sample = sampleData(readDataType(type, registry.dataTypes ?? []), { name: prop.name })
        if (sample === undefined) {
          setError(
            'This data is shaped for code, so the element cannot hold it. Use the screen’s data.',
          )
          return
        }
        const result = dispatch(
          [
            {
              type: 'element.setProp',
              screen: screen.id,
              id: element.id,
              name: prop.name,
              value: toWritten(sample),
            },
          ],
          { label: `Give ${element.component} its own ${propWords(prop.name).toLowerCase()}` },
        )
        setError(result.ok ? undefined : result.faults[0]?.message)
      }}
    />
  )

  const write = (source: DataSource, value: Parameters<typeof writeSource>[2]) => {
    if (!writable) return
    const into = everyState ? states.map((state) => state.id) : shown === undefined ? [] : [shown]
    const ops = writeSource(screen, source, value, { states: into, element })
    if (ops.length === 0) return
    const where =
      source.kind === 'prop' ? '' : everyState ? ' in every state' : ` in “${shownName ?? ''}”`
    const result = dispatch(ops, {
      label: `Change “${source.label}”${where}`,
      tag: `data:${element.id}:${source.key}:${source.kind === 'prop' ? '' : into.join(',')}`,
    })
    setError(
      result.ok ? undefined : (result.faults[0]?.message ?? 'Studio could not make this change.'),
    )
  }

  const fromState = sources.some((source) => source.kind === 'state')

  return (
    <Stack gap={4}>
      {heading}
      {binder.refused}
      {first.map(from)}
      {fromState && states.length === 0 ? (
        <Text size="sm" tone="secondary">
          This element shows the screen’s data, which Studio fills with samples. Add a state to the
          screen to give it data of your own.
        </Text>
      ) : null}
      {fromState && states.length > 1 && writable ? (
        <Switch label="Change every state" checked={everyState} onCheckedChange={setEveryState} />
      ) : null}
      {sources.map((source) => {
        if (source.kind === 'state' && shown === undefined) return null
        const value = sourceValue(screen, source, shown)
        const description =
          source.kind === 'prop'
            ? 'The same in every state.'
            : everyState
              ? 'In every state.'
              : `In “${shownName ?? ''}”.`
        return (
          <Stack key={source.key} gap={2}>
            <ValueEditor
              label={source.label}
              description={description}
              shape={source.shape}
              value={value}
              optional={source.kind === 'state'}
              onChange={(next) => write(source, next)}
            />
            {source.kind === 'state' && writable ? (
              <SampleChoice source={source} value={value} onWrite={(next) => write(source, next)} />
            ) : null}
          </Stack>
        )
      })}
      {rest.length > 0 && writable ? (
        <Collapsible label="More data">
          <Stack gap={3}>{rest.map(from)}</Stack>
        </Collapsible>
      ) : null}
      {error === undefined ? null : <Alert tone="danger">{error}</Alert>}
      {binder.dialog}
    </Stack>
  )
}
