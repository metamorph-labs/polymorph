import { describe, expect, it } from 'vitest'

import { seedState } from '../state/state'
import { countByService, deployOutput, filterLogs, logsBetween } from './logs'

const NOW = Date.UTC(2026, 11, 3, 12, 0, 0)

describe('logsBetween', () => {
  const entries = logsBetween('production', NOW - 60_000, NOW, [])

  it('writes the same lines for the same stretch, in order, each with its own id', () => {
    expect(logsBetween('production', NOW - 60_000, NOW, [])).toEqual(entries)
    expect(entries.length).toBeGreaterThan(100)
    expect(new Set(entries.map((entry) => entry.id)).size).toBe(entries.length)
    for (let index = 1; index < entries.length; index += 1) {
      expect((entries[index]?.at ?? 0) >= (entries[index - 1]?.at ?? 0)).toBe(true)
    }
  })

  it('joins two stretches into the one that spans them', () => {
    const halves = [
      ...logsBetween('production', NOW - 60_000, NOW - 30_000, []),
      ...logsBetween('production', NOW - 30_000, NOW, []),
    ]
    expect(halves.map((entry) => entry.id).sort()).toEqual(entries.map((entry) => entry.id).sort())
  })

  it('writes more errors for a service while a fault is on it', () => {
    const fault = {
      serviceId: 'rates',
      env: 'production' as const,
      from: 0,
      to: Infinity,
      errors: 0.05,
      latency: 1.8,
    }
    const calm = countByService(entries).get('rates')?.errors ?? 0
    const bad =
      countByService(logsBetween('production', NOW - 60_000, NOW, [fault])).get('rates')?.errors ??
      0
    expect(bad).toBeGreaterThan(calm)
  })
})

describe('filterLogs', () => {
  const entries = logsBetween('production', NOW - 60_000, NOW, [])

  it('keeps one service, one level, or the lines that hold a text', () => {
    const rates = filterLogs(entries, { serviceId: 'rates', level: 'all', query: '' })
    expect(rates.length).toBeGreaterThan(0)
    expect(rates.every((entry) => entry.serviceId === 'rates')).toBe(true)
    const errors = filterLogs(entries, { serviceId: null, level: 'error', query: '' })
    expect(errors.every((entry) => entry.level === 'error')).toBe(true)
    const get = filterLogs(entries, { serviceId: null, level: 'all', query: ' GET ' })
    expect(get.every((entry) => entry.text.toLowerCase().includes('get'))).toBe(true)
    expect(filterLogs(entries, { serviceId: null, level: 'all', query: 'no such text' })).toEqual(
      [],
    )
  })
})

describe('deployOutput', () => {
  const state = seedState(NOW)

  it('grows with the deploy and ends when it does', () => {
    const running = state.deploys.find((deploy) => deploy.serviceId === 'labels' && !deploy.settled)
    if (running === undefined) throw new Error('the seed has a running deploy')
    const early = deployOutput(running, 'labels', running.startedAt + 2_000)
    const late = deployOutput(running, 'labels', running.startedAt + 600_000)
    expect(late.length).toBeGreaterThan(early.length)
    expect(late.slice(0, early.length)).toEqual(early)
    expect(deployOutput(running, 'labels', running.startedAt + 900_000)).toEqual(late)
  })
})
