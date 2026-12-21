import { spotOfNodes } from '@polymorph/project'
import { Button, Heading, Stack, Text } from '@polymorph/react-ui'

import type { InspectorSectionProps } from '../inspector/sections'
import { placesById } from '../screen/layers'
import { pickUpSelection } from './pickup'
import { spotWords } from './words'

/**
 * Where the selection is on its screen, in words, and Move: the selection is picked up there, and
 * the arrow keys take it through the places that take it (`keys.ts`). Space does the same on the
 * page and in the layers; this is the way a person finds it.
 */
export function MoveSection(props: InspectorSectionProps) {
  const { selection, project, writable } = props
  const spot = spotOfNodes(selection.screen, selection.ids)
  const where =
    spot === null
      ? null
      : spotWords(project, placesById(selection.screen), spot, new Set(selection.ids))
  return (
    <Stack gap={3}>
      <Heading level={4} size="md">
        Place
      </Heading>
      {where === null ? null : <Text size="sm">{where}</Text>}
      <Text size="sm" tone="secondary">
        Drag it on the screen or in the layers, or move it with the keys: Space picks it up, the
        arrow keys choose the place, Enter puts it there.
      </Text>
      <Button
        variant="outline"
        tone="neutral"
        size="sm"
        icon="drag"
        label="Move"
        disabled={!writable}
        onClick={() => pickUpSelection(props)}
      />
    </Stack>
  )
}

/** Whether the section shows: for elements of the screen that can move. */
export function showsMoveSection(selection: InspectorSectionProps['selection']): boolean {
  return (
    selection.places.length > 0 &&
    selection.places.every((place) => place.seat.kind !== 'root' && place.seat.kind !== 'nested') &&
    spotOfNodes(selection.screen, selection.ids) !== null
  )
}
