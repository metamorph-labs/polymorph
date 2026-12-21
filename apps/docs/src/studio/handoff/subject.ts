import type { Project, Screen } from '@polymorph/project'

import { canvasSelection } from '../flows/canvas-selection'
import { framesInOrder, groupFrames } from '../pictures/order'
import { shownScreen } from '../screen/layers'
import type { StudioView } from '../state/view-store'

/**
 * The screens a handoff is for: those of the frames selected on the canvas, a group's frames
 * included, each screen once in reading order; with no frame selected, the screen on show.
 */
export function handedOff(
  project: Project,
  view: StudioView,
  frames?: readonly string[],
): Screen[] {
  const ids = frames ?? canvasSelection(view)
  const grouped = ids
    .filter((id) => id.startsWith('grp_'))
    .flatMap((group) => groupFrames(project, group).map((frame) => frame.id))
  const ordered = framesInOrder(project, [...ids.filter((id) => id.startsWith('frm_')), ...grouped])
  const screens: Screen[] = []
  for (const frame of ordered) {
    const screen = project.screens[frame.screen]
    if (screen !== undefined && !screens.includes(screen)) screens.push(screen)
  }
  if (screens.length > 0) return screens
  const shown = shownScreen(project, view)
  return shown === null ? [] : [shown]
}
