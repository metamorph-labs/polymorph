import type { Project, ThreadTarget } from '@polymorph/project'

import { notesView } from '../notes/view'
import { shownScreen, shownState } from '../screen/layers'
import type { StudioView } from '../state/view-store'

/**
 * The place a new comment is for when the page names none: the one selected note, or else the
 * screen on show, its one selected element, and the state on show when the screen has more than
 * one. A comment on a screen with states is about the state the designer is looking at.
 */
export function currentTarget(
  project: Project,
  view: Pick<StudioView, 'screen' | 'state' | 'selection'>,
  notes: readonly string[] = notesView().selected,
): ThreadTarget | null {
  const note = notes.length === 1 ? notes[0] : undefined
  if (note !== undefined && project.canvas.notes.some((each) => each.id === note)) {
    return { note }
  }
  const screen = shownScreen(project, view)
  if (screen === null) return null
  const states = screen.states ?? []
  const state = states.length > 1 ? shownState(screen, view) : null
  const element = view.selection.length === 1 ? view.selection[0] : undefined
  return {
    screen: screen.id,
    ...(element === undefined ? {} : { element }),
    ...(state === null ? {} : { state: state.id }),
  }
}

/**
 * Shows the place a thread is on in the Screen area, when the page gives no way of its own: the
 * screen, in the thread's state, with its element selected. An element inside a placed block is
 * shown by selecting the placement, which is what a press on the stage selects.
 */
export function showOnScreen(
  on: ThreadTarget,
  setView: (change: Partial<StudioView>) => void,
): void {
  if ('note' in on) return
  const element = on.element?.split('/')[0]
  setView({
    screen: on.screen,
    ...(on.state === undefined ? {} : { state: on.state }),
    selection: element === undefined ? [] : [element],
  })
}
