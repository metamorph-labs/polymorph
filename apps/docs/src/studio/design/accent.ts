import type { Operation, Palette } from '@polymorph/project'
import type { ChromaBudget } from '@polymorph/theme'

import { hueWords, STRENGTH } from './words'

/**
 * The accent colour, as the simple controls set it. A palette whose colour strength is None draws
 * its accent as ink, so a new hue would change nothing on the page. Setting the hue there also
 * raises the strength, in the same step, to the strength a house palette with colour most often
 * has.
 */

/** The strength most of the house palettes that carry colour have. `accent.test.ts` holds it. */
export const COLOURED_STRENGTH: ChromaBudget = 'medium'

/** The operations that set the accent's hue, and the history's label for them. */
export function accentChange(
  palette: Pick<Palette, 'name'>,
  hue: number,
  raise: boolean,
): { ops: Operation[]; label: string } {
  const set = (field: string, value: unknown): Operation => ({
    type: 'palette.set',
    name: palette.name,
    path: [field],
    value,
  })
  const colour = `Accent colour: ${hueWords(hue)}`
  if (!raise) return { ops: [set('accentHue', hue)], label: colour }
  return {
    ops: [set('accentHue', hue), set('chromaBudget', COLOURED_STRENGTH)],
    label: `${colour}, and colour strength: ${STRENGTH[COLOURED_STRENGTH].label}`,
  }
}
