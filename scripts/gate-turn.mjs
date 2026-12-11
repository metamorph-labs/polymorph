#!/usr/bin/env node
/**
 * Runs a gate when its turn comes, so the gates of several sessions share the machine.
 *
 *   node scripts/gate-turn.mjs [--kind web|engines|ios|android] <who> <dir> <log> <command…>
 *
 * It waits for its locks (`scripts/gate-turn/lock.ts`), runs the command in <dir> with its output
 * in <log>, and gives the locks back when the command ends, fails or is stopped. The log starts
 * with who ran it, the kind, the worktree's HEAD and the date, and ends with the exit code and
 * HEAD again, so a log shows whether the tree moved under the gate.
 *
 * - Web and engines gates share `GATE_TURN_SLOTS` slots (2 unless set), and each takes its
 *   worktree's lock, so two never build into one worktree's `dist/` at once.
 * - The iOS gate and the Android gate each run one at a time, beside the web gates. The iOS gate
 *   takes its worktree's lock too: it and the web gate's `logic` project both run the iOS starter's
 *   test, which writes to a directory named for the worktree.
 * - The kind is read from the command unless `--kind` names it: `gate:ios`, `gate:android`, and
 *   `gate:engines` or `--engines`; anything else is a web gate.
 * - `GATE_TURN_DIR` names the directory the locks live in; the default is one per user under the
 *   system's temp dir. `GATE_TURN_POLL_MS` sets how often a waiting gate looks again (5000).
 * - A lock whose holder has exited is taken over.
 * - On macOS the command runs under `caffeinate`: `-i`, which keeps the machine awake, and for the
 *   iOS gate `-u -dis`, which also keeps the display on, since a test of the simulator needs it.
 *
 * The exit code is the command's.
 */

import { execFileSync, spawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { resolve } from 'node:path'

import { acquire, KINDS, kindOf, lockRoot, releaseTurn, slotCount } from './gate-turn/lock.ts'

const args = process.argv.slice(2)
let kind
if (args[0] === '--kind') {
  kind = args[1]
  args.splice(0, 2)
  if (!KINDS.includes(kind)) {
    process.stderr.write(`gate-turn: --kind takes one of ${KINDS.join(', ')}\n`)
    process.exit(2)
  }
}
const [who, dirArg, logArg, ...command] = args
if (who === undefined || dirArg === undefined || logArg === undefined || command.length === 0) {
  process.stderr.write(
    'node scripts/gate-turn.mjs [--kind web|engines|ios|android] <who> <dir> <log> <command…>\n',
  )
  process.exit(2)
}
const dir = resolve(dirArg)
const log = resolve(logArg)
kind ??= kindOf(command)

const root = lockRoot()
const pollMs = Number(process.env.GATE_TURN_POLL_MS ?? '5000')
const holder = {
  pid: process.pid,
  who,
  kind,
  dir,
  command: command.join(' '),
  since: new Date().toISOString(),
}

const head = () => {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim()
  } catch {
    return '(no HEAD)'
  }
}

let turn
const leave = () => {
  if (turn !== undefined) releaseTurn(root, turn, process.pid)
  turn = undefined
}
process.on('exit', leave)

turn = await acquire(root, holder, {
  slots: slotCount(),
  pollMs: Number.isFinite(pollMs) && pollMs > 0 ? pollMs : 5000,
  onWait: (lock, by) =>
    process.stderr.write(
      `gate-turn: ${who} waits for ${lock}${by === undefined ? '' : `, held by ${by.who} (pid ${by.pid}) since ${by.since}`}\n`,
    ),
})

const out = createWriteStream(log)
out.write(`turn: ${who}; kind ${kind}; HEAD ${head()}; ${new Date().toString()}\n`)

const [program, programArgs] =
  process.platform === 'darwin'
    ? ['caffeinate', [...(kind === 'ios' ? ['-u', '-dis'] : ['-i']), ...command]]
    : [command[0], command.slice(1)]
const child = spawn(program, programArgs, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] })
child.stdout.pipe(out, { end: false })
child.stderr.pipe(out, { end: false })

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => child.kill(signal))
}

const code = await new Promise((done) => {
  child.on('error', (error) => {
    out.write(`gate-turn: could not run ${command[0]}: ${error.message}\n`)
    done(127)
  })
  child.on('close', (exit, signal) => done(exit ?? (signal === null ? 1 : 128)))
})

out.end(`exit ${code}; HEAD ${head()}; ${new Date().toString()}\n`)
await new Promise((done) => out.on('close', done))
leave()
process.exit(code)
