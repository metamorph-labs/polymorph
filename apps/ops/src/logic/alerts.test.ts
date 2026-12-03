import { describe, expect, it } from 'vitest'

import { SERVICES } from '../data/catalog'
import type { AlertRule, Service } from '../data/types'
import { readRule, ruleFaults, type RuleDraft } from './alerts'
import type { Effect } from './deploys'

const NOW = Date.UTC(2026, 11, 3, 12, 0, 0)
const rates = SERVICES.find((service) => service.id === 'rates') as Service
const rule: AlertRule = {
  id: 'r-1',
  name: 'Rates error rate',
  serviceId: 'rates',
  env: 'production',
  metric: 'errorRate',
  comparison: 'above',
  threshold: 2,
  forSeconds: 120,
  severity: 'page',
  channels: ['pager'],
  description: '',
  enabled: true,
  mutedUntil: null,
}
const fault = (from: number): Effect => ({
  serviceId: 'rates',
  env: 'production',
  from,
  to: Infinity,
  errors: 0.047,
  latency: 1.8,
})

describe('readRule', () => {
  it('is ok while its condition does not hold', () => {
    expect(readRule(rule, rates, NOW, []).state).toBe('ok')
  })

  it('is pending until the condition has held for the whole duration, then fires', () => {
    expect(readRule(rule, rates, NOW, [fault(NOW - 30_000)]).state).toBe('pending')
    expect(readRule(rule, rates, NOW, [fault(NOW - 600_000)]).state).toBe('firing')
  })

  it('says muted or off before it says anything about the metric', () => {
    const effects = [fault(NOW - 600_000)]
    expect(readRule({ ...rule, mutedUntil: NOW + 1 }, rates, NOW, effects).state).toBe('muted')
    expect(readRule({ ...rule, mutedUntil: NOW - 1 }, rates, NOW, effects).state).toBe('firing')
    expect(readRule({ ...rule, enabled: false }, rates, NOW, effects).state).toBe('off')
  })

  it('reads a rule that fires below a threshold', () => {
    const quiet: AlertRule = { ...rule, metric: 'rps', comparison: 'below', threshold: 1_000_000 }
    expect(readRule(quiet, rates, NOW, []).state).toBe('firing')
  })
})

describe('ruleFaults', () => {
  const draft: RuleDraft = {
    name: 'A rule',
    serviceId: 'rates',
    metric: 'errorRate',
    comparison: 'above',
    threshold: 2,
    forSeconds: 120,
    severity: 'page',
    channels: ['pager'],
    description: '',
  }

  it('finds nothing wrong with a whole draft', () => {
    expect(ruleFaults(draft)).toEqual({})
  })

  it('names each field that stops a save', () => {
    expect(
      ruleFaults({
        ...draft,
        name: ' ',
        serviceId: null,
        threshold: null,
        forSeconds: null,
        channels: [],
      }),
    ).toEqual({
      name: 'missing',
      serviceId: 'missing',
      threshold: 'missing',
      forSeconds: 'missing',
      channels: 'missing',
    })
    expect(ruleFaults({ ...draft, threshold: 140 }).threshold).toBe('range')
    expect(ruleFaults({ ...draft, metric: 'p95', threshold: 140 }).threshold).toBeUndefined()
    expect(ruleFaults({ ...draft, forSeconds: 10 }).forSeconds).toBe('range')
  })
})
