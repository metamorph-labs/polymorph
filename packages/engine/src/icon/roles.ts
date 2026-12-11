import iconSet from '../../../../design/icons.json' with { type: 'json' }

import type { BrandIconName } from './brand'
import { sayUnknownGlyph } from './unknown'

/**
 * The closed semantic icon-role enum, derived from `design/icons.json` instead
 * of copied. With one source, a role cannot exist in the map but not in the
 * spec, or the reverse.
 *
 * Application code and vocabulary components reference meanings: `delete`,
 * `warning`, `expand`. Because the enum is closed, an invented icon name is a
 * type error instead of a broken render. That matters most for generated UI.
 * A product's brand set widens it by the names it declares (`BrandIcons`,
 * `./brand.ts`), and by no others.
 */

export const ICON_SET = iconSet.set

/**
 * The imported map, under a local name. The types derive from this constant
 * instead of from the import, so `tsc` writes the map's shape into the published
 * declarations. Otherwise they would import `design/icons.json`, which no
 * consumer installs, and `IconRole` would become an unchecked
 * `string | number | symbol`.
 */
const ROLES = iconSet.roles

/** The house roles, every one `design/icons.json` lists. A brand's own names are not among them. */
export const ICON_ROLES = Object.keys(ROLES) as HouseIconRole[]

/** A role of the house set: a key of `design/icons.json`'s `roles`. */
export type HouseIconRole = keyof typeof ROLES

/**
 * What an icon prop takes: a house role, or a name the product's brand set declares. With no
 * brand set declared it is exactly the house roles.
 */
export type IconRole = HouseIconRole | BrandIconName

export type IconGroup = 'action' | 'navigation' | 'status' | 'object' | 'form'

export interface IconRoleMeta {
  glyph: string
  group: IconGroup
}

/**
 * Role -> `{ glyph, group }`. `group` orders the gallery and is not API. Each
 * entry also carries `ios` and `android`, the SF Symbol and the Material
 * Symbols name the native members draw it with (`packages/native`), which the
 * web does not read.
 */
export const ICON_ROLE_META = ROLES as Record<HouseIconRole, IconRoleMeta>

const ROLE_SET: ReadonlySet<string> = new Set(ICON_ROLES)

/** Whether `value` is a house role. A brand's own name is not one. */
export function isIconRole(value: string): value is HouseIconRole {
  return ROLE_SET.has(value)
}

/**
 * Says, once for each name, that a name a glyph gateway was given is not an
 * icon role. `say` is the foundation's development warning, which decides
 * whether the build says anything.
 *
 * The enum is closed, so such a name is a type error, and it reaches a
 * gateway only around the types: a cast, data, or a role a newer release
 * added. The gateway draws an empty glyph for it rather than throwing, because
 * a throw while rendering takes the page around the icon down with it. A page
 * that draws the name in every row says it once.
 *
 * It looks the name up in the role data (`ICON_ROLE_META`), so a bundle that
 * calls it ships that data. A gateway calls `sayUnknownGlyph` with its own
 * glyph table instead, which says the same message, once for each name.
 */
export function sayUnknownIconRole(
  name: string,
  say: (unlawful: boolean, message: string) => void,
): void {
  sayUnknownGlyph(name, ROLES, say)
}
