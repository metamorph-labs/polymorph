/**
 * Book, step two: the room as choice cards, and the extras.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import { Card, ChoiceCard, FormField, Stack, type ChoiceCardOption } from '@polymorph/react-ui'

export interface BookRoomStepProps {
  /** The step's name. */
  title: string
  /** The room field's id, which the error summary links to. */
  roomId: string
  roomLabel: string
  rooms: ChoiceCardOption[]
  room: string | undefined
  onRoomChange: (value: string) => void
  /** Set after a refused continue. */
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
        <FormField id={roomId} label={roomLabel} error={roomError} required>
          <ChoiceCard
            mode="single"
            label={roomLabel}
            columns={2}
            options={rooms}
            value={room}
            onChange={onRoomChange}
          />
        </FormField>
        <FormField label={extrasLabel} description={extrasHelp}>
          <ChoiceCard
            mode="multiple"
            label={extrasLabel}
            columns={3}
            options={extraOptions}
            value={extras}
            onChange={onExtrasChange}
          />
        </FormField>
      </Stack>
    </Card>
  )
}
