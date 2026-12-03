import { describe, expect, it } from 'vitest'

import {
  brushSpan,
  brushValues,
  lineChartModel,
  lineChartReadout,
  lineChartSelection,
  syncIndexOf,
  syncValueAt,
  type LineChartInput,
} from './line-chart'
import { ESTIMATED_AXIS_TEXT_PX, LABEL_GAP_PX } from './cartesian'
import { estimateTextWidth } from './geometry'
import { readingView } from './reading'
import type { ChartDatum } from './types'

/**
 * LineChart's model, without a framework: what the React member and every
 * described member draw. The members' own tests cover the DOM; these cover the
 * rules the model decides: the gap, the domain, the end labels, the warnings,
 * each row's x-domain value, the readout's words and the crosshair, the
 * selection, the brush's span and committed pair, and what the sync group sends
 * and receives.
 */

const DAYS: ChartDatum[] = [
  { day: '2026-07-01', opened: 28, resolved: 25 },
  { day: '2026-07-02', opened: 34, resolved: 30 },
  { day: '2026-07-03', opened: 31, resolved: 33 },
]

const PAIR = [
  { key: 'opened', label: 'Opened' },
  { key: 'resolved', label: 'Resolved' },
]

const BOX = { width: 400, height: 200 }

const input = (over: Partial<LineChartInput> = {}): LineChartInput => ({
  data: DAYS,
  series: PAIR,
  x: { key: 'day', scale: 'time' },
  label: 'Tickets',
  locale: 'en-US',
  box: BOX,
  ...over,
})

const read = (index: number | null, count = DAYS.length) =>
  readingView({ index, series: null }, count)

describe('lineChartModel', () => {
  it('anchors the first and last x labels at the plot’s ends, and leaves the y axis centred', () => {
    const model = lineChartModel(input())
    const x = model.axes?.x ?? []
    expect(x[0]?.at).toBeCloseTo(0, 6)
    expect(x.at(-1)?.at).toBeCloseTo(BOX.width, 6)
    expect(x[0]?.align).toBe('start')
    expect(x.at(-1)?.align).toBe('end')
    expect(x.slice(1, -1).every((tick) => tick.align === undefined)).toBe(true)
    expect(model.axes?.y.every((tick) => tick.align === undefined)).toBe(true)
  })

  it('draws one stroke per visible series, and nothing before the measurement', () => {
    const model = lineChartModel(input())
    expect(model.plot?.strokes.map((stroke) => stroke.key)).toEqual(['opened', 'resolved'])
    expect(model.plot?.strokes[0]?.paint).toBe(model.painted[0]?.paint)
    expect(model.plot?.strokes[0]?.wash).toBeNull()
    expect(model.plot?.strokes[0]?.markers).toEqual([])
    expect(model.state).toBe('ready')
    expect(model.legend).toBe(true)

    const unmeasured = lineChartModel(input({ box: null }))
    expect(unmeasured.plot).toBeNull()
    expect(unmeasured.axes).toBeNull()
    expect(unmeasured.twin.rows).toHaveLength(3)
  })

  it('breaks a stroke at a gap and at a row with no x position, and puts no marker there', () => {
    const model = lineChartModel(
      input({
        data: [
          { day: '2026-07-01', opened: 28 },
          { day: 'not-a-date', opened: 30 },
          { day: '2026-07-03', opened: 31 },
          { day: '2026-07-04', opened: null },
          { day: '2026-07-05', opened: 33 },
        ],
        series: [{ key: 'opened', label: 'Opened' }],
        markers: true,
      }),
    )
    const stroke = model.plot?.strokes[0]
    expect(stroke?.line.match(/M/g)).toHaveLength(3)
    expect(stroke?.markers.map((marker) => marker.index)).toEqual([0, 2, 4])
    expect(model.positions[1]).toBeNull()
    expect(model.domainValues[1]).toBeNull()
  })

  it('washes the area variant to the domain floor and steps on request', () => {
    const area = lineChartModel(input({ variant: 'area' }))
    expect(area.plot?.strokes.every((stroke) => stroke.wash !== null)).toBe(true)
    const stepped = lineChartModel(input({ curve: 'step' }))
    expect(stepped.plot?.strokes[0]?.line).not.toContain('C')
    expect(lineChartModel(input()).plot?.strokes[0]?.line).toContain('C')
  })

  it('fits the domain to the data, draws the zero rule only when zero is in view', () => {
    const fitted = lineChartModel(input())
    expect(fitted.plot?.zeroRule).toBeNull()
    expect(fitted.axes?.y.some((tick) => tick.label === '0')).toBe(false)

    const anchored = lineChartModel(input({ y: { domain: 'zero' } }))
    expect(anchored.plot?.zeroRule).not.toBeNull()
    expect(anchored.axes?.y[0]?.label).toBe('0')
  })

  it('refits to the series that remain, and keeps the full domain with every series hidden', () => {
    const data: ChartDatum[] = [
      { day: '2026-07-01', opened: 400, resolved: 8 },
      { day: '2026-07-02', opened: 440, resolved: 10 },
    ]
    const top = (hidden: string[]) =>
      Math.max(
        ...(lineChartModel(input({ data, hidden: new Set(hidden) })).axes?.y ?? []).map((tick) =>
          Number(tick.label.replace(/\D/g, '')),
        ),
      )
    expect(top(['opened'])).toBeLessThan(top([]))
    expect(top(['opened', 'resolved'])).toBe(top([]))

    const hidden = lineChartModel(input({ data, hidden: new Set(['opened']) }))
    expect(hidden.visible.map((entry) => entry.key)).toEqual(['resolved'])
    // The twin never hides data.
    expect(hidden.twin.columns.map((column) => column.label)).toContain('Opened')
  })

  it('labels each endpoint, and drops every end label when two would collide', () => {
    const apart = lineChartModel(input())
    expect(apart.plot?.endLabels.map((end) => end.text)).toEqual(['31', '33'])
    expect(apart.plot?.endLabels[0]?.x).toBe(BOX.width)

    const close = lineChartModel(
      input({
        data: [
          { day: '2026-07-01', opened: 10, resolved: 90 },
          { day: '2026-07-02', opened: 50, resolved: 50.5 },
        ],
      }),
    )
    expect(close.plot?.endLabels).toEqual([])
  })

  it('draws an end label below an endpoint that has no room above it in the plot', () => {
    // The last value is the top of the domain, so the endpoint is at the plot's top edge and
    // the svg would cut a label drawn above it.
    const one = [{ key: 'opened', label: 'Opened' }]
    const rising = lineChartModel(
      input({
        series: one,
        data: [
          { day: '2026-07-01', opened: 20 },
          { day: '2026-07-02', opened: 60 },
          { day: '2026-07-03', opened: 100 },
        ],
      }),
    )
    const top = rising.plot?.endLabels[0]
    expect(top?.text).toBe('100')
    // Below the endpoint, with the whole of the text's height inside the plot.
    expect(top?.y).toBeGreaterThan(12)
    expect(top?.y).toBeLessThan(BOX.height / 4)

    // With room, the label is above its endpoint: the domain is 50 to 100, and 75 is halfway.
    const settling = lineChartModel(
      input({
        series: one,
        data: [
          { day: '2026-07-01', opened: 100 },
          { day: '2026-07-02', opened: 50 },
          { day: '2026-07-03', opened: 75 },
        ],
      }),
    )
    expect(settling.plot?.endLabels[0]?.y).toBeCloseTo(BOX.height / 2 - 6)
  })

  it('drops every end label when one drawn below its endpoint meets the next', () => {
    // The domain is 0 to 100, so the endpoints are 24px apart, which is room for two labels
    // drawn above them. The first has no room above and is drawn below, where the second is.
    const model = lineChartModel(
      input({
        data: [
          { day: '2026-07-01', opened: 20, resolved: 10 },
          { day: '2026-07-02', opened: 100, resolved: 88 },
        ],
      }),
    )
    expect(model.plot?.endLabels).toEqual([])
  })

  it('drops the end labels where one would cover a baseline’s label, which stays', () => {
    // One series in a short plot whose last point sits just under its target, at the plot's top:
    // the target's label is below its rule, where the end label would be.
    const one = [{ key: 'rate', label: 'No-shows' }]
    const chart = (rates: number[], target: number) =>
      lineChartModel(
        input({
          series: one,
          data: rates.map((rate, index) => ({ day: `2026-07-0${index + 1}`, rate })),
          y: { domain: 'zero', format: { style: 'percent', maximumFractionDigits: 1 } },
          baseline: { value: target, label: 'Target: under 5%' },
          box: { width: 340, height: 120 },
        }),
      )

    const near = chart([0.01, 0.02, 0.03, 0.035, 0.042], 0.05)
    expect(near.plot?.ink?.labels.map((label) => label.text)).toEqual(['Target: under 5%'])
    expect(near.plot?.endLabels).toEqual([])

    // A line or more apart, both are drawn.
    const far = chart([0.12, 0.09, 0.08, 0.07, 0.055], 0.02)
    expect(far.plot?.ink?.labels.map((label) => label.text)).toEqual(['Target: under 5%'])
    expect(far.plot?.endLabels.map((end) => end.text)).toEqual(['5.5%'])
  })

  it('draws an annotation’s label clear of the line: below its rule, or at the plot’s start', () => {
    const one = [{ key: 'rate', label: 'No-shows' }]
    const chart = (rates: number[]) =>
      lineChartModel(
        input({
          series: one,
          data: rates.map((rate, index) => ({ day: `2026-07-0${index + 1}`, rate })),
          y: { domain: 'zero', format: { style: 'percent', maximumFractionDigits: 1 } },
          baseline: { value: 0.05, label: 'Target: under 5%' },
          box: { width: 340, height: 120 },
        }),
      )
    // The domain is 0% to 12%, so the rule is at 70px.
    const rule = 120 * (1 - 0.05 / 0.12)

    // The line ends just above the target, where the label would be: it is below the rule.
    const above = chart([0.12, 0.09, 0.08, 0.07, 0.055]).plot?.ink?.labels[0]
    expect(above).toMatchObject({ x: 340, anchor: 'end' })
    expect(above?.y).toBeGreaterThan(rule + 12)

    // The line crosses the rule at the plot's end, so the label is at its start, above the rule.
    const across = chart([0.12, 0.09, 0.08, 0.06, 0.045]).plot?.ink?.labels[0]
    expect(across).toMatchObject({ x: 0, anchor: 'start' })
    expect(across?.y).toBeLessThan(rule)
  })

  it('draws no label where it has no clear place, keeps its rule, and reads it at every row', () => {
    // A line that crosses its target at every row leaves the label no place in the plot.
    const zigzag = [28, 34, 26, 36, 24, 38, 22, 40].map((opened, index) => ({
      day: `2026-07-0${index + 1}`,
      opened,
    }))
    const chart = input({
      data: zigzag,
      series: [{ key: 'opened', label: 'Opened' }],
      baseline: { value: 30, label: 'Target' },
      box: { width: 280, height: 160 },
    })
    const model = lineChartModel(chart)
    expect(model.plot?.ink?.rules).toHaveLength(1)
    expect(model.plot?.ink?.labels).toEqual([])
    expect(model.plot?.ink?.unlabelled).toEqual(['baseline'])
    const readout = lineChartReadout(chart, model, read(2, zigzag.length))
    expect(readout.announcement).toBe('Jul 3: Opened 26, Target 30')
    expect(readout.tooltip?.rows.map((row) => [row.label, row.value])).toEqual([
      ['Opened', '26'],
      ['Target', '30'],
    ])
  })

  it('draws a point’s label above it, or at the plot’s top over it, and reads one with no place at its row', () => {
    const paired = input({
      data: [
        { day: '2026-07-01', opened: 26, resolved: 21 },
        { day: '2026-07-02', opened: 27, resolved: 22 },
        { day: '2026-07-03', opened: 26, resolved: 21 },
      ],
      y: { domain: 'zero' },
    })
    const point = (y: number) =>
      lineChartModel({
        ...paired,
        annotations: [{ kind: 'point', x: '2026-07-02', y, label: 'Peak' }],
      }).plot?.ink
    // Under both lines, the label is above its point.
    const under = point(10)
    expect(under?.labels[0]?.anchor).toBe('middle')
    expect(under?.labels[0]?.y).toBeLessThan(under?.marks[0]?.cy ?? 0)
    // Between them, above and below it are the lines, so the label is at the plot's top.
    expect(point(23.5)?.labels[0]).toMatchObject({ x: BOX.width / 2, y: 12, anchor: 'middle' })

    // A label wider than the plot has no place, and is read at the point's row only.
    const narrow = input({
      series: [{ key: 'opened', label: 'Opened' }],
      annotations: [{ kind: 'point', x: '2026-07-02', y: 34, label: 'Launch' }],
      box: { width: 40, height: 200 },
    })
    const model = lineChartModel(narrow)
    expect(model.plot?.ink?.labels).toEqual([])
    expect(model.plot?.ink?.marks).toHaveLength(1)
    expect(lineChartReadout(narrow, model, read(1)).announcement).toBe(
      'Jul 2: Opened 34, Launch 34',
    )
    expect(lineChartReadout(narrow, model, read(0)).announcement).toBe('Jul 1: Opened 28')
  })

  it('warns once per unlawful use, naming the alternative', () => {
    const banded = lineChartModel(
      input({
        data: [
          { week: 'W29', minutes: 38 },
          { week: 'W30', minutes: 35 },
        ],
        series: [{ key: 'minutes', label: 'Minutes' }],
        x: { key: 'week' },
        brushable: true,
        syncId: 'pair',
        emphasis: 'missing',
      }),
    )
    expect(banded.warnings).toHaveLength(3)
    expect(banded.warnings[0]).toContain('missing')
    expect(banded.warnings[1]).toContain('continuum')
    expect(banded.warnings[2]).toContain('Not synced')
    expect(banded.brushOn).toBe(false)
    expect(banded.syncGroup).toBeUndefined()
    expect(banded.domainValues).toEqual([null, null])

    const timed = lineChartModel(input({ brushable: true, syncId: 'pair' }))
    expect(timed.warnings).toEqual([])
    expect(timed.brushOn).toBe(true)
    expect(timed.syncGroup).toBe('pair')
    // A date-only string is a calendar date at local midnight.
    expect(timed.domainValues[0]).toBe(new Date(2026, 6, 1).getTime())
  })

  it('says the plot responds to Enter only when it is selectable', () => {
    expect(lineChartModel(input()).summary).not.toContain('Enter or Space selects')
    expect(lineChartModel(input({ selectable: true })).summary).toContain('Enter or Space selects')
  })
})

describe('lineChartReadout', () => {
  it('reads every series at the position, with a crosshair and a tooltip', () => {
    const model = lineChartModel(input())
    const readout = lineChartReadout(input(), model, read(0))
    expect(readout.announcement).toMatch(/^Jul.*: Opened 28, Resolved 25$/)
    expect(readout.rows.map((row) => row.value)).toEqual(['28', '25'])
    expect(readout.crosshair).toMatch(/^M/)
    expect(readout.tooltip?.side).toBe('end')
    expect(readout.tooltip?.y).toBe(BOX.height / 2)
    expect(readout.tooltip?.indicator).toBe('dot')

    // Past the halfway mark the tooltip opens inward.
    expect(lineChartReadout(input(), model, read(2)).tooltip?.side).toBe('start')
  })

  it('reads nothing at rest, and says no data for a gap', () => {
    const model = lineChartModel(input())
    expect(lineChartReadout(input(), model, read(null))).toEqual({
      rows: [],
      announcement: '',
      tooltip: null,
      crosshair: null,
    })
    const gapped = input({
      data: [
        { day: '2026-07-01', opened: 28 },
        { day: '2026-07-02', opened: null },
      ],
      series: [{ key: 'opened', label: 'Opened' }],
    })
    const readout = lineChartReadout(gapped, lineChartModel(gapped), read(1, 2))
    expect(readout.announcement).toContain('Opened No data')
  })

  it('keeps the announcement and the crosshair without the tooltip, and hides the label', () => {
    const model = lineChartModel(input())
    const off = lineChartReadout(input({ tooltip: false }), model, read(0))
    expect(off.tooltip).toBeNull()
    expect(off.crosshair).not.toBeNull()
    expect(off.announcement).toContain('Opened 28')

    const bare = lineChartReadout(input({ tooltip: { hideLabel: true } }), model, read(0))
    expect(bare.tooltip?.header).toBeUndefined()
    expect(bare.tooltip?.rows).toHaveLength(2)
  })

  it('draws no tooltip when every series is hidden', () => {
    const hidden = input({ hidden: new Set(['opened', 'resolved']) })
    const readout = lineChartReadout(hidden, lineChartModel(hidden), read(0))
    expect(readout.tooltip).toBeNull()
    expect(readout.crosshair).not.toBeNull()
  })
})

describe('lineChartSelection', () => {
  it('reports the row at the live position, or nothing at rest', () => {
    const model = lineChartModel(input())
    expect(lineChartSelection(input(), model, { index: 1, series: null })).toEqual({
      index: 1,
      datum: DAYS[1],
    })
    expect(lineChartSelection(input(), model, { index: null, series: null })).toBeNull()
    expect(lineChartSelection(input(), model, { index: 9, series: null })).toBeNull()
  })
})

describe('the brush over a continuous x', () => {
  it('spans the two rows on the plot, and nothing for a row with no position', () => {
    const model = lineChartModel(input())
    const span = brushSpan(model, { anchor: 2, edge: 0, committed: false })
    expect(span?.from).toBe(model.positions[2])
    expect(span?.to).toBe(model.positions[0])
    expect(span?.height).toBe(BOX.height)
    expect(brushSpan(model, null)).toBeNull()
    expect(
      brushSpan(lineChartModel(input({ box: null })), { anchor: 0, edge: 1, committed: false }),
    ).toBeNull()

    const garbled = lineChartModel(
      input({
        data: [
          { day: '2026-07-01', opened: 1 },
          { day: 'not-a-date', opened: 2 },
        ],
      }),
    )
    expect(brushSpan(garbled, { anchor: 0, edge: 1, committed: false })).toBeNull()
  })

  it('commits the rows’ ISO strings on a time x and their numbers on a linear x, sorted', () => {
    const timed = lineChartModel(input())
    expect(brushValues(input(), timed, 2, 0)).toEqual(['2026-07-01', '2026-07-03'])

    const linear = input({
      data: [
        { minute: 20, opened: 4 },
        { minute: 0, opened: 6 },
        { minute: 10, opened: 5 },
      ],
      series: [{ key: 'opened', label: 'Opened' }],
      x: { key: 'minute', scale: 'linear' },
    })
    expect(brushValues(linear, lineChartModel(linear), 0, 1)).toEqual([0, 20])
  })
})

describe('the sync group', () => {
  const garbled = input({
    data: [
      { day: '2026-07-01', opened: 1 },
      { day: 'not-a-date', opened: 2 },
      { day: '2026-07-08', opened: 3 },
    ],
  })

  it('sends a row’s x-domain value, null at rest, and nothing for a row with no x position', () => {
    const model = lineChartModel(garbled)
    expect(syncValueAt(model, 0)).toBe(new Date(2026, 6, 1).getTime())
    expect(syncValueAt(model, null), 'no reading clears the group').toBeNull()
    expect(syncValueAt(model, 1), 'an unplaced row sends nothing').toBeUndefined()
    expect(syncValueAt(model, 9)).toBeUndefined()
  })

  it('puts a received value on this chart’s nearest row, and clears on null', () => {
    const model = lineChartModel(garbled)
    // Two days after the first row is nearer to it than to the row a week later.
    expect(syncIndexOf(model, new Date(2026, 6, 3).getTime())).toBe(0)
    expect(syncIndexOf(model, new Date(2026, 6, 6).getTime())).toBe(2)
    expect(syncIndexOf(model, null)).toBeNull()

    const banded = lineChartModel(input({ x: { key: 'day', scale: 'band' } }))
    expect(syncIndexOf(banded, 0), 'a band x has no row to put it on').toBeUndefined()
  })
})

/** `y.label` names the measure every line is in, said once in the summary. */
describe('the measure', () => {
  it('says y.label once in the summary sentence, and not at a reading position', () => {
    const named = input({ y: { label: 'Tickets opened' } })
    const model = lineChartModel(named)
    expect(model.summary).toBe(
      'Tickets showing Opened and Resolved, 3 points. Values: Tickets opened. The same data is available as a table.',
    )
    const plain = lineChartModel(input())
    expect(lineChartReadout(named, model, read(1)).announcement).toBe(
      lineChartReadout(input(), plain, read(1)).announcement,
    )
  })
})

/**
 * A time axis whose step is under a day labels its ticks by the clock, never finer than its rows,
 * and a row names its day and its time. Times are written without an offset, so they are read
 * in the test's own time zone and the clock reads what they say.
 */
describe('a time axis under a day', () => {
  /** A local time on 3 December 2026, or on `day`, `minutes` after midnight and `seconds` past the minute. */
  const at = (minutes: number, seconds = 0, day = 3) => {
    const clock = (value: number) => String(value).padStart(2, '0')
    return `2026-12-${clock(day)}T${clock(Math.floor(minutes / 60))}:${clock(minutes % 60)}:${clock(seconds)}`
  }

  const timed = (rows: string[]): LineChartInput =>
    input({
      data: rows.map((t, index) => ({ t, opened: 20 + (index % 7), resolved: 18 + (index % 5) })),
      x: { key: 't', scale: 'time' },
      locale: 'en-GB',
      box: { width: 600, height: 200 },
    })

  const ticks = (chart: LineChartInput) =>
    (lineChartModel(chart).axes?.x ?? []).map((tick) => tick.label).filter((label) => label !== '')

  /** An hour, a row a minute, from 14:00. */
  const HOUR = Array.from({ length: 61 }, (_, minute) => at(14 * 60 + minute))

  it('writes an hour of data as times of day, not as one date', () => {
    const labels = ticks(timed(HOUR))
    expect(labels.length).toBeGreaterThanOrEqual(3)
    for (const label of labels) expect(label).toMatch(/^\d{1,2}:\d{2}$/)
    expect(labels).toContain('14:30')
  })

  it('names the day and the time of each row in the readout and the twin', () => {
    // The locale joins the day and the time: "3 Dec, 14:05", or "3 Dec at 14:05" in WebKit.
    const chart = timed(HOUR)
    const model = lineChartModel(chart)
    expect(lineChartReadout(chart, model, read(5, HOUR.length)).announcement).toMatch(
      /^3 Dec\b.*\b14:05: Opened/,
    )
    expect(model.twin.rows[5]?.[0]).toMatch(/^3 Dec\b.*\b14:05$/)
  })

  it('writes the day at a tick on midnight, so an axis across days says which', () => {
    const night = Array.from({ length: 25 }, (_, step) =>
      step < 12 ? at(22 * 60 + step * 10) : at((step - 12) * 10, 0, 4),
    )
    const labels = ticks(timed(night))
    expect(labels).toContain('4 Dec')
    expect(
      labels.filter((label) => label !== '4 Dec').every((label) => /^\d{1,2}:\d{2}$/.test(label)),
    ).toBe(true)
  })

  it('adds the seconds when the step is under a minute', () => {
    const minute = Array.from({ length: 25 }, (_, step) => at(14 * 60, step * 5))
    const labels = ticks(timed(minute))
    expect(labels.length).toBeGreaterThanOrEqual(3)
    for (const label of labels) expect(label).toMatch(/^\d{1,2}:\d{2}:\d{2}$/)
  })

  it('never writes a time of day for rows of calendar dates', () => {
    // Three days get ticks every twelve hours from the scale. Calendar dates have no time of day
    // to show, so the ticks stay dates.
    const labels = ticks(input({ locale: 'en-GB', box: { width: 600, height: 200 } }))
    expect(labels).toEqual(['1 Jul', '2 Jul', '3 Jul'])
  })
})

describe('the x labels in a narrow plot', () => {
  /** Fourteen days from 21 November, a row a day. */
  const FORTNIGHT: ChartDatum[] = Array.from({ length: 14 }, (_, offset) => ({
    day: new Date(Date.UTC(2026, 10, 21 + offset)).toISOString().slice(0, 10),
    opened: 20 + offset,
    resolved: 18 + offset,
  }))

  /** Where a drawn label's box starts and ends, by its anchor, at the engine's estimate. */
  const span = (tick: { at: number; label: string; align?: 'start' | 'end' }) => {
    const width = estimateTextWidth(tick.label, ESTIMATED_AXIS_TEXT_PX)
    const from =
      tick.align === 'start'
        ? tick.at
        : tick.align === 'end'
          ? tick.at - width
          : tick.at - width / 2
    return [from, from + width] as const
  }

  it('draws no two labels nearer than the gap at a phone’s width, and keeps every tick', () => {
    const x =
      lineChartModel(input({ data: FORTNIGHT, locale: 'en-GB', box: { width: 300, height: 160 } }))
        .axes?.x ?? []
    // The scale puts a tick every two days, about as far apart as a date is wide.
    expect(Math.round((Number(x[1]?.key) - Number(x[0]?.key)) / 86_400_000)).toBe(2)
    const drawn = x.filter((tick) => tick.label !== '')
    expect(drawn.length).toBeLessThan(x.length)
    expect(drawn[0]?.label).toBe('21 Nov')
    expect(drawn.at(-1)?.label).toBe(x.at(-1)?.label)
    for (let index = 1; index < drawn.length; index += 1) {
      const before = drawn[index - 1]
      const after = drawn[index]
      if (before === undefined || after === undefined) continue
      expect(span(after)[0] - span(before)[1]).toBeGreaterThanOrEqual(LABEL_GAP_PX)
    }
  })

  it('draws every label where they fit', () => {
    const x =
      lineChartModel(input({ data: FORTNIGHT, locale: 'en-GB', box: { width: 640, height: 160 } }))
        .axes?.x ?? []
    expect(x.every((tick) => tick.label !== '')).toBe(true)
  })
})

describe('rows of calendar dates on a time axis', () => {
  const one = [{ key: 'opened', label: 'Opened' }]
  /** `count` rows `days` apart from `start`, as calendar dates. */
  const every = (start: string, days: number, count: number): ChartDatum[] =>
    Array.from({ length: count }, (_, index) => {
      const date = new Date(`${start}T00:00:00`)
      date.setDate(date.getDate() + index * days)
      const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      return { day, opened: 20 + (index % 5) }
    })
  const chart = (data: ChartDatum[]) =>
    input({ data, series: one, box: { width: 600, height: 200 } })
  /** The x axis's drawn labels. */
  const tickLabels = (model: ReturnType<typeof lineChartModel>) =>
    (model.axes?.x ?? []).map((tick) => tick.label).filter((label) => label !== '')

  it('names each weekly row by its week, where the ticks step by the month', () => {
    const weeks = every('2026-03-02', 7, 20)
    const model = lineChartModel(chart(weeks))
    expect(model.categories[0]).toBe('Mar 2')
    expect(model.categories[1]).toBe('Mar 9')
    expect(new Set(model.categories).size).toBe(20)
    expect(new Set(model.twin.rows.map((row) => row[0])).size).toBe(20)
    // The ticks still step by the month.
    expect(tickLabels(model)).toContain('May')
  })

  it('names each day by its date and year where two days a year apart would read alike', () => {
    const days = every('2025-11-01', 1, 400)
    const model = lineChartModel(chart(days))
    expect(model.categories[0]).toBe('Nov 1, 2025')
    expect(model.categories[399]).toBe('Dec 5, 2026')
    expect(new Set(model.categories).size).toBe(400)
    expect(lineChartReadout(chart(days), model, read(34, 400)).announcement).toMatch(
      /^Dec 5, 2025: Opened/,
    )
  })

  it('names days that only cross a new year without their year', () => {
    const model = lineChartModel(chart(every('2025-12-20', 1, 22)))
    expect(model.categories[0]).toBe('Dec 20')
    expect(model.categories[21]).toBe('Jan 10')
    expect(tickLabels(model).filter((label) => /\d{4}/.test(label))).toEqual([])
  })

  /** `count` months from the first of `month` (1–12) in `year`, as calendar dates. */
  const months = (year: number, month: number, count: number): ChartDatum[] =>
    Array.from({ length: count }, (_, offset) => {
      const at = month - 1 + offset
      const day = `${year + Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, '0')}-01`
      return { day, opened: 10 + offset }
    })

  it('names thirteen months from one December to the next with their years', () => {
    const model = lineChartModel(chart(months(2025, 12, 13)))
    expect(model.categories[0]).toBe('Dec 2025')
    expect(model.categories[1]).toBe('Jan 2026')
    expect(model.categories[12]).toBe('Dec 2026')
    // Ticks labelled as months, with the rows, hold two Decembers, so they write their years too.
    const monthly = lineChartModel({
      ...chart(months(2025, 12, 13)),
      x: { key: 'day', scale: 'time', format: { style: 'date', granularity: 'month' } },
    })
    const labels = tickLabels(monthly)
    expect(labels.length).toBeGreaterThanOrEqual(3)
    expect(labels.filter((label) => !/^[A-Z][a-z]{2} 202\d$/.test(label))).toEqual([])
  })

  it('names twelve months across a new year by their months alone, on the rows and the ticks', () => {
    const model = lineChartModel(chart(months(2025, 3, 12)))
    expect(model.categories).toEqual([
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
      'Jan',
      'Feb',
    ])
    // The ticks step by the quarter. Two of them would read `Q1`, so every tick writes its year.
    expect(tickLabels(model)).toEqual([
      'Q1 2025',
      'Q2 2025',
      'Q3 2025',
      'Q4 2025',
      'Q1 2026',
      'Q2 2026',
    ])

    // Within one year, months and ticks are the months alone.
    const within = lineChartModel(chart(months(2026, 3, 6)))
    expect(within.categories[0]).toBe('Mar')
    const plain = (within.axes?.x ?? []).map((tick) => tick.label).filter((label) => label !== '')
    expect(plain.every((label) => /^[A-Z][a-z]{2}$/.test(label))).toBe(true)
  })
})
