import type { Project } from '@polymorph/project'
import { Button, Heading, Inline, Stack, Text, Toolbar } from '@polymorph/react-ui'

import { modifier } from '../shell/keys'
import {
  alignFrames,
  distributeFrames,
  duplicateFrames,
  groupFrames,
  removeFromCanvas,
  type Alignment,
} from './arrange'
import type { CanvasSectionProps } from './inspectors'
import { arrange } from './run'
import { selectedFrames } from './selection'
import { canvasSpace } from './space'
import { count } from './words'

/**
 * The inspector's section for several frames selected on the canvas, or a group: line them up
 * along an edge or a centre, space three or more evenly, group them, duplicate them, take them
 * off the canvas.
 */

/** Whether the section shows: two frames or more selected, counting the frames of groups. */
export const showsArrange = (selection: readonly string[], project: Project) =>
  selectedFrames(project, selection).length >= 2

const ALIGNS: { id: Alignment; label: string }[] = [
  { id: 'left', label: 'Left edges' },
  { id: 'centre', label: 'Centres' },
  { id: 'right', label: 'Right edges' },
  { id: 'top', label: 'Top edges' },
  { id: 'middle', label: 'Middles' },
  { id: 'bottom', label: 'Bottom edges' },
]

export function ArrangeSection({ selection, ...slot }: CanvasSectionProps) {
  const { project, writable } = slot
  const frames = selectedFrames(project, selection)
  const key = modifier()
  return (
    <Stack gap={4}>
      <Stack gap={1}>
        <Heading level={3} size="md">
          {count(frames.length, 'frame')}
        </Heading>
        <Text size="sm" tone="secondary">
          Drag them, or move them with Option and the arrow keys.
        </Text>
      </Stack>
      <Stack gap={2}>
        <Text size="sm">Line up</Text>
        <Toolbar
          label="Line up"
          size="sm"
          items={ALIGNS.map(({ id, label }) => ({
            id: `align-${id}`,
            label,
            disabled: !writable,
            onSelect: () => arrange(slot, alignFrames(project, selection, id)),
          }))}
        />
      </Stack>
      {frames.length >= 3 ? (
        <Stack gap={2}>
          <Text size="sm">Space evenly</Text>
          <Toolbar
            label="Space evenly"
            size="sm"
            items={[
              {
                id: 'distribute-across',
                label: 'Across',
                disabled: !writable,
                onSelect: () => arrange(slot, distributeFrames(project, selection, 'across')),
              },
              {
                id: 'distribute-down',
                label: 'Down',
                disabled: !writable,
                onSelect: () => arrange(slot, distributeFrames(project, selection, 'down')),
              },
            ]}
          />
        </Stack>
      ) : null}
      <Inline gap={2} wrap>
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          label={`Group (${key}G)`}
          disabled={!writable}
          onClick={() => arrange(slot, groupFrames(project, selection))}
        />
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          icon="duplicate"
          label="Duplicate"
          disabled={!writable}
          onClick={() => arrange(slot, duplicateFrames(project, selection, canvasSpace(project)))}
        />
        <Button
          variant="ghost"
          tone="danger"
          size="sm"
          icon="remove"
          label="Take off the canvas"
          disabled={!writable}
          onClick={() => arrange(slot, removeFromCanvas(project, selection))}
        />
      </Inline>
    </Stack>
  )
}
