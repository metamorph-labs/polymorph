import { brandIcon } from './brand'

/**
 * The development warning for a name a glyph gateway was given that is not an
 * icon role.
 *
 * It is a module of its own, apart from `roles.ts`, because `roles.ts` reads
 * `design/icons.json` when it loads, and that data names each role's glyph and
 * its SF Symbol and Material Symbols names. A page that draws an icon uses none
 * of it: the gateway's own glyph table holds every role, so the table answers
 * whether a name is a role.
 */

/** The names said not to be icon roles, so each is said once. */
const SAID = new Set<string>()

/**
 * Says, once for each name, that `name` is not an icon role, when `glyphs`, a
 * table keyed by every icon role, has no entry for it and the brand set holds
 * no drawing for it. A glyph gateway passes its own glyph table. `say` is the
 * foundation's development warning, which decides whether the build says
 * anything.
 */
export function sayUnknownGlyph(
  name: string,
  glyphs: object,
  say: (unlawful: boolean, message: string) => void,
): void {
  if (Object.hasOwn(glyphs, name) || brandIcon(name) !== undefined || SAID.has(name)) return
  SAID.add(name)
  say(
    true,
    `Icon: "${name}" is not an icon role, so its glyph draws nothing. Name a meaning from design/icons.json (ICON_ROLES), or declare "${name}" in the app's brand icon set.`,
  )
}
