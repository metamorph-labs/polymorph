import styles from './drag-chip.module.css'

/**
 * What a designer drags, drawn by the pointer: its name, and where it would go or why it cannot go
 * there. It follows the pointer over Studio's whole page, over the panels and the screen alike,
 * and takes no press. It is under the pointer and after it, and near the window's bottom or end edge it
 * is over the pointer or before it, so its words are never cut off. It is drawn for the pointer only and hidden from assistive technology; the
 * drag layer says the same in a live region (`Announcer`).
 *
 * Harness, because no member is drawn at the pointer's place.
 */
export interface DragChipProps {
  /** The pointer's place in the window. */
  x: number
  y: number
  /** What is dragged: "Button", "the block “Promo card”". */
  name: string
  /** Where it would go. */
  detail: string | null
  /** Why the element under the pointer does not take it. */
  note: string | null
  /** `refused` when it goes nowhere here and the place under the pointer refuses it. */
  place: 'spot' | 'refused' | 'none'
}

/** The most room the chip takes from the pointer, in CSS pixels (`drag-chip.module.css`). */
const ROOM = { width: 320, height: 144 }

export function DragChip({ x, y, name, detail, note, place }: DragChipProps) {
  return (
    <div
      className={styles.chip}
      data-drag-chip=""
      data-place={place}
      data-above={y > window.innerHeight - ROOM.height ? '' : undefined}
      data-before={x > window.innerWidth - ROOM.width ? '' : undefined}
      aria-hidden="true"
      style={{ left: x, top: y }}
    >
      <span className={styles.name}>{name}</span>
      {detail === null ? null : <span className={styles.detail}>{detail}</span>}
      {note === null ? null : <span className={styles.note}>{note}</span>}
    </div>
  )
}
