import { toast } from '@polymorph/react-ui'

import { placesById } from '../screen/layers'
import type { StudioSlotProps } from '../shell/slots'
import { dropCarry } from './carry'
import type { Carry, DragStore } from './store'
import { movingIds, refusalWords, screenData, spotWords } from './words'

/**
 * How a drag or a move ends, for the person: the drop made as one step and said in the live
 * region, or why nothing changed.
 */

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** Drops what is carried at its spot, and says what happened. */
export function finishDrop(slot: StudioSlotProps, store: DragStore, carry: Carry): void {
  const screen = slot.project.screens[carry.screen]
  const where =
    screen === undefined || carry.spot === null
      ? null
      : spotWords(
          slot.project,
          placesById(screen),
          carry.spot,
          movingIds(carry.carried),
          screenData(screen, slot.view.state),
        )
  const dropped = dropCarry(slot, carry)
  const name = capital(carry.name)
  if (!dropped.ok) {
    toast({ tone: 'info', title: `${name} can’t go there`, description: dropped.reason })
    store.say(`${name} can’t go there. ${dropped.reason}`)
    return
  }
  if (!dropped.changed) {
    store.say(`${name} stays where it was.`)
    return
  }
  store.say(
    where === null
      ? `${name} is in place.`
      : `${name} put ${where.charAt(0).toLowerCase()}${where.slice(1)}.`,
  )
}

/** Ends a drag with no drop: says why, when the place it was let go over refuses it. */
export function cancelDrop(store: DragStore, carry: Carry): void {
  const name = capital(carry.name)
  if (carry.by === 'pointer' && carry.refusal !== null) {
    toast({
      tone: 'info',
      title: `${name} can’t go there`,
      description: refusalWords(carry.refusal),
    })
    return
  }
  store.say(carry.carried.kind === 'move' ? `${name} stays where it was.` : `${name} wasn’t added.`)
}
