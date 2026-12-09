// LineChart (`design/components/line-chart.md`): change over time, one 2-point
// stroke per series through Swift Charts' `LineMark`, monotone or a step that
// holds until the next measurement, with the `area` variant's wash under each
// line, markers for a second channel besides colour, and selective end labels.
//
// The engine's rules, ported where Swift Charts decides otherwise
// (`packages/engine/src/charts/line-chart.ts`): the x scale is inferred as
// `time` when every value is an ISO date; a date-only value is a calendar
// date, never shifted by a timezone; a gap breaks the line, never drops it to
// zero, so each series is drawn as its runs between gaps; the y domain fits
// the data (`auto`) unless `zero` anchors it, nice'd to the web's ticks; the
// zero rule is drawn only when zero is in view; the wash closes to the
// domain's floor; end labels show each series' last value and are all
// dropped when two would collide. The legend toggles a series and the domain
// refits; the twin always holds every series.
//
// The reading position (`docs/charts.md`): a crosshair at the nearest x, whose
// readout lists every shown series. A tap reads the nearest row and a tap on
// the row already read calls `onSelect`; arrow keys and VoiceOver's swipes walk
// the rows. The brush, on a `time` or `linear` x with `onBrushEnd`, is Swift
// Charts' range selection (two fingers on iOS, a drag on macOS) or Shift with
// the arrows; it reports the rows it spans when the gesture ends or Return
// commits, and never filters the chart. Escape cancels a brush, then clears
// the reading. `syncId` shares the reading with sibling charts through the
// shared registry, as the x-domain value.

import Charts
import PolymorphTokens
import SwiftUI

public struct PMLineChart: PMLineChartRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.locale) private var environmentLocale
  private let props: PMLineChartProps
  private let reading: PMChartReading?

  public init(props: PMLineChartProps) {
    self.init(props: props, reading: nil)
  }

  /// A chart already read at `reading`: the states fixture's way to show the readout.
  init(props: PMLineChartProps, reading: PMChartReading?) {
    self.props = props
    self.reading = reading
  }

  public var body: some View {
    let locale = props.locale.map { Locale(identifier: $0) } ?? environmentLocale
    PMRangeChart(
      config: PMRangeChart.Config(
        member: "LineChart", label: props.label, size: props.size ?? .md, loading: props.loading,
        empty: props.data.isEmpty, attributes: ["variant": (props.variant ?? .line).rawValue],
        legend: .line, onSelect: props.onSelect, onBrushEnd: props.onBrushEnd,
        syncId: props.syncId, continuous: [.time, .linear], xKey: props.x.key),
      reading: reading
    ) { hidden in
      PMRangeModel(line: props, theme: theme, locale: locale, hidden: hidden)
    }
  }
}

// MARK: - What LineChart and AreaChart share around the plot

/// LineChart's and AreaChart's reading and brush (the engine's reading machine
/// and `brush.ts`): the arrows walk the rows, Home and End go to the ends, Up
/// and Down are not the chart's, since the readout already lists every series.
/// With a brush, Shift and an arrow extend a range from the reading position,
/// Return commits it, once and only when it spans two rows, and the committed
/// range stays on the plot; Escape first clears a range, then the reading.
struct PMRangeWalk: Equatable {
  var reading: PMChartReading?
  var brush: PMChartBrush?

  /// What a key did: nothing that is the chart's, a move, an activation at the
  /// reading, or a range committed.
  enum Outcome: Equatable {
    case ignored, moved, activate
    case commit(PMChartBrush)
  }

  /// The range on screen, when it was built on these `count` rows.
  func range(_ count: Int) -> PMChartBrush? { brush?.live(count) }

  mutating func press(_ key: PMChartKey, count: Int, brushable: Bool, selectable: Bool) -> Outcome {
    guard count > 0 else { return .ignored }
    switch key {
    case .escape:
      if range(count) != nil {
        brush = nil
        return .moved
      }
      guard reading != nil else { return .ignored }
      reading = nil
      return .moved
    case .extendNext, .extendPrevious:
      let delta = key == .extendNext ? 1 : -1
      guard brushable else {
        reading = .step(reading, by: delta, count: count)
        return .moved
      }
      // From the live reading position; with none, the first press lands on an end.
      let at = reading?.index
      let next = at.map { min(count - 1, max(0, $0 + delta)) } ?? (delta > 0 ? 0 : count - 1)
      let open = range(count).flatMap { $0.committed ? nil : $0 }
      brush = PMChartBrush(anchor: open?.anchor ?? at ?? next, edge: next, rows: count)
      var moved = reading ?? PMChartReading(index: next)
      moved.index = next
      reading = moved
      return .moved
    case .enter:
      if brushable, var open = range(count), !open.committed, open.anchor != open.edge {
        open.committed = true
        brush = open
        return .commit(open)
      }
      return selectable ? .activate : .ignored
    case .activate:
      return selectable ? .activate : .ignored
    case .next, .increment:
      reading = .step(reading, by: 1, count: count)
      return .moved
    case .previous, .decrement:
      reading = .step(reading, by: -1, count: count)
      return .moved
    case .first, .last:
      reading = .end(reading, last: key == .last, count: count)
      return .moved
    case .up, .down:
      return .ignored
    }
  }

  /// Keyboard focus left the plot: a range not yet committed and the reading go.
  mutating func blur(count: Int) {
    if let open = range(count), !open.committed { brush = nil }
    reading = nil
  }

  /// A pointer's range that ended on two different rows, committed and kept.
  mutating func dragged(_ anchor: Int, _ edge: Int, count: Int) -> PMChartBrush? {
    guard anchor != edge else { return nil }
    let range = PMChartBrush(anchor: anchor, edge: edge, committed: true, rows: count)
    brush = range
    return range
  }
}

/// A LineChart or an AreaChart: the frame, the plot, the legend that hides a
/// series, and the reading, the brush and the `syncId` group the two share.
struct PMRangeChart: View {
  /// What the member tells the chart about itself.
  struct Config {
    let member: String
    let label: String
    let size: PMControlSize
    let loading: Bool?
    let empty: Bool
    let attributes: [String: String]
    let legend: PMChartLegend.Shape
    let onSelect: (@MainActor (PMChartRowSelection) -> Void)?
    let onBrushEnd: (@MainActor (PMChartBrushRange) -> Void)?
    let syncId: String?
    /// The x scales the brush and the group work on.
    let continuous: Set<PMChartAxisKind>
    let xKey: String
  }

  @State private var hidden: Set<String> = []
  @State private var walk: PMRangeWalk
  @State private var touchRange: ClosedRange<Double>?
  @State private var syncID = UUID()
  private let config: Config
  private let model: @MainActor (Set<String>) -> PMRangeModel

  init(
    config: Config, reading: PMChartReading?,
    model: @escaping @MainActor (Set<String>) -> PMRangeModel
  ) {
    self.config = config
    self.model = model
    _walk = State(initialValue: PMRangeWalk(reading: reading))
  }

  var body: some View {
    let model = model(hidden)
    let state = PMChartState(empty: config.empty, loading: config.loading)
    PMChartFrame(
      member: config.member, label: config.label, size: config.size, state: state,
      attributes: config.attributes, empty: model.messages.empty, summary: model.summary,
      twin: model.twin, messages: model.messages
    ) {
      if config.empty {
        PMChartSkeleton()
      } else {
        PMRangePlot(
          model: model, reading: walk.reading, brush: walk.range(model.rows.count),
          touchRange: $touchRange, label: config.label, selectable: config.onSelect != nil,
          brushable: brushable(model), handle: { press($0, model: model) },
          tapped: { tapped($0, model: model) },
          committed: { dragged($0, model: model) }, blurred: { blur(model) })
      }
    } legend: {
      if model.painted.count >= 2 {
        PMChartLegend(series: model.painted, shape: config.legend, hidden: hidden) { key in
          if hidden.contains(key) { hidden.remove(key) } else { hidden.insert(key) }
        }
      }
    }
    .modifier(PMChartSyncMember(group: group(model), id: syncID) { receive($0, model: model) })
  }

  private func brushable(_ model: PMRangeModel) -> Bool {
    config.onBrushEnd != nil && config.continuous.contains(model.xs.kind)
  }

  /// The `syncId` group, on the x scales this member shares a reading on.
  private func group(_ model: PMRangeModel) -> String? {
    config.continuous.contains(model.xs.kind) ? config.syncId : nil
  }

  private func press(_ key: PMChartKey, model: PMRangeModel) -> Bool {
    let before = walk.reading?.index
    let outcome = walk.press(
      key, count: model.rows.count, brushable: brushable(model), selectable: config.onSelect != nil)
    if walk.reading?.index != before { send(model) }
    switch outcome {
    case .ignored: return false
    case .moved: break
    case .activate: activate(model)
    case .commit(let range): report(range, model: model)
    }
    return true
  }

  private func tapped(_ index: Int, model: PMRangeModel) {
    if walk.reading?.index == index, config.onSelect != nil {
      activate(model)
    } else {
      walk.reading = PMChartReading(index: index)
      send(model)
    }
  }

  private func dragged(_ span: PMChartBrush, model: PMRangeModel) {
    if let range = walk.dragged(span.anchor, span.edge, count: model.rows.count) {
      report(range, model: model)
    }
  }

  private func blur(_ model: PMRangeModel) {
    let read = walk.reading != nil
    walk.blur(count: model.rows.count)
    if read { send(model) }
  }

  /// Sends the reading's x-domain value to the group; nothing for a row with
  /// no x position, because sending none would clear the group.
  private func send(_ model: PMRangeModel) {
    guard let group = group(model) else { return }
    guard let reading = walk.reading else {
      PMChartSync.shared.publish(group, from: syncID, nil)
      return
    }
    guard model.xs.domainValues.indices.contains(reading.index),
      let value = model.xs.domainValues[reading.index]
    else { return }
    PMChartSync.shared.publish(group, from: syncID, value)
  }

  /// Another chart in the group read a value: this chart reads its nearest row.
  private func receive(_ value: Double?, model: PMRangeModel) {
    guard let value else {
      walk.reading = nil
      return
    }
    if let index = model.xs.nearest(value) { walk.reading = PMChartReading(index: index) }
  }

  private func report(_ span: PMChartBrush, model: PMRangeModel) {
    guard let onBrushEnd = config.onBrushEnd,
      let range = model.xs.range(span.anchor, span.edge, rows: model.rows, key: config.xKey)
    else { return }
    onBrushEnd(range)
  }

  private func activate(_ model: PMRangeModel) {
    guard let onSelect = config.onSelect, let index = walk.reading?.index,
      model.rows.indices.contains(index)
    else { return }
    onSelect(PMChartRowSelection(index: Double(index), datum: model.rows[index]))
  }
}

// MARK: - The plot LineChart and AreaChart share

/// What LineChart and AreaChart draw: the rows over a band, time or linear x,
/// the series as strokes and washes, the readout at a crosshair.
@MainActor
struct PMRangeModel {
  enum Fill {
    /// LineChart: each series' stroke, washed down to the floor in the area variant.
    case lines(wash: Bool)
    /// AreaChart: the series stacked, as volumes or as shares.
    case stacked(percent: Bool)
  }

  let rows: [PMChartRow]
  let x: PMChartXAxis
  let xs: PMChartXValues
  /// A linear x's domain and ticks, which fit the data (`auto`).
  let xDomain: PMChartDomain
  let fill: Fill
  let curve: InterpolationMethod
  /// Whether the curve is a step, which an annotation's label measures the strokes along.
  let stepped: Bool
  let markers: Bool
  /// The value axis's format: AreaChart's `percent` reads its ratios as percents.
  let format: PMValueFormat?
  /// A value's own format, in the readout and the twin.
  let cellFormat: PMValueFormat?
  let messages: PMChartMessages
  let text: PMChartText
  let painted: [PMChartPaint]
  let visible: [PMChartPaint]
  /// AreaChart's stack, per shown series, per row; empty for LineChart.
  let segments: [[PMChartSegment]]
  let domain: PMChartDomain
  let annotations: [PMChartAnnotation]
  let tooltip: PMChartTooltipStyle
  let summary: String
  let twin: PMChartTwinModel
  let label: String
  /// The measure the values are in, `y.label`, when the chart names one.
  let measure: String?
  let theme: PMTheme
  let height: CGFloat

  init(line props: PMLineChartProps, theme: PMTheme, locale: Locale, hidden: Set<String>) {
    let messages = props.messages ?? PMSpecDefault.chartRangeMessages
    let text = PMChartText(locale: locale, messages: messages)
    let painted = PMChartPalette.emphasised(
      PMChartPalette.series(props.series, theme), props.emphasis, theme.chart)
    let visible = painted.filter { !hidden.contains($0.key) }
    let values = props.data.flatMap { row in
      (visible.isEmpty ? painted : visible).compactMap { row.pmMeasure($0.key) }
    }
    self.init(
      rows: props.data, x: props.x, kind: props.x.kind(inferredFrom: props.data),
      fill: .lines(wash: props.variant == .area),
      curve: props.curve == .step ? .stepEnd : .monotone, stepped: props.curve == .step,
      markers: props.markers ?? false,
      format: props.y?.format, messages: messages, text: text, painted: painted, visible: visible,
      segments: [],
      domain: PMChartScale.value(
        values, zero: props.y?.domain == .zero, count: props.y?.ticks ?? 5),
      annotations: (props.baseline.map { [$0.annotation] } ?? []) + (props.annotations ?? []),
      tooltip: props.tooltip, label: props.label, measure: props.y?.label,
      size: props.size ?? .md, theme: theme, cellFormat: props.y?.format)
  }

  init(
    rows: [PMChartRow], x: PMChartXAxis, kind: PMChartAxisKind, fill: Fill,
    curve: InterpolationMethod, stepped: Bool = false, markers: Bool, format: PMValueFormat?,
    messages: PMChartMessages,
    text: PMChartText, painted: [PMChartPaint], visible: [PMChartPaint],
    segments: [[PMChartSegment]], domain: PMChartDomain, annotations: [PMChartAnnotation],
    tooltip: PMChartTooltip?, label: String, measure: String?, size: PMControlSize,
    theme: PMTheme, cellFormat: PMValueFormat?, twin: PMChartTwinModel? = nil
  ) {
    let xs = PMChartXValues(rows: rows, x: x, kind: kind, text: text, countsGranularity: true)
    self.rows = rows
    self.x = x
    self.xs = xs
    self.xDomain = PMChartScale.value(
      xs.numbers.compactMap { $0 }, zero: false, count: x.ticks ?? 5)
    self.fill = fill
    self.curve = curve
    self.stepped = stepped
    self.markers = markers
    self.format = format
    self.cellFormat = cellFormat
    self.messages = messages
    self.text = text
    self.painted = painted
    self.visible = visible
    self.segments = segments
    self.domain = domain
    self.annotations = annotations
    self.tooltip = PMChartTooltipStyle(tooltip)
    self.summary = messages.summary(
      PMChartSummaryFacts(
        label: label, series: painted.map(\.label), points: Double(rows.count), measure: measure))
    self.twin =
      twin
      ?? .series(
        x: x, categories: xs.labels, rows: rows, series: painted, format: format, text: text)
    self.label = label
    self.measure = measure
    self.theme = theme
    // The plot's height without the x axis's line, which the frame's height includes.
    self.height =
      PMChartMetrics.height(size, theme.defaultDensity.space) - theme.text.xs.lineBox
      - theme.defaultDensity.space.s1
  }

  var stacked: Bool {
    if case .stacked = fill { return true }
    return false
  }

  /// Whether a wash is drawn under each stroke: AreaChart's bands, LineChart's `area` variant.
  var washed: Bool {
    if case .lines(wash: false) = fill { return false }
    return true
  }

  /// The value a series draws at a row: its own, or its stack's top.
  func top(_ series: Int, _ row: Int) -> Double? {
    guard stacked else { return rows[row].pmMeasure(visible[series].key) }
    let segment = segments[series][row]
    return segment.present ? segment.to : nil
  }

  /// The readout's rows at a row: every shown series, a gap said as `noData`.
  func rows(at index: Int) -> [PMChartReadoutRow] {
    visible.enumerated().map { at, entry in
      let value = rows[index].pmMeasure(entry.key)
      var printed = value.map { text.number($0, cellFormat) } ?? messages.noData
      if case .stacked(percent: true) = fill, let value,
        segments[at].indices.contains(index)
      {
        // In `percent` a value is never shown without its share.
        let share = segments[at][index].to - segments[at][index].from
        printed =
          "\(text.number(value, cellFormat)) · \(text.number(share, PMValueFormat(style: .percent)))"
      }
      return PMChartReadoutRow(
        key: entry.key, label: entry.label, value: printed, paint: entry.paint)
    }
  }

  /// One end label: the series it ends, its value and its text, and whether
  /// it sits below the endpoint.
  struct EndLabel {
    let series: Int
    let value: Double
    let text: String
    let below: Bool
  }

  /// The selective end labels (`endLabelsFor`): each shown series' last value,
  /// its text above the endpoint, or below it where the plot has no room above
  /// (`labelBaseline`), and all of them dropped when two baselines on a plot
  /// `height` tall would come nearer than a line of the engine's estimated text,
  /// or when one, end-aligned at the plot's `width`, would cover a box in
  /// `clearOf`: an annotation's label, which the app asked for
  /// (`endLabelsClearOf`).
  func endLabels(height: CGFloat, width: CGFloat? = nil, clearOf asked: [CGRect] = []) -> [EndLabel] {
    guard !stacked, let last = rows.indices.last else { return [] }
    let span = domain.upper - domain.lower
    let estimate = PMRecipe.chartTextEstimate
    let gap = PMChartMetrics.marker + PMChartMetrics.endLabelGap
    var labels: [EndLabel] = []
    var baselines: [CGFloat] = []
    for at in visible.indices {
      guard let value = rows[last].pmMeasure(visible[at].key) else { continue }
      let y = span > 0 ? CGFloat((domain.upper - value) / span) * height : height
      let fits = y - gap - estimate >= 0
      baselines.append(fits ? y - gap : y + gap + estimate)
      labels.append(EndLabel(series: at, value: value, text: text.number(value, format), below: !fits))
    }
    let sorted = baselines.sorted()
    for (a, b) in zip(sorted, sorted.dropFirst()) where b - a < estimate * PMRecipe.chartLabelLine {
      return []
    }
    if let width {
      let line = estimate * PMRecipe.chartLabelLine
      for (label, baseline) in zip(labels, baselines) {
        let wide = PMChartMetrics.estimate(label.text, size: estimate)
        let box = CGRect(x: width - wide, y: baseline - line, width: wide, height: line)
        if asked.contains(where: { !PMChartAnnotationLayer.apart(box, $0) }) { return [] }
      }
    }
    return labels
  }

  /// What the plot draws of its data on a plot of `size`, in its points,
  /// which a line's or a band's label keeps clear of (`DataInk`): each
  /// shown series' stroke, its markers and its wash down to its floor, and
  /// the point annotations' markers.
  func dataInk(_ size: CGSize) -> PMChartDataInk {
    let along = xs.positions(width: size.width, linear: xDomain)
    let y = { (value: Double) in self.domain.place(value, length: size.height) }
    var ink = PMChartDataInk(curve: stepped ? .step : .monotone)
    for at in visible.indices {
      let points = rows.indices.map { row -> CGPoint? in
        guard let x = along[row], let value = top(at, row) else { return nil }
        return CGPoint(x: x, y: y(value))
      }
      ink.strokes.append(points)
      if markers {
        ink.boxes += points.compactMap { $0.map(PMChartDataInk.marker) }
      }
      if washed {
        let floors = rows.indices.map { row -> CGFloat in
          guard stacked else { return y(domain.lower) }
          let segment = segments[at][row]
          return segment.present ? y(segment.from) : 0
        }
        ink.fills.append((tops: points, floors: floors))
      }
    }
    for annotation in annotations {
      if case .point(let point) = annotation,
        let x = xs.position(of: point.x, width: size.width, linear: xDomain)
      {
        ink.boxes.append(PMChartDataInk.marker(CGPoint(x: x, y: y(point.y))))
      }
    }
    return ink
  }

  /// Each series' runs between gaps: a gap breaks the line, never drops it to zero.
  func runs(_ series: Int) -> [[Int]] {
    var runs: [[Int]] = [[]]
    for row in rows.indices {
      if top(series, row) != nil, xs.domainValues[row] != nil {
        runs[runs.count - 1].append(row)
      } else if !runs[runs.count - 1].isEmpty {
        runs.append([])
      }
    }
    return runs.filter { !$0.isEmpty }
  }

  var descriptor: PMChartDescriptor? {
    guard !rows.isEmpty else { return nil }
    let continuous = xs.kind != .band
    let values = xs.domainValues.compactMap { $0 }
    return PMChartDescriptor(
      title: label, summary: summary, xTitle: x.label ?? x.key,
      bands: continuous ? nil : xs.labels,
      xRange: (values.min() ?? 0)...max(values.max() ?? 1, values.min() ?? 0),
      xFormat: xs.kind == .linear ? x.format : nil,
      yTitle: measure ?? (painted.count == 1 ? painted[0].label : label), yRange: domain.range,
      yFormat: format, locale: text.locale,
      series: painted.map { entry in
        PMChartDescriptor.Series(
          name: entry.label, continuous: true,
          points: rows.indices.compactMap { index in
            guard let y = rows[index].pmMeasure(entry.key) else { return nil }
            return (
              band: continuous ? nil : xs.labels[index], x: xs.domainValues[index] ?? 0, y: y
            )
          })
      })
  }
}

/// The plot of a LineChart or an AreaChart, over the x its rows hold.
struct PMRangePlot: View {
  @Environment(\.pmTheme) private var theme
  let model: PMRangeModel
  let reading: PMChartReading?
  let brush: PMChartBrush?
  @Binding var touchRange: ClosedRange<Double>?
  let label: String
  let selectable: Bool
  let brushable: Bool
  let handle: (PMChartKey) -> Bool
  let tapped: (Int) -> Void
  let committed: (PMChartBrush) -> Void
  let blurred: () -> Void
  /// The plot's measured size, without the axes: the height the end labels'
  /// collisions are measured on, as the engine measures them on the plot.
  @State private var plotSize: CGSize? = nil
  /// The text size, which the value axis's labels are spaced by.
  var textScale = PMTextScale()

  var body: some View {
    Group {
      switch model.xs.kind {
      case .band: chart(model.xs.bands.map { Optional($0) })
      case .time: chart(model.xs.dates)
      case .linear: chart(model.xs.numbers)
      }
    }
    .pmChartPlot(
      label: label, spoken: spoken, selectable: selectable, interactive: true,
      descriptor: model.descriptor, blurred: blurred, handle: handle)
  }

  private var spoken: String {
    guard let reading, model.rows.indices.contains(reading.index) else {
      return model.text.spoken(model.summary, selectable: selectable)
    }
    return PMChartSpoken.reading(model.xs.labels[reading.index], rows(at: reading.index))
  }

  /// The annotation layer, its labels clear of the data once the plot is measured.
  private var layer: PMChartAnnotationLayer {
    PMChartAnnotationLayer(
      annotations: model.annotations, theme: theme, plot: plotSize, domain: model.domain,
      data: plotSize.map { model.dataInk($0) } ?? PMChartDataInk())
  }

  /// The readout's rows at a row: every shown series, then each line and band
  /// whose label has no clear place in the plot.
  private func rows(at index: Int) -> [PMChartReadoutRow] {
    let series = model.rows(at: index)
    guard !series.isEmpty else { return series }
    return series + layer.notes(format: model.cellFormat, text: model.text)
  }

  private var xName: String { model.x.label ?? model.x.key }

  private func chart<X: Plottable & Comparable>(_ xs: [X?]) -> some View {
    let layer = self.layer
    let stroke = StrokeStyle(
      lineWidth: PMChartMetrics.stroke, lineCap: .round, lineJoin: .round)
    return Chart {
      layer.wash()
      if let span = brushSpan(xs) {
        RectangleMark(xStart: .value(xName, span.lowerBound), xEnd: .value(xName, span.upperBound))
          .foregroundStyle(theme.colors.selectionSurface.color)
        RuleMark(x: .value(xName, span.lowerBound))
          .lineStyle(StrokeStyle(lineWidth: PMChartMetrics.hairline))
          .foregroundStyle(theme.colors.selectionBorder.color)
        RuleMark(x: .value(xName, span.upperBound))
          .lineStyle(StrokeStyle(lineWidth: PMChartMetrics.hairline))
          .foregroundStyle(theme.colors.selectionBorder.color)
      }
      ForEach(Array(model.visible.enumerated()), id: \.element.key) { at, entry in
        ForEach(Array(model.runs(at).enumerated()), id: \.offset) { run, indices in
          ForEach(indices, id: \.self) { index in
            if let x = xs[index], let y = model.top(at, index) {
              if model.washed {
                washMark(x: x, y: y, series: at, row: index, run: run, entry: entry)
              }
              LineMark(
                x: .value(xName, x), y: .value(entry.label, y),
                series: .value(entry.label, "\(entry.key)-\(run)")
              )
              .foregroundStyle(entry.paint.color)
              .lineStyle(stroke)
              .interpolationMethod(model.curve)
            }
          }
        }
        if model.markers {
          ForEach(model.rows.indices, id: \.self) { index in
            if let x = xs[index], let y = model.top(at, index) {
              PointMark(x: .value(xName, x), y: .value(entry.label, y))
                .symbol {
                  PMChartMarker(paint: entry.paint, active: reading?.index == index)
                }
            }
          }
        }
      }
      if model.domain.holdsZero {
        RuleMark(y: .value(label, 0))
          .lineStyle(StrokeStyle(lineWidth: PMChartMetrics.hairline))
          .foregroundStyle(theme.chart.axis.color)
      }
      layer.ink()
      layer.points { value -> X? in self.x(of: value, like: xs) }
      ForEach(
        model.endLabels(
          height: plotSize?.height ?? model.height, width: plotSize?.width,
          clearOf: layer.drawnLabelBoxes()),
        id: \.series
      ) { ending in
        // At the plot's end, as the web sets them: the domain's end on a
        // continuous x, the last band on a band one.
        if let x = end(of: xs) {
          // Above the endpoint, or below it where the plot has no room above.
          PointMark(x: .value(xName, x), y: .value(label, ending.value))
            .opacity(0)
            .annotation(
              position: ending.below ? .bottom : .top, alignment: .trailing,
              spacing: PMChartMetrics.marker + PMChartMetrics.endLabelGap,
              overflowResolution: .init(x: .fit(to: .plot), y: .disabled)
            ) { PMChartEndLabel(text: ending.text) }
        }
      }
      if let reading, model.rows.indices.contains(reading.index), let x = xs[reading.index] {
        RuleMark(x: .value(xName, x))
          .lineStyle(StrokeStyle(lineWidth: PMChartMetrics.hairline))
          .foregroundStyle(theme.chart.axis.color)
          .annotation(
            position: .top, spacing: 0,
            overflowResolution: .init(x: .fit(to: .chart), y: .fit(to: .chart))
          ) {
            if model.tooltip.visible {
              PMChartReadout(
                header: model.xs.labels[reading.index], rows: rows(at: reading.index),
                style: model.tooltip)
            }
          }
      }
    }
    .chartLegend(.hidden)
    .chartYScale(domain: model.domain.range)
    .chartYAxis {
      PMChartAxes.value(
        model.domain, theme.chart.grid, length: plotSize?.height, scale: textScale.factor
      ) { model.text.number($0, model.format) }
    }
    .modifier(PMRangeXAxis(model: model, xs: xs, width: plotSize?.width))
    .modifier(PMRangeBrushSelection(xs: xs, kind: model.xs.kind, on: brushable, range: $touchRange))
    .onChange(of: touchRange) { previous, now in
      // The gesture ended: commit the rows nearest its two ends.
      guard now == nil, let previous, let low = model.xs.nearest(previous.lowerBound),
        let high = model.xs.nearest(previous.upperBound), low != high
      else { return }
      committed(PMChartBrush(anchor: low, edge: high))
    }
    .chartOverlay { proxy in
      GeometryReader { overlay in
        Rectangle().fill(.clear).contentShape(.rect)
          .onAppear { plotSize = proxy.plotSize }
          .onChange(of: proxy.plotSize) { _, size in plotSize = size }
          .gesture(
            SpatialTapGesture().onEnded { tap in
              guard let frame = proxy.plotFrame else { return }
              let at = tap.location.x - overlay[frame].origin.x
              let nearest = xs.indices
                .compactMap { index in
                  xs[index].flatMap { proxy.position(forX: $0) }.map { (index, abs($0 - at)) }
                }
                .min { $0.1 < $1.1 }
              if let nearest { tapped(nearest.0) }
            })
      }
    }
  }

  @ChartContentBuilder
  private func washMark<X: Plottable>(
    x: X, y: Double, series: Int, row: Int, run: Int, entry: PMChartPaint
  ) -> some ChartContent {
    if model.stacked {
      let segment = model.segments[series][row]
      AreaMark(
        x: .value(xName, x), yStart: .value(entry.label, segment.from),
        yEnd: .value(entry.label, segment.to), series: .value(entry.label, "\(entry.key)-\(run)")
      )
      .foregroundStyle(entry.paint.color.opacity(PMChartMetrics.wash))
      .interpolationMethod(model.curve)
      // Touching bands are parted by a surface gap at the lower edge, never a stroke.
      .offset(yStart: series > 0 ? -PMChartMetrics.gap : 0)
    } else {
      // LineChart's `area` wash, closed to the domain's floor.
      AreaMark(
        x: .value(xName, x), yStart: .value(entry.label, model.domain.lower),
        yEnd: .value(entry.label, y), series: .value(entry.label, "\(entry.key)-\(run)")
      )
      .foregroundStyle(entry.paint.color.opacity(PMChartMetrics.wash))
      .interpolationMethod(model.curve)
    }
  }

  /// The brush's span on the x axis: Shift and the arrows', or the gesture's.
  private func brushSpan<X: Plottable & Comparable>(_ xs: [X?]) -> ClosedRange<X>? {
    if let brush, let a = xs[brush.anchor], let b = xs[brush.edge] {
      return min(a, b)...max(a, b)
    }
    guard let touchRange, let low = model.xs.nearest(touchRange.lowerBound),
      let high = model.xs.nearest(touchRange.upperBound), let a = xs[low], let b = xs[high]
    else { return nil }
    return min(a, b)...max(a, b)
  }

  /// Where the plot ends along x: the nice'd domain's end on a time or a
  /// linear axis, which the last row may sit before, or the last row's band.
  private func end<X>(of xs: [X?]) -> X? {
    switch model.xs.kind {
    case .time: return model.xs.time?.upper as? X
    case .linear: return model.xDomain.upper as? X
    case .band: return model.rows.indices.last.flatMap { xs[$0] }
    }
  }

  /// An annotation's x mapped through this axis.
  private func x<X>(of value: PMChartValue, like xs: [X?]) -> X? {
    switch (model.xs.kind, value) {
    case (.band, _):
      // A point on a band the axis does not have is not drawn (`categoryAt`).
      return model.xs.bands.contains(value.written) ? value.written as? X : nil
    case (.time, .text(let text)): return PMChartTime.parse(text) as? X
    case (.linear, .number(let number)): return number as? X
    default: return nil
    }
  }
}

/// The x axis by its scale: the bands' labels, dates at their granularity, or
/// the linear scale's ticks, never with gridlines, because x is not the value axis.
private struct PMRangeXAxis<X: Plottable>: ViewModifier {
  let model: PMRangeModel
  let xs: [X?]
  /// The plot's measured width, which band labels are thinned to.
  let width: CGFloat?

  func body(content: Content) -> some View {
    let text = model.text
    let format = model.x.format
    switch model.xs.kind {
    case .band:
      let label = { (band: String) in
        model.xs.bands.firstIndex(of: band).map { model.xs.labels[$0] } ?? band
      }
      let kept = PMChartAxes.thinned(model.xs.bands, length: width, across: true, label: label)
      let anchors = PMChartAxes.bandAnchors(model.xs.bands, kept: kept, length: width, label: label)
      content.chartXAxis {
        PMChartAxes.band(kept, anchors: anchors) { label($0) }
      }
    case .time:
      // The engine's nice'd domain and ticks, so the plot spans and labels
      // the dates the web's does.
      let granularity = model.xs.granularity
      if let time = model.xs.time {
        content
          .chartXScale(domain: time.range)
          .chartXAxis {
            PMChartAxes.time(time, length: width) { text.date($0, granularity) }
          }
      } else {
        content
      }
    case .linear:
      let domain = model.xDomain
      content
        .chartXScale(domain: domain.range)
        .chartXAxis {
          PMChartAxes.continuous(domain.ticks, span: domain.range, length: width) {
            text.number($0, format)
          }
        }
    }
  }
}

/// Swift Charts' range selection, which the brush is, on a continuous x with
/// `onBrushEnd`; the range is kept as x-domain values (seconds on a time axis).
private struct PMRangeBrushSelection<X: Plottable>: ViewModifier {
  let xs: [X?]
  let kind: PMChartAxisKind
  let on: Bool
  @Binding var range: ClosedRange<Double>?

  func body(content: Content) -> some View {
    switch (on, kind) {
    case (true, .time):
      content.chartXSelection(
        range: Binding(
          get: {
            range.map {
              Date(timeIntervalSince1970: $0.lowerBound)...Date(timeIntervalSince1970: $0.upperBound)
            }
          },
          set: { dates in
            range = dates.map {
              $0.lowerBound.timeIntervalSince1970...$0.upperBound.timeIntervalSince1970
            }
          }))
    case (true, .linear):
      content.chartXSelection(range: $range)
    default:
      content
    }
  }
}

// MARK: - States

/// LineChart's states, from the spec's States table, with the reading shown.
public struct LineChartStates: PMStates {
  public let member = "LineChart"

  public init() {}

  /// Thirty days of calendar dates, with no timezone to shift them.
  static let days: [PMChartRow] = (0..<30).map { index in
    let opened = [28, 34, 31, 45, 39, 22, 18][index % 7]
    let resolved = [25, 30, 33, 41, 37, 20, 16][index % 7]
    return [
      "day": .text(String(format: "2026-07-%02d", index + 1)),
      "opened": .number(Double(opened + index % 5)),
      "resolved": .number(Double(resolved + index % 4)),
    ]
  }

  static let pair = [
    PMChartSeries(key: "opened", label: "Opened"), PMChartSeries(key: "resolved", label: "Resolved"),
  ]

  private static let backlog: [PMChartRow] = days.enumerated().map { index, row in
    ["day": row.pmCell("day"), "backlog": .number(Double(120 + index * 3 - (index % 6) * 8))]
  }

  private static let withGap: [PMChartRow] = days.enumerated().map { index, row in
    var row = row
    if (12...16).contains(index) { row["resolved"] = .some(nil) }
    return row
  }

  private static let months: [PMChartRow] = [
    ["month": "2026-03-01", "tickets": 1840], ["month": "2026-04-01", "tickets": 2110],
    ["month": "2026-05-01", "tickets": 1975], ["month": "2026-06-01", "tickets": 2260],
    ["month": "2026-07-01", "tickets": 2405], ["month": "2026-08-01", "tickets": 2190],
  ]

  private static let teams = ["Frontline", "Billing", "Technical", "Escalations"].map {
    PMChartSeries(key: $0, label: $0)
  }

  private static let weeks = ["W27", "W28", "W29", "W30", "W31", "W32"]

  private static let teamRows: [PMChartRow] = weeks.enumerated().map { index, week in
    [
      "week": .text(week), "Frontline": .number(Double(46 - index * 2)),
      "Billing": .number(Double(62 - index)), "Technical": .number(Double(88 - index * 3)),
      "Escalations": .number(Double(140 - index * 9)),
    ]
  }

  private static let response: [PMChartRow] = weeks.enumerated().map { index, week in
    ["week": .text(week), "minutes": .number(Double(38 - index * 2))]
  }

  private static let eight = ["Email", "Chat", "Phone", "Social", "Portal", "API", "Partner", "Walk-in"]
    .map { PMChartSeries(key: $0.lowercased().filter(\.isLetter), label: $0) }

  private static let eightRows: [PMChartRow] = ["W29", "W30", "W31", "W32"].enumerated().map {
    index, week in
    var row: PMChartRow = ["week": .text(week)]
    for (at, entry) in eight.enumerated() { row[entry.key] = .number(Double(40 - at * 4 + index * 2)) }
    return row
  }

  private static let refunds: [PMChartRow] = ["W29", "W30", "W31", "W32"].enumerated().map {
    index, week in ["week": .text(week), "refunds": .number(Double(1240 + index * 310))]
  }

  private static let day = PMChartXAxis(key: "day", scale: .time, label: "Day")
  private static let week = PMChartXAxis(key: "week", label: "Week")

  public var entries: [PMStateEntry] {
    let relay = PMLineChartProps(
      data: Self.days, series: Self.pair, x: Self.day,
      label: "Tickets opened and resolved by day")
    return [
      PMStateEntry(
        "the Relay pair",
        expect: ["size": "md", "variant": "line", "label": "Tickets opened and resolved by day"]
      ) { PMLineChart(props: relay) },
      PMStateEntry("single series area", expect: ["variant": "area"]) {
        PMLineChart(
          props: PMLineChartProps(
            data: Self.backlog, series: [PMChartSeries(key: "backlog", label: "Open backlog")],
            x: Self.day, label: "Open backlog by day", variant: .area))
      },
      PMStateEntry("markers") {
        PMLineChart(
          props: PMLineChartProps(
            data: Array(Self.days.prefix(10)), series: Self.pair, x: Self.day,
            label: "Opened and resolved, with points", markers: true))
      },
      PMStateEntry("gap") {
        PMLineChart(
          props: PMLineChartProps(
            data: Self.withGap, series: Self.pair, x: Self.day,
            label: "Opened and resolved, with a reporting gap"))
      },
      PMStateEntry("band-of-dates") {
        PMLineChart(
          props: PMLineChartProps(
            data: Self.months,
            series: [PMChartSeries(key: "tickets", label: "Tickets")],
            x: PMChartXAxis(
              key: "month", label: "Month",
              format: PMValueFormat(style: .date, granularity: .month)),
            label: "Tickets by month"))
      },
      PMStateEntry("emphasis") {
        PMLineChart(
          props: PMLineChartProps(
            data: Self.teamRows, series: Self.teams, x: Self.week, label: "Resolution time by team",
            emphasis: "Escalations"))
      },
      PMStateEntry("baseline") {
        PMLineChart(
          props: PMLineChartProps(
            data: Self.response, series: [PMChartSeries(key: "minutes", label: "First response")],
            x: Self.week, label: "First response against the SLA",
            baseline: PMChartBaseline(value: 30, label: "SLA")))
      },
      PMStateEntry("max series") {
        PMLineChart(
          props: PMLineChartProps(
            data: Self.eightRows, series: Self.eight, x: Self.week, label: "Volume by channel"))
      },
      PMStateEntry("status-toned") {
        PMLineChart(
          props: PMLineChartProps(
            data: Self.teamRows,
            series: [
              PMChartSeries(key: "Frontline", label: "Frontline"),
              PMChartSeries(key: "Escalations", label: "Error rate", tone: .danger),
            ],
            x: Self.week,
            label: "Frontline volume and error rate"))
      },
      PMStateEntry("y currency") {
        PMLineChart(
          props: PMLineChartProps(
            data: Self.refunds,
            series: [PMChartSeries(key: "refunds", label: "Refunds")],
            x: Self.week,
            label: "Weekly refunds",
            y: PMChartYAxis(
              format: PMValueFormat(style: .currency, currency: "USD", maximumFractionDigits: 0))))
      },
      PMStateEntry("empty", expect: ["state": "empty"]) {
        PMLineChart(
          props: PMLineChartProps(
            data: [], series: Self.pair, x: PMChartXAxis(key: "day", scale: .time),
            label: "Tickets by day"))
      },
      PMStateEntry("loading", expect: ["state": "loading"]) {
        PMLineChart(
          props: PMLineChartProps(
            data: Self.days, series: Self.pair, x: PMChartXAxis(key: "day", scale: .time),
            label: "Tickets by day", loading: true))
      },
      PMStateEntry("tooltip off") {
        PMLineChart(
          props: PMLineChartProps(
            data: Self.days, series: Self.pair, x: PMChartXAxis(key: "day", scale: .time),
            label: "Tickets by day, print", tooltip: .off),
          reading: PMChartReading(index: 9))
      },
      PMStateEntry("selectable") {
        PMLineChart(
          props: PMLineChartProps(
            data: Self.days, series: Self.pair, x: Self.day,
            label: "Tickets opened and resolved by day", onSelect: { _ in }))
      },
      PMStateEntry("brushable") {
        PMLineChart(
          props: PMLineChartProps(
            data: Self.days, series: [PMChartSeries(key: "opened", label: "Opened")], x: Self.day,
            label: "Tickets opened by day", onBrushEnd: { _ in }))
      },
      PMStateEntry("reading a day") {
        PMLineChart(props: relay, reading: PMChartReading(index: 9))
      },
      PMStateEntry("step curve with markers") {
        PMLineChart(
          props: PMLineChartProps(
            data: Self.response, series: [PMChartSeries(key: "minutes", label: "First response")],
            x: Self.week, label: "First response by week", y: PMChartYAxis(domain: .zero),
            markers: true, curve: .step))
      },
    ]
  }
}
