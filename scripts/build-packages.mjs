#!/usr/bin/env node
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'

import { runSteps, selectSteps } from './build-packages/schedule.ts'
import { PACKAGE_BUILDS } from './build-packages/steps.ts'

/**
 * `pnpm build:packages [<package>…]`: the published builds (`build-packages/steps.ts`), several at
 * once, each after the builds it reads.
 *
 * Each build is `pnpm --filter <package> --fail-if-no-match build`. Its output is kept and printed
 * whole when it finishes, under its name, so two builds' lines never interleave. After the first
 * build that fails no other starts; the ones running finish, and the failure is printed again
 * last, with the builds that never started, and the command exits 1.
 *
 * Named packages build only those, each after the named ones it reads; `pnpm gate:affected` names
 * the ones a change reaches. `PM_BUILD_CONCURRENCY` sets how many run at once (4 unless set).
 */

const ROOT = resolve(import.meta.dirname, '..')
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'

const concurrency = Number(process.env.PM_BUILD_CONCURRENCY ?? '4')
let steps
try {
  steps = selectSteps(PACKAGE_BUILDS, process.argv.slice(2))
} catch (error) {
  process.stderr.write(`build:packages: ${error.message}\n`)
  process.exit(1)
}

const began = Date.now()
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`

/** Runs one build with its output kept. */
function build(step) {
  const started = Date.now()
  return new Promise((done) => {
    const child = spawn(pnpm, ['--filter', step.name, '--fail-if-no-match', 'build'], {
      cwd: ROOT,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const chunks = []
    child.stdout.on('data', (chunk) => chunks.push(chunk))
    child.stderr.on('data', (chunk) => chunks.push(chunk))
    child.on('error', (error) => chunks.push(Buffer.from(`${error.message}\n`)))
    child.on('close', (code, signal) => {
      const output = Buffer.concat(chunks).toString('utf8')
      const ended = signal === null ? `exit ${code}` : signal
      done({
        ok: code === 0,
        output: `${output}\n(${ended} after ${seconds(Date.now() - started)})\n`,
      })
    })
  })
}

const print = (finished) =>
  process.stdout.write(
    `\n── ${finished.name}: ${finished.ok ? 'built' : 'FAILED'} ──\n${finished.output}`,
  )

process.stdout.write(
  `build:packages: ${steps.length} build${steps.length === 1 ? '' : 's'}, ${concurrency} at once\n`,
)
let outcome
try {
  outcome = await runSteps(steps, build, concurrency, print)
} catch (error) {
  process.stderr.write(`build:packages: ${error.message}\n`)
  process.exit(1)
}

if (outcome.failed === undefined) {
  process.stdout.write(
    `\nbuild:packages: ${steps.length} built in ${seconds(Date.now() - began)}\n`,
  )
} else {
  print(outcome.failed)
  const others = outcome.finished.filter((each) => !each.ok && each !== outcome.failed)
  process.stderr.write(
    `\nbuild:packages: ${outcome.failed.name} failed first; its output is just above.\n` +
      (others.length > 0 ? `  also failed: ${others.map((each) => each.name).join(', ')}\n` : '') +
      (outcome.notStarted.length > 0 ? `  not started: ${outcome.notStarted.join(', ')}\n` : ''),
  )
  process.exitCode = 1
}
