/**
 * Book, step two: the room as choice cards, and the extras.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import {
  Alert,
  Card,
  ChoiceCard,
  Heading,
  Stack,
  Text,
  type ChoiceCardOption,
} from '@polymorph/react-ui'

export interface BookRoomStepProps {
  /** The step's name. */
  title: string
  /** The room heading's id, which the error summary links to. */
  roomId: string
  roomLabel: string
  rooms: ChoiceCardOption[]
  room: string | undefined
  onRoomChange: (value: string) => void
  /** Set after a refused continue. An Alert with no title draws nothing. */
  roomError: string | undefined
  extrasLabel: string
  extrasHelp: string
  extraOptions: ChoiceCardOption[]
  extras: string[]
  onExtrasChange: (values: string[]) => void
}

export function BookRoomStep({
  title,
  roomId,
  roomLabel,
  rooms,
  room,
  onRoomChange,
  roomError,
  extrasLabel,
  extrasHelp,
  extraOptions,
  extras,
  onExtrasChange,
}: BookRoomStepProps) {
  return (
    <Card title={title}>
      <Stack gap={6}>
        <Stack gap={3}>
          <Heading level={3} id={roomId}>
            {roomLabel}
          </Heading>
          <Alert tone="danger" title={roomError} />
          <ChoiceCard
            mode="single"
            label={roomLabel}
            columns={2}
            options={rooms}
            value={room}
            onChange={onRoomChange}
          />
        </Stack>
        <Stack gap={3}>
          <Heading level={3}>{extrasLabel}</Heading>
          <Text tone="secondary" size="sm">
            {extrasHelp}
          </Text>
          <ChoiceCard
            mode="multiple"
            label={extrasLabel}
            columns={3}
            options={extraOptions}
            value={extras}
            onChange={onExtrasChange}
          />
        </Stack>
      </Stack>
    </Card>
  )
}
