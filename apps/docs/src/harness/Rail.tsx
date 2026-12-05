import type { ReactNode } from 'react'

import styles from './rail.module.css'

/**
 * An ordered list with a dot beside each item and a line joining the dots. The dots and the line
 * are drawing only, so they are hidden from assistive technology; the list itself says how many
 * items there are and in what order.
 */
export function Rail({ label, items }: { label: string; items: readonly ReactNode[] }) {
  return (
    <ol className={styles.rail} aria-label={label}>
      {items.map((item, index) => (
        <li key={index} className={styles.item}>
          <span className={styles.marker} aria-hidden="true">
            <span className={styles.line} />
            <span className={styles.dot} />
            <span className={styles.line} />
          </span>
          <div className={styles.body}>{item}</div>
        </li>
      ))}
    </ol>
  )
}
