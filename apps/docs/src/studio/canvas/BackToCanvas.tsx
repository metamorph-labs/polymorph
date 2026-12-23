import { Button } from '@polymorph/react-ui'

import type { StudioSlotProps } from '../shell/slots'
import { BACK_TO_CANVAS, canvasView } from './open'

/**
 * The way from one screen back to the canvas, at the start of the screen's row of switches. The
 * canvas opens where it was left, with the frame that was opened selected (`open.ts`).
 */
export function BackToCanvas(slot: StudioSlotProps) {
  const { project, view, setView } = slot
  return (
    <Button
      variant="ghost"
      tone="neutral"
      size="sm"
      icon="back"
      iconOnly
      label={BACK_TO_CANVAS}
      onClick={() => setView(canvasView(project, view))}
    />
  )
}
