import type { ReactNode } from 'react'

import styles from './transcript.module.css'

/** A box of one fixed height for a LogView to fill. */
export function Transcript({ children }: { children: ReactNode }) {
  return <div className={styles.box}>{children}</div>
}
