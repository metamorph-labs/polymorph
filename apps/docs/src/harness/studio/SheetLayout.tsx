import type { ReactNode } from 'react'

import styles from './sheet-layout.module.css'

/**
 * The system sheet's page: a region over the space under Studio's bar that scrolls by itself,
 * with its controls held at the top. The sheet's frames load as they come near the part of this
 * region a person sees (`GalleryFrame`).
 *
 * Harness, because no member lays out a tool's page that fills the space under its bar and
 * scrolls on its own: a page archetype scrolls the document.
 */
export interface SheetLayoutProps {
  /** The region's name: "System sheet". */
  label: string
  /** The controls held at the top. */
  head: ReactNode
  /** Whether a panel is open at the start edge, so the sheet's content sits clear of it. */
  startPanel?: boolean
  /** Whether a panel is open at the end edge. */
  endPanel?: boolean
  children: ReactNode
}

export function SheetLayout({
  label,
  head,
  startPanel = false,
  endPanel = false,
  children,
}: SheetLayoutProps) {
  return (
    // The region scrolls, so it is a tab stop: a keyboard reaches it to scroll it.
    <section
      className={styles.sheet}
      aria-label={label}
      tabIndex={0}
      data-start-panel={startPanel ? '' : undefined}
      data-end-panel={endPanel ? '' : undefined}
    >
      <div className={styles.head}>{head}</div>
      <div className={styles.body}>{children}</div>
    </section>
  )
}
