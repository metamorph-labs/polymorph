import { useMemo, useState } from 'react'

import {
  AreaChart,
  BarChart,
  Button,
  Dashboard,
  DataTable,
  Inline,
  Link,
  Menu,
  Pagination,
  Progress,
  SegmentedControl,
  Stack,
  Text,
  type DataTableColumn as Column,
  type StatProps,
} from '@polymorph/react-ui'

import { FORECASTS, OPEN_STAGES, type Deal, type Person } from '../data/types'
import { FORMAT, MONEY_FORMAT } from '../format'
import { addMonths } from '../logic/days'
import {
  FORECAST_ORDER,
  forecastByMonth,
  forecastDeals,
  forecastTotals,
  pipelineHistory,
  type ForecastTotals,
} from '../logic/metrics'
import { quarterName, quarterOf } from '../logic/period'
import { ForecastBadge, StageBadge } from '../parts/badges'
import { useDealActions } from '../parts/DealActions'
import { paths } from '../router'
import type { ForecastQuarter } from '../state/state'
import { useApp, useFirstLoad, useRefresh } from '../state/store'
import { COMMON, FORECAST, FORECAST_LABEL, STAGE_LABEL } from '../words'

const PAGE_SIZE = 8

interface RepForecast extends ForecastTotals {
  person: Person
}

/**
 * The quarter's forecast: what is closed, what the team commits to, the best case and everything
 * that could close, against quota. A deal's category is changed in its row, and every figure on
 * the page follows.
 */
export function ForecastPage() {
  const { state, dispatch, reps, today, person } = useApp()
  const actions = useDealActions()
  const loading = useFirstLoad('forecast')
  const { refreshing, refresh } = useRefresh()
  const busy = loading || refreshing
  const words = FORECAST
  const { deals, settings } = state
  const [page, setPage] = useState(1)

  const view = useMemo(() => {
    const current = quarterOf(today, settings.fiscalStart)
    const quarter =
      state.forecast === 'this'
        ? current
        : quarterOf(addMonths(current.start, 3), settings.fiscalStart)
    const totals = forecastTotals(deals, quarter)
    return {
      quarter,
      totals,
      months: forecastByMonth(deals, quarter),
      open: forecastDeals(deals, quarter).sort(
        (one, other) =>
          FORECAST_ORDER[one.forecast] - FORECAST_ORDER[other.forecast] || other.value - one.value,
      ),
      reps: reps.map<RepForecast>((rep) => ({
        person: rep,
        ...forecastTotals(
          deals.filter((deal) => deal.ownerId === rep.id),
          quarter,
        ),
      })),
      history: pipelineHistory(deals, today, 12),
    }
  }, [deals, reps, today, settings.fiscalStart, state.forecast])

  const { totals, quarter } = view
  const quota = reps.reduce((sum, rep) => sum + rep.quota, 0)
  const commit = totals.closed + totals.commit
  const best = commit + totals.best
  const all = best + totals.pipeline
  const named = quarterName(quarter, settings.fiscalStart)
  const quarterLabel = COMMON.quarter(named.quarter, named.year, settings.fiscalStart !== 0)
  const left = quota - totals.closed
  const openValue = totals.commit + totals.best + totals.pipeline

  const stat = (label: string, value: number, description: string): StatProps => ({
    label,
    value: FORMAT.short(value),
    description,
    loading: busy,
    loadingLabel: words.stats.loading,
  })
  const stats = [
    stat(
      words.stats.closed,
      totals.closed,
      words.stats.closedOf(FORMAT.percent(quota === 0 ? null : totals.closed / quota)),
    ),
    stat(words.stats.commit, commit, words.stats.commitHelp),
    stat(words.stats.best, best, words.stats.bestHelp),
    stat(words.stats.pipeline, all, words.stats.pipelineHelp),
  ]

  const pageCount = Math.max(1, Math.ceil(view.open.length / PAGE_SIZE))
  const at = Math.min(page, pageCount)

  const dealColumns: Column<Deal>[] = [
    {
      key: 'deal',
      header: words.deals.deal,
      width: 'fill',
      cell: (deal) => (
        <Link href={paths.deal(deal.id)} variant="standalone">
          {deal.name}
        </Link>
      ),
    },
    {
      key: 'owner',
      header: words.deals.owner,
      hideOrder: 1,
      cell: (deal) => person(deal.ownerId)?.name ?? '',
    },
    {
      key: 'stage',
      header: words.deals.stage,
      hideOrder: 2,
      cell: (deal) => <StageBadge stage={deal.stage} />,
    },
    {
      key: 'close',
      header: words.deals.close,
      hideOrder: 3,
      cell: (deal) => FORMAT.dayShort(deal.close),
    },
    {
      key: 'value',
      header: words.deals.value,
      numeric: true,
      hideOrder: 4,
      cell: (deal) => FORMAT.money(deal.value),
    },
    {
      key: 'category',
      header: words.deals.category,
      hideOrder: 5,
      cell: (deal) => <ForecastBadge forecast={deal.forecast} />,
    },
    {
      key: 'change',
      header: words.deals.change,
      cell: (deal) => (
        <Menu
          align="end"
          trigger={
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              icon="edit"
              label={words.deals.categoryFor(deal.name)}
            />
          }
          items={[
            { kind: 'label', label: words.deals.category },
            ...FORECASTS.map((value) => ({
              label: FORECAST_LABEL[value],
              icon: value === deal.forecast ? ('confirm' as const) : undefined,
              disabled: value === deal.forecast,
              onSelect: () => actions.setForecast(deal.id, value),
            })),
          ]}
        />
      ),
    },
  ]

  const repColumns: Column<RepForecast>[] = [
    { key: 'rep', header: words.reps.rep, cell: (row) => row.person.name },
    {
      key: 'quota',
      header: words.reps.quota,
      numeric: true,
      hideOrder: 2,
      cell: (row) => FORMAT.money(row.person.quota),
    },
    {
      key: 'closed',
      header: words.reps.closed,
      numeric: true,
      hideOrder: 4,
      cell: (row) => FORMAT.money(row.closed),
    },
    {
      key: 'commit',
      header: words.reps.commit,
      numeric: true,
      hideOrder: 3,
      cell: (row) => FORMAT.money(row.commit),
    },
    {
      key: 'best',
      header: words.reps.best,
      numeric: true,
      hideOrder: 1,
      cell: (row) => FORMAT.money(row.best),
    },
    {
      key: 'attainment',
      header: words.reps.attainment,
      width: 'sm',
      cell: (row) => {
        const share = row.person.quota === 0 ? 0 : (row.closed + row.commit) / row.person.quota
        return (
          <Stack gap={1}>
            <Progress
              label={words.reps.attainmentLabel(row.person.name)}
              value={Math.round(share * 100)}
            />
            <Text size="sm" tone="secondary">
              {FORMAT.percent(share)}
            </Text>
          </Stack>
        )
      },
    },
  ]

  return (
    <Dashboard
      title={words.title}
      description={words.description(quarterLabel, FORMAT.range(quarter))}
      actions={
        <SegmentedControl
          size="sm"
          label={words.quarter}
          options={(['this', 'next'] as const).map((value) => ({
            value,
            label: words.quarters[value],
          }))}
          value={state.forecast}
          onChange={(value) => {
            dispatch({ type: 'forecastQuarter', value: value as ForecastQuarter })
            setPage(1)
          }}
        />
      }
      onRefresh={refresh}
      refreshing={refreshing}
      refreshLabel={COMMON.refresh}
      stats={stats}
      primary={
        <Stack gap={6}>
          <Dashboard.Panel title={words.months.title}>
            <Stack gap={3}>
              <BarChart
                label={words.months.label}
                loading={busy}
                mode="stacked"
                data={all === 0 ? [] : view.months}
                x={{
                  key: 'month',
                  label: words.months.x,
                  format: { style: 'date', granularity: 'month' },
                }}
                y={{ label: words.months.measure, format: MONEY_FORMAT }}
                series={[
                  { key: 'closed', label: words.stats.closed },
                  { key: 'commit', label: FORECAST_LABEL.commit },
                  { key: 'best', label: FORECAST_LABEL.best },
                  { key: 'pipeline', label: FORECAST_LABEL.pipeline },
                ]}
                baseline={{ value: Math.round(quota / 3), label: words.months.quota }}
              />
              <Text size="sm" tone="secondary">
                {words.months.note(FORMAT.short(quota / 3))}
              </Text>
            </Stack>
          </Dashboard.Panel>
          <Dashboard.Panel title={words.deals.title}>
            <DataTable
              label={words.deals.label}
              columns={dealColumns}
              data={view.open.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE)}
              getRowId={(deal) => deal.id}
              loading={loading}
              emptyState={{
                icon: 'calendar',
                title: words.deals.empty.title,
                description: words.deals.empty.body,
              }}
              pagination={
                pageCount > 1 ? (
                  <Pagination
                    label={words.deals.pages}
                    page={at}
                    pageCount={pageCount}
                    onPageChange={setPage}
                  />
                ) : undefined
              }
            />
          </Dashboard.Panel>
          <Dashboard.Panel title={words.reps.title}>
            <DataTable
              label={words.reps.label}
              columns={repColumns}
              data={view.reps}
              getRowId={(row) => row.person.id}
              loading={loading}
              emptyState={null}
            />
          </Dashboard.Panel>
        </Stack>
      }
      secondary={
        <Stack gap={6}>
          <Dashboard.Panel title={words.quota.title}>
            <Stack gap={4}>
              {(
                [
                  [words.stats.closed, totals.closed],
                  [words.stats.commit, commit],
                  [words.stats.best, best],
                ] as const
              ).map(([label, value]) => (
                <Stack key={label} gap={2}>
                  <Inline justify="between" gap={2} align="baseline">
                    <Text size="sm">{label}</Text>
                    <Text size="sm" tone="secondary">
                      {words.quota.of(FORMAT.short(value), FORMAT.short(quota))}
                    </Text>
                  </Inline>
                  <Progress
                    label={`${label}: ${words.quota.label}`}
                    value={quota === 0 ? 0 : Math.round((value / quota) * 100)}
                  />
                </Stack>
              ))}
              <Text size="sm" tone="secondary">
                {commit >= quota
                  ? words.quota.over(FORMAT.short(commit - quota))
                  : words.quota.gap(FORMAT.short(quota - commit))}{' '}
                {left <= 0
                  ? words.quota.covered
                  : words.quota.coverage(`${(openValue / left).toFixed(1)}×`)}
              </Text>
            </Stack>
          </Dashboard.Panel>
          <Dashboard.Panel title={words.history.title}>
            <AreaChart
              label={words.history.label}
              size="sm"
              loading={busy}
              data={view.history}
              x={{ key: 'date', scale: 'time', label: words.history.x }}
              y={{ label: words.history.measure, format: MONEY_FORMAT }}
              series={OPEN_STAGES.map((stage) => ({ key: stage, label: STAGE_LABEL[stage] }))}
            />
          </Dashboard.Panel>
        </Stack>
      }
    />
  )
}
