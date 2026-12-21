import { useRef, type PointerEvent, type ReactNode } from 'react'

import styles from './drag-source.module.css'

/**
 * A list of things a designer drags onto a screen: Insert's members and the project's blocks. It
 * holds a List (or several) of members and turns a press held on one of its rows and moved past a
 * few pixels into a drag of that row's item (`onDragStart`). A press that does not move is the
 * row's own, so a click and the keys reach the List's item as they always do; the drag is for the
 * pointer, and the keys have the item's own way to be picked up.
 *
 * The rows are the List's items (`li`), in the order they are drawn, and each maps to the key at
 * its index in `keys`. A press on a row's menu of actions is the menu's.
 *
 * Harness, because no member starts a drag, and List's items take no handler for a press held.
 */
export interface DragSourceProps {
  /** The key of each row, in the order the rows are drawn. */
  keys: readonly string[]
  /** A row's press moved far enough to be a drag; the event is the move that went that far. */
  onDragStart: (key: string, event: PointerEvent<HTMLDivElement>) => void
  /** Whether rows may be dragged; when not, presses are the rows' own alone. */
  enabled?: boolean
  children: ReactNode
}

/** How far a held press moves, in CSS pixels, before it is a drag. */
const DRAG_DISTANCE = 4

export function DragSource({ keys, onDragStart, enabled = true, children }: DragSourceProps) {
  const pressed = useRef<{ key: string; pointerId: number; x: number; y: number } | null>(null)
  return (
    <div
      className={styles.source}
      data-draggable={enabled ? '' : undefined}
      onPointerDown={(event) => {
        pressed.current = null
        // A touch is the List's own: a swipe on a row shows its actions.
        if (!enabled || event.button !== 0 || event.pointerType === 'touch') return
        if (!(event.target instanceof Element)) return
        if (event.target.closest('[data-list-part="more"]') !== null) return
        const row = event.target.closest('li')
        if (row === null || !event.currentTarget.contains(row)) return
        const index = [...event.currentTarget.querySelectorAll('li')].indexOf(row)
        const key = keys[index]
        if (key === undefined) return
        pressed.current = { key, pointerId: event.pointerId, x: event.clientX, y: event.clientY }
      }}
      onPointerMove={(event) => {
        const held = pressed.current
        if (held === null || held.pointerId !== event.pointerId) return
        if (Math.hypot(event.clientX - held.x, event.clientY - held.y) < DRAG_DISTANCE) return
        pressed.current = null
        onDragStart(held.key, event)
      }}
      onPointerUp={() => {
        pressed.current = null
      }}
      onPointerCancel={() => {
        pressed.current = null
      }}
    >
      {children}
    </div>
  )
}
