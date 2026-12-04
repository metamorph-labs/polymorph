/** The records Nightjar holds. A time is milliseconds since the epoch. */

export const ENVIRONMENTS = ['production', 'staging', 'development'] as const
export type EnvId = (typeof ENVIRONMENTS)[number]

export type Tier = 'critical' | 'standard' | 'internal'

export interface Service {
  id: string
  /** What the team calls it, which is also its deployment name. */
  name: string
  summary: string
  team: string
  tier: Tier
  language: string
  repository: string
  /** Requests a second in production at the middle of the day. */
  rps: number
  /** The median latency in milliseconds when nothing is wrong. */
  latency: number
  /** The share of requests that fail when nothing is wrong, 0 to 1. */
  errorRate: number
  /** How many instances production runs. */
  instances: number
  /** The first version the seeded history releases. */
  firstVersion: readonly [number, number, number]
}

export interface Person {
  id: string
  name: string
  title: string
  /** Whether the sign-in page offers this person as a stand-in account. */
  account: boolean
}

/** One change to a service's configuration: the value at a path of keys. */
export interface ConfigChange {
  path: readonly string[]
  value: string | number | boolean
}

export interface CodeChange {
  file: string
  before: string
  after: string
}

export interface Release {
  serviceId: string
  version: string
  commit: string
  authorId: string
  message: string
  builtAt: number
  config: readonly ConfigChange[]
  code: CodeChange
}

export type Strategy = 'rolling' | 'canary' | 'rollback'

/** What a release does to a service while it is the one running: the seeded fault. */
export interface Regression {
  /** Added to the error rate, 0 to 1. */
  errors: number
  /** Multiplies the latency. */
  latency: number
}

export interface Deploy {
  id: string
  serviceId: string
  env: EnvId
  version: string
  /** The version that ran before, which a rollback returns to. */
  previousVersion: string | null
  strategy: Strategy
  /** How long a canary bakes, in seconds. */
  bakeSeconds: number
  byId: string
  note: string
  startedAt: number
  /** The moment it was paused, while it is. */
  pausedAt: number | null
  /** The time it has spent paused before now, in milliseconds. */
  pausedMs: number
  /** The step a seeded deploy fails at. */
  failsAt: number | null
  /** The moment a person stopped it by rolling back before it ended. */
  cancelledAt: number | null
  /** The deploy this one rolls back. */
  rollbackOf: string | null
  /** The rollback that replaced this one. */
  rolledBackBy: string | null
  regression: Regression | null
  /** Whether its end has been written to the audit trail. */
  settled: boolean
  /** Its detail fails to load the first time, which shows the page's error state. */
  archived?: boolean
}

export type Severity = 'sev1' | 'sev2' | 'sev3'
export type IncidentStatus = 'investigating' | 'identified' | 'monitoring' | 'resolved'

export interface IncidentUpdate {
  id: string
  at: number
  byId: string
  status: IncidentStatus
  text: string
}

export interface IncidentReview {
  summary: string
  impact: string
  cause: string
  followUps: readonly string[]
}

export interface Incident {
  id: string
  title: string
  severity: Severity
  env: EnvId
  serviceIds: readonly string[]
  commanderId: string
  startedAt: number
  resolvedAt: number | null
  status: IncidentStatus
  updates: readonly IncidentUpdate[]
  review: IncidentReview | null
  /** What a seeded incident did to its services while it was open. */
  impact: Regression | null
}

export const METRICS = ['errorRate', 'p95', 'rps', 'cpu'] as const
export type RuleMetric = (typeof METRICS)[number]
export type Comparison = 'above' | 'below'
export type RuleSeverity = 'page' | 'ticket'

export interface AlertRule {
  id: string
  name: string
  serviceId: string
  env: EnvId
  metric: RuleMetric
  comparison: Comparison
  /** In the metric's unit: percent, milliseconds, requests a second, percent. */
  threshold: number
  /** How long the condition holds before the rule fires, in seconds. */
  forSeconds: number
  severity: RuleSeverity
  channels: readonly string[]
  description: string
  enabled: boolean
  mutedUntil: number | null
}

export interface Token {
  id: string
  name: string
  /** The start of the secret, which is safe to show. */
  prefix: string
  secret: string
  scopes: readonly string[]
  createdById: string
  createdAt: number
  lastUsedAt: number | null
  expiresAt: number | null
}

export type AuditSource = 'console' | 'cli' | 'api'

export interface AuditEvent {
  id: string
  at: number
  actorId: string
  /** A dotted name: `deploy.started`, `token.rotated`. */
  action: string
  /** What it was done to, in words. */
  target: string
  /** The path of the target's page, when it has one. A screen puts the router's base before it. */
  href: string | null
  source: AuditSource
  ip: string
  detail: Record<string, string | number | boolean | null>
}

export type WindowId = '15m' | '1h' | '6h' | '24h'
export type ClockZone = 'local' | 'utc'
export type Density = 'system' | 'compact' | 'standard' | 'comfortable'

export interface Settings {
  /** The names people gave their accounts, by person. */
  names: Record<string, string>
  clock: ClockZone
  window: WindowId
  density: Density
  notifyDeploys: boolean
  notifyIncidents: boolean
  wrapLogs: boolean
}
