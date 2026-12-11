import aliasTable from '../../../design/aliases.json' with { type: 'json' }

/**
 * The near answer to a name that is not one: the member, prop, value or icon
 * role a fault offers in place of what was written.
 *
 * A fault that only says no leaves the author to guess the next name, and a
 * guess is how a hand-built component starts. So every fault about a name
 * offers the nearest names the vocabulary has, found in four ways, nearest
 * first:
 *
 *  1. the same name spelled another way (`icon-only` for `iconOnly`);
 *  2. what the alias table (`design/aliases.json`) says other systems call it:
 *     no edit distance connects `Modal` to `Dialog`, `padding` to `p` or
 *     `trash` to `delete`;
 *  3. a name one of them contains, at four letters or more, so `as` is never
 *     offered for `className`;
 *  4. a name a few edits away (`Buton`), with fewer edits allowed for a short
 *     name, so a short word is not answered with an unrelated one.
 *
 * Only names the caller passes are offered, so an alias whose target the
 * member does not have is never suggested.
 */

/** Which table of the alias file a name is looked up in. */
export type AliasKind = 'members' | 'props' | 'values' | 'icons'

/** The alias file: for each kind, a name agents reach for and the names the vocabulary has for it. */
export type Aliases = Readonly<Record<AliasKind, Readonly<Record<string, readonly string[]>>>>

export const ALIASES: Aliases = aliasTable

/** A name with its case, hyphens and other separators taken out: `icon-only` and `iconOnly` meet. */
export const fold = (name: string): string => name.replace(/[^a-z0-9]/gi, '').toLowerCase()

/** The alias table's keys, folded, so `Drop-down` and `dropdown` find `Dropdown`. */
const FOLDED = new Map<AliasKind, Map<string, readonly string[]>>(
  (Object.keys(ALIASES) as AliasKind[]).map((kind) => [
    kind,
    new Map(Object.entries(ALIASES[kind]).map(([key, targets]) => [fold(key), targets])),
  ]),
)

/** The names the alias table gives for a written name, or none. */
export function aliasesOf(written: string, kind: AliasKind): readonly string[] {
  return FOLDED.get(kind)?.get(fold(written)) ?? []
}

/** The shortest name a containment match is made on. */
const CONTAINED_FLOOR = 4

/** How many edits a name of this length may be from the one offered. */
const reach = (length: number): number => (length <= 4 ? 1 : length <= 8 ? 2 : 3)

/**
 * The optimal string alignment distance: the insertions, deletions,
 * substitutions and swaps of two neighbours that turn one name into the other.
 * `limit` stops the count early once every path is past it.
 */
export function distance(a: string, b: string, limit = Infinity): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let before: number[] = []
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i]
    let least = i
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let value = Math.min(
        (previous[j] as number) + 1,
        (row[j - 1] as number) + 1,
        (previous[j - 1] as number) + cost,
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, (before[j - 2] as number) + 1)
      }
      row.push(value)
      least = Math.min(least, value)
    }
    if (least > limit) return limit + 1
    before = previous
    previous = row
  }
  return previous[b.length] as number
}

/**
 * The names in `candidates` nearest to `written`, at most `limit` of them,
 * nearest first. Empty when none is near enough to offer.
 */
export function nearest(
  written: string,
  candidates: Iterable<string>,
  kind: AliasKind,
  limit = 3,
): string[] {
  const wanted = fold(written)
  if (wanted === '') return []
  const names = [...new Set(candidates)].filter((name) => name !== written)
  const byFold = new Map<string, string[]>()
  for (const name of names) byFold.set(fold(name), [...(byFold.get(fold(name)) ?? []), name])

  const found: string[] = []
  const offer = (name: string) => {
    if (!found.includes(name)) found.push(name)
  }

  for (const name of byFold.get(wanted) ?? []) offer(name)
  for (const alias of aliasesOf(written, kind)) {
    for (const name of byFold.get(fold(alias)) ?? []) offer(name)
  }
  if (wanted.length >= CONTAINED_FLOOR) {
    for (const name of names) {
      const candidate = fold(name)
      if (candidate.length < CONTAINED_FLOOR) continue
      if (candidate.includes(wanted) || wanted.includes(candidate)) offer(name)
    }
  }
  const allowed = reach(wanted.length)
  names
    .map((name) => ({ name, edits: distance(wanted, fold(name), allowed) }))
    .filter(({ edits }) => edits <= allowed)
    .sort((a, b) => a.edits - b.edits)
    .forEach(({ name }) => offer(name))

  return found.slice(0, limit)
}

/** `` `a` ``, `` `a` or `b` ``, `` `a`, `b` or `c` ``: names offered as code. */
export function either(names: readonly string[], quote = (name: string) => `\`${name}\``): string {
  const quoted = names.map(quote)
  return quoted.length <= 1
    ? quoted.join('')
    : `${quoted.slice(0, -1).join(', ')} or ${quoted[quoted.length - 1] as string}`
}
