import { Badge } from '@polymorph/react-ui'

import { useLive } from './store'

export interface AgentStepMarkProps {
  /** The id of a step of the history (`HistoryEntry.id`). */
  entryId: string
}

/**
 * Marks a step of the history an agent made in this visit, for the trailing place of its row in
 * the History panel. It draws nothing for the designer's own steps. The step's label already
 * starts with the agent's name, which the project's log keeps; the mark is for the eye.
 */
export function AgentStepMark({ entryId }: AgentStepMarkProps) {
  const { steps } = useLive()
  if (!steps.has(entryId)) return null
  return (
    <Badge tone="accent" variant="soft" icon="connect">
      Agent
    </Badge>
  )
}
