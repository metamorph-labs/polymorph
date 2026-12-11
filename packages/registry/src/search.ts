import aliasTable from '../../../design/aliases.json' with { type: 'json' }

import type { Registry } from './build'
import type { Framework } from './frameworks'
import type { Platform } from './platforms'
import type { RegistryComponent } from './vocabulary'

/**
 * Search over the registry. It lives here, not in the MCP server, so that the
 * two fronts that browse the vocabulary (the agent's `search_components` and
 * the workbench's Components page) rank with the same rule. The registry is
 * the single source of what exists, and this file is the single source of how
 * a query finds it. No front computes anything the registry does not hold.
 *
 * It is published as its own subpath (`@polymorph/registry/search`) and is
 * browser-safe because its only value import is a JSON document, which a
 * bundler inlines. So the workbench can rank in the page, while the root index
 * keeps `buildRegistry` and its `node:fs` for the tools that run with file
 * access.
 *
 * A query is read with the alias table (`design/aliases.json`), the table the
 * spec check's faults offer near names from (`nearest` in `@polymorph/spec`).
 * Its `members` part holds what people and other systems call a member:
 * `modal` is a Dialog, `sidebar` an AppShell or a SectionNav, `wizard` a
 * Stepper. A member's own name never says it, and its purpose says it only by
 * chance, so without the table a query in those words finds nothing, and an
 * agent that is told nothing matched builds the member again.
 */
export interface SearchFilters {
  query?: string
  tier?: string
  origin?: 'installed' | 'vendored'
  /** A `--pm-*` class token. Keeps only members whose own stylesheet reads it. */
  wears?: string
  /**
   * Keeps only members that exist on this platform: `absent` ones are left out,
   * `adapted` ones stay. Unset searches the whole vocabulary.
   */
  platform?: Platform
  /**
   * Keeps only members the framework's vocabulary ships: `absent` ones are
   * left out. Unset searches the whole vocabulary.
   */
  framework?: Framework
  limit?: number
}

export interface SearchHit {
  name: string
  tier: string
  origin: 'installed' | 'vendored'
  purpose: string
  /**
   * What the query matched: `name`, another name the alias table gives the
   * member (`alias \`modal\``), `purpose`, a prop, the tier or a variant.
   * A front that answers a query matching nothing with the nearest names
   * marks those hits `NEAREST_NAME`.
   */
  matched: string
}

/** The `matched` of a hit offered because its name is nearest a query that matched nothing. */
export const NEAREST_NAME = 'nearest name'

/** A word with its case and separators taken out, as the alias table is read. */
const fold = (word: string): string => word.replace(/[^a-z0-9]/gi, '').toLowerCase()

/** The alias table's member names, by the folded word they are called. */
const ALIASES = new Map<string, readonly string[]>(
  Object.entries(aliasTable.members).map(([written, members]) => [fold(written), members]),
)

/**
 * The members a word is another name for: `modal` and `Modal` are Dialog. A
 * plural is read as its singular when the plural is not in the table, so
 * `sidebars` finds what `sidebar` does.
 */
function aliasedBy(word: string): readonly string[] {
  const folded = fold(word)
  return (
    ALIASES.get(folded) ??
    (folded.endsWith('s') ? ALIASES.get(folded.slice(0, -1)) : undefined) ??
    []
  )
}

/** Whether the term is in the name from the start of one of its words: `picker` in `DatePicker`. */
function startsAWord(name: string, term: string): boolean {
  const lower = name.toLowerCase()
  for (let at = lower.indexOf(term); at !== -1; at = lower.indexOf(term, at + 1)) {
    if (at === 0 || /[A-Z]/.test(name.charAt(at))) return true
  }
  return false
}

/** Whether the term starts a word of a sentence: `two` in "Two regions", not in "network". */
function startsAWordOf(sentence: string, term: string): boolean {
  for (let at = sentence.indexOf(term); at !== -1; at = sentence.indexOf(term, at + 1)) {
    if (at === 0 || !/[a-z0-9]/.test(sentence.charAt(at - 1))) return true
  }
  return false
}

/**
 * What a term matched in a member, by kind. `name` and `alias` are names, and
 * a member answers a query of several words when one of its words is either.
 */
type MatchKind = 'name' | 'alias' | 'purpose' | 'prop' | 'tier' | 'variant' | 'none'

interface TermMatch {
  rank: number
  matched: string
  kind: MatchKind
}

const NO_MATCH: TermMatch = { rank: 0, matched: '', kind: 'none' }

/**
 * How one word or phrase matches a member: its name first, then another name
 * the alias table gives it, then its purpose, a prop, its tier, and last the
 * grid. A term found only inside a word (`table` in `SortableList`, `tab` in
 * "stable") is not that word, so it ranks below the same term at the start of
 * a word.
 */
function scoreTerm(component: RegistryComponent, term: string): TermMatch {
  const name = component.name.toLowerCase()
  if (name === term) return { rank: 100, matched: 'name', kind: 'name' }
  if (aliasedBy(term).includes(component.name)) {
    return { rank: 90, matched: `alias \`${term}\``, kind: 'alias' }
  }
  if (startsAWord(component.name, term)) return { rank: 80, matched: 'name', kind: 'name' }

  const purpose = component.purpose.toLowerCase()
  if (startsAWordOf(purpose, term)) return { rank: 40, matched: 'purpose', kind: 'purpose' }
  if (name.includes(term)) return { rank: 30, matched: 'name', kind: 'name' }
  if (purpose.includes(term)) return { rank: 25, matched: 'purpose', kind: 'purpose' }

  const prop = component.props.find(
    (entry) =>
      entry.name.toLowerCase().includes(term) ||
      startsAWordOf((entry.doc ?? '').toLowerCase(), term),
  )
  if (prop) return { rank: 20, matched: `prop \`${prop.name}\``, kind: 'prop' }

  // A tier names a kind of member: `layout`, `charts`, `overlays`.
  if (component.tier === term) return { rank: 12, matched: `tier \`${term}\``, kind: 'tier' }

  // The grid ranks last. A query for "danger" finds every component with a
  // danger tone, below any component named that. The grid maps each variant to
  // the tones lawful with it.
  const cell = Object.entries(component.grid ?? {}).find(
    ([variant, tones]) =>
      variant.toLowerCase() === term || tones.some((tone) => tone.toLowerCase() === term),
  )
  return cell ? { rank: 10, matched: `variant \`${cell[0]}\``, kind: 'variant' } : NO_MATCH
}

/**
 * An empty query lists the whole catalogue, deliberately. A caller usually asks
 * what the system contains before asking what it calls a dropdown. A search
 * that required a term would force the caller to guess one.
 *
 * A query of several words is read three ways, and the best reading wins. The
 * words joined are a member's name as a person says it: `date picker` and
 * `date-picker` are `DatePicker`, and `profile picture` is the alias table's
 * `ProfilePicture`, an Avatar. The words as written are a phrase, which a
 * purpose or a prop's doc can hold. And each word of three letters or more is
 * a term of its own. A member answers the terms when one of them is its name
 * or another name for it, or when every one of them is in its name or its
 * purpose: a sentence of common words, each found in some prop's doc, would
 * otherwise match much of the catalogue. The rank is the mean of the terms'
 * ranks, a term that matches nothing counting zero, so a member that answers
 * two of three words ranks below one that answers all three, and one below the
 * same match made by a whole phrase. What it matched on is what its strongest
 * term matched on, in the form a single word reports, which the fronts read
 * back.
 */
export function scoreComponent(
  component: RegistryComponent,
  query: string,
): { rank: number; matched: string } {
  if (query === '') return { rank: 1, matched: 'listed' }

  const words = query.split(/[\s_-]+/).filter(Boolean)
  if (words.length < 2) return answer(scoreTerm(component, query))

  const name = component.name.toLowerCase()
  const joined = words.join('')
  if (name === joined) return { rank: 100, matched: 'name' }
  if (aliasedBy(joined).includes(component.name)) {
    return { rank: 90, matched: `alias \`${words.join(' ')}\`` }
  }
  if (name.includes(joined)) return { rank: 80, matched: 'name' }

  const phrase = scoreTerm(component, query)
  const terms = words.filter((word) => word.length >= 3)
  const each = terms.map((term) => scoreTerm(component, term))
  const named = (entry: TermMatch) => entry.kind === 'name' || entry.kind === 'alias'
  const answers =
    each.length > 0 &&
    (each.some(named) || each.every((entry) => named(entry) || entry.kind === 'purpose'))
  const mean = answers
    ? Math.floor(each.reduce((sum, entry) => sum + entry.rank, 0) / each.length) - 1
    : 0
  if (phrase.rank >= mean) return answer(phrase)
  if (mean <= 0) return { rank: 0, matched: '' }

  const strongest = each.reduce((best, entry) => (entry.rank > best.rank ? entry : best))
  return { rank: mean, matched: strongest.matched }
}

/** A term's match as a hit reports it. */
const answer = ({ rank, matched }: TermMatch) => ({ rank, matched })

export function searchRegistry(registry: Registry, filters: SearchFilters = {}): SearchHit[] {
  const query = (filters.query ?? '').trim().toLowerCase()

  const scored = registry.components
    .filter((component) => (filters.tier ? component.tier === filters.tier : true))
    .filter((component) => (filters.origin ? component.origin === filters.origin : true))
    .filter((component) => (filters.wears ? component.tokens.includes(filters.wears) : true))
    .filter((component) =>
      filters.platform ? component.platforms[filters.platform].status !== 'absent' : true,
    )
    .filter((component) =>
      filters.framework ? component.frameworks[filters.framework].status !== 'absent' : true,
    )
    .map((component) => ({ component, ...scoreComponent(component, query) }))
    .filter((entry) => entry.rank > 0)
    .sort((a, b) => b.rank - a.rank || a.component.name.localeCompare(b.component.name))

  const limited = filters.limit === undefined ? scored : scored.slice(0, filters.limit)
  return limited.map(({ component, matched }) => ({
    name: component.name,
    tier: component.tier,
    origin: component.origin,
    purpose: component.purpose,
    matched,
  }))
}
