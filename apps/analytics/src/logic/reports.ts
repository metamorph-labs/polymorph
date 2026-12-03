import type {
  ChartAnnotation,
  ChartDatum,
  ChartSeries,
  FunnelStage,
  TreemapItem,
} from '@polymorph/react-ui'

import { FEATURES } from '../data/catalog'
import type { Account, Dim, Event } from '../data/types'
import {
  DIM_LABEL,
  GRAIN_LABEL,
  MEASURE_LABEL,
  METRIC_LABEL,
  PRESET_LABEL,
  REPORT_WORDS,
} from '../words'
import { TYPE } from './events'
import {
  accountsBehind,
  accountsIn,
  ALL,
  breakdown,
  dimValues,
  isMeasure,
  MEASURE,
  METRIC_UNIT,
  metricOf,
  OTHER,
  segmentAccounts,
  series,
  total,
  type Context,
  type Filter,
  type MeasureKey,
  type MetricKey,
  type Part,
  type Scope,
  type Unit,
} from './query'
import {
  addMonths,
  bucketOf,
  DAY_MINUTES,
  dayOfIso,
  dayOfMinute,
  grainFor,
  isoOfDay,
  monthOf,
  nextBucket,
  comparisonRange,
  resolveRange,
  weekOf,
  type DayRange,
  type Grain,
  type RangeChoice,
} from './time'

/**
 * A report is a definition, and running it reads the events through `query.ts`. The result holds
 * what a chart member takes and the same numbers as a table, so the chart and the table under it
 * cannot disagree.
 */

export const KINDS = [
  'trend',
  'funnel',
  'retention',
  'breakdown',
  'distribution',
  'scatter',
  'profile',
] as const
export type ReportKind = (typeof KINDS)[number]

interface Base {
  range: RangeChoice
  filters: readonly Filter[]
  segmentId: string | null
}

export interface TrendDef extends Base {
  kind: 'trend'
  measure: string
  grain: Grain | 'auto'
  dim: Dim | null
  compare: boolean
  display: 'line' | 'area' | 'bar'
  annotations: boolean
}

export const STEP_TYPES = ['signup', 'activate', 'feature', 'upgrade'] as const
export interface FunnelStep {
  type: (typeof STEP_TYPES)[number]
  /** For a `feature` step: the feature's key, or `null` for any feature. */
  feature: string | null
}

export interface FunnelDef extends Base {
  kind: 'funnel'
  steps: readonly FunnelStep[]
  /** Days after the first step in which the rest must happen. */
  windowDays: number
  dim: Dim | null
}

export interface RetentionDef extends Base {
  kind: 'retention'
  every: 'week' | 'month'
  /** The first cohort's month, `2026-03`. */
  from: string
  cohorts: number
  /** The feature that counts as coming back, or `null` for any. */
  feature: string | null
}

export interface BreakdownDef extends Base {
  kind: 'breakdown'
  measure: string
  dim: Dim
  then: Dim | null
  display: 'bars' | 'treemap'
}

export interface DistributionDef extends Base {
  kind: 'distribution'
  metric: MetricKey
  bins: number | null
}

export const SCATTER_GROUPS = ['none', 'device', 'paying'] as const
export interface ScatterDef extends Base {
  kind: 'scatter'
  x: MetricKey
  y: MetricKey
  size: MetricKey | null
  group: (typeof SCATTER_GROUPS)[number]
}

export const AXES = [
  'activated',
  'paying',
  'multiFeature',
  'retained',
  'weeklyActive',
  'handheld',
] as const
export type AxisKey = (typeof AXES)[number]

export interface ProfileDef extends Base {
  kind: 'profile'
  /** What is profiled: segments by id, or the values of one dimension by key. */
  by: 'segment' | Dim
  groups: readonly string[]
  axes: readonly AxisKey[]
}

export type ReportDef =
  TrendDef | FunnelDef | RetentionDef | BreakdownDef | DistributionDef | ScatterDef | ProfileDef

export interface Annotation {
  id: string
  /** The day it marks, `2026-08-04`. */
  date: string
  label: string
  kind: 'launch' | 'incident' | 'campaign' | 'note'
}

/** What a mark or a table row stands for: a name for it, and the accounts behind it. */
export interface Drill {
  label: string
  accounts: number[]
}

export interface Column {
  key: string
  header: string
  unit: Unit | 'text'
}

export interface Row {
  id: string
  cells: Record<string, string | number | null>
  /** The accounts behind the row, found when asked for. */
  drill?: () => Drill
  /** One account the row is about. */
  accountId?: string
}

export interface Table {
  columns: Column[]
  rows: Row[]
}

export interface Headline {
  label: string
  value: number | null
  unit: Unit | 'text'
  text?: string
  /** The change against the previous period, as a share of it. */
  change?: number | null
  lowerIsBetter?: boolean
}

export interface TrendView {
  type: 'line' | 'area' | 'bar'
  /** A line drawn with a wash under it: one series as an area. */
  wash: boolean
  data: ChartDatum[]
  series: ChartSeries[]
  unit: Unit
  grain: Grain
  annotations: ChartAnnotation[]
  /** The accounts behind a bucket, and behind one group of it when a key is given. */
  drill: (index: number, key?: string) => Drill | null
}

export type View =
  | TrendView
  | { type: 'funnel'; stages: FunnelStage[]; drill: (index: number) => Drill | null }
  | {
      type: 'heatmap'
      data: ChartDatum[]
      drill: (cohort: string | number, period: string | number) => Drill | null
    }
  | { type: 'bars'; data: ChartDatum[]; unit: Unit; drill: (key: string) => Drill | null }
  | { type: 'treemap'; items: TreemapItem[]; unit: Unit; drill: (key: string) => Drill | null }
  | {
      type: 'histogram'
      values: number[]
      unit: Unit
      bins: number | null
      drill: (from: number, to: number) => Drill
    }
  | {
      type: 'scatter'
      data: ChartDatum[]
      series: ChartSeries[]
      xLabel: string
      yLabel: string
      sizeLabel: string | null
      xUnit: Unit
      yUnit: Unit
      sizeUnit: Unit | null
    }
  | {
      type: 'radar'
      data: ChartDatum[]
      series: ChartSeries[]
      axes: { key: string; label: string }[]
    }

export interface Result {
  /** What the values are, in words. */
  measure: string
  view: View
  table: Table
  headlines: Headline[]
  /** Nothing matched: the chart and the table show their empty states. */
  empty: boolean
  /** What a reader should know about how the numbers were made. */
  notes: string[]
  /** The days the report covers. */
  range: DayRange
}

export interface RunContext extends Context {
  /** What one US dollar is in the workspace's currency. */
  rate: number
  annotations: readonly Annotation[]
  /** Writes a bucket's first day: a day, a week or a month. */
  bucketLabel: (day: number, grain: Grain) => string
}

/** Why a definition cannot run, or `null` when it can. */
export function fault(def: ReportDef): string | null {
  if ((def.kind === 'trend' || def.kind === 'breakdown') && !isMeasure(def.measure)) {
    return REPORT_WORDS.errors.measure(def.measure)
  }
  if (def.kind === 'funnel' && def.steps.length < 2) return REPORT_WORDS.errors.steps
  if (def.kind === 'profile' && (def.axes.length < 3 || def.axes.length > 6))
    return REPORT_WORDS.errors.axes
  if (def.kind === 'profile' && def.groups.length === 0) return REPORT_WORDS.errors.groups
  return null
}

const scopeOf = (def: Base, range: DayRange): Scope => ({
  range,
  filters: def.filters,
  segmentId: def.segmentId,
})

const changeOf = (now: number | null, before: number | null): number | null =>
  now === null || before === null || before === 0 ? null : (now - before) / Math.abs(before)

function runTrend(def: TrendDef, context: RunContext): Result {
  const measureKey = def.measure as MeasureKey
  const measure = MEASURE[measureKey]
  const asked = resolveRange(def.range, context.data.lastDay)
  const grain = def.grain === 'auto' ? grainFor(asked) : def.grain
  // A trend starts on a whole bucket, so its first point is not a part of a week or a month.
  const range = { start: bucketOf(asked.start, grain, context.workspace.weekStart), end: asked.end }
  const before = comparisonRange(range, grain)
  const scope = scopeOf(def, range)
  const dim = def.dim !== null && measure.dims.includes(def.dim) ? def.dim : null
  const money = measure.unit === 'money' ? context.rate : 1
  const scale = (value: number | null) => (value === null ? null : value * money)
  const current = series(context, { ...scope, measure: measureKey, grain, dim }, REPORT_WORDS.other)
  const compare = def.compare && dim === null
  const earlier = compare
    ? series(context, {
        ...scope,
        range: before,
        measure: measureKey,
        grain,
        dim: null,
      })
    : null
  const previousTotal = total(context, measureKey, { ...scope, range: before })

  const chartSeries: ChartSeries[] =
    dim === null
      ? [
          { key: 'current', label: compare ? REPORT_WORDS.current : MEASURE_LABEL[measureKey] },
          ...(compare ? [{ key: 'previous', label: REPORT_WORDS.previous }] : []),
        ]
      : current.groups.map((group) => ({ key: group.key, label: group.label }))

  const data: ChartDatum[] = current.buckets.map((bucket, index) => {
    // Bars by month are named by the app, with the year: the chart writes a month as "Dec", and
    // a year of months has two of them.
    const named = def.display === 'bar' && grain === 'month'
    const row: Record<string, string | number | null> = {
      date: named ? context.bucketLabel(bucket, grain) : isoOfDay(bucket),
    }
    if (dim === null) {
      row['current'] = scale(current.groups[0]?.values[index] ?? null)
      if (earlier !== null) row['previous'] = scale(earlier.groups[0]?.values[index] ?? null)
    } else {
      for (const group of current.groups) row[group.key] = scale(group.values[index] ?? null)
    }
    return row
  })

  const bucketRange = (index: number): DayRange | null => {
    const start = current.buckets[index]
    if (start === undefined) return null
    return {
      start: Math.max(start, range.start),
      end: Math.min(nextBucket(start, grain) - 1, range.end),
    }
  }
  const drill: TrendView['drill'] = (index, key) => {
    const days = bucketRange(index)
    const start = current.buckets[index]
    if (days === null || start === undefined) return null
    const group =
      dim !== null && key !== undefined && key !== OTHER
        ? current.groups.find((g) => g.key === key)
        : undefined
    const filters =
      dim !== null && group !== undefined
        ? [...def.filters.filter((filter) => filter.dim !== dim), { dim, values: [group.key] }]
        : def.filters
    const label = [MEASURE_LABEL[measureKey], group?.label, context.bucketLabel(start, grain)]
      .filter((part) => part !== undefined && part !== '')
      .join(' · ')
    return {
      label,
      accounts: accountsBehind(context, measureKey, { ...scope, range: days, filters }),
    }
  }

  // An annotation sits on the bucket its day is in, at the height of what the chart draws there.
  const annotations: ChartAnnotation[] = []
  if (def.annotations) {
    for (const annotation of context.annotations) {
      const day = dayOfIso(annotation.date)
      if (day === null || day < range.start || day > range.end) continue
      const index = current.buckets.findLastIndex((bucket) => bucket <= day)
      const row = data[index]
      if (row === undefined) continue
      let height = 0
      if (dim === null) height = Number(row['current'] ?? 0)
      else if (def.display === 'line')
        height = Math.max(...current.groups.map((group) => Number(row[group.key] ?? 0)))
      else for (const group of current.groups) height += Math.max(0, Number(row[group.key] ?? 0))
      annotations.push({
        kind: 'point',
        x: String(row['date']),
        y: height,
        label: annotation.label,
      })
    }
  }

  const columns: Column[] = [{ key: 'date', header: REPORT_WORDS.date, unit: 'text' }]
  if (dim === null) {
    columns.push({
      key: 'current',
      header: compare ? REPORT_WORDS.current : MEASURE_LABEL[measureKey],
      unit: measure.unit,
    })
    if (compare) {
      columns.push({ key: 'previous', header: REPORT_WORDS.previous, unit: measure.unit })
      columns.push({ key: 'change', header: REPORT_WORDS.change, unit: 'percent' })
    }
  } else {
    for (const group of current.groups)
      columns.push({ key: group.key, header: group.label, unit: measure.unit })
    if (measure.unit === 'count' && !['activeAccounts'].includes(measureKey)) {
      columns.push({ key: 'total', header: REPORT_WORDS.total, unit: measure.unit })
    }
  }
  const rows: Row[] = data.map((row, index) => {
    const start = current.buckets[index] ?? 0
    const cells: Row['cells'] = { ...row, date: context.bucketLabel(start, grain) }
    if (compare)
      cells['change'] = changeOf(row['current'] as number | null, row['previous'] as number | null)
    if (dim !== null) {
      let sum = 0
      for (const group of current.groups) sum += Number(row[group.key] ?? 0)
      cells['total'] = sum
    }
    return { id: String(row['date']), cells, drill: () => drill(index) as Drill }
  })

  const headlines: Headline[] = [
    {
      label: MEASURE_LABEL[measureKey],
      value: scale(current.total),
      unit: measure.unit,
      change: changeOf(current.total, previousTotal),
      lowerIsBetter: measure.lowerIsBetter,
    },
    { label: REPORT_WORDS.previous, value: scale(previousTotal), unit: measure.unit },
  ]
  const values = current.groups.flatMap((group) => group.values)
  const empty =
    current.groups.length === 0 || values.every((value) => value === null || value === 0)
  const lastBucket = current.buckets.at(-1)
  const notes: string[] = []
  if (
    grain !== 'day' &&
    lastBucket !== undefined &&
    nextBucket(lastBucket, grain) - 1 > range.end
  ) {
    notes.push(
      REPORT_WORDS.incomplete(
        grain,
        range.end - lastBucket + 1,
        nextBucket(lastBucket, grain) - lastBucket,
      ),
    )
  }
  const type = dim === null && def.display === 'area' ? 'line' : def.display
  return {
    measure: MEASURE_LABEL[measureKey],
    view: {
      type,
      wash: dim === null && def.display === 'area',
      data,
      series: chartSeries,
      unit: measure.unit,
      grain,
      annotations,
      drill,
    },
    table: { columns, rows },
    headlines,
    empty,
    notes,
    range,
  }
}

const matchesStep = (step: FunnelStep, event: Event): boolean => {
  switch (step.type) {
    case 'signup':
      return event.type === TYPE.SIGNUP
    case 'activate':
      return event.type === TYPE.ACTIVATE
    case 'upgrade':
      return event.type === TYPE.UPGRADE
    case 'feature':
      return (
        event.type === TYPE.FEATURE &&
        (step.feature === null || FEATURES[event.feature]?.key === step.feature)
      )
  }
}

export function stepLabel(step: FunnelStep): string {
  if (step.type !== 'feature') return REPORT_WORDS.steps[step.type]
  const feature = FEATURES.find((candidate) => candidate.key === step.feature)
  return feature === undefined
    ? REPORT_WORDS.steps.anyFeature
    : REPORT_WORDS.steps.feature(feature.label)
}

const median = (values: number[]): number | null => {
  if (values.length === 0) return null
  const sorted = [...values].sort((one, other) => one - other)
  const middle = sorted.length >> 1
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
}

function groupIndex(dim: Dim, account: Account): number {
  if (dim === 'plan') return account.plan
  if (dim === 'country') return account.country
  return dim === 'channel' ? account.channel : account.device
}

function runFunnel(def: FunnelDef, context: RunContext): Result {
  const range = resolveRange(def.range, context.data.lastDay)
  const offset = context.workspace.zoneOffset
  const steps = def.steps
  const dim = def.dim !== null && def.dim !== 'feature' ? def.dim : null
  /** The accounts that reached each step, and how long each took from the step before. */
  const reached: number[][] = steps.map(() => [])
  const waits: number[][] = steps.map(() => [])
  const byGroup = new Map<number, number[]>()

  for (const account of accountsIn(context, scopeOf(def, range))) {
    const events = context.data.byAccount[account.index] ?? []
    let depth = 0
    let first = 0
    let last = 0
    for (const event of events) {
      const step = steps[depth]
      if (step === undefined) break
      if (depth > 0 && event.t > first + def.windowDays * DAY_MINUTES) break
      if (!matchesStep(step, event) || (depth > 0 && event.t < last)) continue
      if (depth === 0) {
        const day = dayOfMinute(event.t, offset)
        if (day < range.start) continue
        if (day > range.end) break
        first = event.t
      } else {
        waits[depth]?.push(event.t - last)
      }
      reached[depth]?.push(account.index)
      last = event.t
      depth += 1
    }
    if (dim !== null && depth > 0) {
      const group = groupIndex(dim, account)
      const counts = byGroup.get(group) ?? steps.map(() => 0)
      for (let index = 0; index < depth; index += 1) counts[index] = (counts[index] ?? 0) + 1
      byGroup.set(group, counts)
    }
  }

  const stages: FunnelStage[] = steps.map((step, index) => ({
    key: `step-${index}`,
    label: stepLabel(step),
    value: reached[index]?.length ?? 0,
  }))
  const firstCount = stages[0]?.value ?? 0
  const lastCount = stages.at(-1)?.value ?? 0
  const drill = (index: number): Drill | null => {
    const accounts = reached[index]
    const stage = stages[index]
    return accounts === undefined || stage === undefined ? null : { label: stage.label, accounts }
  }

  let table: Table
  if (dim === null) {
    table = {
      columns: [
        { key: 'step', header: REPORT_WORDS.step, unit: 'text' },
        { key: 'accounts', header: REPORT_WORDS.accounts, unit: 'count' },
        { key: 'ofFirst', header: REPORT_WORDS.ofFirst, unit: 'percent' },
        { key: 'ofPrevious', header: REPORT_WORDS.ofPrevious, unit: 'percent' },
        { key: 'wait', header: REPORT_WORDS.medianTime, unit: 'text' },
      ],
      rows: stages.map((stage, index) => {
        const before = stages[index - 1]?.value
        const wait = median(waits[index] ?? [])
        return {
          id: stage.key,
          cells: {
            step: stage.label,
            accounts: stage.value,
            ofFirst: firstCount === 0 ? null : stage.value / firstCount,
            ofPrevious: before === undefined || before === 0 ? null : stage.value / before,
            wait: wait === null ? null : REPORT_WORDS.minutes(wait),
          },
          drill: () => drill(index) as Drill,
        }
      }),
    }
  } else {
    const values = dimValues(dim)
    table = {
      columns: [
        { key: 'group', header: DIM_LABEL[dim], unit: 'text' },
        ...stages.map((stage) => ({ key: stage.key, header: stage.label, unit: 'count' as const })),
        { key: 'conversion', header: REPORT_WORDS.conversion, unit: 'percent' },
      ],
      rows: [...byGroup.entries()]
        .sort((one, other) => (other[1][0] ?? 0) - (one[1][0] ?? 0))
        .map(([group, counts]) => ({
          id: values[group]?.key ?? String(group),
          cells: {
            group: values[group]?.label ?? '',
            ...Object.fromEntries(stages.map((stage, index) => [stage.key, counts[index] ?? 0])),
            conversion: (counts[0] ?? 0) === 0 ? null : (counts.at(-1) ?? 0) / (counts[0] ?? 1),
          },
        })),
    }
  }

  return {
    measure: REPORT_WORDS.accounts,
    view: { type: 'funnel', stages, drill },
    table,
    headlines: [
      {
        label: REPORT_WORDS.conversion,
        value: firstCount === 0 ? null : lastCount / firstCount,
        unit: 'percent',
      },
      { label: stages[0]?.label ?? '', value: firstCount, unit: 'count' },
      { label: stages.at(-1)?.label ?? '', value: lastCount, unit: 'count' },
    ],
    empty: firstCount === 0,
    notes: [],
    range,
  }
}

/** The first day of a month written `2026-03`, or the month a year before the last day of data. */
export function monthStart(month: string, lastDay: number): number {
  const day = dayOfIso(`${month}-01`)
  return day ?? addMonths(lastDay, -11)
}

function runRetention(def: RetentionDef, context: RunContext): Result {
  const { data, workspace } = context
  const offset = workspace.zoneOffset
  const first =
    def.every === 'month'
      ? monthOf(monthStart(def.from, data.lastDay))
      : weekOf(monthStart(def.from, data.lastDay) + 6, workspace.weekStart)
  const step = (start: number, count: number) =>
    def.every === 'month' ? addMonths(start, count) : start + count * 7
  const cohorts = Math.max(1, Math.min(12, def.cohorts))
  const starts = Array.from({ length: cohorts }, (_, index) => step(first, index)).filter(
    (start) => start <= data.lastDay,
  )
  const range: DayRange = { start: first, end: data.lastDay }
  const featureIndex =
    def.feature === null ? -1 : FEATURES.findIndex((feature) => feature.key === def.feature)

  const members: number[][] = starts.map(() => [])
  const back: number[][][] = starts.map(() => [])
  for (const account of accountsIn(context, scopeOf(def, range))) {
    const signedUp = dayOfMinute(account.signupMinute, offset)
    const cohort = starts.findLastIndex((start) => start <= signedUp)
    const start = starts[cohort]
    if (start === undefined || signedUp >= step(start, 1)) continue
    members[cohort]?.push(account.index)
    const seen = new Set<number>()
    for (const event of data.byAccount[account.index] ?? []) {
      if (event.type !== TYPE.FEATURE) continue
      if (featureIndex >= 0 && event.feature !== featureIndex) continue
      const day = dayOfMinute(event.t, offset)
      let period = 0
      while (step(start, period + 1) <= day) period += 1
      if (!seen.has(period)) {
        seen.add(period)
        const row = back[cohort] ?? []
        back[cohort] = row
        const list = row[period] ?? []
        row[period] = list
        list.push(account.index)
      }
    }
  }

  const label = (start: number) => context.bucketLabel(start, def.every)
  const periods = Array.from({ length: starts.length }, (_, index) => index)
  const chart: ChartDatum[] = []
  const rows: Row[] = []
  let sizeTotal = 0
  const firstPeriod: number[] = []
  starts.forEach((start, cohort) => {
    const size = members[cohort]?.length ?? 0
    sizeTotal += size
    const cells: Row['cells'] = { cohort: label(start), size }
    for (const period of periods) {
      const begins = step(start, period)
      const known = begins <= data.lastDay && size > 0
      const value = known ? (back[cohort]?.[period]?.length ?? 0) / size : null
      cells[`p${period}`] = value
      if (known)
        chart.push({ cohort: label(start), period: REPORT_WORDS.period(def.every, period), value })
      if (period === 1 && value !== null) firstPeriod.push(value)
    }
    rows.push({
      id: String(start),
      cells,
      drill: () => ({ label: label(start), accounts: members[cohort] ?? [] }),
    })
  })

  const drill = (cohortLabel: string | number, periodLabel: string | number): Drill | null => {
    const cohort = starts.findIndex((start) => label(start) === cohortLabel)
    const period = periods.find((nth) => REPORT_WORDS.period(def.every, nth) === periodLabel)
    if (cohort < 0 || period === undefined) return null
    return {
      label: `${cohortLabel} · ${periodLabel}`,
      accounts: back[cohort]?.[period] ?? [],
    }
  }
  const mean =
    firstPeriod.length === 0
      ? null
      : firstPeriod.reduce((sum, value) => sum + value, 0) / firstPeriod.length

  return {
    measure: REPORT_WORDS.shareActive,
    view: { type: 'heatmap', data: chart, drill },
    table: {
      columns: [
        { key: 'cohort', header: REPORT_WORDS.cohort, unit: 'text' },
        { key: 'size', header: REPORT_WORDS.cohortSize, unit: 'count' },
        ...periods.map((period) => ({
          key: `p${period}`,
          header: REPORT_WORDS.period(def.every, period),
          unit: 'percent' as const,
        })),
      ],
      rows,
    },
    headlines: [
      { label: `${REPORT_WORDS.period(def.every, 1)}, on average`, value: mean, unit: 'percent' },
      { label: REPORT_WORDS.accounts, value: sizeTotal, unit: 'count' },
    ],
    empty: sizeTotal === 0,
    notes: [],
    range,
  }
}

function runBreakdown(def: BreakdownDef, context: RunContext): Result {
  const measureKey = def.measure as MeasureKey
  const measure = MEASURE[measureKey]
  const range = resolveRange(def.range, context.data.lastDay)
  const scope = scopeOf(def, range)
  const dim = measure.dims.includes(def.dim) ? def.dim : 'plan'
  const then =
    def.display === 'treemap' &&
    def.then !== null &&
    def.then !== dim &&
    measure.dims.includes(def.then)
      ? def.then
      : null
  const money = measure.unit === 'money' ? context.rate : 1
  const scale = (value: number | null) => (value === null ? null : value * money)
  const parts = breakdown(context, measureKey, dim, scope, then)
  const whole = total(context, measureKey, scope)
  const additive = measure.unit === 'count' || measure.unit === 'money'
  const positive = parts.reduce((sum, part) => sum + Math.max(0, part.value ?? 0), 0)

  const filtersFor = (part: Part, sub?: Part): Filter[] => [
    ...def.filters.filter((filter) => filter.dim !== dim && filter.dim !== then),
    { dim, values: [part.key] },
    ...(sub !== undefined && then !== null ? [{ dim: then, values: [sub.key] }] : []),
  ]
  const drill = (key: string): Drill | null => {
    for (const part of parts) {
      if (part.key === key) {
        return {
          label: `${MEASURE_LABEL[measureKey]} · ${part.label}`,
          accounts: accountsBehind(context, measureKey, { ...scope, filters: filtersFor(part) }),
        }
      }
      for (const sub of part.parts ?? []) {
        if (`${part.key}/${sub.key}` === key) {
          return {
            label: `${MEASURE_LABEL[measureKey]} · ${part.label} · ${sub.label}`,
            accounts: accountsBehind(context, measureKey, {
              ...scope,
              filters: filtersFor(part, sub),
            }),
          }
        }
      }
    }
    return null
  }

  const columns: Column[] = [{ key: 'name', header: DIM_LABEL[dim], unit: 'text' }]
  if (then !== null) columns.push({ key: 'sub', header: DIM_LABEL[then], unit: 'text' })
  columns.push({ key: 'value', header: MEASURE_LABEL[measureKey], unit: measure.unit })
  if (additive) columns.push({ key: 'share', header: REPORT_WORDS.share, unit: 'percent' })
  const share = (value: number | null) =>
    value === null || positive === 0 || value < 0 ? null : value / positive
  const rows: Row[] =
    then === null
      ? parts.map((part) => ({
          id: part.key,
          cells: { name: part.label, value: scale(part.value), share: share(part.value) },
          drill: () => drill(part.key) as Drill,
        }))
      : parts.flatMap((part) =>
          (part.parts ?? []).map((sub) => ({
            id: `${part.key}/${sub.key}`,
            cells: {
              name: part.label,
              sub: sub.label,
              value: scale(sub.value),
              share: share(sub.value),
            },
            drill: () => drill(`${part.key}/${sub.key}`) as Drill,
          })),
        )

  const view: View =
    def.display === 'treemap'
      ? {
          type: 'treemap',
          unit: measure.unit,
          drill,
          items: parts.map((part) => ({
            key: part.key,
            label: part.label,
            value: scale(part.value) ?? 0,
            ...(part.parts === undefined
              ? {}
              : {
                  children: part.parts.map((sub) => ({
                    key: `${part.key}/${sub.key}`,
                    label: sub.label,
                    value: scale(sub.value) ?? 0,
                  })),
                }),
          })),
        }
      : {
          type: 'bars',
          unit: measure.unit,
          drill,
          data: parts.map((part) => ({
            key: part.key,
            name: part.label,
            value: scale(part.value),
          })),
        }

  return {
    measure: MEASURE_LABEL[measureKey],
    view,
    table: { columns, rows },
    headlines: [
      { label: MEASURE_LABEL[measureKey], value: scale(whole), unit: measure.unit },
      {
        label: `Largest ${DIM_LABEL[dim].toLowerCase()}`,
        value: null,
        unit: 'text',
        text: parts[0]?.label ?? '',
      },
    ],
    empty: parts.length === 0 || parts.every((part) => part.value === null || part.value === 0),
    notes: [],
    range,
  }
}

const quantile = (sorted: number[], share: number): number => {
  const at = (sorted.length - 1) * share
  const low = Math.floor(at)
  const high = Math.ceil(at)
  return (sorted[low] ?? 0) + ((sorted[high] ?? 0) - (sorted[low] ?? 0)) * (at - low)
}

function runDistribution(def: DistributionDef, context: RunContext): Result {
  const range = resolveRange(def.range, context.data.lastDay)
  const unit = METRIC_UNIT[def.metric]
  const money = unit === 'money' ? context.rate : 1
  const measured: { account: number; value: number }[] = []
  for (const account of accountsIn(context, scopeOf(def, range))) {
    const value = metricOf(context, def.metric, account, range)
    if (value !== null) measured.push({ account: account.index, value: value * money })
  }
  const sorted = measured.map((entry) => entry.value).sort((one, other) => one - other)
  const mean =
    sorted.length === 0 ? null : sorted.reduce((sum, value) => sum + value, 0) / sorted.length
  const stat = (key: keyof typeof REPORT_WORDS.stats, value: number | null, as: Unit): Row => ({
    id: key,
    cells: { statistic: REPORT_WORDS.stats[key], value, unit: as },
  })
  const meanUnit: Unit = unit === 'count' ? 'decimal' : unit
  const rows: Row[] =
    sorted.length === 0
      ? []
      : [
          stat('count', sorted.length, 'count'),
          stat('mean', mean, meanUnit),
          stat('min', sorted[0] ?? 0, unit),
          stat('p10', quantile(sorted, 0.1), meanUnit),
          stat('p25', quantile(sorted, 0.25), meanUnit),
          stat('median', quantile(sorted, 0.5), meanUnit),
          stat('p75', quantile(sorted, 0.75), meanUnit),
          stat('p90', quantile(sorted, 0.9), meanUnit),
          stat('max', sorted.at(-1) ?? 0, unit),
        ]
  return {
    measure: METRIC_LABEL[def.metric],
    view: {
      type: 'histogram',
      values: sorted,
      unit,
      bins: def.bins,
      drill: (from, to) => ({
        label: `${METRIC_LABEL[def.metric]} · ${from}–${to}`,
        accounts: measured
          .filter((entry) => entry.value >= from && entry.value <= to)
          .map((entry) => entry.account),
      }),
    },
    table: {
      columns: [
        { key: 'statistic', header: REPORT_WORDS.statistic, unit: 'text' },
        { key: 'value', header: METRIC_LABEL[def.metric], unit },
      ],
      rows,
    },
    headlines: [
      {
        label: REPORT_WORDS.stats.median,
        value: sorted.length === 0 ? null : quantile(sorted, 0.5),
        unit: meanUnit,
      },
      { label: REPORT_WORDS.stats.mean, value: mean, unit: meanUnit },
      { label: REPORT_WORDS.accounts, value: sorted.length, unit: 'count' },
    ],
    empty: sorted.length === 0,
    notes: [],
    range,
  }
}

/** The most points a scatter draws. The chart's own scan is sized for about a thousand. */
export const SCATTER_LIMIT = 600

function runScatter(def: ScatterDef, context: RunContext): Result {
  const range = resolveRange(def.range, context.data.lastDay)
  const devices = dimValues('device')
  const chartSeries: ChartSeries[] =
    def.group === 'device'
      ? devices.map((device) => ({ key: device.key, label: device.label }))
      : def.group === 'paying'
        ? [
            { key: 'paying', label: REPORT_WORDS.paying },
            { key: 'free', label: REPORT_WORDS.free },
          ]
        : [{ key: 'all', label: REPORT_WORDS.all }]
  const groupOf = (account: Account): string => {
    if (def.group === 'device') return devices[account.device]?.key ?? 'desktop'
    if (def.group === 'paying') return account.mrr > 0 ? 'paying' : 'free'
    return 'all'
  }
  const rate = (metric: MetricKey) => (METRIC_UNIT[metric] === 'money' ? context.rate : 1)

  const points: { account: Account; x: number; y: number; size: number | null }[] = []
  for (const account of accountsIn(context, scopeOf(def, range))) {
    const x = metricOf(context, def.x, account, range)
    const y = metricOf(context, def.y, account, range)
    if (x === null || y === null) continue
    const size =
      def.size === null ? null : (metricOf(context, def.size, account, range) ?? 0) * rate(def.size)
    points.push({ account, x: x * rate(def.x), y: y * rate(def.y), size })
  }
  const stride = Math.max(1, Math.ceil(points.length / SCATTER_LIMIT))
  const shown = points.filter((_, index) => index % stride === 0)

  // Pearson's r over every account, not only the ones drawn.
  let r: number | null = null
  if (points.length > 2) {
    const meanX = points.reduce((sum, point) => sum + point.x, 0) / points.length
    const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length
    let cross = 0
    let squareX = 0
    let squareY = 0
    for (const point of points) {
      cross += (point.x - meanX) * (point.y - meanY)
      squareX += (point.x - meanX) ** 2
      squareY += (point.y - meanY) ** 2
    }
    r = squareX === 0 || squareY === 0 ? null : cross / Math.sqrt(squareX * squareY)
  }

  const data: ChartDatum[] = shown.map((point) => {
    const row: Record<string, string | number | null> = {
      x: point.x,
      name: point.account.name,
      id: point.account.id,
    }
    for (const entry of chartSeries)
      row[entry.key] = entry.key === groupOf(point.account) ? point.y : null
    if (point.size !== null) row['size'] = point.size
    return row
  })
  const columns: Column[] = [
    { key: 'name', header: REPORT_WORDS.account, unit: 'text' },
    ...(def.group === 'none'
      ? []
      : [{ key: 'group', header: REPORT_WORDS.group, unit: 'text' as const }]),
    { key: 'x', header: METRIC_LABEL[def.x], unit: METRIC_UNIT[def.x] },
    { key: 'y', header: METRIC_LABEL[def.y], unit: METRIC_UNIT[def.y] },
    ...(def.size === null
      ? []
      : [{ key: 'size', header: METRIC_LABEL[def.size], unit: METRIC_UNIT[def.size] }]),
  ]
  return {
    measure: METRIC_LABEL[def.y],
    view: {
      type: 'scatter',
      data,
      series: chartSeries,
      xLabel: METRIC_LABEL[def.x],
      yLabel: METRIC_LABEL[def.y],
      sizeLabel: def.size === null ? null : METRIC_LABEL[def.size],
      xUnit: METRIC_UNIT[def.x],
      yUnit: METRIC_UNIT[def.y],
      sizeUnit: def.size === null ? null : METRIC_UNIT[def.size],
    },
    table: {
      columns,
      rows: points.map((point) => ({
        id: point.account.id,
        accountId: point.account.id,
        cells: {
          name: point.account.name,
          group: chartSeries.find((entry) => entry.key === groupOf(point.account))?.label ?? '',
          x: point.x,
          y: point.y,
          size: point.size,
        },
      })),
    },
    headlines: [
      { label: REPORT_WORDS.correlation, value: r, unit: 'decimal' },
      { label: REPORT_WORDS.accounts, value: points.length, unit: 'count' },
    ],
    empty: points.length === 0,
    notes: stride > 1 ? [REPORT_WORDS.sampled(shown.length, points.length)] : [],
    range,
  }
}

/** One axis of a profile for a set of accounts: a share from 0 to 1, or `null` over nobody. */
function axisValue(context: Context, axis: AxisKey, accounts: readonly Account[]): number | null {
  const { data, workspace } = context
  if (accounts.length === 0) return null
  let counted = accounts.length
  let yes = 0
  for (const account of accounts) {
    const events = data.byAccount[account.index] ?? []
    switch (axis) {
      case 'activated':
        if (account.activatedMinute !== null) yes += 1
        break
      case 'paying':
        if (account.mrr > 0) yes += 1
        break
      case 'handheld':
        if (account.device !== 0) yes += 1
        break
      case 'multiFeature': {
        const used = new Set<number>()
        for (const event of events) if (event.feature >= 0) used.add(event.feature)
        if (used.size >= 3) yes += 1
        break
      }
      case 'weeklyActive': {
        const from = (data.lastDay - 6) * DAY_MINUTES - workspace.zoneOffset
        if (events.some((event) => event.type === TYPE.FEATURE && event.t >= from)) yes += 1
        break
      }
      case 'retained': {
        const from = account.signupMinute + 28 * DAY_MINUTES
        const to = from + 7 * DAY_MINUTES
        if (to > (data.lastDay + 1) * DAY_MINUTES) {
          counted -= 1
          break
        }
        if (events.some((event) => event.type === TYPE.FEATURE && event.t >= from && event.t < to))
          yes += 1
        break
      }
    }
  }
  return counted === 0 ? null : yes / counted
}

function runProfile(def: ProfileDef, context: RunContext): Result {
  const range = resolveRange(def.range, context.data.lastDay)
  const kept = accountsIn(context, scopeOf(def, range))
  const groups: { key: string; label: string; accounts: Account[] }[] = []
  for (const key of def.groups.slice(0, 3)) {
    if (def.by === 'segment') {
      const segment = context.segments.find((candidate) => candidate.id === key)
      const members = segmentAccounts(context, key)
      if (segment === undefined || members === null) continue
      groups.push({
        key,
        label: segment.name,
        accounts: kept.filter((account) => members.has(account.index)),
      })
    } else if (def.by !== 'feature') {
      const dim = def.by
      const index = dimValues(dim).findIndex((value) => value.key === key)
      if (index < 0) continue
      groups.push({
        key,
        label: dimValues(dim)[index]?.label ?? key,
        accounts: kept.filter((account) => groupIndex(dim, account) === index),
      })
    }
  }
  const axes = def.axes.map((axis) => ({ key: axis, label: REPORT_WORDS.axes[axis] }))
  const data: ChartDatum[] = axes.map((axis) =>
    Object.fromEntries(
      groups.map((group) => [group.key, axisValue(context, axis.key, group.accounts)]),
    ),
  )
  return {
    measure: REPORT_WORDS.shareOfAccounts,
    view: {
      type: 'radar',
      data,
      axes,
      series: groups.map((group) => ({ key: group.key, label: group.label })),
    },
    table: {
      columns: [
        { key: 'axis', header: REPORT_WORDS.axis, unit: 'text' },
        ...groups.map((group) => ({
          key: group.key,
          header: group.label,
          unit: 'percent' as const,
        })),
      ],
      rows: [
        ...axes.map((axis, index) => ({
          id: axis.key,
          cells: { axis: axis.label, ...data[index] },
        })),
        {
          id: 'size',
          cells: {
            axis: REPORT_WORDS.accounts,
            unit: 'count',
            ...Object.fromEntries(groups.map((group) => [group.key, group.accounts.length])),
          },
        },
      ],
    },
    headlines: groups.map((group) => ({
      label: group.label,
      value: group.accounts.length,
      unit: 'count' as const,
    })),
    empty: groups.every((group) => group.accounts.length === 0),
    notes: [],
    range,
  }
}

/** Runs a definition. The caller checks `fault` first. */
export function run(def: ReportDef, context: RunContext): Result {
  switch (def.kind) {
    case 'trend':
      return runTrend(def, context)
    case 'funnel':
      return runFunnel(def, context)
    case 'retention':
      return runRetention(def, context)
    case 'breakdown':
      return runBreakdown(def, context)
    case 'distribution':
      return runDistribution(def, context)
    case 'scatter':
      return runScatter(def, context)
    case 'profile':
      return runProfile(def, context)
  }
}

/** The unit of one cell. A row that holds one kind of number names its own unit in `unit`. */
export function unitOf(row: Row, column: Column): Column['unit'] {
  const own = row.cells['unit']
  return column.unit !== 'text' && typeof own === 'string' ? (own as Unit) : column.unit
}

/** A cell as text for a file: a full number with a point, never a formatted one. */
function plain(value: string | number | null, unit: Column['unit']): string {
  if (value === null) return ''
  if (typeof value === 'string') return value
  if (unit === 'percent') return (value * 100).toFixed(1)
  return unit === 'count' ? String(Math.round(value)) : value.toFixed(2)
}

/** A table as text, one row a line: tab-separated to paste into a sheet, or comma-separated. */
export function tableText(table: Table, separator: '\t' | ','): string {
  const quote = (text: string) =>
    separator === ',' && /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
  const header = table.columns.map((column) =>
    quote(column.unit === 'percent' ? `${column.header} (%)` : column.header),
  )
  const lines = table.rows.map((row) =>
    table.columns
      .map((column) => {
        return quote(plain(row.cells[column.key] ?? null, unitOf(row, column)))
      })
      .join(separator),
  )
  return [header.join(separator), ...lines].join('\n')
}

const rangeText = (range: RangeChoice): string =>
  'preset' in range ? PRESET_LABEL[range.preset].toLowerCase() : `${range.start} to ${range.end}`

/**
 * A definition as text a person can read and paste into a message: what is measured, over what,
 * for whom.
 */
export function describe(def: ReportDef, context: Pick<Context, 'segments'>): string {
  const lines: string[] = []
  const label = (dim: Dim | null) => (dim === null ? null : DIM_LABEL[dim].toLowerCase())
  switch (def.kind) {
    case 'trend':
      lines.push(
        `trend of ${isMeasure(def.measure) ? MEASURE_LABEL[def.measure].toLowerCase() : def.measure}`,
      )
      lines.push(
        `  by ${def.grain === 'auto' ? 'a grain that fits the range' : GRAIN_LABEL[def.grain].toLowerCase()}`,
      )
      if (def.dim !== null) lines.push(`  split by ${label(def.dim)}`)
      if (def.compare && def.dim === null) lines.push('  against the previous period')
      break
    case 'funnel':
      lines.push('funnel')
      def.steps.forEach((step, index) =>
        lines.push(`  ${index + 1}. ${stepLabel(step).toLowerCase()}`),
      )
      lines.push(`  within ${def.windowDays} days of the first step`)
      if (def.dim !== null) lines.push(`  compared by ${label(def.dim)}`)
      break
    case 'retention':
      lines.push(`retention of ${def.every === 'week' ? 'weekly' : 'monthly'} sign-up cohorts`)
      lines.push(`  ${def.cohorts} cohorts from ${def.from}`)
      lines.push(
        `  coming back means using ${def.feature === null ? 'any feature' : (FEATURES.find((feature) => feature.key === def.feature)?.label ?? def.feature)}`,
      )
      break
    case 'breakdown':
      lines.push(
        `${isMeasure(def.measure) ? MEASURE_LABEL[def.measure].toLowerCase() : def.measure} by ${label(def.dim)}`,
      )
      if (def.display === 'treemap' && def.then !== null) lines.push(`  then by ${label(def.then)}`)
      lines.push(`  drawn as ${def.display === 'treemap' ? 'a treemap' : 'bars'}`)
      break
    case 'distribution':
      lines.push(`distribution of ${METRIC_LABEL[def.metric].toLowerCase()} per account`)
      break
    case 'scatter':
      lines.push(
        `${METRIC_LABEL[def.y].toLowerCase()} against ${METRIC_LABEL[def.x].toLowerCase()}, one point an account`,
      )
      if (def.size !== null) lines.push(`  sized by ${METRIC_LABEL[def.size].toLowerCase()}`)
      if (def.group !== 'none')
        lines.push(`  grouped by ${def.group === 'device' ? 'main device' : 'paying or free'}`)
      break
    case 'profile':
      lines.push(`profile of ${def.by === 'segment' ? 'segments' : `${label(def.by)} values`}`)
      lines.push(
        `  groups: ${def.groups.map((key) => (def.by === 'segment' ? (context.segments.find((segment) => segment.id === key)?.name ?? key) : (dimValues(def.by).find((value) => value.key === key)?.label ?? key))).join(', ')}`,
      )
      lines.push(
        `  on: ${def.axes.map((axis) => REPORT_WORDS.axes[axis].toLowerCase()).join(', ')}`,
      )
      break
  }
  if (def.kind !== 'retention') lines.push(`over ${rangeText(def.range)}`)
  for (const filter of def.filters) {
    if (filter.values.length === 0) continue
    const values = filter.values.map(
      (key) => dimValues(filter.dim).find((value) => value.key === key)?.label ?? key,
    )
    lines.push(`where ${label(filter.dim)} is ${values.join(' or ')}`)
  }
  if (def.segmentId !== null) {
    lines.push(
      `for the segment "${context.segments.find((segment) => segment.id === def.segmentId)?.name ?? def.segmentId}"`,
    )
  }
  return lines.join('\n')
}

/** A new definition of a kind, with choices that show something at once. */
export function blank(kind: ReportKind, lastDay: number): ReportDef {
  const base: Base = { range: { preset: '90d' }, filters: [], segmentId: null }
  switch (kind) {
    case 'trend':
      return {
        ...base,
        kind,
        measure: 'signups',
        grain: 'auto',
        dim: null,
        compare: true,
        display: 'line',
        annotations: true,
      }
    case 'funnel':
      return {
        ...base,
        kind,
        steps: [
          { type: 'signup', feature: null },
          { type: 'activate', feature: null },
          { type: 'upgrade', feature: null },
        ],
        windowDays: 30,
        dim: null,
      }
    case 'retention':
      return {
        ...base,
        kind,
        every: 'month',
        from: isoOfDay(addMonths(lastDay, -8)).slice(0, 7),
        cohorts: 9,
        feature: null,
      }
    case 'breakdown':
      return { ...base, kind, measure: 'signups', dim: 'channel', then: null, display: 'bars' }
    case 'distribution':
      return { ...base, kind, metric: 'uses', bins: null }
    case 'scatter':
      return { ...base, kind, x: 'seats', y: 'uses', size: null, group: 'paying' }
    case 'profile':
      return {
        ...base,
        kind,
        by: 'plan',
        groups: ['free', 'starter', 'team'],
        axes: ['activated', 'multiFeature', 'retained', 'weeklyActive', 'handheld'],
      }
  }
}

export { ALL }
