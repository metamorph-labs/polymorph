import { describe, expect, it } from 'vitest'

import type { Deploy } from '../data/types'
import { seedState } from '../state/state'
import { currentDeploy, deployEffects, isActive, nextPatch, readDeploy, stepsOf } from './deploys'

const NOW = Date.UTC(2026, 11, 3, 12, 0, 0)

const deploy = (over: Partial<Deploy> = {}): Deploy => ({
  id: 'd-1',
  serviceId: 'rates',
  env: 'production',
  version: '1.0.1',
  previousVersion: '1.0.0',
  strategy: 'rolling',
  bakeSeconds: 60,
  byId: 'imani',
  note: '',
  startedAt: NOW,
  pausedAt: null,
  pausedMs: 0,
  failsAt: null,
  cancelledAt: null,
  rollbackOf: null,
  rolledBackBy: null,
  regression: null,
  settled: false,
  ...over,
})

describe('readDeploy', () => {
  it('walks the steps as time passes and ends succeeded', () => {
    const rolling = deploy()
    expect(readDeploy(rolling, NOW).status).toBe('running')
    expect(readDeploy(rolling, NOW).stepIndex).toBe(0)
    expect(readDeploy(rolling, NOW + 7_000).stepIndex).toBe(1)
    const total = stepsOf('rolling', 60).reduce((sum, step) => sum + step.seconds, 0) * 1000
    const done = readDeploy(rolling, NOW + total)
    expect(done.status).toBe('succeeded')
    expect(done.percent).toBe(100)
    expect(done.endedAt).toBe(NOW + total)
  })

  it('stops the clock while paused and carries the pause forward', () => {
    const paused = deploy({ pausedAt: NOW + 5_000 })
    const later = readDeploy(paused, NOW + 500_000)
    expect(later.status).toBe('paused')
    expect(later.elapsedMs).toBe(5_000)
    const resumed = deploy({ pausedMs: 100_000 })
    expect(readDeploy(resumed, NOW + 105_000).elapsedMs).toBe(5_000)
  })

  it('fails at the seeded step and never takes traffic past it', () => {
    const failing = deploy({ failsAt: 1 })
    const reading = readDeploy(failing, NOW + 600_000)
    expect(reading.status).toBe('failed')
    expect(reading.stepIndex).toBe(1)
    expect(reading.liveAt).toBeNull()
  })

  it('reads a cancelled deploy as rolled back', () => {
    const cancelled = deploy({ cancelledAt: NOW + 12_000 })
    expect(readDeploy(cancelled, NOW + 60_000).status).toBe('rolled-back')
    expect(isActive('rolled-back')).toBe(false)
  })

  it('bakes a canary for as long as it was asked to', () => {
    const steps = stepsOf('canary', 150)
    expect(steps.find((step) => step.kind === 'bake')?.seconds).toBe(150)
    const canary = deploy({ strategy: 'canary', bakeSeconds: 150 })
    expect(readDeploy(canary, NOW + 100_000).status).toBe('running')
  })
})

describe('the seeded history', () => {
  const state = seedState(NOW)

  it('runs the faulty release of rates in production', () => {
    expect(currentDeploy(state.deploys, 'rates', 'production', NOW)?.version).toBe('2.41.0')
    const effects = deployEffects(state.deploys, NOW)
    expect(effects.some((effect) => effect.serviceId === 'rates' && effect.to > NOW)).toBe(true)
  })

  it('has a canary of labels running', () => {
    const running = state.deploys.filter((held) => isActive(readDeploy(held, NOW).status))
    expect(running.map((held) => held.serviceId)).toEqual(['labels'])
  })

  it('ends the fault once a rollback has finished', () => {
    const faulty = state.deploys.find(
      (held) => held.regression !== null && held.env === 'production',
    )
    const rollback = deploy({
      id: 'd-9999',
      version: '2.40.3',
      previousVersion: '2.41.0',
      strategy: 'rollback',
      startedAt: NOW,
      rollbackOf: faulty?.id ?? null,
    })
    const deploys = [...state.deploys, rollback]
    const after = deployEffects(deploys, NOW + 60_000)
    expect(after.every((effect) => effect.serviceId !== 'rates' || effect.to <= NOW + 60_000)).toBe(
      true,
    )
    expect(currentDeploy(deploys, 'rates', 'production', NOW + 60_000)?.version).toBe('2.40.3')
  })
})

describe('nextPatch', () => {
  it('raises the last number', () => {
    expect(nextPatch('2.41.0')).toBe('2.41.1')
  })
})
