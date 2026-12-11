#!/usr/bin/env node
/**
 * `pnpm sync` runs every generator in the order one's output is another's input
 * (`scripts/sync/steps.mjs`), then says what is still the author's to write by hand: a
 * changeset, a decision a scaffolded placeholder asks for, a native rendering, a ceiling.
 *
 * It checks nothing. The freshness laws still fail on a generated file that differs from what
 * its generator writes, and the gate still decides whether a change is done. This command
 * removes the need to know which generators a change reaches and in what order.
 *
 * `pnpm sync --from <script>` starts at a step, `--only <script>` runs one, and `--list` prints
 * the steps and runs nothing. A step that fails stops the run and names the step, because a
 * later generator would read a tree the failed one left half written.
 */

import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { advice, STEPS } from './sync/steps.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const say = (line = '') => process.stdout.write(`${line}\n`)

const args = process.argv.slice(2)
const value = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined)
const known = (script) => {
  if (script !== undefined && !STEPS.some((step) => step.script === script)) {
    process.stderr.write(
      `sync: no step named ${script}. The steps: ${STEPS.map((step) => step.script).join(', ')}\n`,
    )
    process.exit(1)
  }
  return script
}
const from = known(value('--from'))
const only = known(value('--only'))

if (args.includes('--list')) {
  for (const step of STEPS) say(`pnpm ${step.script.padEnd(17)} ${step.writes}, from ${step.from}`)
  process.exit(0)
}

const git = (...parameters) => {
  try {
    return execFileSync('git', parameters, { cwd: ROOT, encoding: 'utf8' })
  } catch {
    return ''
  }
}
const lines = (text) => text.split('\n').filter((line) => line.length > 0)
/** Every path with uncommitted changes, tracked or not. */
const dirty = () => new Set(lines(git('status', '--porcelain')).map((line) => line.slice(3)))

const selected = STEPS.filter((step, index) => {
  if (only !== undefined) return step.script === only
  if (from !== undefined) return index >= STEPS.findIndex((other) => other.script === from)
  return true
})

const before = dirty()
const wrote = []
for (const step of selected) {
  say(`sync: pnpm ${step.script} — ${step.writes}`)
  const start = Date.now()
  const result = spawnSync('pnpm', ['--silent', 'run', step.script], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'inherit'],
    encoding: 'utf8',
  })
  const seconds = ((Date.now() - start) / 1000).toFixed(1)
  if (result.status !== 0) {
    process.stdout.write(result.stdout ?? '')
    process.stderr.write(
      `sync: pnpm ${step.script} failed after ${seconds}s. Fix what it reports, then run \`pnpm sync --from ${step.script}\`.\n`,
    )
    process.exit(result.status ?? 1)
  }
  const after = dirty()
  const touched = [...after].filter((path) => !before.has(path))
  for (const path of touched) before.add(path)
  wrote.push({ step, seconds, touched })
}

say()
say('What each generator changed that was clean before:')
for (const { step, seconds, touched } of wrote) {
  say(
    `  pnpm ${step.script} (${seconds}s): ${touched.length === 0 ? 'nothing' : `${touched.length} path${touched.length === 1 ? '' : 's'}`}`,
  )
  for (const path of touched.slice(0, 8)) say(`    ${path}`)
  if (touched.length > 8) say(`    and ${touched.length - 8} more`)
}

/* ---- what is still the author's ---------------------------------------- */

const base = lines(git('merge-base', 'HEAD', 'main'))[0] ?? 'HEAD'
const changed = [...new Set([...lines(git('diff', '--name-only', base)), ...dirty()])].sort()

const placeholders = lines(
  git(
    'grep',
    '-n',
    '-I',
    '-w',
    'DECIDE',
    '--',
    'design',
    'packages/shells/src/members',
    'packages/native/src',
  ),
)
  .filter((line) => !/\.test\.ts:/.test(line))
  .map((line) => line.split(':').slice(0, 2).join(':'))

const read = (path) =>
  existsSync(resolve(ROOT, path)) ? readFileSync(resolve(ROOT, path), 'utf8') : ''
const ceiling = /CARD_CEILING_CHARS = ([\d_]+)/.exec(read('packages/registry/src/card-budget.ts'))
const cardText = read('registry/system-card.md')
const card =
  ceiling && cardText.length > 0
    ? { length: cardText.length, ceiling: Number(ceiling[1].replaceAll('_', '')), warn: 500 }
    : null

/** The members named in a pending list's array literal. */
const pendingIn = (path, name) => {
  const match = new RegExp(`export const ${name}[^=]*=\\s*\\[([^\\]]*)\\]`).exec(read(path))
  return match ? [...match[1].matchAll(/'([^']+)'/g)].map((entry) => entry[1]) : []
}
/** A pending list is the author's to shorten only in a change that edits it. */
const pendingWhenChanged = (path, name, platform) =>
  changed.includes(path) ? pendingIn(path, name).map((member) => `${member} (${platform})`) : []
const pending = [
  ...pendingWhenChanged('packages/native/src/pending.ts', 'PENDING', 'iOS'),
  ...pendingWhenChanged('packages/native/src/kotlin-pending.ts', 'KOTLIN_PENDING', 'Android'),
]

const owed = advice({ changed, placeholders, card, pending })
say()
if (owed.length === 0) {
  say('Nothing is left for you to write that this command can see.')
} else {
  say('Still yours to write by hand:')
  for (const { what, why, how } of owed) {
    say(`  · ${what}: ${why}.`)
    say(`    ${how}`)
  }
}
say()
say('Then check the change: `pnpm gate:affected` runs what it can reach.')
