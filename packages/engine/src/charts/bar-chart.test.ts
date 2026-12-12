import { describe, expect, it } from 'vitest'

import {
  barChartModel,
  barChartReadout,
  barChartSelection,
  barLinePoints,
  type BarChartInput,
  type BarMark,
} from './bar-chart'
import { DEFAULT_CHART_MESSAGES } from './messages'
import { readingView } from './reading'
import type { ChartDatum } from './types'

/**
 * BarChart's model, without a framework: what the React member and every
 * described member draw. The members' own tests cover the DOM; these cover the
 * rules the model decides: the grouped, stacked and diverging geometry, the
 * zero-anchored domain, the fallbacks and the warnings that name them, the
 * readout's words for a band and for a walked series, and the selection.
 */

const ROWS: ChartDatum[] = [
  { day: 'Mon', opened: 32, resolved: 28 },
  { day: 'Tue', opened: 41, resolved: 39 },
  { day: 'Wed', opened: 37, resolved: 40 },
]

const PAIR = [
  { key: 'opened', label: 'Opened' },
  { key: 'resolved', label: 'Resolved' },
]

const LIKERT = [
  { key: 'disagree', label: 'Disagree' },
  { key: 'strongly', label: 'Strongly disagree' },
  { key: 'agree', label: 'Agree' },
  { key: 'keen', label: 'Strongly agree' },
]

const SURVEY: ChartDatum[] = [
  { question: 'Q1', disagree: -20, strongly: -10, agree: 30, keen: 15 },
  { question: 'Q2', disagree: -5, strongly: -25, agree: 10, keen: 40 },
]

const BOX = { width: 400, height: 200 }

const input = (over: Partial<BarChartInput> = {}): BarChartInput => ({
  data: ROWS,
  series: PAIR,
  x: { key: 'day' },
  label: 'Tickets',
  locale: 'en-US',
  box: BOX,
  ...over,
})

/** The box a bar's path encloses: its corners, read from the path's moves, lines and arc ends. */
function extent(mark: BarMark | undefined) {
  const xs: number[] = []
  const ys: number[] = []
  for (const [, command, args] of (mark?.d ?? '').matchAll(/([MLA])([^MLAZ]+)/g)) {
    const numbers = (args ?? '')
      .trim()
      .split(/[\s,]+/)
      .map(Number)
    const [x, y] = command === 'A' ? numbers.slice(5) : numbers
    xs.push(x ?? Number.NaN)
    ys.push(y ?? Number.NaN)
  }
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  return { left, top, right: Math.max(...xs), bottom: Math.max(...ys) }
}

const marksOf = (over: Partial<BarChartInput> = {}, band = 0) =>
  barChartModel(input(over)).plot?.bands[band]?.marks ?? []

const topTick = (over: Partial<BarChartInput> = {}) =>
  Math.max(
    ...(barChartModel(input(over)).axes?.y ?? []).map((tick) =>
      Number(tick.label.replace(/[^\d.-]/g, '')),
    ),
  )

describe('barChartModel: grouped', () => {
  it('draws one bar per series per row, side by side, and nothing before the measurement', () => {
    const model = barChartModel(input())
    expect(model.drawn).toBe('grouped')
    expect(model.plot?.bands.map((band) => band.marks.length)).toEqual([2, 2, 2])
    const [opened, resolved] = marksOf().map(extent)
    expect(opened && resolved && resolved.left - opened.right, 'a 2px gap between bars').toBe(2)
    expect(opened && opened.right - opened.left).toBeLessThanOrEqual(24)

    const unmeasured = barChartModel(input({ box: null }))
    expect(unmeasured.plot).toBeNull()
    expect(unmeasured.twin.rows, 'the twin holds every value before the plot is measured').toEqual([
      ['Mon', '32', '28'],
      ['Tue', '41', '39'],
      ['Wed', '37', '40'],
    ])
  })

  it('grows each bar from the zero rule, its length in proportion to its value', () => {
    const model = barChartModel(input())
    const zero = model.plot?.zero ?? Number.NaN
    const [opened, resolved] = marksOf().map(extent)
    expect(opened?.bottom).toBeCloseTo(zero, 6)
    expect(resolved?.bottom).toBeCloseTo(zero, 6)
    const length = (bar: ReturnType<typeof extent> | undefined) => (bar ? bar.bottom - bar.top : 0)
    expect(length(opened) / length(resolved)).toBeCloseTo(32 / 28, 6)
  })

  it('draws nothing for a gap, and anchors the value axis at zero', () => {
    const gapped = input({
      data: [
        { day: 'Mon', opened: 40, resolved: null },
        { day: 'Tue', opened: 44, resolved: 41 },
      ],
    })
    const model = barChartModel(gapped)
    expect(model.plot?.bands.map((band) => band.marks.map((mark) => mark.key))).toEqual([
      ['opened'],
      ['opened', 'resolved'],
    ])
    expect(model.axes?.y.some((tick) => tick.label === '0')).toBe(true)
  })

  it('lays the bars along x when horizontal, and swaps the axes', () => {
    const model = barChartModel(input({ orientation: 'horizontal' }))
    expect(model.vertical).toBe(false)
    expect(model.axes?.y.map((tick) => tick.label)).toEqual(['Mon', 'Tue', 'Wed'])
    const [opened] = marksOf({ orientation: 'horizontal' }).map(extent)
    expect(opened?.left).toBeCloseTo(model.plot?.zero ?? Number.NaN, 6)
    expect(opened && opened.right - opened.left).toBeGreaterThan(24)
  })

  it('gives a horizontal chart’s frame a row per category, whatever the series', () => {
    expect(barChartModel(input({ orientation: 'horizontal' })).rows).toBe(3)
    // Grouped and stacked bars count their categories, and a category met twice is one band.
    const stacked = input({ orientation: 'horizontal', mode: 'stacked' })
    expect(barChartModel(stacked).rows).toBe(3)
    expect(barChartModel({ ...stacked, data: [...ROWS, ROWS[0]!] }).rows).toBe(3)
    // It is known before the plot is measured, because the plot's height follows it.
    expect(barChartModel(input({ orientation: 'horizontal', box: null })).rows).toBe(3)
    // A vertical chart and an empty one take their size's height.
    expect(barChartModel(input()).rows).toBeNull()
    expect(barChartModel(input({ orientation: 'horizontal', data: [] })).rows).toBeNull()
  })

  it('names every category of a horizontal chart in a plot of a row each', () => {
    const teams = Array.from({ length: 12 }, (_, index) => ({
      day: `Team ${index + 1}`,
      opened: 40 - index,
      resolved: 30 - index,
    }))
    // Twelve rows of the frame's row token at standard density (30.75px each).
    const model = barChartModel(
      input({ orientation: 'horizontal', data: teams, box: { width: 400, height: 12 * 30.75 } }),
    )
    expect(model.axes?.y.map((tick) => tick.label)).toEqual(teams.map((row) => row.day))
  })

  it('anchors the value labels at the plot’s ends when horizontal, and leaves the y axis centred', () => {
    const horizontal = barChartModel(input({ orientation: 'horizontal' }))
    const x = horizontal.axes?.x ?? []
    // The first tick is on the plot's start and the last on its end, so their labels are anchored there.
    expect(x[0]?.at).toBe(0)
    expect(x.at(-1)?.at).toBe(BOX.width)
    expect(x.map((tick) => tick.align)).toEqual([
      'start',
      ...x.slice(1, -1).map(() => undefined),
      'end',
    ])
    // The gridlines stay on the ticks.
    expect(horizontal.plot?.grid.at(-1)?.d).toContain(`M${BOX.width + 0.5} 0`)
    expect(horizontal.axes?.y.every((tick) => tick.align === undefined)).toBe(true)

    // Vertical: the value axis runs down the block axis and stays centred, and band labels that fit do too.
    const vertical = barChartModel(input())
    expect(vertical.axes?.y.every((tick) => tick.align === undefined)).toBe(true)
    expect(vertical.axes?.x.every((tick) => tick.align === undefined)).toBe(true)
  })

  it('anchors a band label wider than the room beside its band at its end of the plot', () => {
    const model = barChartModel(
      input({
        data: [
          { agent: 'Priya Raghunathan-Iyer', tickets: 88 },
          { agent: 'Wei Zhang', tickets: 61 },
          { agent: 'Amara Okonkwo-Bell', tickets: 52 },
        ],
        series: [{ key: 'tickets', label: 'Tickets' }],
        x: { key: 'agent' },
        box: { width: 360, height: 200 },
      }),
    )
    // Two of the three names fit; each is wider than the room beside its band at the plot's end.
    expect(model.axes?.x.map((tick) => [tick.label, tick.align])).toEqual([
      ['Priya Raghunathan-Iyer', 'start'],
      ['Amara Okonkwo-Bell', 'end'],
    ])
  })

  it('refits to the series that remain, and keeps the full domain with every series hidden', () => {
    const tall = input({
      data: [
        { day: 'Mon', opened: 40, resolved: 8 },
        { day: 'Tue', opened: 44, resolved: 10 },
      ],
    })
    const full = topTick(tall)
    expect(topTick({ ...tall, hidden: new Set(['opened']) })).toBeLessThan(full)
    expect(topTick({ ...tall, hidden: new Set(['opened', 'resolved']) })).toBe(full)
    const hidden = barChartModel(input({ hidden: new Set(['opened']) }))
    expect(hidden.plot?.bands[0]?.marks.map((mark) => mark.key)).toEqual(['resolved'])
    expect(hidden.twin.rows[0]).toEqual(['Mon', '32', '28'])
  })

  it('paints one signed series with the polarity colours, at the outermost arm', () => {
    const model = barChartModel(
      input({
        data: [
          { day: 'Mon', net: 5 },
          { day: 'Tue', net: -3 },
        ],
        series: [{ key: 'net', label: 'Net' }],
      }),
    )
    expect(model.plot?.bands.map((band) => band.marks[0]?.paint)).toEqual([
      'var(--pm-chart-pos-3)',
      'var(--pm-chart-neg-3)',
    ])
    const [up] = model.plot?.bands[0]?.marks.map(extent) ?? []
    const [down] = model.plot?.bands[1]?.marks.map(extent) ?? []
    expect(up?.bottom).toBeCloseTo(model.plot?.zero ?? Number.NaN, 6)
    expect(down?.top).toBeCloseTo(model.plot?.zero ?? Number.NaN, 6)
  })
})

describe('barChartModel: stacked', () => {
  const STACK = {
    data: [{ day: 'Mon', a: 40, b: 40, c: 40 }],
    series: [
      { key: 'a', label: 'A' },
      { key: 'b', label: 'B' },
      { key: 'c', label: 'C' },
    ],
    mode: 'stacked' as const,
  }

  it('stacks in declaration order up to the running total, which the axis reaches', () => {
    const model = barChartModel(input(STACK))
    expect(model.drawn).toBe('stacked')
    expect(topTick(STACK)).toBeGreaterThanOrEqual(120)
    const [a, b, c] = marksOf(STACK).map(extent)
    expect(a?.bottom).toBeCloseTo(model.plot?.zero ?? Number.NaN, 6)
    // One column: every segment has the band's position and width.
    expect(new Set([a?.left, b?.left, c?.left]).size).toBe(1)
    // Touching segments are parted by a 2px surface gap, taken from the upper segment's foot.
    expect(a && b && a.top - b.bottom).toBeCloseTo(2, 6)
    expect(b && c && b.top - c.bottom).toBeCloseTo(2, 6)
  })

  it('takes the gap at the baseline end on a horizontal stack too, so the total keeps its place', () => {
    const across = { ...STACK, orientation: 'horizontal' as const }
    const model = barChartModel(input(across))
    const [a, b, c] = marksOf(across).map(extent)
    expect(a?.left).toBeCloseTo(model.plot?.zero ?? Number.NaN, 6)
    expect(a && b && b.left - a.right).toBeCloseTo(2, 6)
    expect(b && c && c.left - b.right).toBeCloseTo(2, 6)
    // The outermost segment ends at the stack's total, 120, where its tick is.
    const total = model.axes?.x.find((tick) => tick.label === '120')
    expect(c?.right).toBeCloseTo(total?.at ?? Number.NaN, 6)
  })

  it('rounds only the end of the data, the top of the stack', () => {
    const [a, b, c] = marksOf(STACK)
    expect(a?.d).toContain('A0 0')
    expect(b?.d).toContain('A0 0')
    expect(c?.d).toContain('A4 4')
  })

  it('falls back to grouped for values on both sides of zero, with a warning, and clamps nothing', () => {
    const mixed = input({
      data: [{ day: 'Mon', a: 10, b: -4 }],
      series: STACK.series.slice(0, 2),
      mode: 'stacked',
    })
    const model = barChartModel(mixed)
    expect(model.drawn).toBe('grouped')
    expect(model.warnings).toHaveLength(1)
    expect(model.warnings[0]).toContain('mode: "diverging"')
    const [a, b] = model.plot?.bands[0]?.marks.map(extent) ?? []
    expect(a?.bottom).toBeCloseTo(model.plot?.zero ?? Number.NaN, 6)
    expect(b?.top, 'the negative bar hangs below zero').toBeCloseTo(
      model.plot?.zero ?? Number.NaN,
      6,
    )
  })

  it('draws one series alone as grouped bars', () => {
    expect(barChartModel(input({ ...STACK, series: STACK.series.slice(0, 1) })).drawn).toBe(
      'grouped',
    )
  })
})

describe('barChartModel: diverging', () => {
  const likert = (over: Partial<BarChartInput> = {}) =>
    input({ data: SURVEY, series: LIKERT, x: { key: 'question' }, mode: 'diverging', ...over })

  it('stacks each side outward from zero, in the arms of its side', () => {
    const model = barChartModel(likert())
    expect(model.drawn).toBe('diverging')
    const zero = model.plot?.zero ?? Number.NaN
    const marks = model.plot?.bands[0]?.marks ?? []
    expect(marks.map((mark) => mark.paint)).toEqual([
      'var(--pm-chart-neg-1)',
      'var(--pm-chart-neg-2)',
      'var(--pm-chart-pos-1)',
      'var(--pm-chart-pos-2)',
    ])
    const [disagree, strongly, agree, keen] = marks.map(extent)
    // The first series on each side sits on zero, the next outside it, parted by the gap.
    expect(disagree?.top).toBeCloseTo(zero, 6)
    expect(strongly && disagree && strongly.top - disagree.bottom).toBeCloseTo(2, 6)
    expect(agree?.bottom).toBeCloseTo(zero, 6)
    expect(agree && keen && agree.top - keen.bottom).toBeCloseTo(2, 6)
    // Each side's outermost segment carries the data end's radius.
    expect(marks.map((mark) => mark.d.includes('A4 4'))).toEqual([false, true, false, true])
  })

  it('keeps every arm’s colour when a series is hidden', () => {
    const marks = barChartModel(likert({ hidden: new Set(['disagree', 'agree']) })).plot?.bands[0]
      ?.marks
    expect(marks?.map((mark) => [mark.key, mark.paint])).toEqual([
      ['strongly', 'var(--pm-chart-neg-2)'],
      ['keen', 'var(--pm-chart-pos-2)'],
    ])
  })

  it('reaches both running extremes on the value axis', () => {
    // Q2 runs to -30 below zero and to 50 above it.
    const ticks = (barChartModel(likert()).axes?.y ?? []).map((tick) =>
      Number(tick.label.replace('−', '-').replace(/[^\d.-]/g, '')),
    )
    expect(Math.max(...ticks)).toBeGreaterThanOrEqual(50)
    expect(Math.min(...ticks)).toBeLessThanOrEqual(-30)
  })

  it('warns that one-signed data does not diverge', () => {
    const model = barChartModel(likert({ data: ROWS, series: PAIR, x: { key: 'day' } }))
    expect(model.warnings).toHaveLength(1)
    expect(model.warnings[0]).toContain('signed data is the point')
  })

  it('does not warn when the reader hides one side of signed data', () => {
    const model = barChartModel(likert({ hidden: new Set(['strongly', 'disagree']) }))
    expect(model.warnings).toEqual([])
  })
})

describe('barChartModel: warnings', () => {
  it('warns once per unlawful use, naming the alternative, and draws the lawful form', () => {
    const model = barChartModel(
      input({ x: { key: 'day', scale: 'linear' }, y: { domain: 'auto' }, emphasis: 'closed' }),
    )
    expect(model.warnings).toHaveLength(3)
    expect(model.warnings.some((message) => message.includes('Histogram'))).toBe(true)
    expect(model.warnings.some((message) => message.includes('y.domain "auto"'))).toBe(true)
    expect(model.axes?.y.some((tick) => tick.label === '0')).toBe(true)
    expect(model.plot?.bands).toHaveLength(3)
    expect(barChartModel(input()).warnings).toEqual([])
  })
})

describe('barChartReadout', () => {
  const read = (index: number | null, series: number | null = null) =>
    readingView({ index, series }, ROWS.length, PAIR.length)

  it('reads the whole band, and a walked series first with its band last', () => {
    const model = barChartModel(input())
    expect(barChartReadout(input(), model, read(0)).announcement).toBe(
      'Mon: Opened 32, Resolved 28',
    )
    const walked = barChartReadout(input(), model, read(1, 1))
    expect(walked.announcement).toBe('Resolved: 39 — Tue')
    expect(walked.tooltip?.rows, 'the tooltip still lists every series').toHaveLength(2)
    expect(barChartReadout(input(), model, read(null)).announcement).toBe('')
  })

  it('keeps the announcement without the tooltip, and opens the tooltip inward past the middle', () => {
    const off = input({ tooltip: false })
    const readout = barChartReadout(off, barChartModel(off), read(0))
    expect(readout.tooltip).toBeNull()
    expect(readout.announcement).toContain('Opened 32')

    const model = barChartModel(input())
    expect(barChartReadout(input(), model, read(0)).tooltip?.side).toBe('end')
    expect(barChartReadout(input(), model, read(2)).tooltip?.side).toBe('start')
  })
})

describe('barChartModel: annotation labels', () => {
  const WEEK: ChartDatum[] = [
    { day: 'Mon', opened: 20 },
    { day: 'Tue', opened: 25 },
    { day: 'Wed', opened: 30 },
    { day: 'Thu', opened: 48 },
  ]
  const target = (over: Partial<BarChartInput> = {}) =>
    input({
      data: WEEK,
      series: [{ key: 'opened', label: 'Opened' }],
      baseline: { value: 40, label: 'Target' },
      box: { width: 300, height: 200 },
      ...over,
    })
  /** A drawn label's estimated box: 12px text at 0.6 of its size a character, a line box tall. */
  const boxOf = (label: { text: string; x: number; y: number; anchor: string }) => {
    const width = label.text.length * 12 * 0.6
    const left =
      label.anchor === 'end'
        ? label.x - width
        : label.anchor === 'middle'
          ? label.x - width / 2
          : label.x
    return { left, right: left + width, top: label.y - 12 * 1.4, bottom: label.y }
  }
  const apart = (
    one: { left: number; right: number; top: number; bottom: number },
    other: { left: number; right: number; top: number; bottom: number },
  ) =>
    one.right <= other.left ||
    other.right <= one.left ||
    one.bottom <= other.top ||
    other.bottom <= one.top

  it('draws a rule’s label clear of the bars, at the plot’s start where its end is a bar', () => {
    const model = barChartModel(target())
    const bars = (model.plot?.bands ?? []).flatMap((band) => band.marks.map(extent))
    const [label] = model.plot?.ink?.labels ?? []
    // Thursday's bar passes the target at the plot's end, so the label is at its start.
    expect(label).toMatchObject({ text: 'Target', x: 0, anchor: 'start' })
    for (const bar of bars) expect(apart(boxOf(label!), bar)).toBe(true)
    expect(model.plot?.ink?.unlabelled).toEqual([])
  })

  it('draws no label where every place for it is over a bar, keeps the rule, and reads the label', () => {
    const over = target({ data: WEEK.map((row) => ({ ...row, opened: 48 })) })
    const model = barChartModel(over)
    expect(model.plot?.ink?.rules).toHaveLength(1)
    expect(model.plot?.ink?.labels).toEqual([])
    expect(model.plot?.ink?.unlabelled).toEqual(['baseline'])
    // The words are in the readout at every band, after the series, keyed in the annotation ink.
    const readout = barChartReadout(over, model, readingView({ index: 1, series: null }, 4, 1))
    expect(readout.announcement).toBe('Tue: Opened 48, Target 40')
    expect(readout.tooltip?.rows.at(-1)).toEqual({
      key: 'annotation-baseline',
      label: 'Target',
      value: '40',
      paint: 'var(--pm-chart-axis)',
    })
    // A walked series is read alone, as before.
    const walked = barChartReadout(over, model, readingView({ index: 1, series: 0 }, 4, 1))
    expect(walked.announcement).toBe('Opened: 48 — Tue')
    // A drawn label adds nothing to the readout.
    const drawn = barChartModel(target())
    expect(
      barChartReadout(target(), drawn, readingView({ index: 1, series: null }, 4, 1)).announcement,
    ).toBe('Tue: Opened 25')
  })

  it('reads a band’s label as its range, and a point’s only at the band nearest it', () => {
    // A plot too narrow for any of the three labels.
    const narrow = target({
      baseline: undefined,
      annotations: [
        { kind: 'band', from: 35, to: 30, label: 'The usual week’s range' },
        { kind: 'point', x: 'Wed', y: 44, label: 'The week’s busiest hour' },
      ],
      box: { width: 120, height: 200 },
    })
    const model = barChartModel(narrow)
    expect(model.plot?.ink?.labels).toEqual([])
    const at = (index: number) =>
      barChartReadout(narrow, model, readingView({ index, series: null }, 4, 1)).announcement
    expect(at(0)).toBe('Mon: Opened 20, The usual week’s range 30–35')
    expect(at(2)).toBe('Wed: Opened 30, The usual week’s range 30–35, The week’s busiest hour 44')
  })

  it('draws a rule’s label at the plot’s top beside the rule on a horizontal chart', () => {
    const across = target({ orientation: 'horizontal' })
    const model = barChartModel(across)
    const bars = (model.plot?.bands ?? []).flatMap((band) => band.marks.map(extent))
    const [label] = model.plot?.ink?.labels ?? []
    // The rule is upright at 40 of 50, and the label ends on it, in the first line of the plot.
    expect(label).toMatchObject({ text: 'Target', x: 240, y: 12, anchor: 'end' })
    for (const bar of bars) expect(apart(boxOf(label!), bar)).toBe(true)
  })
})

describe('barChartSelection', () => {
  it('reports the walked series, the first visible one for a whole band, and nothing at rest', () => {
    const model = barChartModel(input())
    expect(barChartSelection(input(), model, { index: 1, series: null })).toEqual({
      index: 1,
      key: 'opened',
      datum: ROWS[1],
    })
    expect(barChartSelection(input(), model, { index: 1, series: 1 })?.key).toBe('resolved')
    expect(barChartSelection(input(), model, { index: null, series: null })).toBeNull()

    const hidden = input({ hidden: new Set(['opened']) })
    expect(
      barChartSelection(hidden, barChartModel(hidden), { index: 0, series: null })?.key,
      'the first visible series',
    ).toBe('resolved')
  })

  it('reports nothing at a walked mark whose value is null, and the band whatever its values are', () => {
    const data: ChartDatum[] = [
      { day: 'Mon', opened: 12, resolved: 9 },
      { day: 'Tue', opened: null, resolved: 7 },
    ]
    const gapped = input({ data })
    const model = barChartModel(gapped)
    expect(barChartSelection(gapped, model, { index: 1, series: 0 }), 'no bar is drawn').toBeNull()
    expect(barChartSelection(gapped, model, { index: 1, series: 1 })?.key).toBe('resolved')
    expect(barChartSelection(gapped, model, { index: 1, series: null }), 'the band').toEqual({
      index: 1,
      key: 'opened',
      datum: data[1],
    })
  })
})

/*
 * Lines over the bars: further series drawn as a line on the bars' own value
 * axis. There is no second value axis (`docs/charts.md`), so every check below
 * reads one axis.
 */
describe('barChartModel: lines', () => {
  const DAILY: ChartDatum[] = [
    { day: 'Mon', opened: 32, average: 30 },
    { day: 'Tue', opened: 41, average: 34 },
    { day: 'Wed', opened: 37, average: 36 },
  ]
  const AVERAGE = [{ key: 'average', label: 'Average' }]
  const lined = (over: Partial<BarChartInput> = {}) =>
    input({ data: DAILY, series: [PAIR[0]!], lines: AVERAGE, ...over })

  it('puts each point at its category centre, on the value scale, and a gap as no point', () => {
    const at = (value: number) => 200 - value
    expect(
      barLinePoints([{ v: 10 }, { v: null }, { v: 30 }, { v: 'x' }], 'v', [50, 150, 250, null], at),
    ).toEqual([{ x: 50, y: 190 }, null, { x: 250, y: 170 }, null])
  })

  it('draws a chart with no lines exactly as before', () => {
    const before = barChartModel(input())
    expect(barChartModel(input({ lines: [] }))).toEqual(before)
    expect(before.plot?.lines).toEqual([])
    expect(before.lineKeys).toEqual([])
  })

  it('leaves the bars where they were when the line stays inside their domain', () => {
    const bars = barChartModel(input({ data: DAILY, series: [PAIR[0]!] }))
    const both = barChartModel(lined())
    expect(both.plot?.bands).toEqual(bars.plot?.bands)
    expect(both.axes).toEqual(bars.axes)
  })

  it('draws one line through every category centre, with a point at each value', () => {
    const model = barChartModel(lined())
    const [line] = model.plot?.lines ?? []
    expect(line?.key).toBe('average')
    expect(line?.points.map((point) => point.cx)).toEqual(model.positions)
    expect(line?.points.map((point) => point.r)).toEqual([4, 4, 4])
    const bar = extent(model.plot?.bands[1]?.marks[0])
    const point = line?.points[1]
    // Bar and point share the band's centre and the one value axis.
    expect(point?.cx).toBeCloseTo((bar.left + bar.right) / 2, 6)
    const zero = model.plot?.zero ?? Number.NaN
    expect((zero - (point?.cy ?? 0)) / (zero - bar.top)).toBeCloseTo(34 / 41, 6)
    expect(line?.d.startsWith('M')).toBe(true)
  })

  it('gives the lines the slots after the bars, and names them in the legend as lines', () => {
    const model = barChartModel(input({ data: DAILY, lines: AVERAGE }))
    expect(model.painted.map((entry) => entry.paint)).toEqual([
      'var(--pm-chart-1)',
      'var(--pm-chart-2)',
      'var(--pm-chart-3)',
    ])
    expect(model.plot?.lines[0]?.paint).toBe('var(--pm-chart-3)')
    expect(model.lineKeys).toEqual(['average'])
    expect(model.legend).toBe(true)
    // An explicit slot on a bar reserves its seat for the lines too.
    const pinned = barChartModel(
      input({ data: DAILY, series: [{ ...PAIR[0]!, slot: 2 }], lines: AVERAGE }),
    )
    expect(pinned.painted.map((entry) => entry.paint)).toEqual([
      'var(--pm-chart-2)',
      'var(--pm-chart-1)',
    ])
  })

  it("reaches the line's values on the one value axis, from zero", () => {
    const tall = lined({
      data: [
        { day: 'Mon', opened: 32, average: 120 },
        { day: 'Tue', opened: 41, average: 30 },
      ],
    })
    expect(topTick(tall)).toBeGreaterThanOrEqual(120)
    expect(barChartModel(tall).axes?.y.some((tick) => tick.label === '0')).toBe(true)
  })

  it('breaks the line at a gap and draws no point there', () => {
    const model = barChartModel(
      lined({
        data: [
          { day: 'Mon', opened: 32, average: 30 },
          { day: 'Tue', opened: 41, average: null },
          { day: 'Wed', opened: 37, average: 36 },
        ],
      }),
    )
    const [line] = model.plot?.lines ?? []
    expect(line?.points.map((point) => point.index)).toEqual([0, 2])
    expect(line?.d.match(/M/g)).toHaveLength(2)
    expect(model.twin.rows[1]).toEqual(['Tue', '41', ''])
  })

  it('draws a line over stacked bars at the stack centre, and leaves the stack as it was', () => {
    const stack = input({
      data: [
        { day: 'Mon', a: 10, b: 20, total: 30 },
        { day: 'Tue', a: 15, b: 15, total: 30 },
      ],
      series: [
        { key: 'a', label: 'A' },
        { key: 'b', label: 'B' },
      ],
      mode: 'stacked',
    })
    const plain = barChartModel(stack)
    const model = barChartModel({ ...stack, lines: [{ key: 'total', label: 'Total' }] })
    expect(model.drawn).toBe('stacked')
    expect(model.plot?.bands).toEqual(plain.plot?.bands)
    const [line] = model.plot?.lines ?? []
    expect(line?.series).toBe(2)
    const top = extent(model.plot?.bands[0]?.marks[1])
    expect(line?.points[0]?.cy).toBeCloseTo(top.top, 6)
  })

  it('keeps the polarity colours of one signed bar series beside a line', () => {
    const model = barChartModel(
      input({
        data: [
          { week: 'W1', delta: 12, trend: 4 },
          { week: 'W2', delta: -8, trend: 2 },
        ],
        series: [{ key: 'delta', label: 'Change' }],
        lines: [{ key: 'trend', label: 'Trend' }],
        x: { key: 'week' },
      }),
    )
    expect(model.plot?.bands.map((band) => band.marks[0]?.paint)).toEqual([
      'var(--pm-chart-pos-3)',
      'var(--pm-chart-neg-3)',
    ])
    expect(model.plot?.lines[0]?.paint).toBe('var(--pm-chart-2)')
  })

  it('reads every series at a band, walks onto the line, and selects it', () => {
    const model = barChartModel(lined())
    const view = (index: number, series: number | null = null) =>
      readingView({ index, series }, DAILY.length, model.visible.length)
    expect(barChartReadout(lined(), model, view(1)).announcement).toBe('Tue: Opened 41, Average 34')
    expect(barChartReadout(lined(), model, view(1, 1)).announcement).toBe('Average: 34 — Tue')
    expect(barChartSelection(lined(), model, { index: 1, series: 1 })).toEqual({
      index: 1,
      key: 'average',
      datum: DAILY[1],
    })
  })

  it("states the line in the summary and the twin, in the bars' format", () => {
    const model = barChartModel(lined({ y: { format: { style: 'currency', currency: 'USD' } } }))
    expect(model.summary).toContain('Average')
    expect(model.twin.columns.map((column) => column.label)).toEqual(['Day', 'Opened', 'Average'])
    expect(model.twin.rows[0]).toEqual(['Mon', '$32.00', '$30.00'])
  })

  it('hides a toggled line from the plot and the readout, refits, and keeps it in the twin', () => {
    const tall = lined({
      data: [
        { day: 'Mon', opened: 32, average: 120 },
        { day: 'Tue', opened: 41, average: 30 },
      ],
    })
    const hidden = { ...tall, hidden: new Set(['average']) }
    const model = barChartModel(hidden)
    expect(model.plot?.lines).toEqual([])
    expect(model.visible.map((entry) => entry.key)).toEqual(['opened'])
    expect(topTick(hidden)).toBeLessThan(topTick(tall))
    expect(model.twin.columns.map((column) => column.key)).toContain('average')
  })

  it('draws one point for one category, and nothing for a line with no values', () => {
    const one = barChartModel(lined({ data: [{ day: 'Mon', opened: 32, average: 30 }] }))
    expect(one.plot?.lines[0]?.points).toHaveLength(1)

    const none = barChartModel(lined({ lines: [{ key: 'missing', label: 'Missing' }] }))
    expect(none.plot?.lines[0]?.points).toEqual([])
    expect(none.plot?.lines[0]?.d).toBe('')
    expect(none.twin.rows.map((row) => row[2])).toEqual(['', '', ''])

    const empty = barChartModel(lined({ data: [] }))
    expect(empty.state).toBe('empty')
    expect(empty.plot?.lines).toEqual([])
  })

  it('emphasises a line by its key, and warns about a key no series has', () => {
    const model = barChartModel(lined({ emphasis: 'average' }))
    expect(model.painted.map((entry) => entry.paint)).toEqual([
      'var(--pm-chart-other)',
      'var(--pm-chart-2)',
    ])
    expect(model.warnings).toEqual([])
  })

  it('draws no lines on a horizontal chart, and says so', () => {
    const model = barChartModel(lined({ orientation: 'horizontal' }))
    expect(model.plot?.lines).toEqual([])
    expect(model.lineKeys).toEqual([])
    expect(model.painted.map((entry) => entry.key)).toEqual(['opened'])
    expect(model.warnings).toEqual([expect.stringContaining('vertical bars only')])
  })
})

/**
 * `y.label` names the measure every series is in. The summary says it once, and the readings at
 * a position name each value by its series, as they do without it.
 */
describe('the measure', () => {
  const view = (index: number, series: number | null = null) =>
    readingView({ index, series }, ROWS.length, PAIR.length)

  it('says y.label once in the summary sentence', () => {
    expect(barChartModel(input({ y: { label: 'Tickets opened' } })).summary).toBe(
      'Tickets showing Opened and Resolved, 3 points. Values: Tickets opened. The same data is available as a table.',
    )
    expect(barChartModel(input()).summary).not.toContain('Values')
  })

  it('leaves the readings at a position and the twin as they are without it', () => {
    const named = input({ y: { label: 'Tickets opened' } })
    const model = barChartModel(named)
    const plain = barChartModel(input())
    expect(barChartReadout(named, model, view(1)).announcement).toBe(
      barChartReadout(input(), plain, view(1)).announcement,
    )
    expect(model.twin).toEqual(plain.twin)
  })

  it('hands the measure to a host catalog as a fact, which a sentence may leave out', () => {
    const facts: unknown[] = []
    // A catalog whose sentence is typed without the measure still is a catalog.
    const summary = (chart: { label: string; series: readonly string[]; points: number }) => {
      facts.push(chart)
      return `${chart.label}: ${chart.points}`
    }
    const model = barChartModel(
      input({ y: { label: 'Tickets opened' }, messages: { ...DEFAULT_CHART_MESSAGES, summary } }),
    )
    expect(model.summary).toBe('Tickets: 3')
    expect(facts).toEqual([
      { label: 'Tickets', series: ['Opened', 'Resolved'], points: 3, measure: 'Tickets opened' },
    ])
  })
})

describe('a band of dates', () => {
  /** Thirteen months, from one December to the next, as the first of each month. */
  const MONTHS: ChartDatum[] = Array.from({ length: 13 }, (_, offset) => {
    const month = (11 + offset) % 12
    const year = 2025 + Math.floor((11 + offset) / 12)
    return { month: `${year}-${String(month + 1).padStart(2, '0')}-01`, churned: 10 + offset }
  })
  const monthly = input({
    data: MONTHS,
    series: [{ key: 'churned', label: 'Churned' }],
    x: { key: 'month', format: { style: 'date', granularity: 'month' } },
    box: { width: 900, height: 200 },
  })

  it('keys each band by its own value, so two bands with the same month are two bands', () => {
    const keys = barChartModel(monthly).plot?.bands.map((band) => band.key) ?? []
    expect(keys).toHaveLength(13)
    expect(new Set(keys).size).toBe(13)
    expect(keys[0]).toBe('2025-12-01')
    expect(keys[12]).toBe('2026-12-01')
  })

  it('writes the year on every month where two months a year apart would read alike', () => {
    const model = barChartModel(monthly)
    expect(model.categories[0]).toBe('Dec 2025')
    expect(model.categories[1]).toBe('Jan 2026')
    expect(model.categories[12]).toBe('Dec 2026')
    expect(new Set(model.twin.rows.map((row) => row[0])).size).toBe(13)
    const view = readingView({ index: 12, series: null }, MONTHS.length, 1)
    expect(barChartReadout(monthly, model, view).announcement).toMatch(/^Dec 2026: /)
    const labels = (model.axes?.x ?? []).map((tick) => tick.label).filter((label) => label !== '')
    expect(labels.every((label) => /\b202[56]$/.test(label))).toBe(true)
  })

  it('writes months alone within one year', () => {
    const model = barChartModel({ ...monthly, data: MONTHS.slice(1) })
    expect(model.categories[0]).toBe('Jan')
    expect(model.categories.at(-1)).toBe('Dec')
  })

  it('writes twelve months across a new year as the months alone, because none reads alike', () => {
    const twelve = Array.from({ length: 12 }, (_, offset) => {
      const at = 2 + offset
      const month = `${2025 + Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, '0')}-01`
      return { month, churned: 10 + offset }
    })
    const model = barChartModel({ ...monthly, data: twelve })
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
    const labels = (model.axes?.x ?? []).map((tick) => tick.label).filter((label) => label !== '')
    expect(labels.some((label) => /\d{4}/.test(label))).toBe(false)
  })

  it('writes the year on days that fall in more than one year', () => {
    const days = barChartModel({
      ...monthly,
      data: [
        { month: '2025-12-05', churned: 3 },
        { month: '2026-12-05', churned: 4 },
      ],
      x: { key: 'month', format: { style: 'date', granularity: 'day' } },
    })
    expect(days.categories).toEqual(['Dec 5, 2025', 'Dec 5, 2026'])
  })
})
