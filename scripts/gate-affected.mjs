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
 *   --plan             print the plan with its reasons, and run nothing
 *   --json             print the plan as JSON, and run nothing
 *   --native           run the iOS and Android gates the plan owes; without it they are printed
 *                      as owed
 *   --engines [engine] run the Firefox and WebKit twins of the browser projects the plan runs,
 *                      after the web steps, or one engine's; without it the plan says whether
 *                      `AGENTS.md` asks for `pnpm gate:engines`
 *   --only <step,…>    run only the named steps: typecheck, lint, inventory, browser, logic,
 *                      builds, site, layout, buildPackages, size, noBuild, next, astro, engines,
 *                      ios, android (a hosted job runs its share of the plan so)
 *   --shard <i/n>      run the i-th of n shares of the browser projects' files, and of the twins'
 *   --full             plan the full gate, whatever changed
 *   --jobs             print which jobs of `.github/workflows/ci.yml` the plan needs, as the line
 *                      `jobs=<JSON>` a workflow step appends to `$GITHUB_OUTPUT`, and run nothing
 *   --time-logic <report.json> [--threshold <seconds>]
 *                      list the `logic` files a vitest JSON report timed at the threshold or over
 *                      (10 seconds unless named) that `scripts/affected/heavy-logic.ts` does not
 *                      list, and run nothing; non-zero when there is one
 *
 * The `logic` project runs every file but the slow ones nothing they read changed, by name. The
 * browser projects a change reaches through the modules their tests import run in one
 * `vitest related <changed files…> --project <name>… --run`, with the files
 * `scripts/affected/always-in-project.ts` lists for them. Coverage is measured only when the plan is
 * the full gate; otherwise the table records it as owed there.
 *
 * Vitest reads `VITEST_MAX_WORKERS` itself, so the variable bounds every test run here as it does
 * in `pnpm gate`. The run stops at the first step that fails, as the gate does, and ends with a
 * table of each step: whether it ran, passed, failed or was left out, why, and how long it took.
 */

import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { changesOf, changesSince, resolveBase } from './affected/changes.ts'
import { readFacts } from './affected/facts.ts'
import { fullPlan, gateOrder, jobsOf, plan as planFor } from './affected/plan.ts'
import { unlistedSlowFiles } from './affected/timing.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/* -------------------------------------------------------------------------- */
/* Arguments                                                                  */
/* -------------------------------------------------------------------------- */

const FLAGS = new Set(['--plan', '--json', '--native', '--engines', '--full', '--jobs', '--help'])
const STEPS = [
  'typecheck',
  'lint',
  'inventory',
  'browser',
  'logic',
  'builds',
  'site',
  'layout',
  'buildPackages',
  'size',
  'noBuild',
  'next',
  'astro',
  'engines',
  'ios',
  'android',
]
const args = process.argv.slice(2)
const options = {
  flags: new Set(),
  base: undefined,
  files: undefined,
  only: undefined,
  shard: undefined,
  engine: undefined,
  timeLogic: undefined,
  threshold: 10,
}
for (let index = 0; index < args.length; index += 1) {
  const arg = args[index]
  if (arg === '--base') {
    options.base = args[(index += 1)]
  } else if (arg === '--only') {
    options.only = new Set((args[(index += 1)] ?? '').split(',').filter(Boolean))
    const unknown = [...options.only].filter((name) => !STEPS.includes(name))
    if (unknown.length > 0) {
      process.stderr.write(`gate:affected: no step ${unknown.join(', ')}: ${STEPS.join(', ')}\n`)
      process.exit(1)
    }
  } else if (arg === '--shard') {
    options.shard = args[(index += 1)]
    if (!/^\d+\/\d+$/.test(options.shard ?? '')) {
      process.stderr.write('gate:affected: --shard takes <index>/<count>, as 1/4\n')
      process.exit(1)
    }
  } else if (arg === '--engines') {
    options.flags.add(arg)
    if (['firefox', 'webkit'].includes(args[index + 1])) options.engine = args[(index += 1)]
  } else if (arg === '--time-logic') {
    options.timeLogic = args[(index += 1)]
    if (options.timeLogic === undefined) {
      process.stderr.write('gate:affected: --time-logic takes the path of a vitest JSON report\n')
      process.exit(1)
    }
  } else if (arg === '--threshold') {
    options.threshold = Number(args[(index += 1)])
    if (!(options.threshold > 0)) {
      process.stderr.write('gate:affected: --threshold takes a number of seconds above 0\n')
      process.exit(1)
    }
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
    'pnpm gate:affected [--plan | --json | --jobs] [--base <ref> | --files <path…> | --full]\n' +
      '                   [--native]\n' +
      '                   [--engines [firefox | webkit]] [--only <step,…>] [--shard <i/n>]\n' +
      'pnpm gate:affected --time-logic <report.json> [--threshold <seconds>]\n',
  )
  process.exit(0)
}

if (options.timeLogic !== undefined) {
  const report = JSON.parse(readFileSync(resolve(process.cwd(), options.timeLogic), 'utf8'))
  const unlisted = unlistedSlowFiles(report, root, await readFacts(root), options.threshold)
  if (unlisted.length === 0) {
    process.stdout.write(
      `gate:affected: every logic file the report timed at ${options.threshold}s or over is in scripts/affected/heavy-logic.ts\n`,
    )
  } else {
    process.stdout.write(
      `gate:affected: ${unlisted.length} logic file${unlisted.length === 1 ? '' : 's'} timed at ${options.threshold}s or over and not in scripts/affected/heavy-logic.ts:\n` +
        unlisted
          .map(({ file, seconds }) => `  ${seconds.toFixed(1).padStart(7)}s  ${file}\n`)
          .join(''),
    )
  }
  process.exit(unlisted.length === 0 ? 0 : 1)
}

/* -------------------------------------------------------------------------- */
/* The plan                                                                   */
/* -------------------------------------------------------------------------- */

const full = options.flags.has('--full')
const base = options.files === undefined && !full ? resolveBase(root, options.base) : undefined
const changes = full
  ? []
  : options.files === undefined
    ? changesSince(root, base)
    : changesOf(root, options.files)
const facts = await readFacts(root)
const plan = full ? fullPlan(facts, 'asked for with --full') : planFor(changes, facts)

if (options.flags.has('--jobs')) {
  process.stdout.write(`jobs=${JSON.stringify(jobsOf(plan))}\n`)
  process.exit(0)
}

if (options.flags.has('--json')) {
  process.stdout.write(`${JSON.stringify({ base, changes, plan }, null, 2)}\n`)
  process.exit(0)
}

const scope = (files) =>
  files === 'all' ? 'all' : `${files.length} file${files.length === 1 ? '' : 's'}`
const list = (items) => (items.length === 0 ? 'none' : items.join(', '))
const describeRun = (run) =>
  run.files === 'all'
    ? run.project
    : run.related === undefined
      ? `${run.project} (${scope(run.files)})`
      : `${run.project} (related to ${scope(run.related)}${run.files.length > 0 ? `, and ${scope(run.files)} named` : ''})`

function printPlan() {
  const out = []
  out.push(
    `gate:affected: ${changes.length} changed path${changes.length === 1 ? '' : 's'}${base ? ` against ${base.slice(0, 12)}` : full ? ' (--full)' : ' (named with --files)'}`,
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
  out.push(`vitest      ${list(plan.vitest.map(describeRun))}`)
  out.push(
    `coverage    ${plan.coverage ? 'runs, with the logic project' : 'owed at the full gate'}`,
  )
  out.push(`builds      ${list(plan.builds)}`)
  out.push(`site        ${plan.stages.site ? 'runs' : 'skipped'}`)
  out.push(`layout      ${plan.stages.layout ? 'runs' : 'skipped'}`)
  out.push(`packages    ${list(plan.stages.buildPackages)}`)
  out.push(`size        ${list(plan.stages.size)}`)
  out.push(`no-build    ${plan.stages.noBuild ? 'runs' : 'skipped'}`)
  out.push(`next        ${plan.stages.next ? 'runs' : 'skipped'}`)
  out.push(`astro       ${plan.stages.astro ? 'runs' : 'skipped'}`)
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

/**
 * The heap each worker of a whole `logic` run may use, in megabytes. The project reuses one
 * context per worker (`isolate: false` in vitest.config.ts), so a worker holds the modules of
 * every file it has run. Run whole in one `vitest run`, a worker passes Node's default ceiling of
 * about 4 GB before its last file. The full gate runs the project as two halves and stays under it.
 */
const LOGIC_HEAP_MB = 8192
const LOGIC_NODE_OPTIONS = [process.env.NODE_OPTIONS, `--max-old-space-size=${LOGIC_HEAP_MB}`]
  .filter(Boolean)
  .join(' ')

const results = []
let failed = false
/** Whether a step built the elements' no-build files in this run. */
let builtElements = false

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

const wanted = (name) => options.only === undefined || options.only.has(name)

/** Runs one step's commands in order, and records it. */
async function step(name, reason, commands) {
  if (!wanted(name)) {
    results.push({ name, outcome: 'left out', reason: 'not named with --only', seconds: 0 })
    return
  }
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
const shard = options.shard === undefined ? [] : ['--shard', options.shard]
/** The static-page check runs once, on the first share, when the runs are shared out. */
const firstShare = options.shard === undefined || options.shard.startsWith('1/')

/**
 * The browser projects' runs, as few vitest runs as keep each project's scope: the whole projects
 * in one run, the projects that run named test files in one, and the projects in part in one
 * `vitest related` run. That run names every changed file and every file a project always runs;
 * each project takes the test files of its own that import one of them, or are one. `run` makes a
 * `vitest run` command from its arguments, `related` a `vitest related` one from the files and the
 * projects.
 */
function browserRuns(runs, { run, related }) {
  const projects = (entries) => entries.flatMap((entry) => ['--project', entry.project])
  const unique = (paths) => [...new Set(paths)]
  const whole = runs.filter((entry) => entry.files === 'all')
  const named = runs.filter((entry) => entry.files !== 'all' && entry.related === undefined)
  const relating = runs.filter((entry) => entry.files !== 'all' && entry.related !== undefined)
  return [
    ...(whole.length > 0 ? [run(projects(whole))] : []),
    ...(named.length > 0
      ? [run([...projects(named), ...unique(named.flatMap((entry) => entry.files))])]
      : []),
    ...(relating.length > 0
      ? [
          related(
            unique(relating.flatMap((entry) => [...entry.related, ...entry.files])),
            projects(relating),
          ),
        ]
      : []),
  ]
}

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
  // The logic project runs once: in the full gate as its two halves, the measured one with
  // coverage (`scripts/logic-halves/unmeasured.ts`), in part or whole and plain otherwise. Its files
  // are named one by one, which vitest reads as path filters.
  logic: () => {
    const entry = plan.vitest.find((candidate) => candidate.project === 'logic')
    if (entry === undefined) return []
    if (plan.coverage) return [[pnpm, ['test:logic']]]
    return [
      [
        vitest,
        ['run', '--project', 'logic', ...(entry.files === 'all' ? [] : entry.files)],
        { NODE_OPTIONS: LOGIC_NODE_OPTIONS },
      ],
    ]
  },
  browser: () =>
    browserRuns(
      plan.vitest.filter((entry) => entry.project !== 'logic'),
      {
        run: (projectArgs) => [vitest, ['run', ...projectArgs, ...shard]],
        related: (paths, projectArgs) => [
          vitest,
          ['related', ...paths, ...projectArgs, '--run', ...shard],
        ],
      },
    ),
  builds: () =>
    plan.builds.length === 0
      ? []
      : [
          [
            pnpm,
            [
              ...plan.builds.flatMap((name) => ['--filter', name]),
              '--workspace-concurrency=3',
              'build',
            ],
          ],
        ],
  site: () => (plan.stages.site ? [[pnpm, ['site', '--no-build']]] : []),
  layout: () => (plan.stages.layout ? [[pnpm, ['layout']]] : []),
  buildPackages: () =>
    plan.stages.buildPackages.length === 0
      ? []
      : [[pnpm, ['build:packages', ...plan.stages.buildPackages]]],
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
  astro: () => (plan.stages.astro ? [[pnpm, ['gate:astro', '--no-build']]] : []),
  engines: () => {
    const engines = options.engine === undefined ? ['firefox', 'webkit'] : [options.engine]
    // Each engine lists the same projects, so the Firefox list names the Chromium projects.
    const bases = (plan.engines.find((entry) => entry.engine === 'firefox')?.projects ?? []).map(
      (entry) => ({ ...entry, project: entry.project.replace(/-firefox$/, '') }),
    )
    return [
      ...browserRuns(bases, {
        run: (projectArgs) => [
          node,
          ['scripts/gate-engines.mjs', ...engines, ...projectArgs, ...shard],
        ],
        related: (paths, projectArgs) => [
          node,
          ['scripts/gate-engines.mjs', ...engines, 'related', ...paths, ...projectArgs, ...shard],
        ],
      }),
      // The check builds the no-build files itself unless this run built them.
      ...(plan.stages.noBuild && firstShare
        ? [
            [
              node,
              ['scripts/gate-no-build.mjs', ...(builtElements ? ['--no-build'] : []), ...engines],
            ],
          ]
        : []),
    ]
  },
}

/** The reason recorded for a step, from the plan's reasons. */
const reasonOf = (key) => {
  const browser = plan.vitest.filter((entry) => entry.project !== 'logic')
  const named = {
    logic: plan.coverage
      ? `measured with coverage: ${plan.reasons['vitest:logic']}`
      : plan.reasons['vitest:logic'],
    browser:
      browser.length === 0
        ? 'no browser project reads a changed file'
        : `${browser.length} project${browser.length === 1 ? '' : 's'}: ${browser.map((entry) => entry.project).join(', ')}`,
    builds: plan.reasons.builds,
    site: plan.reasons['stage:site'],
    layout: plan.reasons['stage:layout'],
    buildPackages: plan.reasons['stage:buildPackages'],
    size: plan.reasons['stage:size'],
    noBuild: plan.reasons['stage:noBuild'],
    next: plan.reasons['stage:next'],
    astro: plan.reasons['stage:astro'],
    engines: plan.reasons.engines,
  }
  return named[key] ?? plan.reasons[key] ?? (plan.full ? plan.reasons.full : '')
}

process.stdout.write(
  `\ngate:affected: running the plan with VITEST_MAX_WORKERS=${process.env.VITEST_MAX_WORKERS ?? '(vitest default)'}\n`,
)
for (const key of gateOrder(facts)) {
  await step(key, reasonOf(key), commands[key]())
  if (key === 'logic' && !plan.coverage && wanted(key)) {
    results.push({
      name: 'coverage',
      outcome: 'owed at the full gate',
      reason: plan.reasons.coverage,
      seconds: 0,
    })
  }
  if (key === 'buildPackages' && !failed && wanted(key)) {
    builtElements = plan.stages.buildPackages.includes('@polymorph/elements-ui')
  }
}

if (options.flags.has('--engines')) {
  await step('engines', reasonOf('engines'), commands.engines())
} else if (wanted('engines')) {
  results.push({
    name: 'engines',
    outcome: plan.enginesOwed
      ? 'owed: pnpm gate:affected --engines, or pnpm gate:engines'
      : 'not owed',
    reason: plan.reasons.engines,
    seconds: 0,
  })
}

for (const [platform, command] of [
  ['ios', 'gate:ios'],
  ['android', 'gate:android'],
]) {
  const reason = plan.reasons[`native.${platform}`]
  if (!wanted(platform)) continue
  if (!plan.native[platform]) {
    results.push({ name: platform, outcome: 'not owed', reason, seconds: 0 })
  } else if (options.flags.has('--native')) {
    await step(platform, reason, [[pnpm, [command]]])
  } else {
    results.push({ name: platform, outcome: `owed: pnpm ${command}`, reason, seconds: 0 })
  }
}

/* -------------------------------------------------------------------------- */
/* The table                                                                  */
/* -------------------------------------------------------------------------- */

const shown =
  options.only === undefined ? results : results.filter((result) => result.outcome !== 'left out')
const width = (key) => Math.max(...shown.map((result) => String(result[key]).length), key.length)
const nameWidth = width('name')
const outcomeWidth = width('outcome')
const lines = shown.map(
  ({ name, outcome, reason, seconds }) =>
    `${name.padEnd(nameWidth)}  ${outcome.padEnd(outcomeWidth)}  ${seconds > 0 ? `${seconds.toFixed(1)}s`.padStart(8) : ''.padStart(8)}  ${reason}`,
)
const total = results.reduce((sum, result) => sum + result.seconds, 0)
process.stdout.write(
  `\n${'step'.padEnd(nameWidth)}  ${'outcome'.padEnd(outcomeWidth)}  ${'time'.padStart(8)}  why\n${lines.join('\n')}\n` +
    `gate:affected: ${failed ? 'FAILED' : 'passed'} in ${total.toFixed(1)}s\n`,
)
process.exitCode = failed ? 1 : 0
