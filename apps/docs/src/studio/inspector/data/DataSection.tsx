import { sampleData } from '@polymorph/project'
import { Alert, Button, Heading, Inline, Stack, Switch, Text } from '@polymorph/react-ui'
import { useState } from 'react'

import type { InspectorSectionProps } from '../sections'
import { selectedElement, stateOnShow } from '../target'
import { dataSources, sourceValue, writeSource, type DataSource } from './sources'
import { ValueEditor } from './ValueEditor'

/**
 * The data a selected element shows, each value in the editor its type takes: a table's rows in a
 * grid, a list's items one under another, a chart's series as rows, a select's options as rows.
 *
 * Data bound to the screen's data is the state's: a change is written into the state on show, or
 * into every state. Data the element holds itself is the same in every state, and a change is
 * written into the element.
 */
export function DataSection({
  writable,
  dispatch,
  view,
  registry,
  selection,
}: InspectorSectionProps) {
  const [everyState, setEveryState] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)
  const selected = selectedElement(selection)
  if (selected === undefined) return null
  const { screen, element } = selected
  const states = screen.states ?? []
  const shown = stateOnShow(screen, view.state)
  const shownName = states.find((state) => state.id === shown)?.name
  const sources = dataSources(screen, element, registry)
  const heading = (
    <Heading level={4} size="md">
      Data
    </Heading>
  )
  if (sources.length === 0) {
    return (
      <Stack gap={3}>
        {heading}
        <Text tone="secondary">This element shows no data of its own.</Text>
      </Stack>
    )
  }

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
            {source.kind === 'state' && value === undefined && writable ? (
              <Inline gap={2} align="center">
                <Text size="sm" tone="secondary">
                  Not set: the canvas shows sample data.
                </Text>
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  label="Start from a sample"
                  aria-label={`Start ${source.label} from a sample`}
                  onClick={() => {
                    const sample = sampleData(source.shape, { name: source.path.at(-1) ?? '' })
                    if (sample !== undefined) write(source, sample)
                  }}
                />
              </Inline>
            ) : null}
          </Stack>
        )
      })}
      {error === undefined ? null : <Alert tone="danger">{error}</Alert>}
    </Stack>
  )
}
