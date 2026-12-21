import styles from './fit-marks.module.css'

/**
 * Marks over a screen drawn in its frame, round each text that does not fit while a view makes
 * text larger or words longer: a dashed line round the text, in the danger tone for a fault and
 * the warning tone for text an ellipsis shortens, with the number the list beside the screen gives
 * it. It sits in `ScreenFrame`'s overlay, at the frame's scale, and nothing of it enters the frame.
 *
 * It takes no press and is hidden from assistive technology, because the list names the same
 * texts and selects each one's element.
 *
 * Harness, because no member draws over another document at its scale.
 */

/** A text that does not fit, where it is drawn, in the page's own CSS pixels. */
export interface FitMark {
  number: number
  rect: { x: number; y: number; width: number; height: number }
  /** A fault, or text an ellipsis shortens on purpose. */
  tone: 'fault' | 'shortened'
}

export interface FitMarksProps {
  /** The frame's scale: a page pixel is `scale` pixels here. */
  scale: number
  marks: readonly FitMark[]
}

export function FitMarks({ scale, marks }: FitMarksProps) {
  if (marks.length === 0) return null
  return (
    <div className={styles.marks} aria-hidden="true">
      {marks.map((mark) => (
        <div
          key={mark.number}
          className={mark.tone === 'shortened' ? `${styles.mark} ${styles.shortened}` : styles.mark}
          style={{
            left: mark.rect.x * scale,
            top: mark.rect.y * scale,
            width: Math.max(mark.rect.width * scale, 1),
            height: Math.max(mark.rect.height * scale, 1),
          }}
        >
          <span className={styles.number}>{mark.number}</span>
        </div>
      ))}
    </div>
  )
}
