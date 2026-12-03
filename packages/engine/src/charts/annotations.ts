import { cssVar } from '@polymorph/theme'

import type { ChartTooltipRow } from './anatomy'
import { ESTIMATED_AXIS_TEXT_PX, MARKER_RADIUS } from './cartesian'
import { formatValue } from './format'
import { crisp, estimateTextWidth, rulePath } from './geometry'
import type { MaybePoint, PathCurve, PathPoint } from './paths'
import type { ChartAnnotation, ChartBaseline, ValueFormat } from './types'

/**
 * Maps annotations from the app's values into px (the shared grammar,
 * `docs/charts.md`).
 *
 * **Members map values; the frame never sees scales.** A member passes its own
 * `valueAt` and `categoryAt`, closures over the scales it built. The result is
 * px-space geometry that the presentational layer draws without knowing about
 * domains. `baseline` goes through here too, as shorthand for the `line` kind,
 * so a target rule and an annotation rule always look the same.
 */

/** A rule across the plot, at a position along the value axis. */
export interface AnnotationRulePx {
  key: string
  at: number
  label?: string
}

/** A washed span of the value axis, between two positions. */
export interface AnnotationSpanPx {
  key: string
  from: number
  to: number
  label?: string
}

/** A named place on the plane. */
export interface AnnotationMarkPx {
  key: string
  x: number
  y: number
  label: string
}

export interface MappedAnnotations {
  rules: AnnotationRulePx[]
  spans: AnnotationSpanPx[]
  marks: AnnotationMarkPx[]
}

export interface MapAnnotationsInput {
  annotations: readonly ChartAnnotation[] | undefined
  /** The member's `baseline` prop, drawn as the first `line`. */
  baseline: ChartBaseline | undefined
  /** Value → px along the value axis, from the member's own scale. */
  valueAt: (value: number) => number
  /**
   * Category/time/linear x → px along the category axis, or `null` for a value
   * the axis cannot place (an unparseable date, a missing category). A point
   * with no position draws nothing, because a mark placed at an edge would show
   * a position that was never computed. This is the gap rule applied to points.
   */
  categoryAt: (x: string | number) => number | null
  /** The member's orientation; `false` is BarChart's horizontal form. */
  vertical: boolean
}

/**
 * App-space annotations (plus the baseline) as px-space geometry.
 *
 * Rules and spans stay one-dimensional: a position along the value axis. The
 * drawing layer is told which screen axis that is. Marks come out as screen
 * points with the orientation already applied. A point's `x` is a position on
 * the *category* axis and its `y` a value, whichever way those axes run.
 */
export function mapAnnotations(input: MapAnnotationsInput): MappedAnnotations {
  const { annotations, baseline, valueAt, categoryAt, vertical } = input
  const mapped: MappedAnnotations = { rules: [], spans: [], marks: [] }

  if (baseline !== undefined) {
    mapped.rules.push({
      key: 'baseline',
      at: valueAt(baseline.value),
      ...(baseline.label === undefined ? {} : { label: baseline.label }),
    })
  }

  ;(annotations ?? []).forEach((annotation, index) => {
    if (annotation.kind === 'line') {
      mapped.rules.push({
        key: `line-${index}`,
        at: valueAt(annotation.value),
        ...(annotation.label === undefined ? {} : { label: annotation.label }),
      })
      return
    }
    if (annotation.kind === 'band') {
      mapped.spans.push({
        key: `band-${index}`,
        from: valueAt(annotation.from),
        to: valueAt(annotation.to),
        ...(annotation.label === undefined ? {} : { label: annotation.label }),
      })
      return
    }
    const along = categoryAt(annotation.x)
    if (along === null) return
    const value = valueAt(annotation.y)
    mapped.marks.push({
      key: `point-${index}`,
      x: vertical ? along : value,
      y: vertical ? value : along,
      label: annotation.label,
    })
  })

  return mapped
}

/** An estimated label box on the plot, for the collision decision. */
export interface LabelBox {
  x0: number
  x1: number
  y0: number
  y1: number
}

/** The height of one line of `text.xs`, for boxes estimated before layout. */
const LABEL_LINE_PX = ESTIMATED_AXIS_TEXT_PX * 1.4

/** The estimated box of an end-aligned label whose anchor is at (x, y). */
export function endAlignedBox(text: string, x: number, y: number): LabelBox {
  const width = estimateTextWidth(text, ESTIMATED_AXIS_TEXT_PX)
  return { x0: x - width, x1: x, y0: y - LABEL_LINE_PX, y1: y }
}

/** The estimated box of a centre-anchored label whose anchor is at (x, y). */
export function centredBox(text: string, x: number, y: number): LabelBox {
  const width = estimateTextWidth(text, ESTIMATED_AXIS_TEXT_PX)
  return { x0: x - width / 2, x1: x + width / 2, y0: y - LABEL_LINE_PX, y1: y }
}

/**
 * Which labels of a set overlap another of the set. `true` at an index means
 * that label overlaps one.
 *
 * The annotation layer places its labels one at a time instead
 * (`annotationLayers`): a label that would overlap one already placed takes
 * another clear place, and is dropped only where it has none.
 */
export function collidingLabels(boxes: readonly LabelBox[]): boolean[] {
  const drops = boxes.map(() => false)
  for (let a = 0; a < boxes.length; a += 1) {
    for (let b = a + 1; b < boxes.length; b += 1) {
      if (overlap(boxes[a]!, boxes[b]!)) {
        drops[a] = true
        drops[b] = true
      }
    }
  }
  return drops
}

/** Whether two estimated label boxes share any area. */
function overlap(left: LabelBox, right: LabelBox): boolean {
  return !(left.x1 <= right.x0 || right.x1 <= left.x0 || left.y1 <= right.y0 || right.y1 <= left.y0)
}

/**
 * A LineChart's end labels, or none where one of them would be drawn over a
 * label of the ink layer. Each end label is end-aligned at `x`, the plot's
 * inline end, on its `baseline`, which is where a rule's label sits too, so an
 * endpoint near a baseline's value puts the two texts on one line.
 *
 * The annotation's label stays, because it is text the app asked for, and the
 * end labels go, the whole set, because they are one derived reading that the
 * legend and the tooltip carry as well (`endLabelsFor`). Nudging either apart
 * would move a label away from what it names.
 */
export function endLabelsClearOf<T extends { text: string; baseline: number }>(
  ends: readonly T[],
  x: number,
  ink: AnnotationInk | null,
): T[] {
  const asked = (ink?.labels ?? []).map((label) =>
    boxAt(estimateTextWidth(label.text, ESTIMATED_AXIS_TEXT_PX), label.x, label.y, label.anchor),
  )
  const covers = ends.some((end) => {
    const box = endAlignedBox(end.text, x, end.baseline)
    return asked.some((other) => overlap(box, other))
  })
  return covers ? [] : [...ends]
}

/**
 * The gap between a rule and its label: above or below it on a vertical
 * chart, and beside it at the plot's top or bottom on a horizontal one, where
 * the rule is upright.
 */
const RULE_LABEL_GAP = 4

/** The first line box below the plot's top edge, for a label at the top. */
const ROTATED_LABEL_BASELINE = 12

/** A label's gap from its point's centre: the marker's radius and its 2px ring. */
const POINT_LABEL_GAP = MARKER_RADIUS + 2

/** The air a label keeps from a stroke: half the 2px stroke and a pixel. */
const STROKE_CLEARANCE = 2

/** A band's wash: a rect across the plot, under the marks. */
export interface AnnotationWash {
  key: string
  x: number
  y: number
  width: number
  height: number
}

/** A label the ink layer draws, at its anchor. */
export interface AnnotationLabel {
  key: string
  text: string
  x: number
  y: number
  /** Which part of the text sits on `x`: its end, its middle or its start. */
  anchor: 'end' | 'middle' | 'start'
}

/** What the ink layer draws over the marks. */
export interface AnnotationInk {
  /** A band's two edges, as hairline paths. */
  spans: { key: string; from: string; to: string }[]
  rules: { key: string; d: string }[]
  marks: { key: string; cx: number; cy: number; r: number }[]
  /** The labels with a clear place. The annotation of a label with none still draws. */
  labels: AnnotationLabel[]
  /**
   * The keys of the annotations whose label has no clear place, which the
   * readout says instead (`annotationNotes`).
   */
  unlabelled: string[]
}

/**
 * The two layers of the shared annotation layer (`frame/ChartAnnotations` in
 * React, the described frame elsewhere), in px. The layer mounts twice,
 * because it sits both under and over the marks. The **wash** (a band's
 * `--pm-chart-other` fill at 0.08) goes under the data, so it cannot mute the
 * marks. The **ink** (hairline edges, dashed rules, point marks and all
 * labels) goes where the member draws its reference lines.
 *
 * `axis` is the *screen* axis that carries the value: `y` for vertical charts,
 * `x` for horizontal. `wash` is empty and `ink` is `null` when there is nothing
 * to draw in the layer.
 */
export interface AnnotationLayers {
  wash: AnnotationWash[]
  ink: AnnotationInk | null
}

/** A filled area: its top edge, and the y its fill reaches down to at each point. */
export interface DataFill {
  tops: readonly MaybePoint[]
  floors: readonly number[]
}

/**
 * What a member draws of its data, in px: what an annotation's label keeps
 * clear of.
 */
export interface DataInk {
  /** Marks drawn as boxes, each the box it covers: a bar, a segment, a marker, a point. */
  boxes: readonly LabelBox[]
  /** Strokes, each the points its line joins in order, a `null` breaking it. */
  strokes: readonly (readonly MaybePoint[])[]
  /** Filled areas, from each top edge down to its floor. */
  fills: readonly DataFill[]
  /** The curve that joins the points of every stroke and every fill's top edge. */
  curve: PathCurve
}

const NO_DATA: DataInk = { boxes: [], strokes: [], fills: [], curve: 'linear' }

/** The box a marker or a point of radius `r` covers, its 2px ring included. */
export function dotBox(x: number, y: number, r: number): LabelBox {
  const reach = r + 2
  return { x0: x - reach, x1: x + reach, y0: y - reach, y1: y + reach }
}

/**
 * The y range the curve joining `from` to `to` covers between `x0` and `x1`,
 * or `null` where it does not reach that far along x.
 *
 * A straight segment covers its chord. A step (`curveStepAfter`) holds its
 * first value and turns at its second point. A monotone curve (d3's
 * `curveMonotoneX`) stays inside its two points' box, and its tangents are
 * never steeper than twice the chord's, so it strays from the chord by at most
 * a quarter of the segment's rise.
 */
function curveSpan(
  from: PathPoint,
  to: PathPoint,
  x0: number,
  x1: number,
  curve: PathCurve,
): { y0: number; y1: number } | null {
  const low = Math.max(x0, Math.min(from.x, to.x))
  const high = Math.min(x1, Math.max(from.x, to.x))
  if (low > high) return null
  const rise = Math.abs(to.y - from.y)
  if (curve === 'step') {
    const turns = to.x >= low && to.x <= high
    return turns
      ? { y0: Math.min(from.y, to.y), y1: Math.max(from.y, to.y) }
      : { y0: from.y, y1: from.y }
  }
  if (from.x === to.x) return { y0: Math.min(from.y, to.y), y1: Math.max(from.y, to.y) }
  const at = (x: number) => from.y + ((to.y - from.y) * (x - from.x)) / (to.x - from.x)
  const stray = curve === 'monotone' ? rise / 4 : 0
  return {
    y0: Math.max(Math.min(at(low), at(high)) - stray, Math.min(from.y, to.y)),
    y1: Math.min(Math.max(at(low), at(high)) + stray, Math.max(from.y, to.y)),
  }
}

/**
 * Whether a label's box would be drawn over any of the data: a mark's box, a
 * stroke within `STROKE_CLEARANCE`, or a fill. A stroke and a fill are
 * measured over the label's own width, so a label beside where a line rises
 * is clear of it.
 */
function overData(box: LabelBox, data: DataInk): boolean {
  if (data.boxes.some((mark) => overlap(box, mark))) return true
  const near = {
    x0: box.x0 - STROKE_CLEARANCE,
    x1: box.x1 + STROKE_CLEARANCE,
    y0: box.y0 - STROKE_CLEARANCE,
    y1: box.y1 + STROKE_CLEARANCE,
  }
  /**
   * Whether the curve from the point before `index` to the point at it is
   * near, with a fill's two floors: its lower edge stays between them, as
   * its top edge stays between its two points.
   */
  const reaches = (points: readonly MaybePoint[], index: number, floors: readonly number[]) => {
    const from = points[index - 1]
    const to = points[index]
    if (from === null || from === undefined || to === null || to === undefined) return false
    const span = curveSpan(from, to, near.x0, near.x1, data.curve)
    if (span === null) return false
    // Touching counts: a flat stroke covers a range with no height.
    return !(near.y1 < Math.min(span.y0, ...floors) || Math.max(span.y1, ...floors) < near.y0)
  }
  return (
    data.strokes.some((stroke) => stroke.some((_, index) => reaches(stroke, index, []))) ||
    data.fills.some((fill) =>
      fill.tops.some((_, index) =>
        reaches(fill.tops, index, [fill.floors[index - 1] ?? 0, fill.floors[index] ?? 0]),
      ),
    )
  )
}

/** A place a label could take: its anchor, and the box its text would cover. */
type Candidate = Omit<AnnotationLabel, 'key' | 'text'> & { box: LabelBox }

/** The box of a label of width `width` drawn at `x` with `anchor`, on `baseline`. */
function boxAt(width: number, x: number, baseline: number, anchor: Candidate['anchor']): LabelBox {
  const x0 = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x
  return { x0, x1: x0 + width, y0: baseline - LABEL_LINE_PX, y1: baseline }
}

/**
 * The two layers in px, each label at its first clear place.
 *
 * A label belongs beside what it names: a rule's at an end of the plot, above
 * the rule or below it on a vertical chart, at the plot's top or bottom
 * beside the rule on a horizontal one; a band's at its upper edge on a
 * vertical chart and its inline-start edge on a horizontal one, as a rule's;
 * a point's above the point, below it, or at the plot's top over it. The
 * label takes the first of those places, in that order, where its text lies
 * inside the plot and is drawn over nothing else: none of the data (`data`,
 * what the member draws), no annotation's point and no label already placed.
 * Rules come first, the baseline first of them, then bands, then points. A
 * label with no clear place is not drawn, because text over the marks hides
 * them and reads as part of them. Its annotation still draws, because the app
 * asked for it, and its key is in `unlabelled`, so the readout says the label
 * instead (`annotationNotes`). Widths are estimated (`ESTIMATED_AXIS_TEXT_PX`),
 * the boxes rounded up to a line box.
 */
export function annotationLayers(
  annotations: MappedAnnotations,
  axis: 'x' | 'y',
  width: number,
  height: number,
  data: DataInk = NO_DATA,
): AnnotationLayers {
  const { rules, spans, marks } = annotations
  const upright = axis === 'y'
  const across = upright ? width : height

  const wash = spans.map((span) => {
    const near = Math.min(span.from, span.to)
    const size = Math.abs(span.to - span.from)
    return {
      key: span.key,
      x: upright ? 0 : near,
      y: upright ? near : 0,
      width: upright ? width : size,
      height: upright ? size : height,
    }
  })

  if (rules.length === 0 && spans.length === 0 && marks.length === 0) return { wash, ink: null }

  /** A rule across the plot at a value-axis position, pixel-aligned like every hairline. */
  const ruleAt = (at: number): string =>
    upright
      ? rulePath([0, crisp(at)], [across, crisp(at)])
      : rulePath([crisp(at), 0], [crisp(at), height])

  /** Whether a candidate's text lies inside the plot: its glyphs, from its baseline up. */
  const inside = ({ box }: Candidate) =>
    box.x0 >= 0 && box.x1 <= width && box.y1 - ESTIMATED_AXIS_TEXT_PX >= 0 && box.y1 <= height

  /** The places beside a rule, or a band's edge, at `at` along the value axis. */
  const besideRule = (text: string, at: number): Candidate[] => {
    const span = estimateTextWidth(text, ESTIMATED_AXIS_TEXT_PX)
    const at4 = (x: number, y: number, anchor: Candidate['anchor']): Candidate => ({
      x,
      y,
      anchor,
      box: boxAt(span, x, y, anchor),
    })
    if (upright) {
      const above = at - RULE_LABEL_GAP
      const below = at + RULE_LABEL_GAP + ESTIMATED_AXIS_TEXT_PX
      return [
        at4(width, above, 'end'),
        at4(width, below, 'end'),
        at4(0, above, 'start'),
        at4(0, below, 'start'),
      ]
    }
    const top = ROTATED_LABEL_BASELINE
    const bottom = height - RULE_LABEL_GAP
    return [
      at4(at, top, 'end'),
      at4(at + RULE_LABEL_GAP, top, 'start'),
      at4(at, bottom, 'end'),
      at4(at + RULE_LABEL_GAP, bottom, 'start'),
    ]
  }

  /**
   * The places by a point: above it, below it, and at the plot's top over it
   * where that is clear of the point itself. Above and below keep their gap
   * from the point, so the point is not in their way.
   */
  const byPoint = (text: string, x: number, y: number): Candidate[] => {
    const span = estimateTextWidth(text, ESTIMATED_AXIS_TEXT_PX)
    // Centred on the point, or held at the plot's end it would cross.
    const centred = (baseline: number): Candidate => {
      const anchor = x - span / 2 < 0 ? 'start' : x + span / 2 > width ? 'end' : 'middle'
      const at = anchor === 'start' ? 0 : anchor === 'end' ? width : x
      return { x: at, y: baseline, anchor, box: boxAt(span, at, baseline, anchor) }
    }
    const top = centred(ROTATED_LABEL_BASELINE)
    return [
      centred(y - POINT_LABEL_GAP),
      centred(y + POINT_LABEL_GAP + ESTIMATED_AXIS_TEXT_PX),
      ...(overlap(top.box, dotBox(x, y, MARKER_RADIUS)) ? [] : [top]),
    ]
  }

  const points = marks.map((mark) => ({
    key: mark.key,
    box: dotBox(mark.x, mark.y, MARKER_RADIUS),
  }))
  const placed: AnnotationLabel[] = []
  const taken: LabelBox[] = []
  const unlabelled: string[] = []
  const place = (key: string, text: string, candidates: readonly Candidate[]): void => {
    const clear = candidates.find(
      (candidate) =>
        inside(candidate) &&
        !overData(candidate.box, data) &&
        !points.some((point) => point.key !== key && overlap(candidate.box, point.box)) &&
        !taken.some((other) => overlap(candidate.box, other)),
    )
    if (clear === undefined) {
      unlabelled.push(key)
      return
    }
    placed.push({ key, text, x: clear.x, y: clear.y, anchor: clear.anchor })
    taken.push(clear.box)
  }

  for (const rule of rules) {
    if (rule.label !== undefined) place(rule.key, rule.label, besideRule(rule.label, rule.at))
  }
  for (const span of spans) {
    if (span.label !== undefined) {
      place(span.key, span.label, besideRule(span.label, Math.min(span.from, span.to)))
    }
  }
  for (const mark of marks) place(mark.key, mark.label, byPoint(mark.label, mark.x, mark.y))

  return {
    wash,
    ink: {
      spans: spans.map((span) => ({ key: span.key, from: ruleAt(span.from), to: ruleAt(span.to) })),
      rules: rules.map((rule) => ({ key: rule.key, d: ruleAt(rule.at) })),
      marks: marks.map((mark) => ({ key: mark.key, cx: mark.x, cy: mark.y, r: MARKER_RADIUS })),
      labels: placed,
      unlabelled,
    },
  }
}

/**
 * The readout of an annotation whose label is not drawn, as a row of the
 * tooltip and words of the live region: its label and its value, keyed in the
 * annotation ink (`--pm-chart-axis`).
 */
export interface AnnotationNote {
  /** The reading the note is read at: a point's nearest one, or `null` for every reading. */
  at: number | null
  row: ChartTooltipRow
}

export interface AnnotationNotesInput {
  annotations: readonly ChartAnnotation[] | undefined
  baseline: ChartBaseline | undefined
  /** The member's annotation ink, whose `unlabelled` keys are the notes said. */
  ink: AnnotationInk | null
  /** The value axis's format, which the notes' values are written in. */
  format: ValueFormat | undefined
  locale: string | undefined
  /**
   * The reading nearest a point at (x, y) in px, or `null` where there is
   * none: a row of a member read by rows, a mark of a ScatterChart.
   */
  readingAt: (x: number, y: number) => number | null
}

/**
 * What the readout says for each annotation whose label has no clear place
 * (`AnnotationInk.unlabelled`), so its words stay with the reader as a thinned
 * axis label's stay in the tooltip and the twin.
 *
 * A line's and a band's are read at every reading, after the series they are
 * read against: `Target 40`, `Usual 30–35`. A point's is read at the reading
 * nearest it, `Peak 44`. The values are in the value axis's format, and a band
 * is the en-dash range a Histogram's bins use. A drawn label adds no note,
 * because the reader sees its words.
 */
export function annotationNotes(input: AnnotationNotesInput): AnnotationNote[] {
  const { annotations, baseline, ink, format, locale, readingAt } = input
  if (ink === null || ink.unlabelled.length === 0) return []
  const paint = cssVar('chart.axis')
  const value = (at: number) => formatValue(at, format, locale)
  const note = (key: string, label: string, text: string, at: number | null): AnnotationNote => ({
    at,
    row: { key: `annotation-${key}`, label, value: text, paint },
  })
  return ink.unlabelled.flatMap((key): AnnotationNote[] => {
    if (key === 'baseline') {
      return baseline?.label === undefined
        ? []
        : [note(key, baseline.label, value(baseline.value), null)]
    }
    const annotation = annotations?.[Number(key.slice(key.indexOf('-') + 1))]
    if (annotation?.label === undefined) return []
    if (annotation.kind === 'line')
      return [note(key, annotation.label, value(annotation.value), null)]
    if (annotation.kind === 'band') {
      const low = Math.min(annotation.from, annotation.to)
      const high = Math.max(annotation.from, annotation.to)
      return [note(key, annotation.label, `${value(low)}–${value(high)}`, null)]
    }
    const mark = ink.marks.find((candidate) => candidate.key === key)
    const at = mark === undefined ? null : readingAt(mark.cx, mark.cy)
    return at === null ? [] : [note(key, annotation.label, value(annotation.y), at)]
  })
}

/** The notes read at a reading: every line's and band's, and each point's nearest it. */
export function notesAt(notes: readonly AnnotationNote[], at: number): ChartTooltipRow[] {
  return notes.filter((note) => note.at === null || note.at === at).map((note) => note.row)
}
