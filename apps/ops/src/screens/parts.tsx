import { useMemo } from 'react'

import type { BadgeProps, IconRole } from '@polymorph/react-ui'

import type { ClockZone, IncidentStatus, Severity } from '../data/types'
import { clockTime, dayTime, logTime } from '../format'
import type { RuleState } from '../logic/alerts'
import type { DeployStatus } from '../logic/deploys'
import type { Health } from '../logic/metrics'
import { useApp } from '../state/store'

type Tone = NonNullable<BadgeProps['tone']>

export const HEALTH_TONE: Record<Health, Tone> = {
  healthy: 'success',
  degraded: 'warning',
  down: 'danger',
}

export const DEPLOY_TONE: Record<DeployStatus, Tone> = {
  running: 'info',
  paused: 'warning',
  succeeded: 'success',
  failed: 'danger',
  'rolled-back': 'neutral',
}

export const SEVERITY_TONE: Record<Severity, Tone> = {
  sev1: 'danger',
  sev2: 'warning',
  sev3: 'info',
}

export const INCIDENT_TONE: Record<IncidentStatus, Tone> = {
  investigating: 'danger',
  identified: 'warning',
  monitoring: 'info',
  resolved: 'success',
}

export const RULE_TONE: Record<RuleState, Tone> = {
  firing: 'danger',
  pending: 'warning',
  ok: 'success',
  muted: 'neutral',
  off: 'neutral',
}

/** The icon an audit action's timeline event draws. */
export function actionIcon(action: string): IconRole {
  const kind = action.split('.')[0]
  switch (kind) {
    case 'deploy':
      return 'delivery'
    case 'incident':
      return 'warning'
    case 'rule':
      return 'notification'
    case 'token':
      return 'key'
    case 'instance':
      return 'refresh'
    case 'session':
      return 'signin'
    default:
      return 'document'
  }
}

/**
 * A chart's label for a moment in a window. A window with steps under a minute needs the seconds,
 * because each label names one band of the axis and two bands may not share a name.
 */
export function axisTime(clock: ClockText, stepMs: number): (at: number) => string {
  return stepMs < 60_000 ? (at) => clock.log(at).slice(0, 8) : clock.time
}

export interface ClockText {
  zone: ClockZone
  /** 14:05 */
  time: (at: number) => string
  /** 14:05:09.120 */
  log: (at: number) => string
  /** 3 Dec, 14:05 */
  day: (at: number) => string
}

/** Times written in the clock the person chose in Settings. */
export function useClockText(): ClockText {
  const zone = useApp().state.settings.clock
  // One object for each zone, so a list computed from it is computed again only when it changes.
  return useMemo(
    () => ({
      zone,
      time: (at: number) => clockTime(at, zone),
      log: (at: number) => logTime(at, zone),
      day: (at: number) => dayTime(at, zone),
    }),
    [zone],
  )
}
