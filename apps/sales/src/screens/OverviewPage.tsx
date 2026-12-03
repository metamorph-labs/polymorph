import { useMemo } from 'react'

import {
  Badge,
  BarChart,
  Button,
  Dashboard,
  DonutChart,
  EmptyState,
  FunnelChart,
  Grid,
  Inline,
  LineChart,
  Link,
  List,
  Meter,
  Stack,
  Text,
  Timeline,
  type BadgeTone,
  type StatProps,
} from '@polymorph/react-ui'

import { isOpen, OPEN_STAGES } from '../data/types'
import { FORMAT, MONEY_FORMAT } from '../format'
import {
  attention,
  byRegion,
  byStage,
  changeOf,
  conversion,
  headline,
  openAt,
  repRows,
  revenueTrend,
  wonIn,
  type AttentionReason,
} from '../logic/metrics'
import { daysIn, elapsed, matching, previous, quotaFor, resolve } from '../logic/period'
import { PeriodControl } from '../parts/PeriodControl'
import { navigate, paths } from '../router'
import { useApp, useFirstLoad, useRefresh } from '../state/store'
import { COMMON, OVERVIEW, PERIOD, REGION_LABEL, STAGE_LABEL } from '../words'

const ATTENTION_SHOWN = 6
const WINS_SHOWN = 5

const REASON_TONE: Record<AttentionReason, BadgeTone> = {
  overdue: 'danger',
  nextStep: 'warning',
  stalled: 'neutral',
}

/**
 * The overview: the four figures a head of sales opens the day with, each against the period
 * before, then where the revenue came from and what needs someone today. Every figure and chart
 * follows the period control.
 */
export function OverviewPage() {
  const { state, dispatch, me, reps, today, person } = useApp()
  const loading = useFirstLoad('overview')
  const { refreshing, refresh } = useRefresh()
  const busy = loading || refreshing
  const { period, deals, accounts, activities, settings } = state
  const words = OVERVIEW

  const view = useMemo(() => {
    const range = resolve(period, today, settings.fiscalStart)
    const done = elapsed(range, today)
    const before = previous(range, period.preset)
    const beforeDone = matching(range, before, today)
    const now = headline(deals, done)
    const then = headline(deals, beforeDone)
    const teamQuota = reps.reduce((sum, rep) => sum + rep.quota, 0)
    const target = quotaFor(teamQuota, range, period.preset)
    const rows = repRows(deals, reps, done)
    return {
      range,
      done,
      now,
      then,
      target,
      trend: revenueTrend(deals, range, period.compare ? before : null, today),
      stages: byStage(deals.filter(isOpen)),
      funnel: conversion(deals, done),
      rows,
      regions: byRegion(deals, accounts, done),
      wins: wonIn(deals, done)
        .sort((one, other) => other.close - one.close || other.value - one.value)
        .slice(0, WINS_SHOWN),
      passed: Math.min(1, daysIn(done) / daysIn(range)),
      quiet:
        now.won + now.lost === 0 &&
        !deals.some((deal) => deal.created >= range.start && deal.created <= range.end),
    }
  }, [period, deals, accounts, reps, today, settings.fiscalStart])

  const needs = useMemo(
    () => attention(deals, activities, today, settings.stalledDays),
    [deals, activities, today, settings.stalledDays],
  )

  const { now, then, target, range } = view
  const beforeName = PERIOD.before[period.preset]
  const stat = (
    label: string,
    value: string,
    change: number | null,
    primary: string,
  ): StatProps => ({
    label,
    value,
    ...(period.compare && change !== null
      ? {
          delta: {
            value: FORMAT.percent(Math.abs(change)),
            direction: change >= 0 ? ('up' as const) : ('down' as const),
          },
          deltaLabel: ({ value: amount, direction }) =>
            words.stats.against(amount, direction, beforeName),
        }
      : {}),
    footer: {
      primary,
      secondary: period.compare
        ? change === null
          ? words.stats.noCompare
          : words.stats.compared(beforeName)
        : FORMAT.range(range),
    },
    loading: busy,
    loadingLabel: words.stats.loading,
  })

  const stats: StatProps[] = [
    stat(
      words.stats.revenue,
      FORMAT.short(now.revenue),
      changeOf(now.revenue, then.revenue),
      words.stats.revenueOf(
        FORMAT.percent(target === 0 ? null : now.revenue / target),
        FORMAT.short(target),
      ),
    ),
    stat(
      words.stats.pipeline,
      FORMAT.short(now.pipeline),
      changeOf(now.pipeline, then.pipeline),
      words.stats.pipelineOf(openAt(deals, view.done.end).length),
    ),
    stat(
      words.stats.winRate,
      FORMAT.percent(now.winRate),
      changeOf(now.winRate, then.winRate),
      words.stats.winRateOf(now.won, now.lost),
    ),
    stat(
      words.stats.average,
      FORMAT.short(now.averageDeal),
      changeOf(now.averageDeal, then.averageDeal),
      words.stats.averageOf(now.won),
    ),
  ]

  const gap = Math.abs(target - now.revenue)
  const first = me.name.split(' ')[0] ?? me.name
  const regionTotal = view.regions.reduce((sum, region) => sum + region.revenue, 0)

  return (
    <Dashboard
      title={words.title(first)}
      description={words.description(FORMAT.range(range))}
      actions={<PeriodControl />}
      onRefresh={refresh}
      refreshing={refreshing}
      refreshLabel={COMMON.refresh}
      stats={stats}
      primary={
        view.quiet ? (
          <Dashboard.Panel>
            <EmptyState
              icon="calendar"
              title={words.emptyPeriod.title}
              description={words.emptyPeriod.body}
              action={
                <Button
                  variant="soft"
                  label={words.emptyPeriod.action}
                  onClick={() => dispatch({ type: 'period', patch: { preset: 'quarter' } })}
                />
              }
            />
          </Dashboard.Panel>
        ) : (
          <Stack gap={6}>
            <Dashboard.Panel title={words.trend.title}>
              <Stack gap={3}>
                <LineChart
                  locale={FORMAT.locale}
                  label={words.trend.label}
                  size="lg"
                  loading={busy}
                  data={view.trend.map((point) => ({ ...point, target: Math.round(target) }))}
                  x={{ key: 'date', scale: 'time', label: words.trend.x }}
                  y={{ label: words.trend.measure, format: MONEY_FORMAT, domain: 'zero' }}
                  series={[
                    { key: 'revenue', label: words.trend.series },
                    ...(period.compare ? [{ key: 'before', label: words.trend.before }] : []),
                    { key: 'target', label: words.trend.target },
                  ]}
                />
                <Text size="sm" tone="secondary">
                  {words.trend.note(
                    FORMAT.money(now.revenue),
                    FORMAT.short(target),
                    FORMAT.money(Math.round(gap)),
                    now.revenue >= target,
                  )}
                </Text>
              </Stack>
            </Dashboard.Panel>
            <Grid columns={2} gap={6}>
              <Dashboard.Panel title={words.stages.title}>
                <Stack gap={3}>
                  <BarChart
                    locale={FORMAT.locale}
                    label={words.stages.label}
                    loading={busy}
                    data={view.stages.map((entry) => ({
                      stage: STAGE_LABEL[entry.stage],
                      value: entry.value,
                    }))}
                    orientation="horizontal"
                    size="sm"
                    x={{ key: 'stage', label: words.stages.x }}
                    y={{ label: words.stages.measure, format: MONEY_FORMAT }}
                    series={[{ key: 'value', label: words.stages.series }]}
                    onSelect={() => navigate(paths.pipeline)}
                  />
                  <Link href={paths.pipeline} variant="standalone">
                    {words.stages.open}
                  </Link>
                </Stack>
              </Dashboard.Panel>
              <Dashboard.Panel title={words.funnel.title}>
                <Stack gap={3}>
                  <FunnelChart
                    locale={FORMAT.locale}
                    label={words.funnel.label}
                    loading={busy}
                    stages={[...OPEN_STAGES, 'won' as const].map((stage, index) => ({
                      key: stage,
                      label: STAGE_LABEL[stage],
                      value: view.funnel[index] ?? 0,
                    }))}
                  />
                  <Text size="sm" tone="secondary">
                    {words.funnel.note(PERIOD.named[period.preset])}
                  </Text>
                </Stack>
              </Dashboard.Panel>
            </Grid>
            <Dashboard.Panel title={words.reps.title}>
              <Stack gap={3}>
                <BarChart
                  locale={FORMAT.locale}
                  label={words.reps.label}
                  loading={busy}
                  data={view.rows.map((row) => ({
                    rep: row.person.name.split(' ')[0] ?? row.person.name,
                    revenue: row.revenue,
                    quota: Math.round(quotaFor(row.person.quota, range, period.preset)),
                  }))}
                  orientation="horizontal"
                  x={{ key: 'rep', label: words.reps.x }}
                  y={{ label: words.reps.measure, format: MONEY_FORMAT }}
                  series={[
                    { key: 'revenue', label: words.reps.series },
                    { key: 'quota', label: words.reps.quota },
                  ]}
                  emphasis="revenue"
                />
                <Link href={paths.team} variant="standalone">
                  {words.reps.all}
                </Link>
              </Stack>
            </Dashboard.Panel>
          </Stack>
        )
      }
      secondary={
        <Stack gap={6}>
          <Dashboard.Panel title={words.attention.title}>
            {needs.length === 0 ? (
              <Text tone="secondary">{words.attention.none}</Text>
            ) : (
              <Stack gap={3}>
                <List label={words.attention.label}>
                  {needs.slice(0, ATTENTION_SHOWN).map(({ deal, reason, days }) => (
                    <List.Item
                      key={deal.id}
                      title={deal.name}
                      description={`${words.attention.reason[reason](days)} · ${FORMAT.short(deal.value)}`}
                      href={paths.deal(deal.id)}
                      trailing={
                        <Badge tone={REASON_TONE[reason]}>{words.attention.badge[reason]}</Badge>
                      }
                    />
                  ))}
                </List>
                {needs.length > ATTENTION_SHOWN ? (
                  <Inline>
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      trailingIcon="forward"
                      label={words.attention.all(needs.length)}
                      onClick={() => {
                        dispatch({
                          type: 'pipeline',
                          patch: {
                            health: 'attention',
                            ownerId: null,
                            region: null,
                            closing: 'any',
                            query: '',
                            view: 'table',
                          },
                        })
                        navigate(paths.pipeline)
                      }}
                    />
                  </Inline>
                ) : null}
              </Stack>
            )}
          </Dashboard.Panel>
          <Dashboard.Panel title={words.quota.title}>
            <Stack gap={2}>
              <Inline justify="between" gap={2} align="baseline">
                <Text>{words.quota.of(FORMAT.short(now.revenue), FORMAT.short(target))}</Text>
                <Text tone="secondary" size="sm">
                  {FORMAT.percent(target === 0 ? null : now.revenue / target)}
                </Text>
              </Inline>
              <Meter
                label={words.quota.label}
                value={target === 0 ? 0 : Math.round((now.revenue / target) * 100)}
              />
              <Text size="sm" tone="secondary">
                {words.quota.pace(FORMAT.percent(view.passed))}
              </Text>
            </Stack>
          </Dashboard.Panel>
          <Dashboard.Panel title={words.regions.title}>
            <DonutChart
              locale={FORMAT.locale}
              label={words.regions.label}
              size="sm"
              loading={busy}
              format={MONEY_FORMAT}
              center={{ value: FORMAT.short(regionTotal), label: words.regions.center }}
              segments={
                regionTotal === 0
                  ? []
                  : view.regions.map((entry) => ({
                      key: entry.region,
                      label: REGION_LABEL[entry.region],
                      value: entry.revenue,
                    }))
              }
            />
          </Dashboard.Panel>
          <Dashboard.Panel title={words.wins.title}>
            {view.wins.length === 0 ? (
              <Text tone="secondary">{words.wins.none}</Text>
            ) : (
              <Timeline
                label={words.wins.label}
                events={view.wins.map((deal) => ({
                  title: deal.name,
                  time: FORMAT.dayShort(deal.close),
                  detail: words.wins.by(person(deal.ownerId)?.name ?? '', FORMAT.money(deal.value)),
                  icon: 'confirm' as const,
                  tone: 'success' as const,
                  href: paths.deal(deal.id),
                }))}
              />
            )}
          </Dashboard.Panel>
        </Stack>
      }
    />
  )
}
