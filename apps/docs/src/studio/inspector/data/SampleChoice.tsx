import { sampleData, type Json } from '@polymorph/project'
import { Button, Inline, Stack, Text } from '@polymorph/react-ui'
import { admitsNull } from '@polymorph/spec/validate'

import type { StateSource } from './sources'

/**
 * What a value the state leaves out shows, with a press that writes that sample into the state, so
 * its rows and fields can be changed and taken out one by one, down to an empty list. A value whose
 * type takes nothing can be left empty on purpose, which a state keeps apart from leaving it out.
 */
export function SampleChoice({
  source,
  value,
  onWrite,
}: {
  source: StateSource
  value: Json | undefined
  onWrite: (value: Json | undefined) => void
}) {
  // Nothing is `null` where the type takes it, and no words where it takes words.
  const blank = admitsNull(source.shape) ? null : source.shape.kind === 'string' ? '' : undefined
  const isBlank = value === null || value === ''
  if (value !== undefined && !isBlank) return null
  const act = (label: string, spoken: string, next: Json | undefined) => (
    <Button
      variant="ghost"
      tone="neutral"
      size="sm"
      label={label}
      aria-label={spoken}
      onClick={() => onWrite(next)}
    />
  )
  const sample = sampleData(source.shape, { name: source.path.at(-1) ?? '' })
  return (
    <Stack gap={1}>
      <Text size="sm" tone="secondary">
        {isBlank ? 'Empty on purpose in this state.' : 'Not set: the canvas shows sample data.'}
      </Text>
      <Inline gap={2} wrap>
        {isBlank ? act('Show sample data', `Show sample data in ${source.label}`, undefined) : null}
        {value === undefined && sample !== undefined
          ? act('Start from a sample', `Start ${source.label} from a sample`, sample)
          : null}
        {value === undefined && blank !== undefined
          ? act('Leave it empty', `Leave ${source.label} empty`, blank)
          : null}
      </Inline>
    </Stack>
  )
}
