import type { Deploy, EnvId, Regression, Strategy } from '../data/types'

/**
 * What a deploy is doing at a moment. A deploy stores when it started, how long it has been
 * paused and where a seeded one fails. Its step, its progress and its outcome are read from those
 * and the clock, so a deploy that runs while no page is open has still ended when one opens.
 */

export type StepKind = 'build' | 'migrate' | 'canary' | 'bake' | 'rollout' | 'shift' | 'verify'

export interface Step {
  kind: StepKind
  /** How much traffic the new version takes when the step ends, 0 to 100. */
  traffic: number
  seconds: number
}

export function stepsOf(strategy: Strategy, bakeSeconds: number): Step[] {
  if (strategy === 'rollback') {
    return [
      { kind: 'shift', traffic: 50, seconds: 5 },
      { kind: 'rollout', traffic: 100, seconds: 8 },
      { kind: 'verify', traffic: 100, seconds: 6 },
    ]
  }
  if (strategy === 'canary') {
    return [
      { kind: 'build', traffic: 0, seconds: 6 },
      { kind: 'canary', traffic: 5, seconds: 6 },
      { kind: 'bake', traffic: 5, seconds: bakeSeconds },
      { kind: 'rollout', traffic: 50, seconds: 7 },
      { kind: 'rollout', traffic: 100, seconds: 8 },
      { kind: 'verify', traffic: 100, seconds: 6 },
    ]
  }
  return [
    { kind: 'build', traffic: 0, seconds: 6 },
    { kind: 'migrate', traffic: 0, seconds: 4 },
    { kind: 'rollout', traffic: 25, seconds: 7 },
    { kind: 'rollout', traffic: 50, seconds: 7 },
    { kind: 'rollout', traffic: 100, seconds: 8 },
    { kind: 'verify', traffic: 100, seconds: 6 },
  ]
}

export type DeployStatus = 'running' | 'paused' | 'succeeded' | 'failed' | 'rolled-back'

export interface DeployReading {
  status: DeployStatus
  steps: Step[]
  /** The step that is running, or the one a stopped deploy stopped in. The count when it ended. */
  stepIndex: number
  /** How far the whole deploy is, 0 to 100. */
  percent: number
  /** How long it has run, without its pauses, in milliseconds. */
  elapsedMs: number
  /** When it ended, or null while it has not. */
  endedAt: number | null
  /** When the new version first took traffic, or null if it never did. */
  liveAt: number | null
}

/** The seconds before the step at `index` starts. */
function secondsBefore(steps: readonly Step[], index: number): number {
  return steps.slice(0, index).reduce((sum, step) => sum + step.seconds, 0)
}

export function readDeploy(deploy: Deploy, now: number): DeployReading {
  const steps = stepsOf(deploy.strategy, deploy.bakeSeconds)
  const total = secondsBefore(steps, steps.length) * 1000
  const firstTraffic = steps.findIndex((step) => step.traffic > 0)
  const liveAfter = secondsBefore(steps, firstTraffic) * 1000
  // A failed or cancelled deploy stops the clock where it stopped.
  const failAfter =
    deploy.failsAt === null ? Infinity : secondsBefore(steps, deploy.failsAt + 1) * 1000
  const stop = deploy.cancelledAt ?? deploy.pausedAt ?? now
  const elapsed = Math.max(0, stop - deploy.startedAt - deploy.pausedMs)
  const ran = Math.min(elapsed, total, failAfter)

  let stepIndex = steps.length
  let passed = 0
  for (let index = 0; index < steps.length; index += 1) {
    const length = (steps[index]?.seconds ?? 0) * 1000
    if (ran < passed + length) {
      stepIndex = index
      break
    }
    passed += length
  }

  const liveAt =
    ran >= liveAfter && failAfter > liveAfter
      ? deploy.startedAt + deploy.pausedMs + liveAfter
      : null
  const percent = total === 0 ? 100 : Math.round((ran / total) * 100)
  const base = { steps, percent, elapsedMs: ran, liveAt }

  if (deploy.cancelledAt !== null) {
    return { ...base, status: 'rolled-back', stepIndex, endedAt: deploy.cancelledAt }
  }
  if (elapsed >= failAfter) {
    return {
      ...base,
      status: 'failed',
      stepIndex: deploy.failsAt ?? stepIndex,
      endedAt: deploy.startedAt + deploy.pausedMs + failAfter,
    }
  }
  if (elapsed >= total) {
    return {
      ...base,
      status: deploy.rolledBackBy === null ? 'succeeded' : 'rolled-back',
      stepIndex: steps.length,
      percent: 100,
      endedAt: deploy.startedAt + deploy.pausedMs + total,
    }
  }
  return {
    ...base,
    status: deploy.pausedAt === null ? 'running' : 'paused',
    stepIndex,
    endedAt: null,
  }
}

export const isActive = (status: DeployStatus) => status === 'running' || status === 'paused'

/**
 * The deploy whose version a service runs in an environment at a moment: the last one that
 * finished all its steps by then. A failed deploy changes nothing. A deploy that was rolled back
 * after it finished ran until its rollback finished, so it counts until then.
 */
export function currentDeploy(
  deploys: readonly Deploy[],
  serviceId: string,
  env: EnvId,
  at: number,
): Deploy | null {
  let current: Deploy | null = null
  let currentEnd = -Infinity
  for (const deploy of deploys) {
    if (deploy.serviceId !== serviceId || deploy.env !== env) continue
    if (deploy.cancelledAt !== null || deploy.failsAt !== null) continue
    const reading = readDeploy(deploy, at)
    if (reading.endedAt === null || reading.endedAt > at) continue
    if (reading.endedAt > currentEnd) {
      current = deploy
      currentEnd = reading.endedAt
    }
  }
  return current
}

/** A stretch of time in which a service in an environment is worse than its normal. */
export interface Effect extends Regression {
  serviceId: string
  env: EnvId
  from: number
  to: number
}

/**
 * The stretches the deploys cause. A release with a regression is felt from the moment it takes
 * traffic until the next deploy of that service takes traffic away from it.
 */
export function deployEffects(deploys: readonly Deploy[], now: number): Effect[] {
  const effects: Effect[] = []
  for (const deploy of deploys) {
    if (deploy.regression === null) continue
    const { liveAt } = readDeploy(deploy, now)
    if (liveAt === null) continue
    let to = deploy.cancelledAt ?? Infinity
    for (const other of deploys) {
      if (other === deploy || other.serviceId !== deploy.serviceId || other.env !== deploy.env) {
        continue
      }
      if (other.startedAt <= deploy.startedAt || other.failsAt !== null) continue
      const otherLive = readDeploy(other, now).liveAt
      // A rollback takes the traffic back over its steps: the fault ends when it ends.
      const otherEnd = readDeploy(other, now).endedAt
      const ends = other.strategy === 'rollback' ? otherEnd : otherLive
      if (ends !== null && ends < to) to = ends
    }
    effects.push({
      ...deploy.regression,
      serviceId: deploy.serviceId,
      env: deploy.env,
      from: liveAt,
      to,
    })
  }
  return effects
}

/** The next version after `version`, by its last number. */
export function nextPatch(version: string): string {
  const parts = version.split('.').map(Number)
  const [major = 0, minor = 0, patch = 0] = parts
  return `${major}.${minor}.${patch + 1}`
}
