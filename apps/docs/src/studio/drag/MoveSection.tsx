import { spotOfNodes, type Project } from '@polymorph/project'
import { Button, Heading, Inline, Stack, Text } from '@polymorph/react-ui'

import type { InspectorSectionProps } from '../inspector/sections'
import { removeSelection, ungroupSelection } from '../screen/commands'
import { runSelectionCommand } from '../screen/keys'
import { placesById } from '../screen/layers'
import { pickUpSelection } from './pickup'
import { screenData, spotWords } from './words'

/**
 * Where the selection is on its screen, in words, and what can be done to it there: Move picks it
 * up, and the arrow keys take it through the places that take it (`keys.ts`); Ungroup takes the
 * element out and leaves what it holds in its place; Remove takes it out with what it holds. Each
 * has a key on the page and in the layers; these buttons are the way a person finds them, and the
 * way to do them with the pointer alone.
 */
export function MoveSection(props: InspectorSectionProps) {
  const { selection, project, writable, view } = props
  const spot = spotOfNodes(selection.screen, selection.ids)
  const movable = moves(selection)
  const where =
    spot === null || !movable
      ? null
      : spotWords(
          project,
          placesById(selection.screen),
          spot,
          new Set(selection.ids),
          screenData(selection.screen, view.state),
        )
  const ungroups = ungroupSelection(project, selection.screen, selection.ids).ok
  const removes = removeSelection(project, selection.screen, selection.ids).ok
  return (
    <Stack gap={3}>
      <Heading level={4} size="md">
        Place
      </Heading>
      {where === null ? null : <Text size="sm">{where}</Text>}
      {movable ? (
        <Text size="sm" tone="secondary">
          Drag it on the screen or in the layers, or move it with the keys: Space picks it up, the
          arrow keys choose the place, Enter puts it there.
        </Text>
      ) : null}
      <Inline gap={2} wrap>
        {movable ? (
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            icon="drag"
            label="Move"
            disabled={!writable}
            onClick={() => pickUpSelection(props)}
          />
        ) : null}
        {ungroups ? (
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            icon="expand"
            label="Ungroup"
            disabled={!writable}
            onClick={() => runSelectionCommand('ungroup', props)}
          />
        ) : null}
        {removes ? (
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            icon="delete"
            label="Remove"
            disabled={!writable}
            onClick={() => runSelectionCommand('remove', props)}
          />
        ) : null}
      </Inline>
    </Stack>
  )
}

/** Whether the selection can move: elements of the screen with a place among siblings. */
function moves(selection: InspectorSectionProps['selection']): boolean {
  return (
    selection.places.length > 0 &&
    selection.places.every((place) => place.seat.kind !== 'root' && place.seat.kind !== 'nested') &&
    spotOfNodes(selection.screen, selection.ids) !== null
  )
}

/**
 * Whether the section shows: for elements of the screen that can move, and for an element that
 * can be ungrouped, the screen's outermost included.
 */
export function showsMoveSection(
  selection: InspectorSectionProps['selection'],
  project: Project,
): boolean {
  return moves(selection) || ungroupSelection(project, selection.screen, selection.ids).ok
}
