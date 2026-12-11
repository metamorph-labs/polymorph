import type { SVGProps } from 'react'

import {
  devWarning,
  iconDrawing,
  iconsLeftOut,
  sayUnknownGlyph,
  type IconRole,
} from '@polymorph/engine'

import { drawGlyph } from './draw'
import { LateGlyph } from './LateGlyph'
import { ICON_MAP } from './map'

/**
 * `process.env.NODE_ENV` is the bare member expression an application's bundler replaces, so a
 * production build drops the gateway's warning and its message. It is declared here, because this
 * package compiles with no ambient environment types.
 */
declare const process: { env: { NODE_ENV?: string } }

/**
 * Renders a role's glyph: the `<svg>` around its elements. `Icon` names a role
 * and this draws it, from the table in `map.tsx`, the only file that may import
 * the icon set.
 *
 * The product's brand set comes first (`defineIcons`): a role or a name it holds
 * a drawing for draws that drawing in the same `<svg>`, and every other role
 * draws lucide's glyph. It reads the set as it renders and takes no hook, so the
 * set is registered before the first render, which the Vite plugin's theme
 * module and the module `polymorph icons` writes both do as they load.
 *
 * A build may keep in the table only the roles the application names
 * (`@polymorph/engine/vite`). A role it left out draws through `LateGlyph`,
 * which draws it when its drawing has been fetched.
 *
 * A name that is not a role reaches it only around the types. It draws the
 * `<svg>` with nothing in it rather than throwing, which would take the page
 * around it down, and a development build says so once for the name. It says
 * it while it renders, as it takes no hook: an Icon renders in a server
 * component too.
 */
export function GlyphSvg({
  glyph,
  ...props
}: { glyph: IconRole } & Omit<SVGProps<SVGSVGElement>, 'children'>) {
  if (process.env.NODE_ENV !== 'production') sayUnknownGlyph(glyph, ICON_MAP, devWarning)
  const drawing = iconDrawing(glyph, ICON_MAP)
  if (drawing.length === 0 && iconsLeftOut()) return <LateGlyph glyph={glyph} {...props} />
  return drawGlyph(drawing, props)
}
