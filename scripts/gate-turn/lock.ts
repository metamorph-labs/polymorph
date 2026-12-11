import { createHash, randomUUID } from 'node:crypto'
import {
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir, userInfo } from 'node:os'
import { join } from 'node:path'

/**
 * The locks of `scripts/gate-turn.mjs`, which runs a gate when its turn comes.
 *
 * A lock is a directory made with `mkdir`, which either makes it or fails, so two processes never
 * both hold one. The holder writes `owner.json` into it: its pid, who it is, the worktree and the
 * command. A lock whose holder's pid has exited is taken over.
 *
 * - The web and engines gates share `GATE_TURN_SLOTS` slots (2 unless set): `slot-1`, `slot-2`.
 * - The iOS gate and the Android gate each have one lock of their own: `ios`, `android`.
 * - The web, engines and iOS gates also take their worktree's lock. Two web or engines gates would
 *   build into one worktree's `dist/` at once. The iOS gate and the web gate's `logic` project both
 *   run `packages/cli/starter-ios.test.ts`, which writes its app to a directory named for the
 *   worktree. The Android gate writes nothing a web gate writes, so it does not take the lock.
 */

export type Kind = 'web' | 'engines' | 'ios' | 'android'

export const KINDS: readonly Kind[] = ['web', 'engines', 'ios', 'android']

export interface Holder {
  pid: number
  who: string
  kind: Kind
  /** The worktree the gate runs in, as given. */
  dir: string
  command: string
  /** When it took the lock, as an ISO date. */
  since: string
}

/** The kind of gate a command runs, when `--kind` does not name it. */
export function kindOf(command: readonly string[]): Kind {
  const text = command.join(' ')
  if (/\bgate:ios\b/.test(text)) return 'ios'
  if (/\bgate:android\b/.test(text)) return 'android'
  if (/\bgate:engines\b|gate-engines\.mjs|--engines\b/.test(text)) return 'engines'
  return 'web'
}

/** The directory the locks live in: `GATE_TURN_DIR`, or one per user under the system's temp dir. */
export function lockRoot(env: NodeJS.ProcessEnv = process.env): string {
  if (env.GATE_TURN_DIR !== undefined && env.GATE_TURN_DIR !== '') return env.GATE_TURN_DIR
  return join(tmpdir(), `polymorph-gate-turn-${userInfo().uid}`)
}

/** The number of slots the web and engines gates share: `GATE_TURN_SLOTS`, or 2. */
export function slotCount(env: NodeJS.ProcessEnv = process.env): number {
  const count = Number(env.GATE_TURN_SLOTS ?? '2')
  return Number.isInteger(count) && count > 0 ? count : 2
}

/** The lock of a worktree, by a hash of its real path, so two spellings of one path share it. */
export function worktreeLock(dir: string): string {
  let path = dir
  try {
    path = realpathSync(dir)
  } catch {
    // A path that is not there yet is named as given.
  }
  return `worktree-${createHash('sha1').update(path).digest('hex').slice(0, 12)}`
}

/** Whether a gate of a kind takes its worktree's lock. */
export function holdsWorktree(kind: Kind): boolean {
  return kind !== 'android'
}

/** The locks a gate of a kind can take for its turn: any one slot, or its platform's lock. */
export function turnLocks(kind: Kind, slots: number): string[] {
  if (kind === 'ios' || kind === 'android') return [kind]
  return Array.from({ length: slots }, (_, index) => `slot-${index + 1}`)
}

/** Whether a process with this pid runs. */
export function alive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    // EPERM: the process runs, as another user.
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/** The holder a lock names, or nothing when it has no owner file yet. */
export function holderOf(root: string, name: string): Holder | undefined {
  try {
    return JSON.parse(readFileSync(join(root, name, 'owner.json'), 'utf8')) as Holder
  } catch {
    return undefined
  }
}

/**
 * How long a lock may stand with no owner file before it counts as abandoned: the holder writes
 * the file right after it makes the directory, so only a holder that died in between leaves one.
 */
const UNOWNED_MS = 10_000

/** Whether a lock's holder has gone: its pid has exited, or it never wrote its owner file. */
function abandoned(root: string, name: string): boolean {
  const holder = holderOf(root, name)
  if (holder !== undefined) return !alive(holder.pid)
  try {
    return Date.now() - statSync(join(root, name)).mtimeMs > UNOWNED_MS
  } catch {
    return false
  }
}

/**
 * Takes a lock, or says it is held. A lock whose holder has gone is moved aside under a name of
 * its own and removed, then taken. Two processes that find the same abandoned lock both try to
 * move it, and only one can.
 */
export function tryTake(root: string, name: string, holder: Holder): boolean {
  mkdirSync(root, { recursive: true })
  const path = join(root, name)
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      mkdirSync(path)
      writeFileSync(join(path, 'owner.json'), `${JSON.stringify(holder)}\n`)
      return true
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
    if (!abandoned(root, name)) return false
    const aside = join(root, `${name}.gone-${process.pid}-${randomUUID()}`)
    try {
      renameSync(path, aside)
    } catch {
      return false
    }
    rmSync(aside, { recursive: true, force: true })
  }
  return false
}

/** Gives a lock back, when this pid holds it. */
export function release(root: string, name: string, pid: number): void {
  if (holderOf(root, name)?.pid !== pid) return
  rmSync(join(root, name), { recursive: true, force: true })
}

export interface Turn {
  /** The locks held, in the order they were taken. */
  held: string[]
}

export interface Wait {
  slots: number
  pollMs: number
  /** Called when the gate starts waiting on a lock, with its holder, and again when that changes. */
  onWait?: (lock: string, holder: Holder | undefined) => void
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

/**
 * Waits for a gate's turn and takes it: its worktree's lock first, for every gate but the Android
 * gate, then a slot or its platform's lock. Every gate takes its locks in that order, so two never
 * wait on each other.
 */
export async function acquire(root: string, holder: Holder, wait: Wait): Promise<Turn> {
  const held: string[] = []
  const steps: string[][] = []
  if (holdsWorktree(holder.kind)) steps.push([worktreeLock(holder.dir)])
  steps.push(turnLocks(holder.kind, wait.slots))
  for (const candidates of steps) {
    let reported = ''
    for (;;) {
      const taken = candidates.find((name) => tryTake(root, name, holder))
      if (taken !== undefined) {
        held.push(taken)
        break
      }
      const blocking = candidates[0] as string
      const by = holderOf(root, blocking)
      const key = `${blocking}:${by?.pid ?? ''}`
      if (key !== reported) {
        wait.onWait?.(candidates.length === 1 ? blocking : 'a slot', by)
        reported = key
      }
      await sleep(wait.pollMs)
    }
  }
  return { held }
}

/** Gives back every lock of a turn, the last taken first. */
export function releaseTurn(root: string, turn: Turn, pid: number): void {
  for (const name of [...turn.held].reverse()) release(root, name, pid)
}
