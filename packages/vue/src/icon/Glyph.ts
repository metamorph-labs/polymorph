import { h, shallowRef, type FunctionalComponent } from 'vue'

import {
  devWarning,
  iconDrawing,
  sayUnknownGlyph,
  subscribeIcons,
  type IconRole,
} from '@polymorph/engine'

import { GLYPHS } from './glyphs'

/**
 * `process.env.NODE_ENV` is the bare member expression an application's bundler replaces, so a
 * production build drops the gateway's warning and its message. It is declared here, because this
 * package compiles with no ambient environment types.
 */
declare const process: { env: { NODE_ENV?: string } }

/**
 * How many times the icon set has changed: a brand set registered (`defineIcons`), or the
 * drawings a build left out of the table fetched (`leftOutIcons`). Every glyph reads it as it
 * draws, so a glyph drawn before its drawing arrived draws again when it does.
 */
const iconSets = shallowRef(0)
subscribeIcons(() => {
  iconSets.value += 1
})

/**
 * What `Glyph` takes: the role to draw, and any attribute for the `<svg>`
 * (`class`, `data-*`, `aria-*`, `role`), which the member drawing it decides.
 */
export interface GlyphProps {
  glyph: IconRole
  [attribute: string]: unknown
}

/**
 * Draws a role's glyph: the `<svg>` around its elements (`design/components/icon.md`).
 *
 * The Vue foundation's icon gateway, the counterpart of the React foundation's
 * `GlyphSvg`. A member names a role and this draws it. The drawing comes from
 * the product's brand set where it holds one for the name (`defineIcons`), and
 * otherwise from `glyphs.ts`, which `pnpm shells` writes from
 * `design/icons.json`'s roles through the engine's role data, so no icon
 * library runs in the application and a remapped role changes no member. The
 * presentation attributes are the fallback; the Icon recipe's tokens override
 * width, height and stroke width. A build may keep in the table only the roles
 * the application names (`@polymorph/engine/vite`); a role it left out draws
 * when its drawing has been fetched.
 *
 * A name that is not a role reaches it only around the types. It draws the
 * `<svg>` with nothing in it rather than throwing, which would take the page
 * around it down, and a development build says so once for the name. A
 * functional component has no effect to say it from, so it says it while it
 * draws, and the name is said once however often it is drawn.
 */
export const Glyph: FunctionalComponent<GlyphProps> = ({ glyph }, { attrs }) => {
  if (process.env.NODE_ENV !== 'production') sayUnknownGlyph(glyph, GLYPHS, devWarning)
  // Read so the glyph draws again when the icon set changes.
  void iconSets.value
  return h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      width: 24,
      height: 24,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      focusable: 'false',
      ...attrs,
    },
    iconDrawing(glyph, GLYPHS).map(([tag, attributes]) => h(tag, attributes)),
  )
}

Glyph.props = ['glyph']
Glyph.inheritAttrs = false
