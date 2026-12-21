import type { Screen } from '@polymorph/project'
import {
  Alert,
  Button,
  DescriptionList,
  FormField,
  Heading,
  Inline,
  Select,
  Stack,
} from '@polymorph/react-ui'
import { useState } from 'react'

import { screenTitle } from '../screen/names'
import type { StudioSlotProps } from '../shell/slots'
import { canvasSelection, selectOnCanvas } from './canvas-selection'
import { firstState, pointArrow, removeArrows, startWords, type FlowEdit } from './flows'
import { usePlay } from './PlayHost'

export interface ArrowInspectorProps extends StudioSlotProps {
  /** The arrow inspected, by id. */
  arrow: string
  /** Opens the screen the arrow starts on with its element selected, where the page offers it. */
  onShowStart?: (screen: string, element: string) => void
}

/**
 * The inspector of an arrow selected on the canvas: where it starts, the screen and state it
 * opens, which a person changes here, Play from its start, and Delete. Each change is one step.
 */
export function ArrowInspector({ arrow: id, onShowStart, ...slot }: ArrowInspectorProps) {
  const { project, writable, dispatch, view, setView } = slot
  const play = usePlay()
  const [error, setError] = useState<string | undefined>(undefined)
  const arrow = project.canvas.arrows.find((each) => each.id === id)
  if (arrow === undefined) return null
  const target: Screen | undefined = project.screens[arrow.to.screen]
  const states = target?.states ?? []

  const run = (edit: FlowEdit | null) => {
    if (edit === null) return false
    const result = dispatch(edit.ops, { label: edit.label })
    setError(
      result.ok ? undefined : (result.faults[0]?.message ?? 'Studio could not make this change.'),
    )
    return result.ok
  }

  return (
    <Stack gap={5}>
      <Heading level={3} size="md">
        Arrow
      </Heading>
      <DescriptionList items={[{ term: 'Starts at', detail: startWords(project, arrow.from) }]} />
      <Stack gap={3}>
        <FormField label="Opens">
          <Select
            options={project.manifest.screens.flatMap((screen) => {
              const each = project.screens[screen]
              return each === undefined ? [] : [{ value: screen, label: screenTitle(each.name) }]
            })}
            value={arrow.to.screen}
            disabled={!writable}
            onChange={(value) => {
              if (value !== null) run(pointArrow(project, arrow.id, { screen: value }))
            }}
          />
        </FormField>
        {states.length > 1 ? (
          <FormField label="In the state">
            <Select
              options={states.map((state) => ({ value: state.id, label: state.name }))}
              value={arrow.to.state ?? (target === undefined ? null : (firstState(target) ?? null))}
              disabled={!writable}
              onChange={(value) => {
                if (value === null) return
                run(pointArrow(project, arrow.id, { screen: arrow.to.screen, state: value }))
              }}
            />
          </FormField>
        ) : null}
      </Stack>
      <Inline gap={2} wrap>
        {onShowStart === undefined ? null : (
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            label="Show where it starts"
            onClick={() => onShowStart(arrow.from.screen, arrow.from.element)}
          />
        )}
        {play === null ? null : (
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            icon="run"
            label="Play from its start"
            onClick={() => play({ screen: arrow.from.screen })}
          />
        )}
        {writable ? (
          <Button
            variant="outline"
            tone="danger"
            size="sm"
            icon="delete"
            label="Delete arrow"
            onClick={() => {
              if (run(removeArrows(project, [arrow.id]))) {
                setView(selectOnCanvas(canvasSelection(view).filter((each) => each !== arrow.id)))
              }
            }}
          />
        ) : null}
      </Inline>
      {error === undefined ? null : <Alert tone="danger">{error}</Alert>}
    </Stack>
  )
}
