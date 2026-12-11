#!/usr/bin/env node
/**
 * `pnpm gate:affected` runs the steps of `pnpm gate` that a change can reach, in the gate's
 * order, and leaves out the rest with the reason each is left out.
 *
 * The change is every difference between the working tree and the merge base with `main`,
 * uncommitted and untracked files included. `--base <ref>` measures it from another commit, and
 * `--files <path…>` plans for the named paths in place of the tree's. The planner
 * (`scripts/affected/plan.ts`) is pure: it reads the workspace's manifests, `vitest.config.ts`,
 * `scripts/typecheck.mjs` and `package.json`, and runs a step unless nothing it reads changed.
 *
 *   --plan      print the plan with its reasons, and run nothing
 *   --json      print the plan as JSON, and run nothing
 *   --native    run the iOS and Android gates the plan owes; without it they are printed as owed
 *   --engines   run the Firefox and WebKit twins of the browser projects the plan runs, after the
 *               web steps; without it the plan says whether `AGENTS.md` asks for `pnpm gate:engines`
 *
 * Vitest reads `VITEST_MAX_WORKERS` itself, so the variable bounds every test run here as it does
 * in `pnpm gate`. The run stops at the first step that fails, as the gate does, and ends with a
 * table of each step: whether it ran, passed, failed or was left out, why, and how long it took.
 */

import { spawn } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { changesOf, changesSince, resolveBase } from './affected/changes.ts'
import { readFacts } from './affected/facts.ts'
import { gateOrder, plan as planFor } from './affected/plan.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/* -------------------------------------------------------------------------- */
/* Arguments                                                                  */
/* -------------------------------------------------------------------------- */

const FLAGS = new Set(['--plan', '--json', '--native', '--engines', '--help'])
const args = process.argv.slice(2)
const options = { flags: new Set(), base: undefined, files: undefined }
for (let index = 0; index < args.length; index += 1) {
  const arg = args[index]
  if (arg === '--base') {
    options.base = args[(index += 1)]
  } else if (arg === '--files') {
    options.files = []
    while (index + 1 < args.length && !args[index + 1].startsWith('--')) {
      options.files.push(args[(index += 1)])
    }
  } else if (FLAGS.has(arg)) {
    options.flags.add(arg)
  } else {
    process.stderr.write(`gate:affected: unknown argument ${arg}\n`)
    process.exit(1)
  }
}
if (options.flags.has('--help')) {
  process.stdout.write(
    'pnpm gate:affected [--plan | --json] [--base <ref> | --files <path…>] [--native] [--engines]\n',
  )
  process.exit(0)
}

/* -------------------------------------------------------------------------- */
/* The plan                                                                   */
/* -------------------------------------------------------------------------- */

const base = options.files === undefined ? resolveBase(root, options.base) : undefined
const changes =
  options.files === undefined ? changesSince(root, base) : changesOf(root, options.files)
const facts = await readFacts(root)
const plan = planFor(changes, facts)

if (options.flags.has('--json')) {
  process.stdout.write(`${JSON.stringify({ base, changes, plan }, null, 2)}\n`)
  process.exit(0)
}

const scope = (files) =>
  files === 'all' ? 'all' : `${files.length} file${files.length === 1 ? '' : 's'}`
const list = (items) => (items.length === 0 ? 'none' : items.join(', '))

function printPlan() {
  const out = []
  out.push(
    `gate:affected: ${changes.length} changed path${changes.length === 1 ? '' : 's'}${base ? ` against ${base.slice(0, 12)}` : ' (named with --files)'}`,
  )
  for (const change of changes.slice(0, 40)) out.push(`  ${change.status} ${change.path}`)
  if (changes.length > 40) out.push(`  … and ${changes.length - 40} more`)
  out.push('')
  if (plan.full) out.push(`The full gate ${plan.reasons.full}`)
  out.push(
    `typecheck   ${plan.typecheck.length === facts.typecheck.length ? 'every project' : list(plan.typecheck)}`,
  )
  out.push(
    `lint        eslint ${scope(plan.lint.eslint)}, stylelint ${scope(plan.lint.stylelint)}, prettier ${scope(plan.lint.prettier)}`,
  )
  out.push(`inventory   ${plan.inventory ? 'runs' : 'skipped'}`)
  out.push(
    `vitest      ${list(plan.vitest.map((run) => (run.files === 'all' ? run.project : `${run.project} (${scope(run.files)})`)))}`,
  )
  out.push(`coverage    ${plan.coverage ? 'runs, with the logic project' : 'skipped'}`)
  out.push(`builds      ${list(plan.builds)}`)
  out.push(`site        ${plan.stages.site ? 'runs' : 'skipped'}`)
  out.push(`layout      ${plan.stages.layout ? 'runs' : 'skipped'}`)
  out.push(`packages    ${list(plan.stages.buildPackages)}`)
  out.push(`size        ${list(plan.stages.size)}`)
  out.push(`no-build    ${plan.stages.noBuild ? 'runs' : 'skipped'}`)
  out.push(`next        ${plan.stages.next ? 'runs' : 'skipped'}`)
  out.push(
    `native      iOS ${plan.native.ios ? 'owed' : 'not owed'}, Android ${plan.native.android ? 'owed' : 'not owed'}`,
  )
  out.push(
    `engines     ${plan.enginesOwed ? 'owed' : 'not owed'}; twins: ${list(plan.engines.flatMap((entry) => entry.projects.map((run) => run.project)))}`,
  )
  out.push('')
  out.push('Reasons:')
  for (const [step, reason] of Object.entries(plan.reasons)) out.push(`  ${step}: ${reason}`)
  process.stdout.write(`${out.join('\n')}\n`)
}

printPlan()
if (options.flags.has('--plan')) process.exit(0)

/* -------------------------------------------------------------------------- */
/* Running it                                                                 */
/* -------------------------------------------------------------------------- */

const results = []
let failed = false

const run = (command, commandArgs, env = {}) =>
  new Promise((done) => {
    process.stdout.write(`\n$ ${[command, ...commandArgs].join(' ')}\n`)
    const child = spawn(command, commandArgs, {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, ...env },
    })
    child.on('error', () => done(1))
    child.on('close', (code) => done(code ?? 1))
  })

/** Runs one step's commands in order, and records it. */
async function step(name, reason, commands) {
  if (failed) {
    results.push({ name, outcome: 'not reached', reason: 'an earlier step failed', seconds: 0 })
    return
  }
  if (commands.length === 0) {
    results.push({ name, outcome: 'skipped', reason, seconds: 0 })
    return
  }
  const start = Date.now()
  let code = 0
  for (const [command, commandArgs, env] of commands) {
    code = await run(command, commandArgs, env)
    if (code !== 0) break
  }
  const seconds = (Date.now() - start) / 1000
  if (code !== 0) failed = true
  results.push({ name, outcome: code === 0 ? 'passed' : `failed (exit ${code})`, reason, seconds })
}

const node = process.execPath
const vitest = resolve(root, 'node_modules/.bin/vitest')
const pnpm = 'pnpm'

/** Each step of the gate, as the commands that run its planned part. */
const commands = {
  typecheck: () =>
    plan.typecheck.length === 0
      ? []
      : [
          [
            node,
            [
              'scripts/typecheck.mjs',
              ...(plan.typecheck.length === facts.typecheck.length ? [] : plan.typecheck),
            ],
          ],
        ],
  lint: () => {
    const { eslint, stylelint, prettier } = plan.lint
    if (eslint === 'all' && stylelint === 'all' && prettier === 'all') {
      return [[node, ['scripts/lint.mjs']]]
    }
    return [
      ['eslint', eslint],
      ['stylelint', stylelint],
      ['prettier', prettier],
    ]
      .filter(([, paths]) => paths === 'all' || paths.length > 0)
      .map(([tool, paths]) => [
        node,
        ['scripts/lint.mjs', tool, ...(paths === 'all' ? [] : ['--', ...paths])],
      ])
  },
  inventory: () => (plan.inventory ? [[pnpm, ['inventory']]] : []),
  vitest: () => {
    const browser = plan.vitest.filter((entry) => entry.project !== 'logic')
    const whole = browser.filter((entry) => entry.files === 'all')
    const scoped = browser.filter((entry) => entry.files !== 'all')
    const logic = plan.vitest.some((entry) => entry.project === 'logic') && !plan.coverage
    return [
      ...(logic ? [[vitest, ['run', '--project', 'logic']]] : []),
      ...(whole.length > 0
        ? [[vitest, ['run', ...whole.flatMap((entry) => ['--project', entry.project])]]]
        : []),
      ...scoped.map((entry) => [vitest, ['run', '--project', entry.project, ...entry.files]]),
    ]
  },
  coverage: () => (plan.coverage ? [[vitest, ['run', '--project', 'logic', '--coverage']]] : []),
  builds: () =>
    plan.builds.length === 0
      ? []
      : [
          [
            pnpm,
            [
              ...plan.builds.flatMap((name) => ['--filter', name]),
              '--workspace-concurrency=1',
              'build',
            ],
          ],
        ],
  site: () => (plan.stages.site ? [[pnpm, ['site', '--no-build']]] : []),
  layout: () => (plan.stages.layout ? [[pnpm, ['layout']]] : []),
  buildPackages: () =>
    plan.stages.buildPackages.map((name) => [
      pnpm,
      ['--filter', name, '--fail-if-no-match', 'build'],
    ]),
  size: () =>
    plan.stages.size.length === 0
      ? []
      : [
          [
            pnpm,
            [
              'size',
              ...(plan.stages.size.length === facts.sizeFixtures.length ? [] : plan.stages.size),
            ],
          ],
        ],
  noBuild: () => (plan.stages.noBuild ? [[pnpm, ['gate:no-build', '--no-build', 'chromium']]] : []),
  next: () => (plan.stages.next ? [[pnpm, ['gate:next', '--no-build']]] : []),
}

/** The reason recorded for a step, from the plan's reasons. */
const reasonOf = (key) => {
  const named = {
    vitest: plan.vitest.length === 0 ? plan.reasons['vitest:logic'] : 'the projects above',
    builds: plan.reasons.builds,
    site: plan.reasons['stage:site'],
    layout: plan.reasons['stage:layout'],
    buildPackages: plan.reasons['stage:buildPackages'],
    size: plan.reasons['stage:size'],
    noBuild: plan.reasons['stage:noBuild'],
    next: plan.reasons['stage:next'],
  }
  return named[key] ?? plan.reasons[key] ?? (plan.full ? plan.reasons.full : '')
}

process.stdout.write(
  `\ngate:affected: running the plan with VITEST_MAX_WORKERS=${process.env.VITEST_MAX_WORKERS ?? '(vitest default)'}\n`,
)
for (const key of gateOrder(facts)) await step(key, reasonOf(key), commands[key]())

if (options.flags.has('--engines')) {
  const twins = plan.engines.flatMap((entry) => entry.projects.map((run) => run.project))
  // Each engine lists the same projects, so the Firefox list names the Chromium projects to mirror.
  const bases = (plan.engines.find((entry) => entry.engine === 'firefox')?.projects ?? []).map(
    (run) => ({ project: run.project.replace(/-firefox$/, ''), files: run.files }),
  )
  const whole = bases.filter((entry) => entry.files === 'all')
  const scoped = bases.filter((entry) => entry.files !== 'all')
  await step(
    'engines',
    twins.length === 0 ? 'no browser project runs' : `the twins: ${twins.join(', ')}`,
    [
      ...(whole.length > 0
        ? [
            [
              node,
              [
                'scripts/gate-engines.mjs',
                ...whole.flatMap((entry) => ['--project', entry.project]),
              ],
            ],
          ]
        : []),
      ...scoped.map((entry) => [
        node,
        ['scripts/gate-engines.mjs', '--project', entry.project, ...entry.files],
      ]),
      ...(plan.stages.noBuild
        ? [[node, ['scripts/gate-no-build.mjs', '--no-build', 'firefox', 'webkit']]]
        : []),
    ],
  )
}

for (const [platform, command] of [
  ['ios', 'gate:ios'],
  ['android', 'gate:android'],
]) {
  const reason = plan.reasons[`native.${platform}`]
  if (!plan.native[platform]) {
    results.push({ name: platform, outcome: 'not owed', reason, seconds: 0 })
  } else if (options.flags.has('--native')) {
    await step(platform, reason, [[pnpm, [command]]])
  } else {
    results.push({ name: platform, outcome: `owed: pnpm ${command}`, reason, seconds: 0 })
  }
}
if (!options.flags.has('--engines')) {
  results.push({
    name: 'engines',
    outcome: plan.enginesOwed
      ? 'owed: pnpm gate:affected --engines, or pnpm gate:engines'
      : 'not owed',
    reason: plan.reasons.engines,
    seconds: 0,
  })
}

/* -------------------------------------------------------------------------- */
/* The table                                                                  */
/* -------------------------------------------------------------------------- */

const width = (key) => Math.max(...results.map((result) => String(result[key]).length), key.length)
const nameWidth = width('name')
const outcomeWidth = width('outcome')
const lines = results.map(
  ({ name, outcome, reason, seconds }) =>
    `${name.padEnd(nameWidth)}  ${outcome.padEnd(outcomeWidth)}  ${seconds > 0 ? `${seconds.toFixed(1)}s`.padStart(8) : ''.padStart(8)}  ${reason}`,
)
const total = results.reduce((sum, result) => sum + result.seconds, 0)
process.stdout.write(
  `\n${'step'.padEnd(nameWidth)}  ${'outcome'.padEnd(outcomeWidth)}  ${'time'.padStart(8)}  why\n${lines.join('\n')}\n` +
    `gate:affected: ${failed ? 'FAILED' : 'passed'} in ${total.toFixed(1)}s\n`,
)
process.exitCode = failed ? 1 : 0
