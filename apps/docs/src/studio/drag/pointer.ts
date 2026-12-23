import type { DropSpot } from '@polymorph/project'

import { startEdgeScroll } from './edge-scroll'
import type { Carry, DragStore, Found } from './store'

/**
 * A drag with the pointer held: from Insert, the blocks, the layers or the stage. The pointer is
 * captured by the element it started on, so its moves keep coming over the screen's frame, and
 * each move asks the drop surfaces where it is (`DragStore.surfaces`). Held near an edge of what
 * scrolls, it scrolls it (`edge-scroll.ts`). Release drops at the spot
 * under the pointer; release over no spot, Escape, a cancelled pointer or the window losing focus
 * ends the drag with no change. The press that ends a drag is not a click on what is under it.
 */

/** Where a drag starts: the pointer and the element it was pressed on. */
export interface PointerStart {
  pointerId: number
  clientX: number
  clientY: number
  target: EventTarget | null
}

/** How far the pointer moves, in CSS pixels, before a press becomes a drag. */
export const DRAG_DISTANCE = 4

/** Whether a pointer has moved far enough from where it was pressed to start a drag. */
export const pastDragDistance = (
  from: { clientX: number; clientY: number },
  to: { clientX: number; clientY: number },
) => Math.hypot(to.clientX - from.clientX, to.clientY - from.clientY) >= DRAG_DISTANCE

/** The spot and refusal at a point, from the first surface the point is over. */
export function locateIn(store: DragStore, carry: Carry, clientX: number, clientY: number): Found {
  for (const surface of store.surfaces) {
    const found = surface.locate(clientX, clientY, carry)
    if (found !== null) return found
  }
  return { spot: null, refusal: null, refusedAt: null }
}

const sameSpot = (a: DropSpot | null, b: DropSpot | null) =>
  a === b ||
  (a !== null && b !== null && a.parent === b.parent && a.slot === b.slot && a.index === b.index)

export interface PointerDragHandlers {
  /** The drop, at the carry's spot. */
  onDrop: (carry: Carry) => void
  /** The drag ended with no drop, with the carry as it was. */
  onCancel?: (carry: Carry) => void
}

/** Starts carrying `carry` with the pointer pressed at `start`. */
export function startPointerDrag(
  store: DragStore,
  carry: Carry,
  start: PointerStart,
  handlers: PointerDragHandlers,
): void {
  store.cancel()
  const target = start.target instanceof Element ? start.target : null
  try {
    target?.setPointerCapture(start.pointerId)
  } catch {
    // A pointer that is no longer down cannot be captured; its moves still reach the window.
  }

  const move = (clientX: number, clientY: number) => {
    store.pointer.set({ x: clientX, y: clientY })
    const current = store.carry.get()
    if (current === null) return
    const found = locateIn(store, current, clientX, clientY)
    if (
      sameSpot(found.spot, current.spot) &&
      found.refusal === current.refusal &&
      found.refusedAt === current.refusedAt
    ) {
      return
    }
    store.carry.set({ ...current, ...found })
  }

  let ended = false
  const end = (drop: boolean) => {
    if (ended) return
    ended = true
    stopScroll()
    window.removeEventListener('pointermove', onMove, true)
    window.removeEventListener('pointerup', onUp, true)
    window.removeEventListener('pointercancel', onCancel, true)
    window.removeEventListener('keydown', onKey, true)
    window.removeEventListener('blur', onBlur)
    try {
      if (target?.hasPointerCapture(start.pointerId)) target.releasePointerCapture(start.pointerId)
    } catch {
      // Released already.
    }
    const last = store.carry.get() ?? carry
    store.carry.set(null)
    store.pointer.set(null)
    store.cancel = () => undefined
    if (drop && last.spot !== null) handlers.onDrop(last)
    else handlers.onCancel?.(last)
  }

  const onMove = (event: PointerEvent) => {
    if (event.pointerId !== start.pointerId) return
    move(event.clientX, event.clientY)
  }
  const onUp = (event: PointerEvent) => {
    if (event.pointerId !== start.pointerId) return
    move(event.clientX, event.clientY)
    // The release ends the drag; the click it makes reaches nothing under it.
    const swallow = (click: MouseEvent) => {
      click.preventDefault()
      click.stopPropagation()
    }
    window.addEventListener('click', swallow, { capture: true, once: true })
    window.setTimeout(() => window.removeEventListener('click', swallow, true), 0)
    end(true)
  }
  const onCancel = (event: PointerEvent) => {
    if (event.pointerId === start.pointerId) end(false)
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    end(false)
  }
  const onBlur = () => end(false)

  window.addEventListener('pointermove', onMove, true)
  window.addEventListener('pointerup', onUp, true)
  window.addEventListener('pointercancel', onCancel, true)
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('blur', onBlur)
  const stopScroll = startEdgeScroll(
    () => store.pointer.get(),
    () => {
      const at = store.pointer.get()
      if (at !== null) move(at.x, at.y)
    },
  )
  store.cancel = () => end(false)
  store.carry.set({ ...carry, by: 'pointer', spot: null, refusal: null, refusedAt: null })
  move(start.clientX, start.clientY)
}
