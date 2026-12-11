import type { HouseIconRole } from './roles'

/**
 * The icon roles a right-to-left layout mirrors (`design/components/icon.md`,
 * Direction): the roles `design/icons.json` marks `"mirrors": true`.
 *
 * A role mirrors when its drawing points along the line of reading or follows
 * its order: the arrows and chevrons that mean back, forward, previous and next,
 * send, undo and redo, a bulleted list and a quote, whose marks stand at the
 * line's start, the external link and the sign-out, which point towards its
 * end, and the artifact pane, which is drawn at the end of the page. A role
 * that points up or down, plays media, turns like a clock or is a mark whose
 * shape is the same in every language is drawn as it is.
 *
 * The list is written here rather than read from `design/icons.json`, because
 * every page that draws an icon ships it, and the role data is larger than the
 * twelve names. `mirror.test.ts` holds it to the role data.
 *
 * Mirroring is the role's, not the drawing's, so a brand's drawing of a role
 * in the list mirrors too. A name a brand set adds of its own never mirrors.
 */
export const MIRRORED_ICON_ROLES = [
  'artifact',
  'back',
  'forward',
  'list-bulleted',
  'next',
  'open-external',
  'previous',
  'quote',
  'redo',
  'send',
  'signout',
  'undo',
] as const satisfies readonly HouseIconRole[]

const MIRRORED: ReadonlySet<string> = new Set(MIRRORED_ICON_ROLES)

/**
 * Whether a right-to-left layout draws the role `name` mirrored. Each
 * foundation's Icon writes `data-mirrors` for such a role, and the Icon recipe
 * mirrors it wherever the nearest `dir` around it says `rtl`.
 */
export function iconMirrors(name: string): boolean {
  return MIRRORED.has(name)
}
