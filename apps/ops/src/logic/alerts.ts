import type { AlertRule, RuleMetric, Service } from '../data/types'
import type { Effect } from './deploys'
import { sampleAt, type Sample } from './metrics'

/** Alert rules read against the live metrics. A rule's state is computed, never stored. */

export type RuleState = 'firing' | 'pending' | 'ok' | 'muted' | 'off'

export const METRIC_UNIT: Record<RuleMetric, string> = {
  errorRate: '%',
  p95: 'ms',
  rps: 'req/s',
  cpu: '%',
}

/** A sample's value of a rule's metric, in the unit a threshold is written in. */
export function metricValue(metric: RuleMetric, sample: Sample): number {
  switch (metric) {
    case 'errorRate':
      return sample.errorRate * 100
    case 'p95':
      return sample.p95
    case 'rps':
      return sample.rps
    case 'cpu':
      return sample.cpu
  }
}

const holds = (rule: Pick<AlertRule, 'comparison' | 'threshold'>, value: number) =>
  rule.comparison === 'above' ? value > rule.threshold : value < rule.threshold

export interface RuleReading {
  state: RuleState
  /** The metric now. */
  value: number
}

/** How far apart the moments a rule's duration is checked at are, at most. */
const CHECK_MS = 15_000

/**
 * A rule's state. It fires when its condition has held at every check across its duration. It is
 * pending while the condition holds now and has not held for that long.
 */
export function readRule(
  rule: AlertRule,
  service: Service,
  now: number,
  effects: readonly Effect[],
): RuleReading {
  const value = metricValue(rule.metric, sampleAt(service, rule.env, now, effects))
  if (!rule.enabled) return { state: 'off', value }
  if (rule.mutedUntil !== null && rule.mutedUntil > now) return { state: 'muted', value }
  if (!holds(rule, value)) return { state: 'ok', value }
  const span = rule.forSeconds * 1000
  const step = Math.max(CHECK_MS, span / 40)
  for (let back = step; back <= span; back += step) {
    const then = metricValue(rule.metric, sampleAt(service, rule.env, now - back, effects))
    if (!holds(rule, then)) return { state: 'pending', value }
  }
  return { state: 'firing', value }
}

export interface RuleDraft {
  name: string
  serviceId: string | null
  metric: RuleMetric
  comparison: AlertRule['comparison']
  threshold: number | null
  forSeconds: number | null
  severity: AlertRule['severity']
  channels: readonly string[]
  description: string
}

export type RuleField = 'name' | 'serviceId' | 'threshold' | 'forSeconds' | 'channels'

/** What stops a draft from being saved, by field. An empty result means it can be. */
export function ruleFaults(draft: RuleDraft): Partial<Record<RuleField, 'missing' | 'range'>> {
  const faults: Partial<Record<RuleField, 'missing' | 'range'>> = {}
  if (draft.name.trim() === '') faults.name = 'missing'
  if (draft.serviceId === null) faults.serviceId = 'missing'
  if (draft.threshold === null) faults.threshold = 'missing'
  else if (
    draft.threshold < 0 ||
    ((draft.metric === 'errorRate' || draft.metric === 'cpu') && draft.threshold > 100)
  ) {
    faults.threshold = 'range'
  }
  if (draft.forSeconds === null) faults.forSeconds = 'missing'
  else if (draft.forSeconds < 30) faults.forSeconds = 'range'
  if (draft.channels.length === 0) faults.channels = 'missing'
  return faults
}
