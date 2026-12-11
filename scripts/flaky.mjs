#!/usr/bin/env node
/**
 * `pnpm flaky` tells a test that fails by itself from one that fails only under load.
 *
 *   pnpm flaky <gate log | vitest JSON report…> [--times <n>] [--engine <engine>] [--dry-run]
 *   pnpm flaky --report
 *
 * It reads the failed tests from a gate's log (the ` FAIL  |<project>| <file> > … > <test>`
 * lines) or from a report written by `vitest run --reporter=json`, and runs each by itself
 * `--times` times (three unless named), one run at a time:
 * `vitest run --project <project> <file> -t <test>`. A test that fails in any run alone is `real`;
 * one that passes every run alone failed only under load. A JSON report names no project, so the
 * project is found from the file's path, and `--engine firefox` or `--engine webkit` names the
 * twin that ran. A test no run alone finds, renamed or removed since, is reported and not kept.
 *
 * Each verdict is kept in `scripts/flaky/known.json` with the day the test was last seen and how
 * many runs named it. `--report` prints the list. It is a list of tests to fix: no gate reads it,
 * and no test is skipped or retried because it is on it. `--dry-run` prints the runs and changes
 * nothing. Vitest reads `VITEST_MAX_WORKERS` itself.
 */

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { readFacts } from './affected/facts.ts'
import { projectOf } from './affected/plan.ts'
import { onEngine, parseJson, parseLog, rerunArgs } from './flaky/parse.ts'
import { formatReport, record, serialise, verdictOf } from './flaky/record.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const KNOWN = join(root, 'scripts', 'flaky', 'known.json')
const known = JSON.parse(readFileSync(KNOWN, 'utf8'))

const args = process.argv.slice(2)
const option = (name) => {
  const index = args.indexOf(name)
  if (index === -1) return undefined
  const [value] = args.splice(index, 2).slice(1)
  return value
}
const flag = (name) => {
  const index = args.indexOf(name)
  if (index !== -1) args.splice(index, 1)
  return index !== -1
}

if (flag('--report')) {
  process.stdout.write(formatReport(known))
  process.exit(0)
}

const times = Number(option('--times') ?? 3)
const engine = option('--engine')
const dryRun = flag('--dry-run')
if (args.length === 0 || !Number.isInteger(times) || times < 1) {
  process.stderr.write(
    'pnpm flaky <gate log | vitest JSON report…> [--times <n>] [--engine <engine>] [--dry-run]\n' +
      'pnpm flaky --report\n',
  )
  process.exit(1)
}

const facts = await readFacts(root)
const roots = facts.vitest.map((project) => ({ name: project.name, root: project.root }))
const failures = args.flatMap((file) => {
  const text = readFileSync(resolve(file), 'utf8')
  const found = text.trimStart().startsWith('{')
    ? parseJson(JSON.parse(text), root, (path) => projectOf(path, facts.vitest)?.name)
    : parseLog(text, roots)
  return found.map((failure) => onEngine(failure, engine))
})
process.stdout.write(
  `flaky: ${failures.length} failed test${failures.length === 1 ? '' : 's'}, each run alone ${times} time${times === 1 ? '' : 's'}\n`,
)

const twins = new Set(
  facts.vitest.filter((project) => project.base !== project.name).map((project) => project.name),
)
const vitest = join(root, 'node_modules', '.bin', 'vitest')
const scratch = mkdtempSync(join(tmpdir(), 'polymorph-flaky-'))

/** One run alone: whether it found the test, and whether it failed. */
const runAlone = (failure, index) =>
  new Promise((done) => {
    const report = join(scratch, `${index}.json`)
    const child = spawn(
      vitest,
      [...rerunArgs(failure), '--reporter=json', `--outputFile=${report}`],
      {
        cwd: root,
        stdio: ['ignore', 'ignore', 'inherit'],
        env: { ...process.env, ...(twins.has(failure.project) ? { PM_BROWSER_MATRIX: '1' } : {}) },
      },
    )
    child.on('error', () => done({ found: false, failed: true }))
    child.on('close', (code) => {
      let ran = 0
      let failed = code !== 0
      try {
        const result = JSON.parse(readFileSync(report, 'utf8'))
        ran = (result.numPassedTests ?? 0) + (result.numFailedTests ?? 0)
        failed = failed || (result.numFailedTests ?? 0) > 0
        rmSync(report, { force: true })
      } catch {
        // No report: the run did not reach its tests, which counts as a failure alone.
      }
      done({ found: ran > 0 || failed, failed })
    })
  })

const outcomes = []
let index = 0
for (const failure of failures) {
  const label = `${failure.project} ${failure.file}${failure.names.length > 0 ? ` > ${failure.names.join(' > ')}` : ''}`
  if (dryRun) {
    process.stdout.write(
      `${twins.has(failure.project) ? 'PM_BROWSER_MATRIX=1 ' : ''}vitest ${rerunArgs(failure)
        .map((arg) => (/[\s'"$>]/.test(arg) ? `'${arg.replaceAll("'", "'\\''")}'` : arg))
        .join(' ')}\n`,
    )
    continue
  }
  const outcome = { failure, runs: 0, failed: 0, found: false }
  for (let run = 0; run < times; run += 1) {
    const result = await runAlone(failure, (index += 1))
    outcome.runs += 1
    if (result.failed) outcome.failed += 1
    if (result.found) outcome.found = true
  }
  outcomes.push(outcome)
  const verdict = verdictOf(outcome)
  process.stdout.write(
    `${(verdict ?? 'not found').padEnd(9)}  ${outcome.failed}/${outcome.runs} failed alone  ${label}\n`,
  )
}
rmSync(scratch, { recursive: true, force: true })

if (!dryRun) {
  writeFileSync(KNOWN, serialise(record(known, outcomes, new Date().toISOString().slice(0, 10))))
  const real = outcomes.filter((outcome) => verdictOf(outcome) === 'real').length
  const load = outcomes.filter((outcome) => verdictOf(outcome) === 'load').length
  process.stdout.write(
    `flaky: ${real} fail alone, ${load} fail only under load, ${outcomes.length - real - load} not found; scripts/flaky/known.json updated\n`,
  )
}
