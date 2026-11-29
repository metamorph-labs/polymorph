/**
 * One trip's budget: what was spent, what is left, spending by day and by category, and every expense.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import {
  BarChart,
  Dashboard,
  DataTable,
  DonutChart,
  Link,
  type ChartSeries,
  type ChartXAxis,
  type ChartYAxis,
  type DataTableColumn,
  type DonutCenter,
  type DonutSegment,
  type EmptyStateProps,
  type StatProps,
  type ValueFormat,
} from '@polymorph/react-ui'
import type { Spend, Words } from '../../data/types'

export interface BudgetViewProps {
  /** The screen's words, from the data file. */
  words: Words['budget']
  /** The budget's name and its trip's. */
  title: string
  /** The budget itself, already formatted. */
  description: string
  tripHref: string
  tripLabel: string
  onNavigate: (href: string) => void
  /** Spent, remaining and per day, already formatted. */
  stats: StatProps[]
  byDay: Record<string, string | number | null>[]
  daySeries: ChartSeries[]
  dayAxis: ChartXAxis
  moneyAxis: ChartYAxis
  segments: DonutSegment[]
  centre: DonutCenter
  moneyFormat: ValueFormat
  columns: DataTableColumn<Spend>[]
  rows: Spend[]
  rowId: (row: Spend) => string
  noRows: EmptyStateProps
}

export function BudgetView({
  words,
  title,
  description,
  tripHref,
  tripLabel,
  onNavigate,
  stats,
  byDay,
  daySeries,
  dayAxis,
  moneyAxis,
  segments,
  centre,
  moneyFormat,
  columns,
  rows,
  rowId,
  noRows,
}: BudgetViewProps) {
  return (
    <Dashboard
      title={title}
      description={description}
      actions={
        <Link
          href={tripHref}
          variant="button"
          buttonVariant="outline"
          tone="neutral"
          onNavigate={onNavigate}
        >
          {tripLabel}
        </Link>
      }
      stats={stats}
      primary={
        <>
          <Dashboard.Panel title={words.byDay}>
            <BarChart
              label={words.byDay}
              data={byDay}
              series={daySeries}
              x={dayAxis}
              y={moneyAxis}
            />
          </Dashboard.Panel>
          <Dashboard.Panel title={words.rows}>
            <DataTable
              label={words.rows}
              columns={columns}
              data={rows}
              getRowId={rowId}
              emptyState={noRows}
            />
          </Dashboard.Panel>
        </>
      }
      secondary={
        <Dashboard.Panel title={words.byCategory}>
          <DonutChart
            label={words.byCategory}
            segments={segments}
            center={centre}
            format={moneyFormat}
          />
        </Dashboard.Panel>
      }
    />
  )
}
