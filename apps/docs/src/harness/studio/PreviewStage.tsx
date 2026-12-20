import type { ReactNode } from 'react'

import styles from './preview-stage.module.css'

export interface PreviewStageProps {
  /** Whether a panel is open at the start edge, so the screen sits clear of it. */
  startPanel: boolean
  /** Whether a panel is open at the end edge. */
  endPanel: boolean
  children: ReactNode
}

/**
 * The space under Studio's bar where one screen is shown, between the panels that float over it.
 * The screen sits in the room the open panels leave, centred, and no wider than a desktop screen
 * drawn at its own size. Where the space is too narrow for a panel beside the screen, a panel
 * covers it instead.
 */
export function PreviewStage({ startPanel, endPanel, children }: PreviewStageProps) {
  return (
    <div
      className={styles.stage}
      data-start-panel={startPanel ? '' : undefined}
      data-end-panel={endPanel ? '' : undefined}
    >
      <div className={styles.content}>{children}</div>
    </div>
  )
}
