/**
 * How many of Studio's panels the space under the bar holds side by side. `StudioLayout.tsx`
 * measures the space and says it to the page (`useOnePanelAtATime`), which then shows one panel at
 * a time.
 */

/** A panel's default width in steps of `--pm-space-10`, as `overlay-panel.module.css` sets it. */
export const PANEL_WIDTH = 3.5

/**
 * Whether two panels at their default width fit side by side in a space `width` pixels wide, with
 * the margin a panel keeps from each edge of the space and from the other panel. `step` is
 * `--pm-space-10` and `margin` is `--pm-space-4`, in pixels.
 */
export function twoPanelsFit(width: number, step: number, margin: number): boolean {
  return width >= 2 * PANEL_WIDTH * step + 3 * margin
}
