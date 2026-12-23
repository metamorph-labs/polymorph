import { useRef, type MouseEvent, type PointerEvent, type ReactNode, type Ref } from 'react'

import styles from './stage-marks.module.css'

/**
 * Studio's marks over a screen drawn in its frame: the outline of what is under the pointer, the
 * outline of each selected element with its member's name, and whatever else the caller draws
 * there (`children`). It sits in `ScreenFrame`'s overlay, at the frame's scale, and nothing of it
 * enters the frame.
 *
 * It is also what a pointer presses while the screen is being designed: a press selects the
 * element under it, with Shift adds it to the selection or takes it out, and a double press opens
 * it, as for editing its text in place. The caller says which element is under a point
 * (`nodeAt`), from the boxes the frame reported. While the screen is tried as a person would use it
 * (`active` false), presses pass through to the screen.
 *
 * While something is dragged onto the screen, it draws where it would go (`drop`): a line between
 * two siblings or a box over an element that holds nothing yet, an outline of the element it goes
 * into, and an outline of an element that refuses it. A press held and moved past a few pixels
 * starts a drag of the element pressed (`onDragStart`).
 *
 * The marks are for a pointer. The layers panel offers the same selection and the same moves by
 * keyboard, so the layer is hidden from assistive technology.
 *
 * Harness, because no member draws over another document at its scale.
 */

/** A box of the page, in the page's own CSS pixels. */
export interface MarkRect {
  x: number
  y: number
  width: number
  height: number
}

/** Where a dragged element would go, as drawn over the screen. */
export interface StageDrop {
  /** A line between siblings (no height, or no width), or a box over an empty element. */
  mark: { kind: 'line'; rect: MarkRect; axis: 'x' | 'y' } | { kind: 'box'; rect: MarkRect } | null
  /** The element it goes into. */
  parent: MarkRect | null
  /** An element under the pointer that refuses it. */
  refused: MarkRect | null
}

export interface StageMarksProps {
  /** The frame's scale: a page pixel is `scale` pixels here. */
  scale: number
  /** Whether presses select; when `false` they reach the screen. */
  active: boolean
  /** The box under the pointer, or `null`. */
  hovered: MarkRect | null
  /** The selected elements' boxes, each with what its mark says. */
  selected: readonly { id: string; rect: MarkRect; name: string }[]
  /** The element under a point of the page, in the page's pixels. */
  nodeAt: (x: number, y: number) => string | null
  onHover: (id: string | null) => void
  /** A press on an element, or on nothing; `extend` when Shift was held. */
  onPress: (id: string | null, extend: boolean) => void
  /** A double press on an element. */
  onOpen: (id: string) => void
  /** Where a dragged element would go, or `null` while nothing is dragged. */
  drop?: StageDrop | null
  /**
   * A press held on an element and moved past a few pixels: a drag of it starts. The event is the
   * move that passed the distance.
   */
  onDragStart?: (id: string, event: PointerEvent<HTMLDivElement>) => void
  /** More marks, placed in the page's pixels times `scale`. */
  children?: ReactNode
  /** The layer, for a caller that turns a point of the window into the page's pixels. */
  ref?: Ref<HTMLDivElement>
}

/** How far a held press moves, in CSS pixels, before it is a drag. */
const DRAG_DISTANCE = 4

/**
 * A box's place and size here, from the page's pixels. The frame reports boxes from the page's
 * left, whichever way its text reads, so they are placed from the left here too.
 */
const placed = (rect: MarkRect, scale: number) => ({
  left: rect.x * scale,
  top: rect.y * scale,
  width: rect.width * scale,
  height: rect.height * scale,
})

/**
 * The part of a mark below the frame's top, or `null` when none is. An element scrolled partly out
 * of view is marked from the frame's top edge, where its name stays in sight.
 */
const inFrame = (rect: MarkRect): MarkRect | null => {
  if (rect.y >= 0) return rect
  const height = rect.height + rect.y
  return height <= 0 ? null : { ...rect, y: 0, height }
}

export function StageMarks({
  scale,
  active,
  hovered,
  selected,
  nodeAt,
  onHover,
  onPress,
  onOpen,
  drop = null,
  onDragStart,
  children,
  ref,
}: StageMarksProps) {
  // The element a held press started on, until it moves far enough to be a drag or lets go.
  const pressed = useRef<{ id: string; pointerId: number; x: number; y: number } | null>(null)
  /** The page's point under a pointer event. */
  const pointOf = (event: PointerEvent<HTMLDivElement> | MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    return { x: (event.clientX - box.left) / scale, y: (event.clientY - box.top) / scale }
  }

  const over = hovered === null ? null : inFrame(hovered)
  return (
    <div
      className={styles.marks}
      data-mark-layer=""
      data-active={active ? '' : undefined}
      aria-hidden="true"
      ref={ref}
      data-dropping={drop === null ? undefined : ''}
      onPointerMove={(event) => {
        if (!active) return
        const held = pressed.current
        if (held !== null && held.pointerId === event.pointerId) {
          const moved = Math.hypot(event.clientX - held.x, event.clientY - held.y)
          if (moved >= DRAG_DISTANCE) {
            pressed.current = null
            onDragStart?.(held.id, event)
          }
          return
        }
        if (drop !== null) return
        const { x, y } = pointOf(event)
        onHover(nodeAt(x, y))
      }}
      onPointerLeave={() => {
        if (active) onHover(null)
      }}
      onPointerDown={(event) => {
        if (!active || event.button !== 0) return
        // The press is Studio's: the frame gets no focus and nothing on the page is selected.
        event.preventDefault()
        const { x, y } = pointOf(event)
        const id = nodeAt(x, y)
        onPress(id, event.shiftKey)
        pressed.current =
          id === null || onDragStart === undefined
            ? null
            : { id, pointerId: event.pointerId, x: event.clientX, y: event.clientY }
      }}
      onPointerUp={() => {
        pressed.current = null
      }}
      onDoubleClick={(event) => {
        if (!active) return
        const { x, y } = pointOf(event)
        const id = nodeAt(x, y)
        if (id !== null) onOpen(id)
      }}
    >
      {drop?.parent == null ? null : (
        <div
          className={styles.dropParent}
          data-mark="drop-parent"
          style={placed(drop.parent, scale)}
        />
      )}
      {drop?.refused == null ? null : (
        <div className={styles.refused} data-mark="refused" style={placed(drop.refused, scale)} />
      )}
      {drop?.mark == null ? null : (
        <div
          className={drop.mark.kind === 'box' ? styles.dropBox : styles.dropLine}
          data-mark="drop"
          data-axis={drop.mark.kind === 'line' ? drop.mark.axis : undefined}
          style={placed(drop.mark.rect, scale)}
        />
      )}
      {over === null || drop !== null ? null : (
        <div className={styles.hover} data-mark="hover" style={placed(over, scale)} />
      )}
      {selected.map((mark) => {
        const rect = inFrame(mark.rect)
        return rect === null ? null : (
          <div
            key={mark.id}
            className={styles.selected}
            data-mark={mark.id}
            data-flat={rect.height < 1 ? '' : undefined}
            style={placed(rect, scale)}
          >
            <span className={styles.name}>{mark.name}</span>
          </div>
        )
      })}
      {children}
    </div>
  )
}
