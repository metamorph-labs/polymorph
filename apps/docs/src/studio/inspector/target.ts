import {
  places,
  type Frame,
  type Place,
  type Project,
  type Screen,
  type ScreenElement,
} from '@polymorph/project'

/**
 * What the inspector's sections are about: the screen, frame or element a selection names. The
 * selection holds lasting ids (`state/view-store.ts`), so each is found by its id.
 */

/** A selected element with the screen that holds it and its place in the screen's tree. */
export interface Selected {
  screen: Screen
  element: ScreenElement
  place: Place
}

const isElement = (value: unknown): value is ScreenElement =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { component?: unknown }).component === 'string' &&
  typeof (value as { id?: unknown }).id === 'string'

/** The frame with this id, or `undefined`. */
export const frameOf = (project: Project, id: string): Frame | undefined =>
  project.canvas.frames.find((frame) => frame.id === id)

/** The element with this id and the screen that holds it, or `undefined`. */
export function elementOf(project: Project, id: string): Selected | undefined {
  for (const screen of Object.values(project.screens)) {
    for (const place of places(screen.root)) {
      if (place.node.id === id && isElement(place.node)) {
        return { screen, element: place.node, place }
      }
    }
  }
  return undefined
}

/** The one element a selection names, or `undefined` when it names none or several things. */
export function selectedElement(
  project: Project,
  selection: readonly string[],
): Selected | undefined {
  return selection.length === 1 ? elementOf(project, selection[0] as string) : undefined
}

/**
 * The screen a selection is about: a selected screen, the screen of a selected frame or element,
 * or with nothing selected the screen on show (`screen`, else the project's first). `undefined`
 * for a selection of several things or of something no screen holds.
 */
export function screenOfSelection(
  project: Project,
  selection: readonly string[],
  onShow: string | null = null,
): Screen | undefined {
  if (selection.length === 0) {
    const id = onShow ?? project.manifest.screens[0]
    return id === undefined ? undefined : project.screens[id]
  }
  if (selection.length !== 1) return undefined
  const id = selection[0] as string
  const screen = project.screens[id]
  if (screen !== undefined) return screen
  const frame = frameOf(project, id)
  if (frame !== undefined) return project.screens[frame.screen]
  return elementOf(project, id)?.screen
}

/**
 * The state shown: a selected frame's, else the view's when it is one of the screen's states,
 * else the screen's first. `undefined` for a screen with no states.
 */
export function stateOnShow(
  project: Project,
  screen: Screen,
  selection: readonly string[],
  viewState: string | null,
): string | undefined {
  const states = screen.states ?? []
  const frame = selection.length === 1 ? frameOf(project, selection[0] as string) : undefined
  const wanted = frame !== undefined ? frame.state : viewState
  if (wanted !== null && wanted !== undefined && states.some((state) => state.id === wanted)) {
    return wanted
  }
  return states[0]?.id
}
