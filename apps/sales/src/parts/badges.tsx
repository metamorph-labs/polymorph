import { Avatar, Badge, Inline, Text, type BadgeTone } from '@polymorph/react-ui'

import type { Forecast, Person, Stage } from '../data/types'
import { FORECAST_LABEL, STAGE_LABEL } from '../words'

const STAGE_TONE: Record<Stage, BadgeTone> = {
  lead: 'neutral',
  qualified: 'info',
  proposal: 'accent',
  negotiation: 'warning',
  won: 'success',
  lost: 'danger',
}

/** A deal's stage as a word on its tone. */
export function StageBadge({ stage }: { stage: Stage }) {
  return <Badge tone={STAGE_TONE[stage]}>{STAGE_LABEL[stage]}</Badge>
}

const FORECAST_TONE: Record<Forecast, BadgeTone> = {
  commit: 'success',
  best: 'info',
  pipeline: 'neutral',
}

export function ForecastBadge({ forecast }: { forecast: Forecast }) {
  return (
    <Badge variant="outline" tone={FORECAST_TONE[forecast]}>
      {FORECAST_LABEL[forecast]}
    </Badge>
  )
}

/** A person as a face and a name on one line. */
export function Owner({ person }: { person: Person | undefined }) {
  if (person === undefined) return null
  return (
    <Inline gap={2} align="center">
      <Avatar name={person.name} size="sm" />
      <Text size="sm">{person.name}</Text>
    </Inline>
  )
}
