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

/** The drawing of a name nothing draws: an `<svg>` with nothing in it. */
const NONE: IconDrawing = []

/** The house drawings a build left out of a foundation's table, once they have been fetched. */
const LEFT_OUT = new Map<string, IconDrawing>()
let fetchLeftOut: (() => Promise<Readonly<Record<string, IconDrawing>>>) | undefined
let fetching = false

/**
 * Says how to fetch the house drawings a build left out of a foundation's table.
 *
 * The Vite plugin keeps in a page's table the roles the application's code names, and writes the
 * others into a chunk of their own (`@polymorph/engine/vite`). The table's module calls this as
 * it loads. Without the call every role is in the table, and nothing is ever fetched.
 */
export function leftOutIcons(fetch: () => Promise<Readonly<Record<string, IconDrawing>>>): void {
  fetchLeftOut = fetch
}

/** Whether a build left house drawings out of this page's table, so a name not found may arrive. */
export function iconsLeftOut(): boolean {
  return fetchLeftOut !== undefined
}

/**
 * The drawing a gateway draws for `name`: the brand set's, else `table`'s, the foundation's own.
 *
 * A name neither holds draws nothing. Where the build left drawings out, the first such name
 * fetches them, once, and every subscriber hears when they arrive, so a gateway that subscribes
 * draws the glyph then. That happens only for a role no module of the application names as a
 * string: one that arrives as data while the page runs.
 */
export function iconDrawing<Drawing>(
  name: string,
  table: Readonly<Record<string, Drawing>>,
): Drawing | IconDrawing {
  const drawing =
    DRAWINGS.get(name) ?? (Object.hasOwn(table, name) ? table[name] : LEFT_OUT.get(name))
  if (drawing !== undefined) return drawing
  if (fetchLeftOut !== undefined && !fetching) {
    fetching = true
    void fetchLeftOut().then((icons) => {
      for (const [role, left] of Object.entries(icons)) LEFT_OUT.set(role, left)
      for (const listener of [...LISTENERS]) listener()
    })
  }
  return NONE
}

/**
 * Empties the brand set and tells every subscriber, so a test that registered drawings leaves
 * none for the next. It forgets the drawings a build left out as well. It is exported from
 * `@polymorph/engine/testing` only.
 */
export function resetIcons(): void {
  DRAWINGS.clear()
  LEFT_OUT.clear()
  fetchLeftOut = undefined
  fetching = false
  for (const listener of [...LISTENERS]) listener()
}
