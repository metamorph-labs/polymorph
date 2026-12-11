'use client'

import { useSyncExternalStore, type SVGProps } from 'react'

import { iconDrawing, subscribeIcons, type IconRole } from '@polymorph/engine'

import { drawGlyph, type Drawing } from './draw'
import { ICON_MAP } from './map'

const NONE: Drawing = []

/**
 * Draws a role whose drawing the build left out of the table, once it has been
 * fetched (`leftOutIcons` in `@polymorph/engine`).
 *
 * `GlyphSvg` takes no hook, because an Icon renders in a server component too,
 * so it cannot draw again when the drawings arrive. It renders this in its
 * place for a name it finds no drawing for, in a build that left drawings out.
 * This subscribes to the icon set and draws the same `<svg>`, empty until the
 * drawing is there.
 */
export function LateGlyph({
  glyph,
  ...props
}: { glyph: IconRole } & Omit<SVGProps<SVGSVGElement>, 'children'>) {
  const drawing = useSyncExternalStore(
    subscribeIcons,
    () => iconDrawing(glyph, ICON_MAP),
    () => NONE,
  )
  return drawGlyph(drawing, props)
}
