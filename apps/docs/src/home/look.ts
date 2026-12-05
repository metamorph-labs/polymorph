import {
  composeTheme,
  emitThemeCSS,
  parsePalette,
  parseSystem,
  resolveTheme,
} from '@polymorph/theme'

import { DEFAULT_SYSTEM, findSystem } from '../themes'

/**
 * The look a reader makes on the landing page: the default system with three of its decisions
 * and its accent colour replaced, derived by the engine that derives every shipped look.
 *
 * It is worn under a name no file in `design/` may have, because the emitted block is scoped by
 * the pairing's names and must never match a shipped one. `pm-` is the engine's own namespace.
 */
export const OWN_LOOK = 'pm-home'

export const GEOMETRIES = ['sharp', 'crisp', 'soft', 'round'] as const
export const DEPTHS = ['flat', 'borders', 'elevated'] as const
export const DENSITIES = ['compact', 'standard', 'comfortable'] as const

export interface Decisions {
  geometry: (typeof GEOMETRIES)[number]
  depth: (typeof DEPTHS)[number]
  density: (typeof DENSITIES)[number]
  /** The accent's hue, in degrees. */
  hue: number
}

export const STARTING: Decisions = {
  geometry: 'soft',
  depth: 'borders',
  density: 'standard',
  hue: 255,
}

/**
 * The stylesheet of the look these decisions make, or the engine's refusal in its own words. A
 * look whose colours fail a contrast law is refused whole, so the page keeps the last one drawn.
 */
export function derive(decisions: Decisions): { css: string } | { fault: string } {
  const base = findSystem(DEFAULT_SYSTEM)
  try {
    const system = parseSystem({
      ...base,
      name: OWN_LOOK,
      axes: {
        ...base.axes,
        geometry: decisions.geometry,
        depth: decisions.depth,
        density: decisions.density,
      },
    })
    const palette = parsePalette({
      name: OWN_LOOK,
      accentHue: decisions.hue,
      neutralHue: decisions.hue,
      neutralTint: 0.004,
      chromaBudget: 'medium',
    })
    return { css: emitThemeCSS(resolveTheme(composeTheme(system, palette))) }
  } catch (error) {
    return { fault: error instanceof Error ? error.message : String(error) }
  }
}
