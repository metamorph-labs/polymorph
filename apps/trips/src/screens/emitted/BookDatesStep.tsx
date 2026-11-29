/**
 * Book, step one: the dates and how many guests.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import {
  Card,
  DateRangePicker,
  FormField,
  NumberInput,
  Stack,
  type DateRange,
} from '@polymorph/react-ui'
import type { CalendarDate } from '@internationalized/date'

export interface BookDatesStepProps {
  /** The step's name. */
  title: string
  /** The dates field's id, which the error summary links to. */
  datesId: string
  datesLabel: string
  datesHelp: string
  dates: DateRange | null
  onDatesChange: (value: DateRange | null) => void
  datesError: string | undefined
  /** The earliest day a stay can start: today. */
  firstDay: CalendarDate
  guestsLabel: string
  guestsHelp: string
  guests: number
  maxGuests: number
  onGuestsChange: (value: number | null) => void
}

export function BookDatesStep({
  title,
  datesId,
  datesLabel,
  datesHelp,
  dates,
  onDatesChange,
  datesError,
  firstDay,
  guestsLabel,
  guestsHelp,
  guests,
  maxGuests,
  onGuestsChange,
}: BookDatesStepProps) {
  return (
    <Card title={title}>
      <Stack gap={5}>
        <FormField
          id={datesId}
          label={datesLabel}
          description={datesHelp}
          error={datesError}
          required
        >
          <DateRangePicker value={dates} onChange={onDatesChange} minValue={firstDay} clearable />
        </FormField>
        <FormField label={guestsLabel} description={guestsHelp}>
          <NumberInput
            aria-label={guestsLabel}
            value={guests}
            onChange={onGuestsChange}
            min={1}
            max={maxGuests}
            step={1}
          />
        </FormField>
      </Stack>
    </Card>
  )
}
