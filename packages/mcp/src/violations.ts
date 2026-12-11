import type { Framework } from '@polymorph/registry/frameworks'
import {
  isStylesheet,
  type Alternative,
  type Diagnostic,
  type DiagnosticFix,
  type Surface,
} from '@polymorph/rules/verify'
import type { Registry } from '@polymorph/registry'
import { checkCode, CODE_LAWS } from '@polymorph/spec'

/**
 * A diagnostic, with the ladder rungs that answer it.
 *
 * `validate` and `fix` both return this for everything they report. It is a
 * separate module because the tool that reads a file from the project and the
 * tools that take code as an argument answer in the same shape, and they sit
 * on opposite sides of the boundary `thin-front.test.ts` draws around writing.
 *
 * **Every violation carries its answer.** An agent that has to think about a
 * violation spends a loop on it, so each one comes with what to write instead:
 *
 *  - `fix`: the rule's own rewrite, when the violation has exactly one. It is
 *    the edit `eslint --fix` makes, as a range of the submitted code and the
 *    text that replaces it; the `fix` tool applies every one of them.
 *  - `alternatives`: the lawful answers the message names, as data. Each is a
 *    member, a prop, a token or a combination, with the rung of the exception
 *    ladder it is on (`null` for the vocabulary's own rules, which no rung
 *    answers). They are read from the message itself, so the two never
 *    disagree.
 *  - `message`: the same answers in a sentence, under 200 characters.
 *  - `climb`: every rung that answers the rule, for when none of the named
 *    alternatives fits, by number and name.
 *
 * **Each rung is described once per answer.** A rung's summary and the code
 * that declares it are the same for every violation that names the rung, and
 * an answer with twenty violations would repeat them twenty times. So a
 * violation's `climb` names each rung by its number and name, and the answer's
 * `ladder` (`ladderOf`) describes every rung its reports name, once. An agent
 * or a front that reads only `climb[].rung` and `climb[].name`, as the CLI's
 * reading does, reads this answer as it read the one before `ladder`.
 */

/** A rung of the exception ladder, described: what it is and the code that declares it. */
export interface Rung {
  rung: number
  name: string
  summary: string
  declaredAs: string | null
}

/** A rung as a violation names it. The answer's `ladder` describes it. */
export interface NamedRung {
  rung: number
  name: string
}

export type { Alternative, DiagnosticFix }

export interface Violation extends Diagnostic {
  /** The rule's own rewrite, or `null` when the answer is a decision. */
  fix: DiagnosticFix | null
  /** The lawful answers the message names: member, prop, token and rung. */
  alternatives: Alternative[]
  /** What the rule is for, from the registry's law catalogue. */
  law: string
  /**
   * The lawful ways to do this anyway, lowest rung first, each described in
   * the answer's `ladder`. Empty means no exception exists, not that none was
   * found.
   */
  climb: NamedRung[]
}

/**
 * Adds the ladder rungs to each diagnostic. The rung turns a refusal into an
 * instruction. A rule that only says no gets worked around, with
 * `eslint-disable`, a wrapper div or a copy of the component. Each of those is
 * an invisible deviation, which the system exists to prevent. So every
 * violation carries the ladder entries that answer it, in order, from the
 * registry, beside the fix and the alternatives the diagnostic already holds.
 */
export function withClimb(registry: Registry, diagnostics: Diagnostic[]): Violation[] {
  const rungs = new Map(registry.exceptions.ladder.map((rung) => [rung.rung, rung]))
  // The registry lists the red rules. The checks of code against the registry
  // (`registry/member`, …) are `@polymorph/spec`'s, and it lists their laws.
  const laws = new Map<string, { summary: string; climb: readonly number[] }>([
    ...registry.laws.map((law) => [law.name, law] as const),
    ...CODE_LAWS.map((law) => [law.name, law] as const),
  ])

  return diagnostics.map((diagnostic): Violation => {
    const law = laws.get(diagnostic.rule)
    return {
      ...diagnostic,
      fix: diagnostic.fix ?? null,
      alternatives: diagnostic.alternatives ?? [],
      law: law?.summary ?? '',
      climb: (law?.climb ?? [])
        .map((rung) => rungs.get(rung))
        .filter((rung): rung is Rung => rung !== undefined)
        .map(({ rung, name }) => ({ rung, name })),
    }
  })
}

/**
 * Every rung the reports' `climb` names, described once, in the ladder's
 * order: the `ladder` of an answer that holds those reports.
 */
export function ladderOf(registry: Registry, reports: readonly { climb: NamedRung[] }[]): Rung[] {
  const named = new Set(reports.flatMap((report) => report.climb.map(({ rung }) => rung)))
  return registry.exceptions.ladder
    .filter((rung) => named.has(rung.rung))
    .map(({ rung, name, summary, declaredAs }) => ({ rung, name, summary, declaredAs }))
}

/**
 * The red rules' reports, with what the code gets wrong against the registry
 * beside them (`checkCode` in `@polymorph/spec`): a member the vocabulary
 * lacks, a prop a member does not take, a value its prop does not hold, a
 * required prop left out. Each is a report of its own rule (`registry/…`), in
 * line order with the rest, and none has a fix: the nearest answer is in its
 * message and its alternatives, and choosing it is the author's. A stylesheet,
 * or code the rules could not read, is left as the rules answered it.
 */
export function withMembers(
  registry: Registry,
  result: { diagnostics: Diagnostic[]; fatal: string | null },
  source: string,
  options: { surface: Surface; filename: string; framework: Framework; vocabulary: string | null },
): Diagnostic[] {
  if (result.fatal !== null || isStylesheet(options.filename)) return result.diagnostics
  const checked = checkCode(registry, source, options)
  return [...result.diagnostics, ...checked.faults].sort(
    (a, b) => a.line - b.line || a.column - b.column || a.rule.localeCompare(b.rule),
  )
}
