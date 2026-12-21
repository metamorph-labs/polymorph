import type { ReactNode } from 'react'

import styles from './picture-preview.module.css'

/**
 * The space a screen frame is drawn in while its picture is made: a box of a fixed height in the
 * picture dialog, which the frame is scaled to fit (`ScreenFrame` with `fit="contain"`). The frame
 * drawn there is the one the picture is taken of, so the person sees what they save.
 *
 * Harness, because a frame fitted to its height needs a box whose height is set, and no member
 * sets one.
 */
export function PicturePreview({ children }: { children: ReactNode }) {
  return (
    <div className={styles.preview} data-picture-preview="">
      {children}
    </div>
  )
}
