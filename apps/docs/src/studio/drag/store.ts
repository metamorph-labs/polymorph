import type { Carried, DropSpot, SpotReading } from '@polymorph/project'
import { useSyncExternalStore } from 'react'

import type { StudioSlotProps } from '../shell/slots'
import { useSession } from '../state/context'
import type { Session } from '../state/session'

/**
 * What a designer carries while they drag or move something on a screen, by pointer or by keys,
 * and where it would go. It is view state of the moment, kept apart from the view store, because
 * it changes with each move of the pointer and belongs to no saved view.
 *
 * The stage and the layers each register a drop surface (`DropSurface`), which says where a point
 * of the window is in it. The pointer's drag asks them in turn (`pointer.ts`), and the keyboard's
 * walk moves through the spots in reading order (`keys.ts`). Both set the spot here, and the
 * stage, the layers and the chip by the pointer draw it.
 */

/** What is carried, and where it would go. */
export interface Carry {
  /** The screen it goes into, by id. */
  screen: string
  carried: Carried
  /** What is carried, in words: "Button", "the block “Promo card”", "2 elements". */
  name: string
  /** How it is carried: with the pointer held, or by the keys. */
  by: 'pointer' | 'keys'
  /** Every seat of the screen with the check's verdict, read when it was picked up. */
  readings: readonly SpotReading[]
  /** Where it would go now, lawful or where moved nodes are now; `null` for nowhere. */
  spot: DropSpot | null
  /** Why the place under the pointer does not take it, in the check's words, or `null`. */
  refusal: string | null
  /** The element under the pointer that refuses it, or `null`. */
  refusedAt: string | null
}

/** Where a point is in a part of the page that takes a drop. */
export interface DropSurface {
  /** The spot and refusal at a point of the window, or `null` when the point is not over it. */
  locate: (clientX: number, clientY: number, carry: Carry) => Found | null
}

/** Where a point is: the spot, and the element that refuses what is carried with why. */
export interface Found {
  spot: DropSpot | null
  refusal: string | null
  refusedAt: string | null
}

/** A value that is read with `useSyncExternalStore`. */
interface Cell<T> {
  get: () => T
  set: (value: T) => void
  subscribe: (listener: () => void) => () => void
}

function cell<T>(initial: T): Cell<T> {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set(next) {
      if (Object.is(next, value)) return
      value = next
      for (const listener of listeners) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** What a live region last said, keyed so that the same words said again are said again. */
export interface Saying {
  key: number
  words: string
}

export interface DragStore {
  carry: Cell<Carry | null>
  /** The pointer's place in the window while it carries something. */
  pointer: Cell<{ x: number; y: number } | null>
  saying: Cell<Saying>
  /** Says words to a screen reader, through the live region the drag layer draws. */
  say: (words: string) => void
  surfaces: Set<DropSurface>
  /** Ends what is carried now, if anything, as a cancel would; set by the one who carries it. */
  cancel: () => void
}

export function createDragStore(): DragStore {
  const saying = cell<Saying>({ key: 0, words: '' })
  const store: DragStore = {
    carry: cell<Carry | null>(null),
    pointer: cell<{ x: number; y: number } | null>(null),
    saying,
    say: (words) => saying.set({ key: saying.get().key + 1, words }),
    surfaces: new Set(),
    cancel: () => undefined,
  }
  return store
}

/**
 * The stores, by the view store's `set` of the session they belong to. A slot carries that
 * function (`StudioSlotProps.setView`) and the session holds it, so a page command, which is
 * handed a slot, and a part, which reads the session, reach the same store.
 */
const STORES = new WeakMap<object, DragStore>()

function storeOf(key: object): DragStore {
  let store = STORES.get(key)
  if (store === undefined) {
    store = createDragStore()
    STORES.set(key, store)
  }
  return store
}

/** The drag store of a session. */
export const dragStoreOf = (session: Session): DragStore => storeOf(session.view.set)

/** The drag store of the session a slot is handed from. */
export const slotDragStore = (slot: StudioSlotProps): DragStore => storeOf(slot.setView)

/** The open session's drag store. */
export const useDragStore = (): DragStore => dragStoreOf(useSession())

/** What is carried now, or `null`. */
export function useCarry(): Carry | null {
  const store = useDragStore()
  return useSyncExternalStore(store.carry.subscribe, store.carry.get, store.carry.get)
}

/** The pointer's place while something is carried. */
export function usePointer(): { x: number; y: number } | null {
  const store = useDragStore()
  return useSyncExternalStore(store.pointer.subscribe, store.pointer.get, store.pointer.get)
}

/** What the live region says now. */
export function useSaying(): Saying {
  const store = useDragStore()
  return useSyncExternalStore(store.saying.subscribe, store.saying.get, store.saying.get)
}
