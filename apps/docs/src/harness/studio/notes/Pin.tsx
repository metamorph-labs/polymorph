import type { ReactNode } from 'react'

import styles from './pin.module.css'

/**
 * A comment's pin: the control that holds it (an AvatarButton with the author's face), placed at
 * a point of the layer it is drawn in, on the canvas or over a screen on the stage. It floats on a
 * raised round surface, so it reads over any screen, and draws a line on its edge while its thread
 * is open.
 *
 * `inside` puts the pin inside the top end corner of a box whose top end corner is the point, so
 * a pin on an element at the edge of a screen is not cut by the frame; `centred` centres it on the
 * point, as on a note's corner. Pins at one point are set side by side by `index`, toward the
 * box's start.
 *
 * Harness, because no member is placed over a surface that pans and zooms or over another
 * document at its scale.
 */
export interface PinProps {
  /** The point, in the pixels of the layer the pin is drawn in, measured from its left. */
  x: number
  y: number
  place?: 'inside' | 'centred'
  /** Its place among the pins at the same point: 0 for the first. */
  index?: number
  /** Whether its thread is the one open. */
  open?: boolean
  /** The control. */
  children: ReactNode
}

export function Pin({ x, y, place = 'inside', index = 0, open = false, children }: PinProps) {
  const step = `${String(index)} * (var(--pm-control-height-sm) + var(--pm-space-1))`
  const transform =
    place === 'inside'
      ? `translate(calc(-100% - var(--pm-space-1) - ${step}), var(--pm-space-1))`
      : `translate(calc(-50% - ${step}), -50%)`
  return (
    <div
      className={styles.pin}
      data-pin=""
      data-open={open ? '' : undefined}
      style={{ left: x, top: y, transform }}
    >
      {children}
    </div>
  )
}
