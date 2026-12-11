/**
 * The brand icon set: the drawings a product declares for icon roles, and for icon names of its
 * own (`design/icons.md`, rules 1 and 6).
 *
 * The house set is lucide, which every foundation's glyph gateway holds as its own table. A
 * product may replace the drawing of any role and add names of its own without editing
 * polymorph. It declares them in a JSON document beside its theme, and the Vite plugin or
 * `polymorph icons` compiles that document into one `defineIcons` call. Every gateway looks a
 * name up here first and draws the drawing it finds, else its own table, so `<Icon name="delete" />`
 * draws the brand's trash can wherever the brand set has one.
 *
 * It is a map and three functions, because every page that draws an icon ships it. The checks a
 * drawing passes (the 24 grid, `currentColor`, no transform) are the compiler's
 * (`@polymorph/engine/icons`), at build time, and none of them runs in a page.
 */

/**
 * The names a product's brand set adds to the icon roles, one key for each name.
 *
 * It is empty here, so `IconRole` is the house roles. A product augments it, and each key becomes
 * an `IconRole` every member's `icon` prop takes. The Vite plugin and `polymorph icons` write the
 * augmentation from the declaration:
 *
 * ```ts
 * declare module '@polymorph/engine' {
 *   interface BrandIcons {
 *     damson: true
 *   }
 * }
 * ```
 */
export interface BrandIcons {}

/** A brand icon's name: a key of the product's `BrandIcons`. `never` while it declares none. */
export type BrandIconName = Extract<keyof BrandIcons, string>

/**
 * One drawing: the SVG elements of an icon, each as its tag and its attributes, on the 24 by 24
 * grid. It is the shape of every foundation's glyph table (`GlyphDrawing`), and the gateway draws
 * it inside the same `<svg>` as a house glyph, so its size, stroke width and colour are the
 * theme's.
 */
export type IconDrawing = readonly (readonly [
  tag: string,
  attributes: Readonly<Record<string, string | number>>,
])[]

const DRAWINGS = new Map<string, IconDrawing>()
const LISTENERS = new Set<() => void>()

/**
 * Registers drawings by role or by name. A later call replaces the drawings it names and keeps
 * the rest, and every subscriber hears of it, so an icon drawn before the call draws again.
 */
export function defineIcons(icons: Readonly<Record<string, IconDrawing>>): void {
  for (const [name, drawing] of Object.entries(icons)) DRAWINGS.set(name, drawing)
  for (const listener of [...LISTENERS]) listener()
}

/** The drawing the brand set holds for a role or a name, or `undefined` where it holds none. */
export function brandIcon(name: string): IconDrawing | undefined {
  return DRAWINGS.get(name)
}

/**
 * Calls `listener` after each `defineIcons` call, until the returned function is called. A
 * gateway that can draw again subscribes, so an element that rendered before its page's brand
 * set arrived draws the brand's drawing when it does.
 */
export function subscribeIcons(listener: () => void): () => void {
  LISTENERS.add(listener)
  return () => {
    LISTENERS.delete(listener)
  }
}

/**
 * Empties the brand set and tells every subscriber, so a test that registered drawings leaves
 * none for the next. It is exported from `@polymorph/engine/testing` only.
 */
export function resetIcons(): void {
  DRAWINGS.clear()
  for (const listener of [...LISTENERS]) listener()
}
