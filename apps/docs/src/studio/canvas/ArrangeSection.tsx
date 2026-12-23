import type { Project } from '@polymorph/project'
import { Button, Heading, Inline, Stack, Text, Toolbar } from '@polymorph/react-ui'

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
  { id: 'left', label: 'Align left' },
  { id: 'centre', label: 'Align centre' },
  { id: 'right', label: 'Align right' },
  { id: 'top', label: 'Align top' },
  { id: 'middle', label: 'Align middle' },
  { id: 'bottom', label: 'Align bottom' },
]

export function ArrangeSection({ selection, ...slot }: CanvasSectionProps) {
  const { project, writable } = slot
  const frames = selectedFrames(project, selection)
  return (
    <Stack gap={4}>
      <Stack gap={1}>
        <Heading level={3} size="md">
          {count(frames.length, 'frame')}
        </Heading>
      </Stack>
      <Stack gap={2}>
        <Text size="sm">Align</Text>
        <Toolbar
          label="Align"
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
          <Text size="sm">Distribute</Text>
          <Toolbar
            label="Distribute"
            size="sm"
            items={[
              {
                id: 'distribute-across',
                label: 'Horizontally',
                disabled: !writable,
                onSelect: () => arrange(slot, distributeFrames(project, selection, 'across')),
              },
              {
                id: 'distribute-down',
                label: 'Vertically',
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
          icon="folder"
          label="Group"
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
          label="Remove from canvas"
          disabled={!writable}
          onClick={() => arrange(slot, removeFromCanvas(project, selection))}
        />
      </Inline>
    </Stack>
  )
}
