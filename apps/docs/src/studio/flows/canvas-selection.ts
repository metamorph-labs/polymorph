import type { StudioView } from '../state/view-store'

/**
 * What is selected on the canvas, as the flows read and set it: lasting ids of frames, arrows,
 * notes and groups, told apart by their prefixes (`frm_`, `arw_`, `nte_`, `grp_`). The canvas
 * keeps it in the view, apart from what is selected on a screen, under `canvasSelection`.
 */

/** The view's field that holds the canvas's selection. */
export const CANVAS_SELECTION = 'canvasSelection'

/** The ids selected on the canvas, in the order they were selected. */
export function canvasSelection(view: StudioView): readonly string[] {
  const held: unknown = (view as unknown as Record<string, unknown>)[CANVAS_SELECTION]
  return Array.isArray(held) ? held.filter((id): id is string => typeof id === 'string') : []
}

/** The change to the view that selects `ids` on the canvas. */
export function selectOnCanvas(ids: readonly string[]): Partial<StudioView> {
  const change: Record<string, unknown> = { [CANVAS_SELECTION]: [...ids] }
  return change as Partial<StudioView>
}

/** The arrows among the ids selected on the canvas. */
export const selectedArrows = (view: StudioView): string[] =>
  canvasSelection(view).filter((id) => id.startsWith('arw_'))
