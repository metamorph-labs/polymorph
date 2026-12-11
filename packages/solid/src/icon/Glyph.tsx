import { createEffect, createSignal, For, sharedConfig, splitProps, type JSX } from 'solid-js'
import { Dynamic, isServer } from 'solid-js/web'

import {
  devWarning,
  iconDrawing,
  iconsAwaited,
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
 * SVG's `focusable`, which Solid's element types do not list: an old Internet
 * Explorer attribute that keeps an inline SVG out of the tab order, written
 * as the React and Vue gateways write it so the three draw the same element.
 */
export const UNFOCUSABLE: Readonly<Record<string, string>> = { focusable: 'false' }

/**
 * How many times the icon set has changed: a brand set registered (`defineIcons`),
 * or the drawings a build left out of the table fetched (`leftOutIcons`). Every
 * glyph reads it, so a glyph drawn before its drawing arrived draws again when
 * it does: an element on a page with no build renders when its script loads,
 * which may be before the page's own script registers the set.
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
 * width, height and stroke width. A build may keep in the table only the roles
 * the application names (`@polymorph/engine/vite`); a role it left out draws
 * when its drawing has been fetched.
 *
 * A server's table holds every role, so the markup a browser hydrates can
 * hold a drawing its page has yet to fetch. A hydration that draws no element
 * leaves the server's in the `<svg>`, and Solid then appends the fetched
 * drawing after them. So a glyph hydrated with no drawing, in a build that
 * left drawings out, keeps the server's elements until the drawings arrive
 * and removes them as it draws its own.
 *
 * A name that is not a role reaches it only around the types. It draws the
 * `<svg>` with nothing in it rather than throwing, which would take the page
 * around it down, and a development build says so once for the name.
 */
export function Glyph(props: GlyphProps): JSX.Element {
  const [own, attributes] = splitProps(props, ['glyph'])
  if (process.env.NODE_ENV !== 'production')
    createEffect(() => sayUnknownGlyph(own.glyph, GLYPHS, devWarning))
  let svg: SVGSVGElement | undefined
  // Whether the `<svg>` holds a server's drawing that this page has not fetched.
  let kept =
    !isServer &&
    sharedConfig.context !== undefined &&
    iconsAwaited() &&
    iconDrawing(own.glyph, GLYPHS).length === 0
  const elements = () => {
    brandSets()
    const drawing = iconDrawing(own.glyph, GLYPHS)
    if (kept && (drawing.length > 0 || !iconsAwaited())) {
      kept = false
      svg?.replaceChildren()
    }
    return drawing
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
      ref={svg}
    >
      <For each={elements()}>{([tag, drawing]) => <Dynamic component={tag} {...drawing} />}</For>
    </svg>
  )
}
