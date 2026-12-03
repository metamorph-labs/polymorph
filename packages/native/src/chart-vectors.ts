import {
  funnelChartModel,
  funnelChartReadout,
  heatmapModel,
  heatmapReadout,
  histogramModel,
  histogramReadout,
  radarChartModel,
  radarChartReadout,
  scatterChartModel,
  scatterChartReadout,
  treemapModel,
  treemapReadout,
  areaChartModel,
  areaChartReadout,
  barChartModel,
  binOf,
  donutChartModel,
  donutChartReadout,
  lineChartModel,
  lineChartReadout,
  brushValues,
  sparklineGeometry,
  binSample,
  continuousScale,
  formatValue,
  linePath,
  areaPath,
  ringArcs,
  signedBinOf,
  sqrtRadiusScale,
  stackSegments,
  thinLabels,
  bandXScale,
  valueDomain,
  type BarChartInput,
  type FunnelChartInput,
  type HeatmapInput,
  type HistogramInput,
  type RadarChartInput,
  type ScatterChartInput,
  type TreemapInput,
  type DonutChartInput,
  type LineChartInput,
  type AreaChartInput,
  type ChartDatum,
  type ValueFormat,
} from '../../engine/src/charts/index'
import { anchorAtEnds } from '../../engine/src/charts/cartesian'

/**
 * The chart engine's numbers as vectors: inputs and what the engine gives for
 * them, which the Compose members' port of the engine
 * (`platforms/android/ui/src/main/kotlin/dev/polymorph/ui/PolymorphUIChartMath.kt`)
 * is held to by `ChartMathTest`. `chart-vectors.test.ts` holds the file on
 * disk to what the engine gives now, so the two cannot drift: a change to the
 * engine's arithmetic fails here until the file is written again
 * (`node packages/native/bin/chart-vectors.js`), and then fails on Android
 * until the port gives the same.
 *
 * Times are computed with the process in UTC, which the Kotlin port reads as
 * the civil calendar. Words are printed in `en-US`.
 */

/** Where the vectors are written, from the repository's root. */
export const CHART_VECTORS_PATH = 'platforms/android/ui/src/test/fixtures/chart-vectors.json'

const LOCALE = 'en-US'

const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`)

const TICKS: [number, number, number][] = [
  [0, 214, 5],
  [0, 1, 5],
  [0, 0.9, 5],
  [-15, 12, 5],
  [-0.000123, 0.000456, 4],
  [18400, 24100, 5],
  [0, 1, 10],
  [1, 1, 5],
  [3, 3.0000001, 5],
  [12.5, 87.25, 7],
  [100, 0, 5],
  [0, 100, 0],
  [0, 1e9, 5],
  [0.1, 0.35, 3],
  [-1, 1, 1],
  [0, 7, 1.5],
]

const LINEAR: { domain: [number, number]; range: [number, number]; count: number }[] = [
  { domain: [0, 214], range: [224, 0], count: 5 },
  { domain: [-15, 12], range: [180, 0], count: 5 },
  { domain: [0, 1], range: [0, 300], count: 5 },
  { domain: [18400, 24100], range: [0, 320], count: 4 },
  { domain: [3.7, 9.2], range: [100, 0], count: 5 },
  { domain: [0, 0.00042], range: [0, 200], count: 5 },
  { domain: [214, 0], range: [0, 224], count: 5 },
  { domain: [-0.5, 0.5], range: [0, 100], count: 3 },
]

const TIMES: { from: string; to: string; width: number; count: number }[] = [
  { from: '2026-01-05', to: '2026-03-30', width: 300, count: 5 },
  { from: '2026-08-01', to: '2026-08-30', width: 320, count: 5 },
  { from: '2025-01-01', to: '2026-12-01', width: 320, count: 5 },
  { from: '2026-08-03', to: '2026-08-09', width: 300, count: 7 },
  { from: '2020-03-01', to: '2026-06-01', width: 300, count: 5 },
  { from: '2026-02-01', to: '2026-11-01', width: 300, count: 4 },
  { from: '2026-08-04', to: '2026-08-05', width: 300, count: 5 },
  { from: '2026-01-01', to: '2026-01-31', width: 200, count: 5 },
  { from: '1990-01-01', to: '2026-01-01', width: 300, count: 5 },
  { from: '2026-03-01', to: '2026-05-31', width: 300, count: 13 },
]

const DOMAINS: { values: number[]; mode: 'zero' | 'auto' }[] = [
  { values: [214, 96, 41, 18], mode: 'zero' },
  { values: [12, -8, 3, -15], mode: 'zero' },
  { values: [40, 40], mode: 'zero' },
  { values: [40, 40], mode: 'auto' },
  { values: [0, 0], mode: 'zero' },
  { values: [0], mode: 'auto' },
  { values: [-5, -5], mode: 'zero' },
  { values: [], mode: 'zero' },
  { values: [12, 19, 15], mode: 'auto' },
  { values: [Number.NaN, 4, Number.POSITIVE_INFINITY], mode: 'zero' },
]

const BANDS: { domain: string[]; width: number }[] = [
  { domain: ['Email', 'Chat', 'Phone', 'Social'], width: 300 },
  { domain: ['Mon'], width: 200 },
  { domain: [], width: 200 },
  { domain: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'], width: 333 },
  { domain: ['Q1', 'Q2'], width: 0 },
]

const THIN: [number, number][] = [
  [10, 4],
  [10, 1],
  [7, 3],
  [5, 10],
  [12, 5],
  [3, 2],
  [0, 3],
  [31, 6],
]

const rows = (...entries: Record<string, string | number | null>[]): ChartDatum[] => entries

const STACKS: { rows: ChartDatum[]; keys: string[]; mode: 'stacked' | 'percent' | 'diverging' }[] =
  [
    {
      rows: rows(
        { day: 'Mon', urgent: 4, high: 11, normal: 17 },
        { day: 'Tue', urgent: 6, high: null, normal: 21 },
      ),
      keys: ['urgent', 'high', 'normal'],
      mode: 'stacked',
    },
    {
      rows: rows({ a: 30, b: 50, c: 20 }, { a: 0, b: 0, c: 0 }, { a: 5, b: -5, c: null }),
      keys: ['a', 'b', 'c'],
      mode: 'percent',
    },
    {
      rows: rows(
        { q: 'Speed', sd: -9, d: -16, a: 31, sa: 14 },
        { q: 'Ease', sd: -4, d: 0, a: 38, sa: null },
      ),
      keys: ['d', 'sd', 'a', 'sa'],
      mode: 'diverging',
    },
    { rows: rows({ a: 3, b: -2 }, { a: -1, b: 4 }), keys: ['a', 'b'], mode: 'stacked' },
  ]

const SAMPLES: { sample: number[]; bins?: number }[] = [
  { sample: [1, 2, 2, 3, 3, 3, 4, 4, 5, 9] },
  { sample: [12, 18, 22, 25, 31, 33, 35, 41, 47, 52, 58, 64, 71, 88], bins: 5 },
  { sample: [40, 40, 40] },
  { sample: [0.12, 0.31, 0.33, 0.48, 0.52, 0.61, 0.77, 0.79, 0.95] },
  { sample: [5] },
  { sample: [] },
  { sample: [Number.NaN, 3, 7, Number.POSITIVE_INFINITY, 11] },
  { sample: [-3.2, -1.1, 0, 0.4, 2.8, 5.5, 6.1, 9.9, 10], bins: 3.7 },
  { sample: [100, 200, 300, 400, 500], bins: 0 },
  { sample: [0.001, 0.0012, 0.0019, 0.0024, 0.0031], bins: 4 },
]

const BIN_OF: [number, [number, number], number][] = [
  [0, [0, 10], 7],
  [10, [0, 10], 7],
  [4.9, [0, 10], 7],
  [40, [40, 40], 7],
  [-3, [0, 10], 7],
  [5, [0, 10], 1],
]

const SIGNED: [number, number][] = [
  [0, 10],
  [0.1, 10],
  [3.3, 10],
  [3.4, 10],
  [6.7, 10],
  [10, 10],
  [-10, 10],
  [-0.5, 10],
  [5, 0],
]

const SQRT: { extent: [number, number]; range: [number, number]; values: number[] }[] = [
  { extent: [1, 100], range: [4, 12], values: [1, 25, 50, 100] },
  { extent: [40, 40], range: [4, 12], values: [40] },
  { extent: [0, 9], range: [4, 12], values: [0, 1, 4, 9] },
]

const POINTS: (readonly [number, number] | null)[][] = [
  [
    [0, 100],
    [50, 40],
    [100, 60],
    [150, 10],
    [200, 80],
  ],
  [
    [0, 50],
    [60, 50],
  ],
  [[10, 10]],
  [[0, 80], [40, 20], null, [120, 30], [160, 90], [200, 40], null, [280, 70]],
  [
    [0, 10],
    [30, 10],
    [60, 10],
  ],
  [
    [0, 0],
    [20, 50],
    [20, 50],
    [40, 0],
  ],
]

const ARCS: {
  shares: number[]
  outer: number
  thickness: number
  gap: number
  corner: number
  minHit: number
}[] = [
  { shares: [0.5, 0.3, 0.2], outer: 100, thickness: 24, gap: 2, corner: 4, minHit: 24 },
  { shares: [1], outer: 80, thickness: 20, gap: 2, corner: 4, minHit: 24 },
  { shares: [0.62, 0.002, 0.378], outer: 90, thickness: 18, gap: 2, corner: 4, minHit: 24 },
  { shares: [0.25, 0.25, 0, 0.5], outer: 60, thickness: 30, gap: 0, corner: 0, minHit: 0 },
  { shares: [0.7, 0.3], outer: 120, thickness: 120, gap: 2, corner: 6, minHit: 24 },
]

const ANCHORS: {
  ticks: { key: string; at: number; label: string }[]
  length: number
  gap?: number
  keep: boolean
}[] = [
  {
    ticks: [
      { key: '0', at: 0, label: '0' },
      { key: '50', at: 75, label: '50' },
      { key: '100', at: 150, label: '100' },
      { key: '150', at: 225, label: '150' },
      { key: '200', at: 300, label: '200' },
    ],
    length: 300,
    gap: 12,
    keep: true,
  },
  {
    ticks: [
      { key: 'a', at: 10, label: 'Priya Raghunathan-Iyer' },
      { key: 'b', at: 40, label: 'Wei' },
      { key: 'c', at: 160, label: 'Sam' },
      { key: 'd', at: 190, label: 'Amara Okonkwo-Bell' },
    ],
    length: 200,
    gap: 12,
    keep: false,
  },
  {
    ticks: [
      { key: 'x', at: 2, label: 'Jan 5' },
      { key: 'y', at: 100, label: 'Feb 1' },
    ],
    length: 120,
    keep: false,
  },
]

/** A value, its format and the locale it is written in, `LOCALE` when none is named. */
const NUMBERS: [number, ValueFormat | undefined, string?][] = [
  [214, undefined],
  [1234.5678, undefined],
  [-0.0005, undefined],
  [0.1 + 0.2, undefined],
  [1234.5, { maximumFractionDigits: 0 }],
  [2.5, { maximumFractionDigits: 0 }],
  [0.125, { style: 'percent' }],
  [0.4567, { style: 'percent', maximumFractionDigits: 1 }],
  [1234.5, { style: 'currency', currency: 'USD' }],
  [-1234.5, { style: 'currency', currency: 'USD' }],
  [1158460, { style: 'currency', currency: 'JPY' }],
  [99.995, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }],
  [0, { style: 'compact' }],
  [999, { style: 'compact' }],
  [1000, { style: 'compact' }],
  [1234, { style: 'compact' }],
  [1250, { style: 'compact' }],
  [12345, { style: 'compact' }],
  [999999, { style: 'compact' }],
  [1500000, { style: 'compact' }],
  [-2500, { style: 'compact' }],
  [21900, { style: 'compact' }],
  [7.2e9, { style: 'compact' }],
  [1e12, { style: 'compact' }],
  [0.56, { style: 'compact' }],
  [123456, { style: 'compact', maximumFractionDigits: 0 }],
  [Number.NaN, undefined],
  // The currency's mark as `currencyDisplay` picks it, before and after the digits.
  [-1234.5, { style: 'currency', currency: 'CHF' }],
  [-1234.5, { style: 'currency', currency: 'EUR' }, 'de-DE'],
  [-1234.5, { style: 'currency', currency: 'EUR', currencyDisplay: 'code' }, 'de-DE'],
  [-1234.5, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' }, 'fr-FR'],
  [1234.5, { style: 'currency', currency: 'USD', currencyDisplay: 'code' }, 'ja-JP'],
  [1234.5, { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }, 'en-GB'],
  [1234.5, { style: 'currency', currency: 'AUD', currencyDisplay: 'narrowSymbol' }, 'en-GB'],
  [1234.5, { style: 'currency', currency: 'TWD', currencyDisplay: 'narrowSymbol' }],
  [1234.5, { style: 'currency', currency: 'BRL', currencyDisplay: 'narrowSymbol' }],
  [208.5, { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }, 'en-GB'],
]

const DATES: [string, 'day' | 'week' | 'month' | 'quarter' | 'year'][] = [
  ['2026-01-05', 'day'],
  ['2026-08-31', 'week'],
  ['2026-08-04', 'month'],
  ['2026-11-15', 'quarter'],
  ['2026-02-01', 'year'],
  ['2026-12-31', 'day'],
]

/** A paint as the role it names: `var(--pm-chart-1)` is `chart-1`. */
const role = (paint: string) => paint.replace(/^var\(--pm-(.*)\)$/, '$1')

const WEEKDAYS = rows(
  { day: 'Mon', opened: 32, resolved: 28 },
  { day: 'Tue', opened: 41, resolved: 39 },
  { day: 'Wed', opened: 37, resolved: 40 },
  { day: 'Thu', opened: 29, resolved: 31 },
  { day: 'Fri', opened: 22, resolved: 25 },
)
const PAIR = [
  { key: 'opened', label: 'Opened' },
  { key: 'resolved', label: 'Resolved' },
]
const PRIORITY = rows(
  { day: 'Mon', urgent: 4, high: 11, normal: 17, capacity: 36 },
  { day: 'Tue', urgent: 6, high: 14, normal: 21, capacity: 38 },
  { day: 'Wed', urgent: 3, high: null, normal: 22, capacity: null },
)
const AGENTS = rows(
  { agent: 'Priya Raghunathan-Iyer', tickets: 88 },
  { agent: 'Tomás Oyelaran', tickets: 74 },
  { agent: 'Wei Zhang', tickets: 61 },
)

/** BarChart's model at a measured box, for each form its spec names. */
const BARS: (Omit<BarChartInput, 'hidden'> & { hidden?: string[] })[] = [
  {
    data: rows(
      { channel: 'Email', tickets: 214 },
      { channel: 'Chat', tickets: 96 },
      { channel: 'Phone', tickets: 41 },
      { channel: 'Social', tickets: 18 },
    ),
    series: [{ key: 'tickets', label: 'Tickets' }],
    x: { key: 'channel', label: 'Channel' },
    y: { label: 'Tickets' },
    label: 'Tickets by channel',
    selectable: true,
    box: { width: 296, height: 198 },
  },
  {
    data: WEEKDAYS,
    series: PAIR,
    x: { key: 'day' },
    baseline: { value: 40, label: 'Target' },
    annotations: [
      { kind: 'band', from: 30, to: 35, label: 'Usual' },
      { kind: 'point', x: 'Wed', y: 44, label: 'Peak' },
    ],
    label: 'Opened and resolved',
    box: { width: 300, height: 200 },
  },
  {
    data: PRIORITY,
    series: [
      { key: 'urgent', label: 'Urgent' },
      { key: 'high', label: 'High', slot: 5 },
      { key: 'normal', label: 'Normal' },
    ],
    lines: [{ key: 'capacity', label: 'Capacity' }],
    mode: 'stacked',
    x: { key: 'day' },
    label: 'By priority',
    box: { width: 240, height: 180 },
  },
  {
    data: AGENTS,
    series: [{ key: 'tickets', label: 'Tickets', tone: 'danger' }],
    orientation: 'horizontal',
    x: { key: 'agent' },
    y: { format: { style: 'compact' } },
    label: 'By agent',
    box: { width: 200, height: 160 },
  },
  {
    data: rows(
      { q: 'Speed', sd: -9, d: -16, a: 31, sa: 14 },
      { q: 'Ease', sd: -4, d: -11, a: 38, sa: 17 },
    ),
    series: [
      { key: 'd', label: 'Disagree' },
      { key: 'sd', label: 'Strongly disagree' },
      { key: 'a', label: 'Agree' },
      { key: 'sa', label: 'Strongly agree' },
    ],
    mode: 'diverging',
    orientation: 'horizontal',
    x: { key: 'q' },
    label: 'Agreement',
    box: { width: 280, height: 120 },
  },
  {
    data: rows(
      { week: 'W31', delta: 12, trend: 6 },
      { week: 'W32', delta: -8, trend: 2 },
      { week: 'W33', delta: 3, trend: null },
      { week: 'W34', delta: -15, trend: -5 },
    ),
    series: [{ key: 'delta', label: 'Backlog change' }],
    lines: [{ key: 'trend', label: 'Trend' }],
    x: { key: 'week' },
    label: 'Backlog',
    box: { width: 260, height: 190 },
  },
  {
    data: WEEKDAYS.map((row, index) => ({ ...row, reopened: [4, 6, 3, 5, 2][index] ?? 0 })),
    series: [...PAIR, { key: 'reopened', label: 'Reopened' }],
    emphasis: 'resolved',
    mode: 'stacked',
    hidden: ['opened'],
    x: { key: 'day' },
    label: 'Emphasis and a hidden series',
    box: { width: 310, height: 210 },
  },
  {
    data: rows({ month: 'May', a: 18400, b: -200 }, { month: 'Jun', a: 21900, b: 300 }),
    series: [
      { key: 'a', label: 'A' },
      { key: 'b', label: 'B' },
    ],
    mode: 'stacked',
    x: { key: 'month' },
    y: { ticks: 3, domain: 'auto' },
    label: 'Mixed signs draw grouped',
    box: { width: 180, height: 140 },
  },
]

function barVector(input: (typeof BARS)[number]) {
  const model = barChartModel({
    ...input,
    locale: LOCALE,
    hidden: new Set(input.hidden ?? []),
  })
  const plot = model.plot
  return {
    input: { ...input, hidden: input.hidden ?? [] },
    drawn: model.drawn,
    painted: model.painted.map((entry) => [entry.key, role(entry.paint)]),
    visible: model.visible.map((entry) => entry.key),
    categories: model.categories,
    summary: model.summary,
    twin: model.twin,
    axes: model.axes,
    positions: model.positions,
    plot:
      plot === null
        ? null
        : {
            zero: plot.zero,
            grid: plot.grid.map((line) => line.d),
            zeroRule: plot.zeroRule,
            bands: plot.bands.map((band) => ({
              index: band.index,
              hit: band.hit,
              marks: band.marks.map((mark) => [mark.key, mark.series, mark.d, role(mark.paint)]),
            })),
            lines: plot.lines.map((line) => ({
              key: line.key,
              series: line.series,
              paint: role(line.paint),
              d: line.d,
              points: line.points.map((point) => [point.index, point.cx, point.cy]),
            })),
            wash: plot.wash,
            ink: plot.ink,
          },
  }
}

const CHANNELS = [
  { key: 'email', label: 'Email', value: 214 },
  { key: 'chat', label: 'Chat', value: 96 },
  { key: 'phone', label: 'Phone', value: 41 },
  { key: 'social', label: 'Social', value: 18 },
]

/** DonutChart's model and its readout at every segment, at a measured box. */
const DONUTS: DonutChartInput[] = [
  {
    segments: CHANNELS,
    center: { value: '369', label: 'Open tickets' },
    label: 'Open tickets by channel',
    selectable: true,
    box: { width: 312, height: 224 },
  },
  {
    segments: [
      ...CHANNELS.slice(0, 3),
      { key: 'social', label: 'Social', value: 0 },
      { key: 'fax', label: 'Fax', value: -3, slot: 7 },
    ],
    format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 },
    label: 'With a zero and a negative segment',
    box: { width: 200, height: 300 },
  },
  {
    segments: [{ key: 'all', label: 'All', value: 12 }],
    label: 'One segment',
    box: { width: 180, height: 140 },
  },
  {
    segments: [
      { key: 'self', label: 'Self-serve', value: 880 },
      { key: 'assisted', label: 'Assisted', value: 120 },
    ],
    label: 'Resolution path',
    box: { width: 40, height: 40 },
  },
]

function donutVector(input: DonutChartInput) {
  const model = donutChartModel({ ...input, locale: LOCALE })
  return {
    input,
    painted: model.painted.map((entry) => [entry.key, role(entry.paint)]),
    summary: model.summary,
    twin: model.twin,
    total: model.total,
    radius: model.radius,
    bearings: model.bearings,
    plot:
      model.plot === null
        ? null
        : {
            arcs: model.plot.arcs.map((arc) => [arc.index, arc.d, arc.hit, role(arc.paint)]),
            center: model.plot.center,
          },
    readouts: input.segments.map((_, index) => {
      const readout = donutChartReadout({ ...input, locale: LOCALE }, model, {
        index,
        series: null,
        active: true,
      })
      return {
        rows: readout.rows.map((row) => [row.key, row.label, row.value, role(row.paint)]),
        announcement: readout.announcement,
        tooltip:
          readout.tooltip === null
            ? null
            : { x: readout.tooltip.x, y: readout.tooltip.y, side: readout.tooltip.side },
      }
    }),
  }
}

const SPARKS: number[][] = [
  [42, 40, 41, 38, 35, 36, 33, 31, 32, 29, 27, 26],
  [12, 19],
  [5, 5, 5],
  [3, Number.NaN, 7, 6, Number.NaN],
  [7],
]

const JULY = Array.from({ length: 12 }, (_, index) => ({
  day: `2026-07-${String(index + 1).padStart(2, '0')}`,
  opened: [28, 34, 31, 45, 39, 22, 18][index % 7] ?? 30,
  resolved: index === 5 || index === 6 ? null : ([25, 30, 33, 41, 37, 20, 16][index % 7] ?? 28),
}))
const TEAMS_WEEKS = ['W27', 'W28', 'W29', 'W30'].map((week, index) => ({
  week,
  frontline: 46 - index * 2,
  billing: 62 - index,
}))

/** LineChart's model and its readout at every row, at a measured box. */
const LINES: (Omit<LineChartInput, 'hidden'> & { hidden?: string[] })[] = [
  {
    data: JULY,
    series: PAIR,
    x: { key: 'day', scale: 'time', label: 'Day' },
    label: 'Opened and resolved by day',
    box: { width: 300, height: 200 },
  },
  {
    data: JULY,
    series: [{ key: 'opened', label: 'Opened' }],
    x: { key: 'day' },
    variant: 'area',
    markers: true,
    curve: 'step',
    y: { domain: 'zero', format: { style: 'compact' } },
    baseline: { value: 30, label: 'Target' },
    selectable: true,
    label: 'Opened, stepped',
    box: { width: 280, height: 180 },
  },
  {
    data: TEAMS_WEEKS,
    series: [
      { key: 'frontline', label: 'Frontline' },
      { key: 'billing', label: 'Billing', tone: 'warning' },
    ],
    x: { key: 'week', label: 'Week' },
    emphasis: 'billing',
    label: 'By team',
    box: { width: 260, height: 160 },
  },
  {
    data: rows({ t: 0, v: 3 }, { t: 2.5, v: 7 }, { t: 5, v: null }, { t: 10, v: 4 }),
    series: [{ key: 'v', label: 'Value' }],
    x: { key: 't', scale: 'linear' },
    hidden: [],
    label: 'Linear x',
    box: { width: 240, height: 150 },
  },
  {
    data: rows(
      { month: '2026-03-01', tickets: 1840 },
      { month: '2026-04-01', tickets: 2110 },
      { month: '2026-05-01', tickets: 1975 },
      { month: '2026-06-01', tickets: 2260 },
    ),
    series: [{ key: 'tickets', label: 'Tickets' }],
    x: { key: 'month', format: { style: 'date', granularity: 'month' } },
    label: 'By month',
    box: { width: 300, height: 190 },
  },
  {
    // The endpoint sits a few points above its target: the end label would cover the
    // baseline's label, so the end labels drop and the baseline's label stays.
    data: rows(
      { day: '2026-07-01', missed: 12 },
      { day: '2026-07-02', missed: 9 },
      { day: '2026-07-03', missed: 8 },
      { day: '2026-07-04', missed: 7 },
      { day: '2026-07-05', missed: 6 },
    ),
    series: [{ key: 'missed', label: 'Missed' }],
    x: { key: 'day', scale: 'time' },
    y: { domain: 'zero' },
    baseline: { value: 5, label: 'Target: under 5' },
    label: 'Near its target',
    box: { width: 340, height: 120 },
  },
]

function lineVector(input: (typeof LINES)[number]) {
  const full = { ...input, locale: LOCALE, hidden: new Set(input.hidden ?? []) }
  const model = lineChartModel(full)
  const plot = model.plot
  return {
    input: { ...input, hidden: input.hidden ?? [] },
    kind: model.kind,
    painted: model.painted.map((entry) => [entry.key, role(entry.paint)]),
    categories: model.categories,
    domainValues: model.domainValues,
    summary: model.summary,
    twin: model.twin,
    axes: model.axes,
    positions: model.positions,
    plot:
      plot === null
        ? null
        : {
            grid: plot.grid.map((line) => line.d),
            zeroRule: plot.zeroRule,
            strokes: plot.strokes.map((stroke) => ({
              key: stroke.key,
              paint: role(stroke.paint),
              wash: stroke.wash,
              line: stroke.line,
              markers: stroke.markers.map((marker) => [marker.index, marker.cx, marker.cy]),
            })),
            endLabels: plot.endLabels,
            wash: plot.wash,
            ink: plot.ink,
          },
    readouts: input.data.map((_, index) => {
      const readout = lineChartReadout(full, model, { index, series: null, active: true })
      return {
        announcement: readout.announcement,
        tooltip:
          readout.tooltip === null
            ? null
            : { x: readout.tooltip.x, y: readout.tooltip.y, side: readout.tooltip.side },
        crosshair: readout.crosshair,
      }
    }),
    brush: model.kind === 'band' ? null : brushValues(input, model, input.data.length - 1, 1),
  }
}

/** AreaChart's model and its readout at every row, at a measured box. */
const AREAS: (Omit<AreaChartInput, 'hidden'> & { hidden?: string[] })[] = [
  {
    data: WEEKDAYS,
    series: PAIR,
    x: { key: 'day', label: 'Day' },
    baseline: { value: 60, label: 'Capacity' },
    label: 'Stacked',
    box: { width: 300, height: 200 },
  },
  {
    data: WEEKDAYS,
    series: PAIR,
    x: { key: 'day' },
    variant: 'percent',
    baseline: { value: 0.5, label: 'Not drawn' },
    selectable: true,
    label: 'Percent',
    box: { width: 280, height: 180 },
  },
  {
    data: rows(
      { week: 'W1', email: 210, chat: 96, phone: -4 },
      { week: 'W2', email: 218, chat: null, phone: 47 },
      { week: 'W3', email: 226, chat: null, phone: 53 },
      { week: 'W4', email: 234, chat: 111, phone: 41 },
    ),
    series: [
      { key: 'email', label: 'Email' },
      { key: 'chat', label: 'Chat' },
      { key: 'phone', label: 'Phone' },
    ],
    x: { key: 'week' },
    hidden: ['email'],
    label: 'A hole and a negative value',
    box: { width: 260, height: 170 },
  },
  {
    data: JULY.map((row) => ({ ...row, resolved: row.resolved ?? 0 })),
    series: PAIR,
    x: { key: 'day', scale: 'time' },
    y: { domain: 'auto' },
    label: 'Time',
    box: { width: 300, height: 190 },
  },
]

function areaVector(input: (typeof AREAS)[number]) {
  const full = { ...input, locale: LOCALE, hidden: new Set(input.hidden ?? []) }
  const model = areaChartModel(full)
  const plot = model.plot
  return {
    input: { ...input, hidden: input.hidden ?? [] },
    kind: model.kind,
    painted: model.painted.map((entry) => [entry.key, role(entry.paint)]),
    categories: model.categories,
    summary: model.summary,
    twin: model.twin,
    axes: model.axes,
    positions: model.positions,
    plot:
      plot === null
        ? null
        : {
            grid: plot.grid.map((line) => line.d),
            bands: plot.bands.map((band) => ({
              key: band.key,
              paint: role(band.paint),
              fill: band.fill,
              edge: band.edge,
            })),
            wash: plot.wash,
            ink: plot.ink,
          },
    readouts: input.data.map((_, index) => {
      const readout = areaChartReadout(full, model, { index, series: null, active: true })
      return {
        rows: readout.rows.map((row) => [row.key, row.value]),
        announcement: readout.announcement,
        crosshair: readout.crosshair,
      }
    }),
  }
}

/** A readout as the vectors hold it: its rows, its announcement and where its tooltip sits. */
function readoutOf(readout: {
  rows: { key: string; label: string; value: string; paint: string }[]
  announcement: string
  tooltip: { header?: string; x: number; y: number; side: string } | null
}) {
  return {
    rows: readout.rows.map((row) => [row.key, row.label, row.value, role(row.paint)]),
    announcement: readout.announcement,
    tooltip:
      readout.tooltip === null
        ? null
        : {
            header: readout.tooltip.header ?? null,
            x: readout.tooltip.x,
            y: readout.tooltip.y,
            side: readout.tooltip.side,
          },
  }
}

const HISTOGRAMS: HistogramInput[] = [
  {
    data: [1, 2, 2, 3, 3, 3, 4, 4, 5, 9, 12, 12.5],
    x: { label: 'Minutes' },
    label: 'Minutes to reply',
    selectable: true,
    box: { width: 300, height: 200 },
  },
  {
    data: [12, 18, 22, 25, 31, 33, 35, 41, 47, 52, 58, 64, 71, 88],
    bins: 5,
    x: { format: { style: 'currency', currency: 'USD' } },
    y: { label: 'Orders' },
    label: 'Order values',
    box: { width: 240, height: 160 },
  },
  { data: [40, 40, 40], label: 'Flat', box: { width: 200, height: 150 } },
]

const SCATTERS: (Omit<ScatterChartInput, 'hidden'> & { hidden?: string[] })[] = [
  {
    data: rows(
      { m: 2.4, csat: 4.6, t: 88 },
      { m: 5.1, csat: 4.1, t: 40 },
      { m: 7.9, csat: 3.5, t: 120 },
      { m: 3.3, csat: null, t: 60 },
      { m: 9.2, csat: 3.1, t: 20 },
    ),
    series: [{ key: 'csat', label: 'CSAT' }],
    x: { key: 'm', label: 'Minutes' },
    y: { label: 'Satisfaction' },
    bubble: { key: 't', label: 'Tickets' },
    annotations: [
      { kind: 'line', value: 4, label: 'Floor' },
      { kind: 'point', x: 5.1, y: 4.1, label: 'Median' },
    ],
    label: 'Handle time against satisfaction',
    selectable: true,
    box: { width: 300, height: 200 },
  },
  {
    data: rows(
      { d: '2026-07-01', a: 12, b: -3 },
      { d: '2026-07-09', a: 18, b: 5 },
      { d: '2026-07-20', a: 7, b: 9 },
    ),
    series: [
      { key: 'a', label: 'A' },
      { key: 'b', label: 'B' },
    ],
    x: { key: 'd', scale: 'time' },
    hidden: ['a'],
    label: 'Over time',
    box: { width: 260, height: 170 },
  },
]

const FUNNELS: FunnelChartInput[] = [
  {
    stages: [
      { key: 'opened', label: 'Opened', value: 1240 },
      { key: 'assigned', label: 'Assigned', value: 1180 },
      { key: 'replied', label: 'First reply', value: 1020 },
      { key: 'resolved', label: 'Resolved', value: 860 },
      { key: 'rated', label: 'Rated', value: 312 },
    ],
    label: 'Lifecycle',
    selectable: true,
    box: { width: 320, height: 224 },
  },
  {
    stages: [
      { key: 'a', label: 'Started the identity verification with a passport', value: 2048 },
      { key: 'b', label: 'Uploaded', value: 0 },
      { key: 'c', label: 'Approved', value: 1410 },
    ],
    format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 },
    label: 'Verification',
    box: { width: 200, height: 60 },
  },
]

const HEATMAPS: HeatmapInput[] = [
  {
    data: ['Mon', 'Tue', 'Wed'].flatMap((day, row) =>
      ['00–04', '04–08', '08–12', '12–16'].map((band, at) => ({
        band,
        day,
        tickets: row === 1 && at === 2 ? null : (row + 1) * (at + 2) * 3,
      })),
    ),
    x: { key: 'band', label: 'Hour' },
    y: { key: 'day', label: 'Day' },
    value: { key: 'tickets' },
    label: 'Volume',
    selectable: true,
    box: { width: 280, height: 150 },
  },
  {
    data: ['Mon', 'Tue'].flatMap((day, row) =>
      ['Morning', 'Evening', 'Night'].map((shift, at) => ({
        shift,
        day,
        delta: [-6, 0, 3, -1, 8, 2][row * 3 + at] ?? 0,
      })),
    ),
    x: { key: 'shift' },
    y: { key: 'day' },
    value: { key: 'delta', format: { style: 'compact' } },
    label: 'Delta',
    box: { width: 200, height: 120 },
  },
  {
    // Twelve rows 14.4px apart, a cell and a gap, each tall enough to hold its name.
    data: Array.from({ length: 12 }, (_, row) => `svc-${row + 1}`).flatMap((service, row) =>
      ['00', '06', '12', '18'].map((hour, at) => ({ hour, service, errors: (row + 1) * (at + 1) })),
    ),
    x: { key: 'hour' },
    y: { key: 'service' },
    value: { key: 'errors' },
    label: 'Errors',
    box: { width: 300, height: 171 },
  },
]

const RADARS: (Omit<RadarChartInput, 'hidden'> & { hidden?: string[] })[] = [
  {
    axes: [
      { key: 'a', label: 'First response' },
      { key: 'b', label: 'Resolution' },
      { key: 'c', label: 'CSAT' },
      { key: 'd', label: 'Escalation' },
      { key: 'e', label: 'Coverage' },
    ],
    data: rows(
      { agent: 4.5, team: 3.8 },
      { agent: 3.2, team: 3.6 },
      { agent: null, team: 4.1 },
      { agent: 2.9, team: 3.4 },
      { agent: 3.9, team: 3.7 },
    ),
    series: [
      { key: 'agent', label: 'Priya R.' },
      { key: 'team', label: 'Team median' },
    ],
    label: 'Coaching profile',
    selectable: true,
    box: { width: 300, height: 220 },
  },
  {
    axes: [
      { key: 'mon', label: 'Mon' },
      { key: 'wed', label: 'Wed' },
      { key: 'fri', label: 'Fri' },
    ],
    data: rows({ day: 0.92, night: 0.54 }, { day: 0.81, night: 0.4 }, { day: 0.88, night: 0.61 }),
    series: [
      { key: 'day', label: 'Day' },
      { key: 'night', label: 'Night' },
    ],
    format: { style: 'percent' },
    hidden: ['day'],
    label: 'Coverage',
    box: { width: 200, height: 200 },
  },
]

const TREEMAPS: TreemapInput[] = [
  {
    items: [
      { key: 'attachments', label: 'Attachments', value: 420 },
      { key: 'images', label: 'Inline images', value: 260 },
      { key: 'exports', label: 'Exports', value: 180 },
      { key: 'audit', label: 'Audit log', value: 90 },
      { key: 'avatars', label: 'Avatars', value: 50 },
      { key: 'trash', label: 'Trash', value: 0 },
    ],
    label: 'Storage',
    selectable: true,
    box: { width: 320, height: 224 },
  },
  {
    items: [
      {
        key: 'support',
        label: 'Support',
        value: 340,
        children: [
          { key: 'e', label: 'Email', value: 180 },
          { key: 'c', label: 'Chat', value: 120 },
          { key: 'p', label: 'Phone', value: 40 },
        ],
      },
      {
        key: 'billing',
        label: 'Billing',
        value: 100,
        children: [
          { key: 'e', label: 'Email', value: 90 },
          {
            key: 'c',
            label: 'Chat',
            value: 30,
            children: [{ key: 'x', label: 'Deep', value: 30 }],
          },
        ],
      },
      { key: 'partners', label: 'Partners', value: 35 },
    ],
    format: { style: 'compact' },
    label: 'By team',
    box: { width: 260, height: 180 },
  },
]

function histogramVector(input: HistogramInput) {
  const full = { ...input, locale: LOCALE }
  const model = histogramModel(full)
  return {
    input,
    bins: model.bins.map((bin) => [bin.from, bin.to, bin.count]),
    ranges: model.ranges,
    summary: model.summary,
    twin: model.twin,
    axes: model.axes,
    positions: model.positions,
    plot:
      model.plot === null
        ? null
        : {
            zero: model.plot.zero,
            grid: model.plot.grid.map((line) => line.d),
            bars: model.plot.bars.map((bar) => [bar.index, bar.hit, bar.d]),
            zeroRule: model.plot.zeroRule,
          },
    readouts: model.bins.map((_, index) =>
      readoutOf(histogramReadout(full, model, { index, series: null, active: true })),
    ),
  }
}

function scatterVector(input: (typeof SCATTERS)[number]) {
  const full = { ...input, locale: LOCALE, hidden: new Set(input.hidden ?? []) }
  const model = scatterChartModel(full)
  return {
    input: { ...input, hidden: input.hidden ?? [] },
    painted: model.painted.map((entry) => [entry.key, role(entry.paint)]),
    categories: model.categories,
    summary: model.summary,
    twin: model.twin,
    axes: model.axes,
    points: model.points,
    plot:
      model.plot === null
        ? null
        : {
            grid: model.plot.grid.map((line) => line.d),
            zero: model.plot.zero.map((line) => line.d),
            groups: model.plot.groups.map((group) => ({
              key: group.key,
              series: group.series,
              paint: role(group.paint),
              dots: group.dots.map((dot) => [dot.index, dot.cx, dot.cy, dot.r]),
            })),
            wash: model.plot.wash,
            ink: model.plot.ink,
          },
    readouts: model.visible.flatMap((_, series) =>
      input.data.map((__, index) =>
        readoutOf(scatterChartReadout(full, model, { index, series, active: true })),
      ),
    ),
  }
}

function funnelVector(input: FunnelChartInput) {
  const full = { ...input, locale: LOCALE }
  const model = funnelChartModel(full)
  return {
    input,
    paint: role(model.paint),
    summary: model.summary,
    twin: model.twin,
    shares: model.shares,
    rates: model.rates,
    positions: model.positions,
    ends: model.ends,
    plot:
      model.plot === null
        ? null
        : {
            start: model.plot.start,
            labelWidth: model.plot.labelWidth,
            bars: model.plot.bars.map((bar) => [bar.index, bar.d, bar.hit]),
            labels: model.plot.labels,
            values: model.plot.values,
            steps: model.plot.steps,
          },
    readouts: input.stages.map((_, index) =>
      readoutOf(funnelChartReadout(full, model, { index, series: null, active: true })),
    ),
  }
}

function heatmapVector(input: HeatmapInput) {
  const full = { ...input, locale: LOCALE }
  const model = heatmapModel(full)
  return {
    input,
    columns: model.columns,
    rows: model.rows,
    summary: model.summary,
    legend: model.legend,
    scale: model.scale,
    twin: model.twin,
    axes: model.axes,
    plot:
      model.plot === null
        ? null
        : {
            cells: model.plot.cells.map((cell) => [
              cell.column,
              cell.row,
              cell.x,
              cell.y,
              cell.width,
              cell.height,
              role(cell.paint),
            ]),
            hits: model.plot.hits.map((hit) => [hit.x, hit.y, hit.width, hit.height]),
          },
    readouts: model.rows.flatMap((_, row) =>
      model.columns.map((__, index) =>
        readoutOf(heatmapReadout(full, model, { index, series: row, active: true })),
      ),
    ),
  }
}

function radarVector(input: (typeof RADARS)[number]) {
  const full = { ...input, locale: LOCALE, hidden: new Set(input.hidden ?? []) }
  const model = radarChartModel(full)
  const plot = model.plot
  return {
    input: { ...input, hidden: input.hidden ?? [] },
    painted: model.painted.map((entry) => [entry.key, role(entry.paint)]),
    summary: model.summary,
    twin: model.twin,
    positions: model.positions,
    plot:
      plot === null
        ? null
        : {
            radius: plot.radius,
            top: plot.top,
            angles: plot.angles,
            grid: plot.grid.map((line) => line.d),
            profiles: plot.profiles.map((profile) => ({
              key: profile.key,
              series: profile.series,
              paint: role(profile.paint),
              d: profile.d,
            })),
            labels: plot.labels,
          },
    readouts: model.visible.flatMap((_, series) =>
      input.axes.map((__, index) =>
        readoutOf(radarChartReadout(full, model, { index, series, active: true })),
      ),
    ),
  }
}

function treemapVector(input: TreemapInput) {
  const full = { ...input, locale: LOCALE }
  const model = treemapModel(full)
  return {
    input,
    grouped: model.grouped,
    painted: model.painted.map((entry) => [entry.key, role(entry.paint)]),
    summary: model.summary,
    twin: model.twin,
    total: model.total,
    leaves: model.leaves.map((leaf) => [
      leaf.key,
      leaf.label,
      leaf.value,
      leaf.group ?? null,
      role(leaf.fill),
    ]),
    plot:
      model.plot === null
        ? null
        : {
            tiles: model.plot.tiles.map((tile) => ({
              index: tile.index,
              rect: tile.rect,
              paint: tile.paint,
              hit: tile.hit,
              fill: role(tile.fill),
              plate: tile.plate,
            })),
          },
    readouts: model.leaves.map((_, index) =>
      readoutOf(treemapReadout(full, model, { index, series: null, active: true })),
    ),
  }
}

/** Every vector, as the file holds it. */
export function chartVectors(): Record<string, unknown> {
  const zone = process.env.TZ
  process.env.TZ = 'UTC'
  try {
    return {
      format: 'polymorph-chart-vectors/1',
      written:
        'node packages/native/bin/chart-vectors.js; held by packages/native/src/chart-vectors.test.ts',
      ticks: TICKS.map(([start, stop, count]) => {
        const scale = continuousScale('linear', [start, stop], [0, 1], count)
        return { start, stop, count, ticks: scale.ticks, nice: scale.domain }
      }),
      linear: LINEAR.map(({ domain, range, count }) => {
        const scale = continuousScale('linear', domain, range, count)
        const samples = [domain[0], domain[1], (domain[0] + domain[1]) / 2, ...scale.ticks]
        return {
          domain,
          range,
          count,
          nice: scale.domain,
          ticks: scale.ticks,
          step: scale.step,
          at: samples.map((value) => [value, scale.at(value)]),
          invert: [range[0], range[1], (range[0] + range[1]) / 3].map((px) => [
            px,
            scale.invert(px),
          ]),
        }
      }),
      time: TIMES.map(({ from, to, width, count }) => {
        const domain: [number, number] = [day(from), day(to)]
        const scale = continuousScale('time', domain, [0, width], count)
        return {
          domain,
          width,
          count,
          nice: scale.domain,
          ticks: scale.ticks,
          step: scale.step,
          at: [domain[0], domain[1]].map((time) => [time, scale.at(time)]),
        }
      }),
      valueDomain: DOMAINS.map(({ values, mode }) => ({
        values: values.map((value) => (Number.isFinite(value) ? value : String(value))),
        mode,
        domain: valueDomain(values, mode),
      })),
      band: BANDS.map(({ domain, width }) => {
        const scale = bandXScale(domain, width)
        return {
          domain,
          width,
          bandwidth: scale.bandwidth,
          starts: domain.map((value) => scale.start(value) ?? null),
          at: [-5, 0, width / 3, width / 2, width, width + 10].map((px) => [
            px,
            scale.at(px) ?? null,
          ]),
        }
      }),
      thin: THIN.map(([count, max]) => ({
        count,
        max,
        kept: thinLabels(
          Array.from({ length: count }, (_, index) => index),
          max,
        ),
      })),
      stack: STACKS.map(({ rows, keys, mode }) => ({
        rows,
        keys,
        mode,
        layers: stackSegments(rows, keys, mode).map((layer) =>
          layer.map((segment) => [segment.from, segment.to, segment.present]),
        ),
      })),
      bins: SAMPLES.map(({ sample, bins }) => ({
        sample: sample.map((value) => (Number.isFinite(value) ? value : String(value))),
        bins: bins ?? null,
        result: binSample(sample, bins).map((entry) => [entry.from, entry.to, entry.count]),
      })),
      binOf: BIN_OF.map(([value, extent, count]) => ({
        value,
        extent,
        count,
        bin: binOf(value, extent, count),
      })),
      signedBinOf: SIGNED.map(([value, amplitude]) => ({
        value,
        amplitude,
        arm: signedBinOf(value, amplitude),
      })),
      sqrt: SQRT.map(({ extent, range, values }) => {
        const radius = sqrtRadiusScale(extent, range)
        return { extent, range, values: values.map((value) => [value, radius(value)]) }
      }),
      paths: POINTS.flatMap((points) => {
        const maybe = points.map((point) => (point === null ? null : { x: point[0], y: point[1] }))
        return (['monotone', 'linear', 'step'] as const).flatMap((curve) => [
          { kind: 'line', points, curve, d: linePath(maybe, curve) },
          { kind: 'area', points, curve, baseline: 100, d: areaPath(maybe, 100, curve) },
        ])
      }),
      arcs: ARCS.map(({ shares, outer, thickness, gap, corner, minHit }) => ({
        shares,
        outer,
        thickness,
        gap,
        corner,
        minHit,
        arcs: ringArcs(
          shares.map((share, index) => ({ key: String(index), share })),
          { outerRadius: outer, thickness, gapPx: gap, cornerRadius: corner, minHitPx: minHit },
        ).map((arc) => ({ mid: arc.midAngle, d: arc.d, hit: arc.hit })),
      })),
      anchors: ANCHORS.map(({ ticks, length, gap, keep }) => ({
        ticks,
        length,
        gap: gap ?? null,
        keep,
        result: anchorAtEnds(ticks, length, gap, keep).map((tick) => ({
          key: tick.key,
          label: tick.label,
          align: tick.align ?? null,
        })),
      })),
      numbers: NUMBERS.map(([value, format, locale]) => ({
        value: Number.isFinite(value) ? value : String(value),
        format: format ?? null,
        locale: locale ?? LOCALE,
        text: formatValue(value, format, locale ?? LOCALE),
      })),
      dates: DATES.map(([iso, granularity]) => ({
        iso,
        granularity,
        text: formatValue(iso, { style: 'date', granularity }, LOCALE),
      })),
      models: {
        bar: BARS.map(barVector),
        donut: DONUTS.map(donutVector),
        line: LINES.map(lineVector),
        area: AREAS.map(areaVector),
        histogram: HISTOGRAMS.map(histogramVector),
        scatter: SCATTERS.map(scatterVector),
        funnel: FUNNELS.map(funnelVector),
        heatmap: HEATMAPS.map(heatmapVector),
        radar: RADARS.map(radarVector),
        treemap: TREEMAPS.map(treemapVector),
        sparkline: SPARKS.map((data) => {
          const drawing = sparklineGeometry(data)
          return {
            data: data.map((value) => (Number.isFinite(value) ? value : String(value))),
            d: drawing?.d ?? null,
            end: drawing?.end ?? null,
          }
        }),
      },
    }
  } finally {
    if (zone === undefined) delete process.env.TZ
    else process.env.TZ = zone
  }
}

/** The file's text: the vectors as JSON, two-space indented, with a closing newline. */
export function chartVectorsText(): string {
  return `${JSON.stringify(chartVectors(), null, 2)}\n`
}
