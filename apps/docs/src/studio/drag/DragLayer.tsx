import type { Project } from '@polymorph/project'
import { useMemo } from 'react'

import { Announcer } from '../../harness/studio/Announcer'
import { DragChip } from '../../harness/studio/DragChip'
import { placesById } from '../screen/layers'
import { useCarry, usePointer, useSaying, type DragStore } from './store'
import { movingIds, refusalWords, screenData, spotWords } from './words'

/**
 * What a drag draws over the whole page, and what it says: the chip by the pointer with what is
 * dragged and where it would go, or why the place under it does not take it; and the live region
 * that says each pick-up, move and drop made by keyboard. The page draws one, beside the stage.
 */
export function DragLayer({
  store,
  project,
  state,
}: {
  store: DragStore
  project: Project
  state: string | null
}) {
  const carry = useCarry(store)
  const pointer = usePointer(store)
  const saying = useSaying(store)
  const screen = carry === null ? undefined : project.screens[carry.screen]
  const places = useMemo(() => (screen === undefined ? null : placesById(screen)), [screen])

  let chip = null
  if (carry !== null && carry.by === 'pointer' && pointer !== null) {
    const capital = carry.name.charAt(0).toUpperCase() + carry.name.slice(1)
    const where =
      carry.spot === null || places === null || screen === undefined
        ? null
        : spotWords(
            project,
            places,
            carry.spot,
            movingIds(carry.carried),
            screenData(screen, state),
          )
    const detail =
      where ?? (carry.refusal === null ? 'Bring it over the screen or the layers' : null)
    const note = carry.refusal === null ? null : refusalWords(carry.refusal)
    chip = (
      <DragChip
        x={pointer.x}
        y={pointer.y}
        name={capital}
        detail={detail}
        note={note}
        place={carry.spot === null ? (carry.refusal === null ? 'none' : 'refused') : 'spot'}
      />
    )
  }
  return (
    <>
      {chip}
      <Announcer saying={saying} />
    </>
  )
}
