import { sameSpot, type DropSpot } from '@polymorph/project'

import { placesById } from '../screen/layers'
import type { StudioSlotProps } from '../shell/slots'
import { stops } from './carry'
import { finishDrop } from './finish'
import type { Carry, DragStore } from './store'
import { movingIds, screenData, spotWords } from './words'

/**
 * The keyboard's way to drag. What is picked up (with Space on the selection, Enter on a member in
 * Insert, or Move in the inspector) is carried by the keys: the arrow keys walk the lawful spots
 * in reading order, Home and End go to the first and the last, Enter or Space puts it there, and
 * Escape, Tab or a press anywhere puts it back. The stage and the layers draw the spot as they do
 * for a pointer, and the live region says each step.
 *
 * The keys are read before any part of the page sees them, while something is carried, so the
 * layers' arrows and the page's Enter do not act on the selection meanwhile.
 */

/** What the live region says after a pick-up, once. */
export const HINT = 'Arrow keys choose the place, Enter puts it there, Escape cancels.'

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const MODIFIERS = ['Meta', 'Control', 'Shift', 'Alt']

/** Starts carrying `carry` by the keys, from `start` or the first place it may go. */
export function startKeyCarry(
  store: DragStore,
  carry: Carry,
  slot: StudioSlotProps,
  start: DropSpot | null,
): void {
  store.cancel()
  const walk = stops(carry.readings)
  if (walk.length === 0) return
  const screen = slot.project.screens[carry.screen]
  const places = screen === undefined ? new Map() : placesById(screen)
  // The walk starts at `start`, or at the first stop after it in reading order.
  const from =
    start === null ? -1 : carry.readings.findIndex((reading) => sameSpot(reading.spot, start))
  const found = walk.findIndex((reading) => carry.readings.indexOf(reading) >= from)
  let at = Math.max(found, 0)
  const name = capital(carry.name)
  const moving = movingIds(carry.carried)
  const data = screen === undefined ? {} : screenData(screen, slot.view.state)

  const where = (index: number) => {
    const reading = walk[index]
    if (reading === undefined) return ''
    const words = spotWords(slot.project, places, reading.spot, moving, data)
    return reading.verdict === 'here' ? `${words}, where it is now` : words
  }
  const show = (index: number) => {
    const current = store.carry.get()
    const reading = walk[index]
    if (current === null || reading === undefined) return
    store.carry.set({ ...current, spot: reading.spot, refusal: null, refusedAt: null })
  }

  let ended = false
  const end = () => {
    if (ended) return
    ended = true
    window.removeEventListener('keydown', onKey, true)
    window.removeEventListener('pointerdown', onPress, true)
    store.carry.set(null)
    store.cancel = () => undefined
  }
  const cancel = () => {
    end()
    store.say(
      carry.carried.kind === 'move' ? `${name} stays where it was.` : `${name} isn’t added.`,
    )
  }
  const move = (index: number) => {
    const next = Math.min(Math.max(index, 0), walk.length - 1)
    if (next === at) {
      store.say(
        `${where(at)}. ${next === 0 ? 'This is the first place.' : 'This is the last place.'}`,
      )
      return
    }
    at = next
    show(at)
    store.say(`${where(at)}. Place ${String(at + 1)} of ${String(walk.length)}.`)
  }

  const onKey = (event: KeyboardEvent) => {
    const plain = !event.metaKey && !event.ctrlKey && !event.altKey
    let taken = true
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        if (plain) move(at + 1)
        else taken = false
        break
      case 'ArrowUp':
      case 'ArrowLeft':
        if (plain) move(at - 1)
        else taken = false
        break
      case 'Home':
        move(0)
        break
      case 'End':
        move(walk.length - 1)
        break
      case 'Enter':
      case ' ': {
        const current = store.carry.get()
        end()
        if (current !== null) finishDrop(slot, store, current)
        break
      }
      case 'Escape':
        cancel()
        break
      case 'Tab':
        cancel()
        return
      default:
        // A command such as undo changes the screen the places were read from: put it back first.
        if ((event.metaKey || event.ctrlKey) && !MODIFIERS.includes(event.key)) cancel()
        taken = false
    }
    if (!taken) return
    event.preventDefault()
    event.stopPropagation()
  }
  const onPress = () => cancel()

  window.addEventListener('keydown', onKey, true)
  window.addEventListener('pointerdown', onPress, true)
  store.cancel = cancel
  store.carry.set({
    ...carry,
    by: 'keys',
    spot: walk[at]?.spot ?? null,
    refusal: null,
    refusedAt: null,
  })
  store.say(`Picked up ${carry.name}. ${where(at)}. ${HINT}`)
}
