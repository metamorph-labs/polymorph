import type { ReactNode } from 'react'

import styles from './stage-hint.module.css'

/**
 * Words over the middle of a screen that holds nothing yet, saying how to start it. They sit on a
 * surface of Studio's own, because the screen under them wears the project's colours, light or
 * dark. A press goes through them to the screen, where a dragged component is dropped.
 *
 * Harness, because no member floats over another document.
 */
export function StageHint({ children }: { children: ReactNode }) {
  return (
    <div className={styles.layer}>
      <div className={styles.hint}>{children}</div>
    </div>
  )
}
