import { keyOf, type Failure } from './parse.ts'

/**
 * The record of tests that failed in a gate, kept in `scripts/flaky/known.json`.
 *
 * Each test a run names is rerun by itself. One that fails alone is `real`: the test or the code
 * is wrong, whatever the load. One that passes every time alone failed only under load, and is
 * `load`. The list is a list of tests to fix. No gate reads it, and no test is skipped or retried
 * because it is on it.
 */

export type Verdict = 'load' | 'real'

export interface Known {
  project: string
  /** Repository-relative. */
  file: string
  /** The names from the outermost suite to the test, joined by ` > `; empty for the whole file. */
  test: string
  verdict: Verdict
  /** The day it last failed in a run this tool read, as `YYYY-MM-DD`. */
  lastSeen: string
  /** How many runs this tool read named it. */
  timesSeen: number
  /** What makes it fail, when someone has looked. */
  cause?: string
}

export interface Outcome {
  failure: Failure
  /** How many times it ran alone. */
  runs: number
  /** How many of those failed. */
  failed: number
  /** Whether any run alone found the test. A test renamed or removed since is not found. */
  found: boolean
}

/** `real` when any run alone failed, `load` when every one passed, none when it was not found. */
export function verdictOf(outcome: Outcome): Verdict | undefined {
  if (!outcome.found) return undefined
  return outcome.failed > 0 ? 'real' : 'load'
}

const keyOfKnown = (entry: Known) =>
  keyOf({
    project: entry.project,
    file: entry.file,
    names: entry.test === '' ? [] : entry.test.split(' > '),
  })

/**
 * The record with this run's outcomes added: a test seen before counts once more and takes this
 * run's verdict, a new one is added, and one not found is left as it was.
 */
export function record(known: Known[], outcomes: Outcome[], day: string): Known[] {
  const byKey = new Map(known.map((entry) => [keyOfKnown(entry), { ...entry }]))
  for (const outcome of outcomes) {
    const verdict = verdictOf(outcome)
    if (verdict === undefined) continue
    const key = keyOf(outcome.failure)
    const entry = byKey.get(key)
    if (entry) {
      entry.verdict = verdict
      entry.lastSeen = day
      entry.timesSeen += 1
    } else {
      byKey.set(key, {
        project: outcome.failure.project,
        file: outcome.failure.file,
        test: outcome.failure.names.join(' > '),
        verdict,
        lastSeen: day,
        timesSeen: 1,
      })
    }
  }
  return sortKnown([...byKey.values()])
}

/** By file, then test, then project, so the file's diff shows what a run changed. */
export function sortKnown(known: Known[]): Known[] {
  return [...known].sort(
    (a, b) =>
      a.file.localeCompare(b.file) ||
      a.test.localeCompare(b.test) ||
      a.project.localeCompare(b.project),
  )
}

/** The record as the file holds it. */
export function serialise(known: Known[]): string {
  return `${JSON.stringify(sortKnown(known), null, 2)}\n`
}

/** The record as a table: real failures first, then the most often seen. */
export function formatReport(known: Known[]): string {
  if (known.length === 0) return 'No test is on the list.\n'
  const rows = [...known].sort(
    (a, b) =>
      (a.verdict === 'real' ? 0 : 1) - (b.verdict === 'real' ? 0 : 1) ||
      b.timesSeen - a.timesSeen ||
      b.lastSeen.localeCompare(a.lastSeen) ||
      a.file.localeCompare(b.file),
  )
  const lines = rows.map(
    (entry) =>
      `${entry.verdict.padEnd(4)}  ${String(entry.timesSeen).padStart(3)}  ${entry.lastSeen}  ${entry.project.padEnd(16)}  ${entry.file}${entry.test === '' ? '' : ` > ${entry.test}`}${entry.cause ? `\n${' '.repeat(39)}${entry.cause}` : ''}`,
  )
  const real = known.filter((entry) => entry.verdict === 'real').length
  return (
    `verdict  seen  last seen   project           test\n${lines.join('\n')}\n` +
    `${known.length} tests: ${real} fail alone, ${known.length - real} fail only under load.\n`
  )
}
