import { useState } from 'react'

import { parseDate, parseTime, type CalendarDate, type Time } from '@internationalized/date'
import {
  Button,
  DatePicker,
  FormField,
  Inline,
  List,
  Separator,
  Stack,
  TimeInput,
} from '@polymorph/react-ui'

import { whenText } from '../format'
import { instantOf, presets, type Preset } from '../logic/when'

export interface WhenPickerWords {
  laterToday: string
  tomorrow: string
  weekend: string
  nextWeek: string
  date: string
  time: string
  apply: string
  past: string
}

export interface WhenPickerProps {
  /** The instant "now" is. */
  now: string
  words: WhenPickerWords
  /** The label of the list of presets. */
  label: string
  /** Called with the instant the person chose. */
  onPick: (at: string) => void
}

/**
 * A moment to come, for a snooze or a later send: the presets that are still ahead, then a date
 * and a time of the person's own. A moment that has passed is refused in the field.
 */
export function WhenPicker({ now, words, label, onPick }: WhenPickerProps) {
  const options: Preset[] = presets(now)
  const tomorrow = options.find((preset) => preset.id === 'tomorrow')?.at ?? now
  const [date, setDate] = useState<CalendarDate | null>(() => {
    const local = new Date(tomorrow)
    return parseDate(
      `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`,
    )
  })
  const [time, setTime] = useState<Time | null>(() => parseTime('09:00'))
  const [refused, setRefused] = useState(false)

  const apply = () => {
    const at =
      date === null || time === null
        ? null
        : instantOf(date.toString(), time.toString().slice(0, 5), now)
    if (at === null) setRefused(true)
    else onPick(at)
  }

  return (
    <Stack gap={3}>
      <List label={label}>
        {options.map((preset) => (
          <List.Item
            key={preset.id}
            title={words[preset.id]}
            meta={whenText(preset.at)}
            onSelect={() => onPick(preset.at)}
          />
        ))}
      </List>
      <Separator />
      <Inline gap={3} align="start" wrap>
        <FormField label={words.date} error={refused ? words.past : undefined}>
          <DatePicker
            value={date}
            onChange={(value) => {
              setDate(value)
              setRefused(false)
            }}
          />
        </FormField>
        <FormField label={words.time}>
          <TimeInput
            value={time}
            onChange={(value) => {
              setTime(value)
              setRefused(false)
            }}
          />
        </FormField>
      </Inline>
      <Inline justify="end">
        <Button variant="soft" label={words.apply} onClick={apply} />
      </Inline>
    </Stack>
  )
}
