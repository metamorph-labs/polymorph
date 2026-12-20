import type { Readability as Verdict } from '@polymorph/project'
import { Button, Heading, Popover, Stack, Text } from '@polymorph/react-ui'

import { compact, faultWords } from './edit'
import { SIMPLE_SPOTS, type Placed } from './spots'

/**
 * Whether the pairing can be read, in a word at the top of the design panel: "Readable", or how
 * many things there are to fix. It opens the list: each fault the pairing has, a setting's faults
 * in one line, and where the panel shows them.
 */

/** The lines the list shows: one per setting with faults, then each fault no setting causes. */
export function readabilityLines(placed: Placed): string[] {
  return [
    ...[...placed.bySpot.values()]
      .filter((faults) => faults.length > 0)
      .map((faults) => compact(faults.map(faultWords))),
    ...placed.unplaced.map(faultWords),
  ]
}

/** Where the faults placed beside a setting are shown. */
function whereShown(placed: Placed): string | undefined {
  const spots = [...placed.bySpot.entries()].filter(([, faults]) => faults.length > 0)
  if (spots.length === 0) return undefined
  const simple = spots.some(([id]) => SIMPLE_SPOTS.some((spot) => spot.id === id))
  return simple
    ? 'Each one is also shown beside the setting that causes it.'
    : 'Each one is also shown beside the setting that causes it, under More controls.'
}

export function Readability({ verdict, placed }: { verdict: Verdict; placed: Placed }) {
  const count = verdict.faults.length
  const where = whereShown(placed)
  return (
    <Popover
      label="Readability"
      align="end"
      trigger={
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          icon={count === 0 ? 'success' : 'warning'}
          label={count === 0 ? 'Readable' : `${String(count)} to fix`}
        />
      }
    >
      {count === 0 ? (
        <Text size="sm">
          {`Everything is readable: ${String(verdict.checked)} pairs of colours pass the contrast rules.`}
        </Text>
      ) : (
        <Stack gap={3}>
          <Heading level={3} size="md">
            {count === 1 ? '1 thing to fix' : `${String(count)} things to fix`}
          </Heading>
          <Stack as="ul" gap={2}>
            {readabilityLines(placed).map((line) => (
              <li key={line}>
                <Text size="sm">{line}</Text>
              </li>
            ))}
          </Stack>
          {where === undefined ? null : (
            <Text size="sm" tone="secondary">
              {where}
            </Text>
          )}
        </Stack>
      )}
    </Popover>
  )
}
