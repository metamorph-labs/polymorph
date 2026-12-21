import type { PointerEvent, ReactNode } from 'react'

import styles from './preview-stage.module.css'

export interface PreviewStageProps {
  /** Whether a panel is open at the start edge, so the screen sits clear of it. */
  startPanel: boolean
  /** Whether a panel is open at the end edge. */
  endPanel: boolean
  /**
   * A press on the stage's empty space: beside the screen, between the controls, anywhere no
   * control and no mark of the screen takes it. Studio clears the selection there.
   */
  onEmptyPress?: () => void
  children: ReactNode
}

/** What takes a press of its own on the stage: controls, the frame and the marks over it. */
const TAKES_PRESS =
  'a, button, input, select, textarea, label, iframe, img, [role], [tabindex], [aria-hidden="true"]'

/**
 * The space under Studio's bar where one screen is shown, between the panels that float over it.
 * The screen sits in the room the open panels leave, centred, and no wider than a desktop screen
 * drawn at its own size. Where the space is too narrow for a panel beside the screen, a panel
 * covers it instead.
 */
export function PreviewStage({ startPanel, endPanel, onEmptyPress, children }: PreviewStageProps) {
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (onEmptyPress === undefined || event.button !== 0) return
    if (event.target instanceof Element && event.target.closest(TAKES_PRESS) !== null) return
    onEmptyPress()
  }
  return (
    <div
      className={styles.stage}
      data-start-panel={startPanel ? '' : undefined}
      data-end-panel={endPanel ? '' : undefined}
      onPointerDown={onPointerDown}
    >
      <div className={styles.content}>{children}</div>
    </div>
  )
}
