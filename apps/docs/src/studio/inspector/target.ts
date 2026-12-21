import type { Place, Screen, ScreenElement } from '@polymorph/project'

import type { Inspected } from './sections'

/**
 * What the inspector's sections read from what is inspected: the one selected element, and the
 * state the screen is shown in.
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

/** The one element selected, or `undefined` for the screen, a placed block or several nodes. */
export function selectedElement(selection: Inspected): Selected | undefined {
  if (selection.places.length !== 1) return undefined
  const place = selection.places[0] as Place
  return isElement(place.node)
    ? { screen: selection.screen, element: place.node, place }
    : undefined
}

/** The state shown: the view's when it is one of the screen's states, else the screen's first. */
export function stateOnShow(screen: Screen, viewState: string | null): string | undefined {
  const states = screen.states ?? []
  if (viewState !== null && states.some((state) => state.id === viewState)) return viewState
  return states[0]?.id
}
