'use client'

import { useSyncExternalStore, type SVGProps } from 'react'

import { iconDrawing, iconsAwaited, subscribeIcons, type IconRole } from '@polymorph/engine'

import { drawGlyph, keptGlyph, type Drawing } from './draw'
import { ICON_MAP } from './map'

const NONE: Drawing = []

/**
 * Draws a role whose drawing the build left out of the table, once it has been
 * fetched (`leftOutIcons` in `@polymorph/engine`).
 *
 * `GlyphSvg` takes no hook, because an Icon renders in a server component too,
 * so it cannot draw again when the drawings arrive. It renders this in its
 * place for a name it finds no drawing for, in a build that left drawings out.
 * This subscribes to the icon set and draws the same `<svg>`.
 *
 * Until the drawings have been fetched it leaves the inside of the `<svg>` as
 * the document has it (`keptGlyph`): the drawing a server rendered, whose table
 * held the role, or nothing on a page that was not rendered on a server. So a
 * hydrated page shows the glyph before the fetch and after it, and reports no
 * mismatch. A fetch that never succeeds leaves the server's drawing there.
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
  const awaited = useSyncExternalStore(subscribeIcons, iconsAwaited, () => true)
  return drawing.length === 0 && awaited ? keptGlyph(props) : drawGlyph(drawing, props)
}
