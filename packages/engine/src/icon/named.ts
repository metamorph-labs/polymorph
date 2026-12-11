/**
 * Which icon roles an application's code names, for a build that keeps only their drawings.
 *
 * A foundation's glyph table holds a drawing for every house role, and a gateway looks a role up
 * by its name, so a bundler cannot tell which drawings a page draws and ships them all. A role
 * reaches a gateway as a string. Nearly every such string is written in a module of the
 * application or of a member: `<Icon name="delete" />`, `icon: 'search'`, a JSON document of
 * navigation entries. So the Vite plugin reads each module that survives in the build for the
 * roles it names, keeps those drawings in the table, and writes the others into a chunk the
 * engine fetches the first time a gateway is asked for one (`./brand.ts`, `leftOutIcons`).
 *
 * The reading errs towards keeping. A role is named wherever its name stands as a whole string
 * (`'search'`, which is also an input's type), and wherever a part of it up to a hyphen is the
 * whole of a string or of a template's fixed text (`'sort-' + order`, `` `sort-${order}` ``,
 * `` `${side}-right` ``). A role named nowhere is one that arrives as data while the page runs,
 * and it draws once the chunk has loaded.
 *
 * These functions run in the build and never in a page.
 */

/** A string's opening: a quote of any kind, or the end of a template's substitution. */
const OPENS = '["\'`}]'
/** A string's close: a quote of any kind, escaped or not, or the start of a template's substitution. */
const CLOSES = '(?=\\\\?["\'`]|\\$\\{)'

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * A reader of the roles a module's code names, built once for the house roles.
 * It returns the roles `code` names, by the reading above.
 */
export function namedRoles(roles: readonly string[]): (code: string) => Set<string> {
  /** Each whole name and each part up to a hyphen, with the roles it stands for. */
  const stands = new Map<string, string[]>()
  const add = (text: string, role: string) => {
    stands.set(text, [...(stands.get(text) ?? []), role])
  }
  for (const role of roles) {
    add(role, role)
    for (let at = role.indexOf('-'); at !== -1; at = role.indexOf('-', at + 1)) {
      add(role.slice(0, at + 1), role)
      add(role.slice(at), role)
    }
  }
  // Longest first, so `sort-asc` is read whole before `sort`.
  const texts = [...stands.keys()].sort((a, b) => b.length - a.length).map(escaped)
  const pattern = new RegExp(`${OPENS}(${texts.join('|')})${CLOSES}`, 'g')
  return (code) => {
    const named = new Set<string>()
    // A match's closing quote opens the next string, so the search steps back over it.
    pattern.lastIndex = 0
    for (let match = pattern.exec(code); match !== null; match = pattern.exec(code)) {
      for (const role of stands.get(match[1] as string) ?? []) named.add(role)
    }
    return named
  }
}

/** A foundation's glyph table module, in a consumer's install or in this repository. */
const TABLE_MODULE =
  /[\\/](?:@polymorph|packages)[\\/](react|vue|svelte|solid)[\\/](?:dist(?:[\\/]source)?|src)[\\/]icon[\\/](?:map|glyphs)\.[cm]?[jt]sx?$/

/** The table a foundation's glyph module exports, by the name it exports it under. */
const TABLE_EXPORT = /\bexport\s+(?:const\s+(GLYPHS|ICON_MAP)\b|\{[^}]*\b(GLYPHS|ICON_MAP)\s*\})/

/** The name of the table `code` exports, where `id` is a foundation's glyph table module. */
export function glyphTable(id: string, code: string): string | null {
  if (!TABLE_MODULE.test(id.replace(/\?.*$/, ''))) return null
  const found = TABLE_EXPORT.exec(code)
  return found === null ? null : ((found[1] ?? found[2]) as string)
}

/**
 * A module of the custom elements' foundation. A page writes an element's icon in its markup,
 * which no module holds, so a build that bundles the elements keeps every drawing.
 */
export const ELEMENTS_MODULE = /[\\/](?:@polymorph|packages)[\\/]elements[\\/]/

/**
 * A module of the run-time screen's core (`@polymorph/screen`). A screen a model writes while
 * the page runs names its icons in data, which no module holds, so a build that draws such
 * screens keeps every drawing.
 */
export const SCREEN_MODULE = /[\\/](?:@polymorph|packages)[\\/]screen[\\/]/

/**
 * The packages whose modules name no role: the frameworks' runtimes and the libraries the
 * members are built on. They hold strings that are also role names (`'click'`, `'search'`,
 * `'link'`), and none of them reaches a gateway.
 */
const NAMES_NO_ROLE =
  /[\\/]node_modules[\\/](?:react|react-dom|scheduler|vue|@vue[\\/][^\\/]+|svelte|solid-js|lucide|@zag-js[\\/][^\\/]+|@radix-ui[\\/][^\\/]+|@floating-ui[\\/][^\\/]+|@internationalized[\\/][^\\/]+|tslib)[\\/](?!.*[\\/]node_modules[\\/])/

/** Whether a module can name a role a gateway draws. */
export const canNameRole = (id: string): boolean => !NAMES_NO_ROLE.test(id)

/** The placeholder a table's module holds until the build knows which roles are named. */
export const keptToken = (table: number): string => `__POLYMORPH_ICONS_KEPT_${table}__`
/** The placeholder the chunk of left-out drawings holds. */
export const leftOutToken = (table: number): string => `__POLYMORPH_ICONS_LEFT_OUT_${table}__`

/**
 * `code` with each placeholder of `table` replaced by its drawings as the text of a JSON string:
 * the kept ones in the table's module, the others in the chunk. A minifier may have changed the
 * placeholder's quotes.
 */
export function withDrawings(
  code: string,
  table: number,
  drawings: Readonly<Record<string, unknown>>,
  named: ReadonlySet<string>,
): string {
  const part = (keep: boolean) =>
    JSON.stringify(
      JSON.stringify(
        Object.fromEntries(Object.entries(drawings).filter(([role]) => named.has(role) === keep)),
      ),
    )
  return code
    .replace(new RegExp(`(["'\`])${keptToken(table)}\\1`, 'g'), () => part(true))
    .replace(new RegExp(`(["'\`])${leftOutToken(table)}\\1`, 'g'), () => part(false))
}
