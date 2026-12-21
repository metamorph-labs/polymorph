import { composeTheme, resolveTheme } from '@polymorph/engine'
import type { Project } from '@polymorph/project'

/**
 * The lengths the canvas lays frames out with, from the project's own system: frames snap to a
 * grid of one space step, an arrow key moves them one step, and a frame shown beside another sits
 * a large space step away. A project on a tighter or looser density lays its canvas out to match
 * its screens.
 */
export interface CanvasSpace {
  /** The grid frames snap to and the step an arrow key moves them: space step 3. */
  grid: number
  /** The space between a frame and one shown beside it: space step 10. */
  gap: number
}

/** What the canvas uses when the main pairing does not resolve: standard density's lengths. */
export const STANDARD_SPACE: CanvasSpace = { grid: 8, gap: 96 }

const held = new WeakMap<Project['systems'], Map<string, CanvasSpace>>()

/** The canvas's lengths, from the project's main system at its own density. */
export function canvasSpace(project: Project): CanvasSpace {
  const { system: name, palette: paletteName } = project.manifest.main
  const key = `${name}/${paletteName}`
  const known = held.get(project.systems)?.get(key)
  if (known !== undefined) return known
  const system = project.systems[name]
  const palette = project.palettes[paletteName]
  let space = STANDARD_SPACE
  if (system !== undefined && palette !== undefined) {
    try {
      const steps = resolveTheme(composeTheme(system, palette)).tokens.density[system.axes.density]
        .space
      const grid = parseFloat(steps[3])
      const gap = parseFloat(steps[10])
      if (grid > 0 && gap > 0) space = { grid, gap }
    } catch {
      space = STANDARD_SPACE
    }
  }
  const map = held.get(project.systems) ?? new Map<string, CanvasSpace>()
  map.set(key, space)
  held.set(project.systems, map)
  return space
}

/** A length snapped to the grid. */
export const snapped = (value: number, grid: number) =>
  grid > 0 ? Math.round(value / grid) * grid : Math.round(value)
