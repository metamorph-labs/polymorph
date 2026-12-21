import type { StudioView } from '../state/view-store'

/**
 * Which of Studio's panels are open. The design panel is at the start edge. The end edge holds
 * the inspector of the selection, folded or open, or the history in its place while the history
 * is open.
 *
 * While the space under the bar is too narrow for two panels side by side
 * (`useOnePanelAtATime`), one panel is open at a time: the design panel, which then holds the
 * inspector under the layers, or the history.
 */

export type Panels = StudioView['panels']

/** The panels with `which` opened or closed, and the other edge closed when only one fits. */
export function withPanel(
  panels: Panels,
  which: keyof Panels,
  open: boolean,
  onePanel: boolean,
): Panels {
  const next = { ...panels, [which]: open }
  if (!open || !onePanel || which === 'inspector') return next
  return which === 'design' ? { ...next, history: false } : { ...next, design: false }
}

/**
 * Whether the design panel is drawn. The history, open, takes the space a narrow window has, so
 * the design panel is drawn there only while the history is closed. Folded, it is its header.
 */
export const designShown = (panels: Panels, onePanel: boolean) => !(onePanel && panels.history)

/**
 * Whether the inspector is drawn at the end edge: while the history is closed, the canvas or a
 * screen is on show, and two panels fit. Where one fits, the design panel holds the inspector
 * instead. The system sheet has no inspector.
 */
export const inspectorShown = (panels: Panels, onePanel: boolean, area: StudioView['area']) =>
  !onePanel && !panels.history && area !== 'sheet'

/** Whether a panel at the end edge is open, so the screen sits clear of it. */
export const endOpen = (panels: Panels, onePanel: boolean, area: StudioView['area']) =>
  panels.history || (inspectorShown(panels, onePanel, area) && panels.inspector)
