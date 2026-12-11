import { execFile, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  acquire,
  holderOf,
  kindOf,
  releaseTurn,
  tryTake,
  turnLocks,
  worktreeLock,
  type Holder,
  type Kind,
} from './lock.ts'

/**
 * The locks of `scripts/gate-turn.mjs`, in temporary directories with stand-in commands: the
 * slots fill and a gate past them waits, a lock whose holder has exited is taken over, and two
 * gates in one worktree run one after the other.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
let scratch: string

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'gate-turn-'))
})
afterEach(() => {
  rmSync(scratch, { recursive: true, force: true })
})

const holder = (who: string, kind: Kind, dir: string, pid = process.pid): Holder => ({
  pid,
  who,
  kind,
  dir,
  command: 'pnpm gate',
  since: new Date().toISOString(),
})

/** Whether a promise settles within `ms`. */
const settlesWithin = (promise: Promise<unknown>, ms: number) =>
  Promise.race([
    promise.then(() => true),
    new Promise<boolean>((done) => setTimeout(() => done(false), ms)),
  ])

/** The pid of a process that has exited. */
function exitedPid(): number {
  const child = spawnSync(process.execPath, ['-e', 'console.log(process.pid)'], {
    encoding: 'utf8',
  })
  return Number(child.stdout.trim())
}

describe('the kind of a gate', () => {
  it('is read from the command', () => {
    expect(kindOf(['pnpm', 'gate'])).toBe('web')
    expect(kindOf(['pnpm', 'gate:affected'])).toBe('web')
    expect(kindOf(['pnpm', 'gate:engines'])).toBe('engines')
    expect(kindOf(['pnpm', 'gate:affected', '--engines'])).toBe('engines')
    expect(kindOf(['pnpm', 'gate:ios'])).toBe('ios')
    expect(kindOf(['zsh', '-c', 'pnpm gate:android && echo done'])).toBe('android')
  })

  it('takes a slot on the web and engines, and its own lock on a phone platform', () => {
    expect(turnLocks('web', 2)).toEqual(['slot-1', 'slot-2'])
    expect(turnLocks('engines', 3)).toEqual(['slot-1', 'slot-2', 'slot-3'])
    expect(turnLocks('ios', 2)).toEqual(['ios'])
    expect(turnLocks('android', 2)).toEqual(['android'])
  })
})

describe('the locks', () => {
  const wait = { slots: 2, pollMs: 10 }

  it('fill two slots, and a third gate waits until one is given back', async () => {
    const locks = join(scratch, 'locks')
    const first = await acquire(locks, holder('a', 'web', join(scratch, 'a')), wait)
    const second = await acquire(locks, holder('b', 'engines', join(scratch, 'b')), wait)
    expect([...first.held, ...second.held].filter((name) => name.startsWith('slot-'))).toEqual([
      'slot-1',
      'slot-2',
    ])
    const waits: string[] = []
    const third = acquire(locks, holder('c', 'web', join(scratch, 'c')), {
      ...wait,
      onWait: (lock) => waits.push(lock),
    })
    expect(await settlesWithin(third, 200)).toBe(false)
    expect(waits).toEqual(['a slot'])
    releaseTurn(locks, first, process.pid)
    expect(await settlesWithin(third, 1_000)).toBe(true)
    expect((await third).held).toContain('slot-1')
  })

  it('let a phone gate run beside two web gates, one at a time per platform', async () => {
    const locks = join(scratch, 'locks')
    await acquire(locks, holder('a', 'web', join(scratch, 'a')), wait)
    await acquire(locks, holder('b', 'web', join(scratch, 'b')), wait)
    const ios = acquire(locks, holder('c', 'ios', join(scratch, 'c')), wait)
    expect(await settlesWithin(ios, 1_000)).toBe(true)
    expect((await ios).held).toEqual([worktreeLock(join(scratch, 'c')), 'ios'])
    const android = acquire(locks, holder('d', 'android', join(scratch, 'a')), wait)
    expect(await settlesWithin(android, 1_000)).toBe(true)
    expect((await android).held).toEqual(['android'])
    const second = acquire(locks, holder('e', 'ios', join(scratch, 'd')), wait)
    expect(await settlesWithin(second, 200)).toBe(false)
  })

  it('hold the iOS gate back while a web gate runs in its worktree', async () => {
    const locks = join(scratch, 'locks')
    const tree = join(scratch, 'tree')
    mkdirSync(tree)
    const web = await acquire(locks, holder('a', 'web', tree), wait)
    const ios = acquire(locks, holder('b', 'ios', tree), wait)
    expect(await settlesWithin(ios, 200)).toBe(false)
    releaseTurn(locks, web, process.pid)
    expect(await settlesWithin(ios, 1_000)).toBe(true)
  })

  it('are taken over when their holder has exited', () => {
    const locks = join(scratch, 'locks')
    const dead = exitedPid()
    expect(tryTake(locks, 'slot-1', holder('gone', 'web', scratch, dead))).toBe(true)
    expect(tryTake(locks, 'slot-1', holder('next', 'web', scratch))).toBe(true)
    expect(holderOf(locks, 'slot-1')?.who).toBe('next')
  })

  it('are not taken over while their holder runs', () => {
    const locks = join(scratch, 'locks')
    expect(tryTake(locks, 'slot-1', holder('first', 'web', scratch))).toBe(true)
    expect(tryTake(locks, 'slot-1', holder('second', 'web', scratch))).toBe(false)
    expect(holderOf(locks, 'slot-1')?.who).toBe('first')
  })

  it('leave a lock alone whose holder has not written its owner file yet', () => {
    const locks = join(scratch, 'locks')
    mkdirSync(join(locks, 'slot-1'), { recursive: true })
    expect(tryTake(locks, 'slot-1', holder('next', 'web', scratch))).toBe(false)
  })

  it('run two gates in one worktree one after the other, with a slot free', async () => {
    const locks = join(scratch, 'locks')
    const tree = join(scratch, 'tree')
    mkdirSync(tree)
    const first = await acquire(locks, holder('a', 'web', tree), wait)
    expect(first.held[0]).toBe(worktreeLock(tree))
    const second = acquire(locks, holder('b', 'engines', `${tree}/.`), wait)
    expect(await settlesWithin(second, 200)).toBe(false)
    releaseTurn(locks, first, process.pid)
    expect(await settlesWithin(second, 1_000)).toBe(true)
  })
})

describe('the command', () => {
  const run = promisify(execFile)
  const script = join(ROOT, 'scripts/gate-turn.mjs')
  const env = () => ({
    ...process.env,
    GATE_TURN_DIR: join(scratch, 'locks'),
    GATE_TURN_POLL_MS: '20',
  })

  it('writes who ran it, HEAD before and after and the exit code into the log', async () => {
    const log = join(scratch, 'gate.log')
    const result = await run(
      process.execPath,
      [script, 'tester', ROOT, log, process.execPath, '-e', 'console.log("ran"); process.exit(3)'],
      { env: env() },
    ).catch((error: { code: number }) => error)
    expect((result as { code?: number }).code).toBe(3)
    const lines = readFileSync(log, 'utf8').trim().split('\n')
    expect(lines[0]).toMatch(/^turn: tester; kind web; HEAD [0-9a-f]{40}; /)
    expect(lines).toContain('ran')
    expect(lines.at(-1)).toMatch(/^exit 3; HEAD [0-9a-f]{40}; /)
  })

  it('waits for the gate before it in the same worktree', async () => {
    const tree = join(scratch, 'tree')
    mkdirSync(tree)
    const marks = join(scratch, 'marks')
    writeFileSync(marks, '')
    const mark = (word: string, ms: number) =>
      `const fs = require('node:fs'); fs.appendFileSync(${JSON.stringify(marks)}, '${word} start\\n'); setTimeout(() => fs.appendFileSync(${JSON.stringify(marks)}, '${word} end\\n'), ${ms})`
    const first = run(
      process.execPath,
      [script, 'a', tree, join(scratch, 'a.log'), process.execPath, '-e', mark('a', 400)],
      { env: env() },
    )
    // The second starts once the first holds its turn and runs.
    for (
      let tries = 0;
      !readFileSync(marks, 'utf8').includes('a start') && tries < 500;
      tries += 1
    ) {
      await new Promise((done) => setTimeout(done, 20))
    }
    const second = run(
      process.execPath,
      [script, 'b', tree, join(scratch, 'b.log'), process.execPath, '-e', mark('b', 10)],
      { env: env() },
    )
    await Promise.all([first, second])
    expect(readFileSync(marks, 'utf8').trim().split('\n')).toEqual([
      'a start',
      'a end',
      'b start',
      'b end',
    ])
  })
})
