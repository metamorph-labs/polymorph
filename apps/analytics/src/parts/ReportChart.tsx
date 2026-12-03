import {
  AreaChart,
  BarChart,
  FunnelChart,
  Heatmap,
  Histogram,
  LineChart,
  RadarChart,
  ScatterChart,
  Treemap,
  type ChartSize,
} from '@polymorph/react-ui'

import type { Format } from '../format'
import type { Drill, Result, TrendView } from '../logic/reports'
import { CHART } from '../words'

export interface ReportChartProps {
  result: Result
  /** The chart's accessible name: the report's. */
  label: string
  size: ChartSize
  format: Format
  loading?: boolean
  /** Called with the accounts behind a mark someone chose. */
  onDrill?: (drill: Drill) => void
  /** Called with one account, for a mark that is one. */
  onAccount?: (accountId: string) => void
  /** Called with two dates when someone brushes a range on a trend. */
  onRange?: (start: string, end: string) => void
}

/**
 * How the bars of a trend share a bucket. This period beside the one before is two bars side by
 * side. Groups stack, and groups of which some are below zero stack each way from zero.
 */
function barMode(view: TrendView): 'grouped' | 'stacked' | 'diverging' {
  if (view.series.length < 2 || view.series[0]?.key === 'current') return 'grouped'
  let above = false
  let below = false
  for (const row of view.data) {
    for (const entry of view.series) {
      const value = Number(row[entry.key] ?? 0)
      if (value > 0) above = true
      if (value < 0) below = true
    }
  }
  return above && below ? 'diverging' : 'stacked'
}

/**
 * A report's result as the chart member its kind is drawn with. Each kind has one member, and the
 * result already holds what that member takes, so this only binds.
 */
export function ReportChart({
  result,
  label,
  size,
  format,
  loading = false,
  onDrill,
  onAccount,
  onRange,
}: ReportChartProps) {
  const { view, measure } = result
  const locale = format.locale
  const send = (drill: Drill | null) => {
    if (drill !== null && onDrill !== undefined) onDrill(drill)
  }
  const selectable = onDrill !== undefined

  switch (view.type) {
    case 'line':
      return (
        <LineChart
          data={result.empty ? [] : view.data}
          series={view.series}
          x={{
            key: 'date',
            scale: 'time',
            label: CHART.date,
            format: { style: 'date', granularity: view.grain === 'month' ? 'month' : 'day' },
            ticks: 6,
          }}
          y={{
            label: measure,
            format: format.chart(view.unit),
            domain: view.unit === 'money' ? 'auto' : 'zero',
          }}
          variant={view.wash ? 'area' : 'line'}
          markers={view.series.length > 1 && view.data.length <= 40}
          annotations={view.annotations}
          size={size}
          label={label}
          locale={locale}
          loading={loading}
          {...(selectable
            ? { onSelect: ({ index }: { index: number }) => send(view.drill(index)) }
            : {})}
          {...(onRange === undefined
            ? {}
            : {
                onBrushEnd: (range: [string, string] | [number, number]) =>
                  onRange(String(range[0]).slice(0, 10), String(range[1]).slice(0, 10)),
              })}
        />
      )
    case 'area':
      return (
        <AreaChart
          data={result.empty ? [] : view.data}
          series={view.series}
          x={{
            key: 'date',
            scale: 'time',
            label: CHART.date,
            format: { style: 'date', granularity: view.grain === 'month' ? 'month' : 'day' },
            ticks: 6,
          }}
          y={{ label: measure, format: format.chart(view.unit) }}
          annotations={view.annotations}
          size={size}
          label={label}
          locale={locale}
          loading={loading}
          {...(selectable
            ? { onSelect: ({ index }: { index: number }) => send(view.drill(index)) }
            : {})}
          {...(onRange === undefined
            ? {}
            : {
                onBrushEnd: (range: [string, string] | [number, number]) =>
                  onRange(String(range[0]).slice(0, 10), String(range[1]).slice(0, 10)),
              })}
        />
      )
    case 'bar':
      return (
        <BarChart
          data={result.empty ? [] : view.data}
          series={view.series}
          x={{
            key: 'date',
            label: CHART.date,
            ...(view.grain === 'month'
              ? {}
              : { format: { style: 'date' as const, granularity: view.grain } }),
          }}
          y={{ label: measure, format: format.chart(view.unit) }}
          mode={barMode(view)}
          annotations={view.annotations}
          size={size}
          label={label}
          locale={locale}
          loading={loading}
          {...(selectable
            ? {
                onSelect: ({ index, key }: { index: number; key: string }) =>
                  send(view.drill(index, key)),
              }
            : {})}
        />
      )
    case 'funnel':
      return (
        <FunnelChart
          stages={result.empty ? [] : view.stages}
          size={size}
          label={label}
          locale={locale}
          loading={loading}
          {...(selectable
            ? { onSelect: ({ index }: { index: number }) => send(view.drill(index)) }
            : {})}
        />
      )
    case 'heatmap':
      return (
        <Heatmap
          data={result.empty ? [] : view.data}
          x={{ key: 'period', label: CHART.sinceSignUp }}
          y={{ key: 'cohort', label: CHART.cohort }}
          value={{ key: 'value', format: { style: 'percent', maximumFractionDigits: 0 } }}
          size={size}
          label={label}
          locale={locale}
          loading={loading}
          {...(selectable
            ? {
                onSelect: ({ x, y }: { x: string | number; y: string | number }) =>
                  send(view.drill(y, x)),
              }
            : {})}
        />
      )
    case 'bars':
      return (
        <BarChart
          data={result.empty ? [] : view.data}
          series={[{ key: 'value', label: measure }]}
          x={{ key: 'name' }}
          y={{ label: measure, format: format.chart(view.unit) }}
          orientation="horizontal"
          size={size}
          label={label}
          locale={locale}
          loading={loading}
          {...(selectable
            ? {
                onSelect: ({ datum }: { datum: Record<string, string | number | null> }) =>
                  send(view.drill(String(datum['key']))),
              }
            : {})}
        />
      )
    case 'treemap':
      return (
        <Treemap
          items={result.empty ? [] : view.items}
          format={format.chart(view.unit)}
          size={size}
          label={label}
          locale={locale}
          loading={loading}
          {...(selectable ? { onSelect: ({ key }: { key: string }) => send(view.drill(key)) } : {})}
        />
      )
    case 'histogram':
      return (
        <Histogram
          data={view.values}
          {...(view.bins === null ? {} : { bins: view.bins })}
          x={{
            label: measure,
            format: format.chart(view.unit === 'count' ? 'decimal' : view.unit),
          }}
          y={{ label: CHART.accounts }}
          size={size}
          label={label}
          locale={locale}
          loading={loading}
          {...(selectable
            ? {
                onSelect: ({ bin }: { bin: { from: number; to: number } }) =>
                  send(view.drill(bin.from, bin.to)),
              }
            : {})}
        />
      )
    case 'scatter':
      return (
        <ScatterChart
          data={view.data}
          series={view.series}
          x={{ key: 'x', label: view.xLabel, format: format.chart(view.xUnit) }}
          y={{ label: view.yLabel, format: format.chart(view.yUnit) }}
          {...(view.sizeUnit === null
            ? {}
            : {
                bubble: {
                  key: 'size',
                  label: view.sizeLabel ?? '',
                  format: format.chart(view.sizeUnit),
                },
              })}
          size={size}
          label={label}
          locale={locale}
          loading={loading}
          {...(onAccount === undefined
            ? {}
            : {
                onSelect: ({ datum }: { datum: Record<string, string | number | null> }) =>
                  onAccount(String(datum['id'])),
              })}
        />
      )
    case 'radar':
      return (
        <RadarChart
          axes={view.axes}
          data={result.empty ? [] : view.data}
          series={view.series}
          format={{ style: 'percent', maximumFractionDigits: 0 }}
          size={size}
          label={label}
          locale={locale}
          loading={loading}
        />
      )
  }
}
