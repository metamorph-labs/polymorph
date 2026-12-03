import { describe, expect, it } from 'vitest'

import { SERVICES } from '../data/catalog'
import type { Service } from '../data/types'
import type { Effect } from './deploys'
import {
  errorGrid,
  fleetAt,
  healthOf,
  instanceCount,
  instancesOf,
  latencySample,
  sampleAt,
  seriesOf,
  windowEnd,
  windowOf,
} from './metrics'

const NOW = Date.UTC(2026, 11, 3, 12, 0, 0)
const rates = SERVICES.find((service) => service.id === 'rates') as Service
const fault: Effect = {
  serviceId: 'rates',
  env: 'production',
  from: NOW - 600_000,
  to: Infinity,
  errors: 0.047,
  latency: 1.8,
}

describe('sampleAt', () => {
  it('gives the same sample for the same moment', () => {
    expect(sampleAt(rates, 'production', NOW, [])).toEqual(sampleAt(rates, 'production', NOW, []))
  })

  it('is worse while an effect is in force, and only then', () => {
    const calm = sampleAt(rates, 'production', NOW, [])
    const bad = sampleAt(rates, 'production', NOW, [fault])
    expect(bad.errorRate).toBeGreaterThan(calm.errorRate + 0.03)
    expect(bad.p50).toBeGreaterThan(calm.p50 * 1.5)
    expect(sampleAt(rates, 'production', NOW - 700_000, [fault])).toEqual(
      sampleAt(rates, 'production', NOW - 700_000, []),
    )
    expect(healthOf(rates, calm)).toBe('healthy')
    expect(healthOf(rates, bad)).toBe('degraded')
  })

  it('carries far less traffic outside production', () => {
    const production = sampleAt(rates, 'production', NOW, []).rps
    expect(sampleAt(rates, 'staging', NOW, []).rps).toBeLessThan(production / 10)
  })
})

describe('seriesOf', () => {
  it('has a row for each step of the window, each with its own label', () => {
    const window = windowOf('1h')
    const rows = seriesOf(rates, 'production', window, NOW, [], (t) => String(t))
    expect(rows.length).toBe(60)
    expect(new Set(rows.map((row) => row.t)).size).toBe(60)
    expect(rows[rows.length - 1]?.at).toBe(windowEnd(window, NOW))
    for (const row of rows) expect(row.ok + row.client + row.server).toBeCloseTo(row.rps, 0)
  })
})

describe('the fleet', () => {
  it('counts the services inside their limits', () => {
    expect(fleetAt('production', NOW, []).healthy).toBe(SERVICES.length)
    expect(fleetAt('production', NOW, [fault]).healthy).toBe(SERVICES.length - 1)
  })

  it('has a cell for every service in every hour', () => {
    expect(errorGrid('production', NOW, [], (t) => String(t), 12).length).toBe(SERVICES.length * 12)
  })

  it('samples latencies around the median', () => {
    const sample = latencySample(rates, 'production', NOW, [], 400)
    const sorted = [...sample].sort((one, other) => one - other)
    const median = sorted[200] as number
    const p50 = sampleAt(rates, 'production', NOW, []).p50
    expect(median).toBeGreaterThan(p50 * 0.8)
    expect(median).toBeLessThan(p50 * 1.25)
  })
})

describe('instancesOf', () => {
  it('restarts one instance for twenty seconds and gives it a new name', () => {
    const before = instancesOf(rates, 'production', NOW, [], NOW - 3_600_000, {})
    expect(before.length).toBe(instanceCount(rates, 'production'))
    const slot = before[0]?.slot ?? ''
    const during = instancesOf(rates, 'production', NOW + 5_000, [], NOW - 3_600_000, {
      [slot]: NOW,
    })
    expect(during[0]?.status).toBe('restarting')
    expect(during[0]?.id).not.toBe(before[0]?.id)
    expect(during[1]?.status).toBe('healthy')
    const after = instancesOf(rates, 'production', NOW + 25_000, [], NOW - 3_600_000, {
      [slot]: NOW,
    })
    expect(after[0]?.status).toBe('healthy')
  })
})
