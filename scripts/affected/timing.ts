import { isAbsolute, relative } from 'node:path'

import { projectOf, type Facts } from './plan.ts'

/**
 * `pnpm gate:affected --time-logic <report.json>`: the `logic` project's slow files that
 * `heavy-logic.ts` does not list, from a report of vitest's JSON reporter
 * (`vitest run --project logic --reporter=json --outputFile=<report.json>`).
 *
 * A file's time is the JSON reporter's: from the start of its first test to the end of its last.
 * Time a file spends being imported is not in it.
 */

/** The part of vitest's JSON report this reads. */
export interface VitestJsonReport {
  testResults?: { name?: string; startTime?: number; endTime?: number }[]
}

export interface TimedFile {
  /** Repository-relative. */
  file: string
  seconds: number
}

/** Each `logic` file the report timed at `threshold` seconds or more, slowest first. */
export function slowLogicFiles(
  report: VitestJsonReport,
  root: string,
  facts: Pick<Facts, 'vitest'>,
  threshold: number,
): TimedFile[] {
  const logic = facts.vitest.filter((project) => project.name === 'logic')
  return (report.testResults ?? [])
    .map((result) => {
      const name = result.name ?? ''
      const file = (isAbsolute(name) ? relative(root, name) : name).split('\\').join('/')
      const seconds = ((result.endTime ?? 0) - (result.startTime ?? 0)) / 1000
      return { file, seconds }
    })
    .filter(({ file, seconds }) => seconds >= threshold && projectOf(file, logic) !== undefined)
    .sort((a, b) => b.seconds - a.seconds || a.file.localeCompare(b.file))
}

/** The slow `logic` files the table does not list: each runs whenever the project runs. */
export function unlistedSlowFiles(
  report: VitestJsonReport,
  root: string,
  facts: Pick<Facts, 'vitest' | 'heavyLogic'>,
  threshold: number,
): TimedFile[] {
  const listed = new Set(facts.heavyLogic.map((entry) => entry.file))
  return slowLogicFiles(report, root, facts, threshold).filter(({ file }) => !listed.has(file))
}
