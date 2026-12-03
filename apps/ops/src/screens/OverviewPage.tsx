import { useMemo } from 'react'

import {
  AreaChart,
  Badge,
  Dashboard,
  DataTable,
  Heatmap,
  Inline,
  Link,
  List,
  Progress,
  SegmentedControl,
  Skeleton,
  Sparkline,
  Stack,
  Text,
  Timeline,
  type StatProps,
} from '@polymorph/react-ui'

import { SERVICES } from '../data/catalog'
import type { WindowId } from '../data/types'
import { ago, millis, percent, rate, span } from '../format'
import { readRule } from '../logic/alerts'
import { isActive, readDeploy } from '../logic/deploys'
import {
  errorGrid,
  fleetAt,
  fleetTraffic,
  healthOf,
  recent,
  sampleAt,
  windowEnd,
  windowOf,
  WINDOWS,
} from '../logic/metrics'
import { navigate, paths } from '../router'
import { openIncidents } from '../state/state'
import { useApp, useFirstLoad, useLive, useRefresh } from '../state/store'
import {
  auditSentence,
  ENV_LABEL,
  HEALTH_LABEL,
  INCIDENT_STATUS,
  OVERVIEW,
  SEVERITY_LABEL,
  STEP_LABEL,
  WINDOW_LABEL,
  WINDOW_SENTENCE,
  WORDS,
} from '../words'
import { actionIcon, axisTime, HEALTH_TONE, SEVERITY_TONE, useClockText } from './parts'

const HEALTH_ORDER = { down: 0, degraded: 1, healthy: 2 } as const

/** Which way a short run of values is going, in a word. */
function direction(values: readonly number[]): 'rising' | 'falling' | 'steady' {
  const first = values[0] ?? 0
  const last = values[values.length - 1] ?? 0
  if (first === 0) return 'steady'
  const change = (last - first) / first
  return change > 0.04 ? 'rising' : change < -0.04 ? 'falling' : 'steady'
}

/**
 * Fleet health for the environment the frame names. The numbers move every five seconds and the
 * charts when a step of their window ends, so a reader is not chasing them.
 */
export function OverviewPage() {
  const { state, dispatch, nameOf } = useApp()
  const { now, effects } = useLive()
  const clock = useClockText()
  const loading = useFirstLoad('overview')
  const { refreshing, refresh } = useRefresh()
  const env = state.env
  const window = windowOf(state.settings.window)
  const end = windowEnd(window, now)
  const beat = Math.floor(now / 5000) * 5000
  const minute = Math.floor(now / 60_000) * 60_000
  const words = OVERVIEW

  const traffic = useMemo(
    () => fleetTraffic(env, window, end, effects, axisTime(clock, window.stepMs)),
    [env, window, end, effects, clock],
  )
  const grid = useMemo(
    () => errorGrid(env, minute, effects, clock.time),
    [env, minute, effects, clock],
  )
  const rows = useMemo(
    () =>
      SERVICES.map((service) => {
        const sample = sampleAt(service, env, beat, effects)
        const trend = recent((t) => sampleAt(service, env, t, effects).rps, beat)
        return { service, sample, health: healthOf(service, sample), trend }
      }).sort(
        (one, other) =>
          HEALTH_ORDER[one.health] - HEALTH_ORDER[other.health] ||
          other.sample.rps - one.sample.rps,
      ),
    [env, beat, effects],
  )
  const stats = useMemo<StatProps[]>(() => {
    const fleet = fleetAt(env, beat, effects)
    const before = fleetAt(env, beat - 3_600_000, effects)
    const unwell = rows.filter((row) => row.health !== 'healthy').map((row) => row.service.name)
    const slowest = rows
      .filter((row) => row.service.tier === 'critical')
      .sort((one, other) => other.sample.p95 - one.sample.p95)[0]
    const change = fleet.errorRate - before.errorRate
    return [
      {
        label: words.stats.healthy,
        value: words.stats.healthyValue(fleet.healthy, fleet.total),
        icon: unwell.length === 0 ? 'success' : 'warning',
        description:
          unwell.length === 0 ? words.stats.allHealthy : words.stats.degraded(unwell.join(', ')),
      },
      {
        label: words.stats.requests,
        value: rate(fleet.rps),
        spark: recent((t) => fleetAt(env, t, effects).rps, beat),
        description: words.stats.requestsNote,
      },
      {
        label: words.stats.errors,
        value: percent(fleet.errorRate),
        delta: {
          value: `${Math.abs(change * 100).toFixed(2)} pts ${words.stats.deltaHour}`,
          direction: change >= 0 ? 'up' : 'down',
          positive: change < 0,
        },
      },
      {
        label: words.stats.latency,
        value: millis(fleet.p95),
        icon: 'time',
        description:
          slowest === undefined ? undefined : words.stats.latencyNote(slowest.service.name),
      },
    ].map((stat) => ({ ...stat, loading, loadingLabel: words.loading }) as StatProps)
  }, [env, beat, effects, rows, loading, words])

  const rollouts = state.deploys
    .filter((deploy) => deploy.env === env)
    .map((deploy) => ({ deploy, reading: readDeploy(deploy, now) }))
    .filter(({ reading }) => isActive(reading.status))
  const open = openIncidents(state.incidents)
  const lastResolved = state.incidents
    .filter((incident) => incident.resolvedAt !== null)
    .sort((one, other) => (other.resolvedAt ?? 0) - (one.resolvedAt ?? 0))[0]
  const firing = state.rules.filter((rule) => {
    const service = SERVICES.find((candidate) => candidate.id === rule.serviceId)
    return service !== undefined && readRule(rule, service, beat, effects).state === 'firing'
  })
  const activity = state.audit.filter((event) => !event.action.startsWith('session.')).slice(0, 6)

  return (
    <Dashboard
      title={words.title}
      description={words.description(ENV_LABEL[env], WINDOW_SENTENCE[window.id])}
      onRefresh={refresh}
      refreshing={refreshing}
      refreshLabel={WORDS.common.refresh}
      actions={
        <SegmentedControl
          label={words.window}
          size="sm"
          options={WINDOWS.map(({ id }) => ({ value: id, label: WINDOW_LABEL[id] }))}
          value={window.id}
          onChange={(value) => dispatch({ type: 'settings', patch: { window: value as WindowId } })}
        />
      }
      stats={stats}
      primary={
        <>
          <Dashboard.Panel title={words.traffic.title}>
            <AreaChart
              data={loading ? [] : traffic.rows}
              loading={loading || refreshing}
              series={traffic.teams.map((team) => ({ key: team, label: team }))}
              x={{ key: 't', label: words.traffic.time }}
              y={{ label: words.traffic.measure, format: { style: 'compact' } }}
              label={words.traffic.label(WINDOW_SENTENCE[window.id])}
            />
          </Dashboard.Panel>
          <Dashboard.Panel title={words.services.title}>
            <Stack gap={3}>
              <DataTable
                label={words.services.title}
                data={rows}
                getRowId={(row) => row.service.id}
                getRowName={(row) => row.service.name}
                emptyState={{ icon: 'search', title: words.services.none }}
                columns={[
                  {
                    key: 'name',
                    header: words.services.name,
                    width: 'fill',
                    cell: ({ service }) => (
                      <Link href={paths.service(service.id)}>{service.name}</Link>
                    ),
                  },
                  {
                    key: 'health',
                    header: words.services.health,
                    cell: ({ health }) =>
                      loading ? (
                        <Skeleton shape="text" width="full" label={words.loading} />
                      ) : (
                        <Badge tone={HEALTH_TONE[health]}>{HEALTH_LABEL[health]}</Badge>
                      ),
                  },
                  {
                    key: 'requests',
                    header: words.services.requests,
                    numeric: true,
                    hideOrder: 2,
                    cell: ({ sample }) => (loading ? '' : rate(sample.rps)),
                  },
                  {
                    key: 'errors',
                    header: words.services.errors,
                    numeric: true,
                    cell: ({ sample }) => (loading ? '' : percent(sample.errorRate)),
                  },
                  {
                    key: 'p95',
                    header: words.services.p95,
                    numeric: true,
                    hideOrder: 3,
                    cell: ({ sample }) => (loading ? '' : millis(sample.p95)),
                  },
                  {
                    key: 'trend',
                    header: words.services.trend,
                    hideOrder: 1,
                    cell: ({ service, trend }) =>
                      loading ? null : (
                        <Sparkline
                          data={trend}
                          label={words.services.trendLabel(
                            service.name,
                            words.services[direction(trend)],
                          )}
                        />
                      ),
                  },
                ]}
              />
              <Link href={paths.services}>{words.services.all}</Link>
            </Stack>
          </Dashboard.Panel>
          <Dashboard.Panel title={words.errors.title}>
            <Stack gap={3}>
              <Heatmap
                data={loading ? [] : grid}
                loading={loading || refreshing}
                x={{ key: 'hour', label: words.errors.hour }}
                y={{ key: 'service', label: words.errors.service }}
                value={{ key: 'errors', format: { style: 'percent', maximumFractionDigits: 2 } }}
                label={words.errors.label}
                onSelect={({ y }) => {
                  const picked = SERVICES.find((service) => service.name === y)
                  if (picked !== undefined) navigate(paths.service(picked.id))
                }}
              />
              <Text size="sm" tone="secondary">
                {words.errors.hint}
              </Text>
            </Stack>
          </Dashboard.Panel>
        </>
      }
      secondary={
        <>
          <Dashboard.Panel title={words.rollouts.title}>
            <Stack gap={4}>
              {rollouts.length === 0 ? (
                <Text tone="secondary">{words.rollouts.none}</Text>
              ) : (
                rollouts.map(({ deploy, reading }) => {
                  const name =
                    SERVICES.find((service) => service.id === deploy.serviceId)?.name ?? ''
                  const step = reading.steps[reading.stepIndex]
                  const stepName = step === undefined ? '' : STEP_LABEL[step.kind](step.traffic)
                  const total = reading.steps.reduce((sum, each) => sum + each.seconds * 1000, 0)
                  return (
                    <Stack key={deploy.id} gap={2}>
                      <Link href={paths.deploy(deploy.id)}>{`${name} ${deploy.version}`}</Link>
                      <Progress
                        value={reading.percent}
                        label={words.rollouts.progress(name, deploy.version)}
                      />
                      <Text size="sm" tone="secondary">
                        {reading.status === 'paused'
                          ? words.rollouts.paused(stepName)
                          : words.rollouts.step(stepName, span(total - reading.elapsedMs))}
                      </Text>
                    </Stack>
                  )
                })
              )}
              <Link href={paths.deploys}>{words.rollouts.all}</Link>
            </Stack>
          </Dashboard.Panel>
          <Dashboard.Panel title={words.incidents.title}>
            <Stack gap={3}>
              {open.length === 0 ? (
                <Text tone="secondary">
                  {lastResolved?.resolvedAt == null
                    ? words.incidents.noneEver
                    : words.incidents.none(ago(lastResolved.resolvedAt, now))}
                </Text>
              ) : (
                <List label={words.incidents.label}>
                  {open.map((incident) => (
                    <List.Item
                      key={incident.id}
                      title={incident.title}
                      description={words.incidents.meta(
                        INCIDENT_STATUS[incident.status],
                        ago(incident.startedAt, now),
                      )}
                      href={paths.incident(incident.id)}
                      trailing={
                        <Badge tone={SEVERITY_TONE[incident.severity]}>
                          {SEVERITY_LABEL[incident.severity]}
                        </Badge>
                      }
                    />
                  ))}
                </List>
              )}
              <Link href={paths.incidents}>{words.incidents.all}</Link>
            </Stack>
          </Dashboard.Panel>
          <Dashboard.Panel title={words.alerts.title}>
            <Stack gap={3}>
              {firing.length === 0 ? (
                <Text tone="secondary">{words.alerts.none}</Text>
              ) : (
                <List label={words.alerts.label}>
                  {firing.map((rule) => (
                    <List.Item
                      key={rule.id}
                      title={rule.name}
                      description={rule.description}
                      href={paths.rule(rule.id)}
                    />
                  ))}
                </List>
              )}
              <Link href={paths.alerts}>{words.alerts.all}</Link>
            </Stack>
          </Dashboard.Panel>
          <Dashboard.Panel title={words.activity.title}>
            <Stack gap={3}>
              <Timeline
                label={words.activity.label}
                events={activity.map((event) => ({
                  title: auditSentence(nameOf(event.actorId), event.action),
                  detail: event.target,
                  time: ago(event.at, now),
                  icon: actionIcon(event.action),
                  href: event.href ?? undefined,
                }))}
              />
              <Inline>
                <Link href={paths.audit}>{words.activity.all}</Link>
              </Inline>
            </Stack>
          </Dashboard.Panel>
        </>
      }
    />
  )
}
