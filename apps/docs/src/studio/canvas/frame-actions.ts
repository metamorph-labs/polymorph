import type { Frame, Project } from '@polymorph/project'

import type { StudioSlotProps } from '../shell/slots'

/**
 * The commands other parts of Studio add to a frame's menu on the canvas, after the canvas's own
 * (Open, Show beside it, Duplicate, Group, Take off the canvas): Play from here, Save as picture.
 * The menu lists each action whose `when` holds for the frame, in this list's order, and the
 * frame inspector offers the same actions as buttons.
 *
 * An action that changes the project does it through `slot.dispatch`, as one labelled step.
 */
export interface FrameAction {
  /** A name for the action, unique in the list. */
  id: string
  /** Its words in the menu: "Play from here". */
  label: string
  /** Whether the frame's menu offers it; always when absent. */
  when?: (frame: Frame, project: Project) => boolean
  run: (frame: Frame, slot: StudioSlotProps) => void
}

export const FRAME_ACTIONS: FrameAction[] = []
