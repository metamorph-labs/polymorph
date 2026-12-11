import { createEffect, createSignal, For, splitProps, type JSX } from 'solid-js'
import { Dynamic } from 'solid-js/web'

import {
  brandIcon,
  devWarning,
  sayUnknownGlyph,
  subscribeIcons,
  type HouseIconRole,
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
 * SVG's `focusable`, which Solid's element types do not list: an old Internet
 * Explorer attribute that keeps an inline SVG out of the tab order, written
 * as the React and Vue gateways write it so the three draw the same element.
 */
export const UNFOCUSABLE: Readonly<Record<string, string>> = { focusable: 'false' }

/**
 * How many brand sets have arrived (`defineIcons`). Every glyph reads it, so a
 * glyph drawn before its page's brand set arrived draws again when it does: an
 * element on a page with no build renders when its script loads, which may be
 * before the page's own script registers the set.
 */
const [brandSets, setBrandSets] = createSignal(0)
subscribeIcons(() => setBrandSets((count) => count + 1))

/**
 * What `Glyph` takes: the role to draw, and any attribute for the `<svg>`
 * (`class`, `data-*`, `aria-*`, `role`), which the member drawing it decides.
 */
export interface GlyphProps extends JSX.SvgSVGAttributes<SVGSVGElement> {
  glyph: IconRole
  [attribute: `data-${string}`]: string | undefined
}

/**
 * Draws a role's glyph: the `<svg>` around its elements (`design/components/icon.md`).
 *
 * The Solid foundation's icon gateway, the counterpart of the React
 * foundation's `GlyphSvg`. A member names a role and this draws it. The
 * drawing comes from the product's brand set where it holds one for the name
 * (`defineIcons`), and otherwise from `glyphs.ts`, which `pnpm shells` writes
 * from `design/icons.json`'s roles through the engine's role data, so no icon
 * library runs in the application and a remapped role changes no member. The
 * presentation attributes are the fallback; the Icon recipe's tokens override
 * width, height and stroke width.
 *
 * A name that is not a role reaches it only around the types. It draws the
 * `<svg>` with nothing in it rather than throwing, which would take the page
 * around it down, and a development build says so once for the name.
 */
export function Glyph(props: GlyphProps): JSX.Element {
  const [own, attributes] = splitProps(props, ['glyph'])
  if (process.env.NODE_ENV !== 'production')
    createEffect(() => sayUnknownGlyph(own.glyph, GLYPHS, devWarning))
  const elements = () => {
    brandSets()
    return (
      brandIcon(own.glyph) ??
      (Object.hasOwn(GLYPHS, own.glyph) ? GLYPHS[own.glyph as HouseIconRole] : [])
    )
  }
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      {...UNFOCUSABLE}
      {...attributes}
    >
      <For each={elements()}>{([tag, drawing]) => <Dynamic component={tag} {...drawing} />}</For>
    </svg>
  )
}
