import type { Decision } from '../../data/types'
import type { Script, Timed, TurnEvent } from './events'

/**
 * Plays a script in time. The runner knows nothing of React or of the workspace: it calls `emit`
 * with each event when its wait is over, and the caller applies it. The timer is the caller's, so
 * a test supplies one it steps by hand and the app supplies the window's.
 */

export interface Scheduler {
  /** Calls `run` after `ms` milliseconds, and returns what `clear` takes. */
  set: (run: () => void, ms: number) => unknown
  clear: (handle: unknown) => void
}

export type RunState = 'running' | 'waiting' | 'ended' | 'stopped'

export interface Run {
  state: () => RunState
  /** Ends the run at once. No event is emitted after it. */
  stop: () => void
  /** Answers the approval the run waits on, and goes on with that answer's events. */
  decide: (decision: Decision) => void
}

export interface RunOptions {
  script: Script
  scheduler: Scheduler
  emit: (event: TurnEvent) => void
  /** Called once, when the script has played to its end. Not called for a stopped run. */
  onEnd?: () => void
  /** Multiplies every wait. Zero plays the whole script on the scheduler's next turn. */
  pace?: number
}

/** Starts a script. Its first event is emitted after that event's own wait. */
export function startRun({ script, scheduler, emit, onEnd, pace = 1 }: RunOptions): Run {
  let queue: Timed[] = script.steps
  let index = 0
  let state: RunState = 'running'
  let handle: unknown = null

  const next = () => {
    if (state !== 'running') return
    const timed = queue[index]
    if (timed === undefined) {
      state = 'ended'
      onEnd?.()
      return
    }
    const play = () => {
      handle = null
      if (state !== 'running') return
      index += 1
      // The state is set before the event is told, so a caller that answers inside `emit` is heard.
      if (timed.event.type === 'approval') state = 'waiting'
      emit(timed.event)
      next()
    }
    // With no pace, only a run's first event waits for the scheduler. The rest follow in the same
    // turn, so a test that does not watch the stream is not made to sit through one.
    if (pace === 0 && index > 0) play()
    else handle = scheduler.set(play, timed.wait * pace)
  }

  next()

  return {
    state: () => state,
    stop() {
      if (state === 'ended' || state === 'stopped') return
      state = 'stopped'
      if (handle !== null) scheduler.clear(handle)
      handle = null
    },
    decide(decision) {
      if (state !== 'waiting') return
      queue = script.after?.[decision] ?? []
      index = 0
      state = 'running'
      next()
    },
  }
}

/** A scheduler a test steps: `advance` runs what is due, in order, as time passes. */
export interface ManualScheduler extends Scheduler {
  advance: (ms: number) => void
  /** Runs everything that is scheduled and everything that schedules, to the end. */
  flush: () => void
  now: () => number
  pending: () => number
}

export function manualScheduler(): ManualScheduler {
  let now = 0
  let serial = 0
  let jobs: { id: number; due: number; run: () => void }[] = []

  const runDue = (until: number) => {
    for (;;) {
      const due = jobs
        .filter((job) => job.due <= until)
        .sort((first, second) => first.due - second.due || first.id - second.id)[0]
      if (due === undefined) break
      jobs = jobs.filter((job) => job.id !== due.id)
      now = Math.max(now, due.due)
      due.run()
    }
    now = Math.max(now, until)
  }

  return {
    set(run, ms) {
      serial += 1
      jobs.push({ id: serial, due: now + Math.max(0, ms), run })
      return serial
    },
    clear(handle) {
      jobs = jobs.filter((job) => job.id !== handle)
    },
    advance(ms) {
      runDue(now + ms)
    },
    flush() {
      for (let guard = 100_000; jobs.length > 0 && guard > 0; guard -= 1) {
        runDue(Math.max(...jobs.map((job) => job.due)))
      }
    },
    now: () => now,
    pending: () => jobs.length,
  }
}

/** The window's timer. */
export const windowScheduler: Scheduler = {
  set: (run, ms) => window.setTimeout(run, ms),
  clear: (handle) => window.clearTimeout(handle as number),
}
