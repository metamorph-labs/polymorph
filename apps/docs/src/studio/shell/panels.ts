import type { StudioView } from '../state/view-store'

/**
 * Which of Studio's panels are open. While the space under the bar is too narrow for two panels
 * side by side (`useOnePanelAtATime`), one is open at a time: opening the design panel closes the
 * history and opening the history closes the design panel.
 */

export type Panels = StudioView['panels']

/** The panels with `which` opened or closed, and the other closed when only one fits. */
export function withPanel(
  panels: Panels,
  which: keyof Panels,
  open: boolean,
  onePanel: boolean,
): Panels {
  const other: keyof Panels = which === 'design' ? 'history' : 'design'
  return { ...panels, [which]: open, ...(open && onePanel ? { [other]: false } : {}) }
}

/**
 * Whether the design panel is drawn. The history, open, takes the space a narrow window has, so
 * the design panel is drawn there only while the history is closed. Folded, it is its header.
 */
export const designShown = (panels: Panels, onePanel: boolean) => !(onePanel && panels.history)
