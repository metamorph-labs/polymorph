// BarChart (`design/components/bar-chart.md`): magnitudes compared, grouped,
// stacked or diverging (the Likert form), vertical or horizontal, through
// Swift Charts' `BarMark`.
//
// The engine's rules, ported where Swift Charts decides otherwise
// (`packages/engine/src/charts/bar-chart.ts`): the value axis is always
// anchored at zero and nice'd to the web's ticks; a stack with values on both
// sides of zero draws grouped; the diverging stack puts each sign outward from
// zero and paints each series by its arm; one signed series takes arm 3 by
// sign; a gap draws no bar. A bar is at most `space-6` thick and its group
// fills at most the band's 80%, a stacked segment gives its baseline end a
// 2-point surface gap to the one below, and only the data end of the outermost
// segment is rounded. The legend toggles a series and the domain refits; the
// twin always holds every series.
//
// `lines` draws further series as lines over vertical bars, through Swift
// Charts' `LineMark` at each band's centre, on the bars' one value axis, with
// a ringed `PointMark` at every value; a gap breaks the line. The lines take
// the slots after the bars', and join the legend with a line key, the readout,
// the walk after the bar series, `onSelect` and the twin. A horizontal chart
// draws no lines, as the engine's model does.
//
// The reading position (`docs/charts.md`): a tap reads the band under it, as
// a pointer's hover does on the web, and a tap on the band already read calls
// `onSelect`. Arrow keys and VoiceOver's swipes walk the bands, up and down
// walk the series in a band, Return, Space and VoiceOver's double tap call
// `onSelect`, Escape clears it. The readout sits over the band.

import Charts
import PolymorphTokens
import SwiftUI

public struct PMBarChart: PMBarChartRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.locale) private var environmentLocale
  @State private var hidden: Set<String>
  @State private var reading: PMChartReading?
  /// The plot's measured size, without the axes' gutters: the band axis the
  /// bars' thickness is taken from, as the engine takes it from the plot.
  @State private var plotSize: CGSize?
  private let props: PMBarChartProps

  public init(props: PMBarChartProps) {
    self.init(props: props, reading: nil)
  }

  /// A chart already read at `reading`, with `hidden` toggled off: the states
  /// fixture's way to show the readout and a hidden key.
  init(props: PMBarChartProps, reading: PMChartReading?, hidden: Set<String> = []) {
    self.props = props
    _reading = State(initialValue: reading)
    _hidden = State(initialValue: hidden)
  }

  public var body: some View {
    let model = BarModel(props: props, theme: theme, locale: locale, hidden: hidden)
    let state = PMChartState(empty: props.data.isEmpty, loading: props.loading)
    PMChartFrame(
      member: "BarChart", label: props.label, size: props.size ?? .md, state: state,
      attributes: [
        "orientation": (props.orientation ?? .vertical).rawValue, "mode": model.drawn,
      ],
      empty: model.messages.empty, summary: model.summary, twin: model.twin,
      messages: model.messages
    ) {
      if props.data.isEmpty {
        PMChartSkeleton()
      } else {
        plot(model)
      }
    } legend: {
      if model.painted.count >= 2 {
        PMChartLegend(
          series: model.painted, shape: .rect, lineKeys: model.lineKeys, hidden: hidden
        ) { key in
          if hidden.contains(key) { hidden.remove(key) } else { hidden.insert(key) }
          reading = nil
        }
      }
    }
  }

  private var locale: Locale { props.locale.map { Locale(identifier: $0) } ?? environmentLocale }

  // MARK: The plot

  private func plot(_ model: BarModel) -> some View {
    let vertical = model.vertical
    let annotations = layer(model)
    return GeometryReader { geometry in
      // The plot's band axis once it is measured; the whole chart's before.
      let length =
        plotSize.map { vertical ? $0.width : $0.height }
        ?? (vertical ? geometry.size.width : geometry.size.height)
      let slot = model.slot(length: length, theme: theme)
      // Points per unit of value along the value axis: the measured plot's, or
      // the whole chart's before the plot is measured.
      let unit = model.pointsPerUnit(
        plotSize.map { vertical ? $0.height : $0.width }
          ?? (vertical ? geometry.size.height : geometry.size.width))
      Chart {
        annotations.wash()
        ForEach(Array(model.rows.enumerated()), id: \.offset) { index, _ in
          ForEach(Array(model.bars.enumerated()), id: \.element.key) { at, entry in
            if let bar = model.bar(row: index, series: at), model.draws(bar, pointsPerUnit: unit) {
              mark(bar, model: model, slot: slot, unit: unit)
                .opacity(reading == nil || reading?.index == index ? 1 : PMChartMetrics.lift)
            }
          }
        }
        zeroRule(vertical: vertical)
        annotations.ink()
        annotations.points { value -> String? in model.band(of: value) }
        lines(model)
        if let reading, model.tooltip.visible, model.categories.indices.contains(reading.index) {
          readout(model, at: reading)
        }
      }
      .chartLegend(.hidden)
      .modifier(
        BarAxes(
          model: model, theme: theme, length: plotSize.map { vertical ? $0.width : $0.height },
          valueLength: plotSize.map { vertical ? $0.height : $0.width }))
      .chartOverlay { proxy in
        GeometryReader { overlay in
          Rectangle().fill(.clear).contentShape(.rect)
            .onAppear { plotSize = proxy.plotSize }
            .onChange(of: proxy.plotSize) { _, size in plotSize = size }
            .gesture(
              SpatialTapGesture().onEnded { tap in
                guard let frame = proxy.plotFrame else { return }
                let origin = overlay[frame].origin
                let band =
                  vertical
                  ? proxy.value(atX: tap.location.x - origin.x, as: String.self)
                  : proxy.value(atY: tap.location.y - origin.y, as: String.self)
                guard let band, let index = model.bands.firstIndex(of: band) else { return }
                tapped(index, model: model)
              })
        }
      }
    }
    .pmChartPlot(
      label: props.label, spoken: spoken(model), selectable: props.onSelect != nil,
      interactive: !model.rows.isEmpty, descriptor: model.descriptor, blurred: { reading = nil }
    ) { key in handle(key, model: model) }
  }

  @ChartContentBuilder
  private func mark(_ bar: BarModel.Bar, model: BarModel, slot: CGFloat, unit: CGFloat)
    -> some ChartContent
  {
    let xName = props.x.label ?? props.x.key
    let yName = bar.series.label
    let corners = BarModel.dataEnd(
      vertical: model.vertical, positive: bar.positive, rounded: bar.outermost)
    // The surface gap is taken at the segment's inner end, the one nearer
    // zero, as a length of value at this scale, so each data end keeps its value.
    let gap = bar.inner && unit > 0 ? Double(PMChartMetrics.gap / unit) : 0
    let from = bar.from + (bar.to >= bar.from ? gap : -gap)
    if model.vertical {
      BarMark(
        x: .value(xName, bar.band), yStart: .value(yName, from), yEnd: .value(yName, bar.to),
        width: .fixed(slot)
      )
      .foregroundStyle(bar.paint.color)
      .clipShape(corners)
      .position(
        by: .value(xName, model.layered ? "" : bar.series.key), axis: .horizontal,
        span: .fixed(model.groupSpan(slot)))
    } else {
      BarMark(
        xStart: .value(yName, from), xEnd: .value(yName, bar.to), y: .value(xName, bar.band),
        height: .fixed(slot)
      )
      .foregroundStyle(bar.paint.color)
      .clipShape(corners)
      .position(
        by: .value(xName, model.layered ? "" : bar.series.key), axis: .vertical,
        span: .fixed(model.groupSpan(slot)))
    }
  }

  /// The lines, over the bars and the annotation ink: LineChart's stroke
  /// through each band's centre, broken at every gap, with a ringed point at
  /// every value. A point is active at the band read, unless the walk is on
  /// another series.
  @ChartContentBuilder
  private func lines(_ model: BarModel) -> some ChartContent {
    let xName = props.x.label ?? props.x.key
    let stroke = StrokeStyle(lineWidth: PMChartMetrics.stroke, lineCap: .round, lineJoin: .round)
    ForEach(Array(model.lines.enumerated()), id: \.element.key) { at, entry in
      ForEach(Array(model.runs(entry.key).enumerated()), id: \.offset) { run, indices in
        ForEach(indices, id: \.self) { index in
          if let value = model.rows[index].pmMeasure(entry.key) {
            LineMark(
              x: .value(xName, model.bands[index]), y: .value(entry.label, value),
              series: .value(entry.label, "\(entry.key)-\(run)")
            )
            .foregroundStyle(entry.paint.color)
            .lineStyle(stroke)
            .interpolationMethod(.monotone)
          }
        }
      }
      ForEach(model.rows.indices, id: \.self) { index in
        if let value = model.rows[index].pmMeasure(entry.key) {
          PointMark(x: .value(xName, model.bands[index]), y: .value(entry.label, value))
            .symbol {
              PMChartMarker(
                paint: entry.paint,
                active: reading.map {
                  $0.index == index && (!$0.onSeries || $0.series == model.bars.count + at)
                } ?? false)
            }
        }
      }
    }
  }

  /// The zero rule, the only axis stroke, over the bars so each reads as
  /// sitting on it.
  @ChartContentBuilder
  private func zeroRule(vertical: Bool) -> some ChartContent {
    let name = props.label
    if vertical {
      RuleMark(y: .value(name, 0))
        .lineStyle(StrokeStyle(lineWidth: PMChartMetrics.hairline))
        .foregroundStyle(theme.chart.axis.color)
    } else {
      RuleMark(x: .value(name, 0))
        .lineStyle(StrokeStyle(lineWidth: PMChartMetrics.hairline))
        .foregroundStyle(theme.chart.axis.color)
    }
  }

  /// The annotation layer. On a vertical chart its labels are clear of the
  /// bars and the lines once the plot is measured; a horizontal chart's keep
  /// their place at the rule's top, clear of each other only.
  private func layer(_ model: BarModel) -> PMChartAnnotationLayer {
    let data = model.vertical ? plotSize.map { model.dataInk($0, theme: theme) } : nil
    return PMChartAnnotationLayer(
      annotations: model.annotations, theme: theme, horizontalValues: !model.vertical,
      plot: plotSize, domain: model.domain, data: data ?? PMChartDataInk())
  }

  /// The readout's rows at a band: every shown series, then each line and
  /// band whose label has no clear place in the plot.
  private func rows(at index: Int, model: BarModel) -> [PMChartReadoutRow] {
    let series = model.rows(at: index)
    guard !series.isEmpty else { return series }
    return series + layer(model).notes(format: model.format, text: model.text)
  }

  @ChartContentBuilder
  private func readout(_ model: BarModel, at reading: PMChartReading) -> some ChartContent {
    let band = model.bands[reading.index]
    let name = props.x.label ?? props.x.key
    let view = PMChartReadout(
      header: model.categories[reading.index], rows: rows(at: reading.index, model: model),
      style: model.tooltip)
    if model.vertical {
      RuleMark(x: .value(name, band))
        .foregroundStyle(.clear)
        .annotation(
          position: .top, spacing: 0,
          overflowResolution: .init(x: .fit(to: .chart), y: .fit(to: .chart))
        ) { view }
    } else {
      RuleMark(y: .value(name, band))
        .foregroundStyle(.clear)
        .annotation(
          position: .trailing, alignment: .center, spacing: 0,
          overflowResolution: .init(x: .fit(to: .chart), y: .fit(to: .chart))
        ) { view }
    }
  }

  // MARK: Reading

  private func spoken(_ model: BarModel) -> String {
    guard let reading, model.categories.indices.contains(reading.index) else {
      return model.text.spoken(model.summary, selectable: props.onSelect != nil)
    }
    let header = model.categories[reading.index]
    let rows = self.rows(at: reading.index, model: model)
    if reading.onSeries, model.visible.indices.contains(reading.series) {
      return PMChartSpoken.mark(header, rows[reading.series])
    }
    return PMChartSpoken.reading(header, rows)
  }

  private func tapped(_ index: Int, model: BarModel) {
    if reading?.index == index, props.onSelect != nil {
      activate(model)
    } else {
      reading = PMChartReading(index: index)
    }
  }

  /// The keys, as the engine's reading takes them; `false` for a key that is
  /// not the chart's, which the page keeps.
  private func handle(_ key: PMChartKey, model: BarModel) -> Bool {
    let count = model.rows.count
    switch key {
    case .next, .extendNext, .increment: reading = .step(reading, by: 1, count: count)
    case .previous, .extendPrevious, .decrement: reading = .step(reading, by: -1, count: count)
    case .first, .last: reading = .end(reading, last: key == .last, count: count)
    case .down, .up:
      guard
        let walked = PMChartReading.walkSeries(
          reading, by: key == .down ? 1 : -1, count: model.visible.count, wholeFirst: true)
      else { return false }
      reading = walked
    case .activate, .enter:
      guard props.onSelect != nil else { return false }
      activate(model)
    case .escape:
      guard reading != nil else { return false }
      reading = nil
    }
    return true
  }

  private func activate(_ model: BarModel) {
    guard let onSelect = props.onSelect, let reading,
      let selection = model.selection(at: reading)
    else { return }
    onSelect(selection)
  }
}

/// The axes: the bands on one side, the value axis with its gridlines on the
/// other, as the orientation puts them. A horizontal chart's names sit in the
/// leading gutter, as the web's y axis holds them, and never inside the plot,
/// where a band's first bar would be drawn over its name.
private struct BarAxes: ViewModifier {
  let model: BarModel
  let theme: PMTheme
  /// The band axis's measured length, which its labels are thinned to.
  let length: CGFloat?
  /// The value axis's measured length, which its labels are thinned to.
  let valueLength: CGFloat?
  var scale = PMTextScale()

  func body(content: Content) -> some View {
    let value = PMChartAxes.value(
      model.domain, theme.chart.grid, vertical: model.vertical, length: valueLength,
      scale: scale.factor
    ) {
      model.text.number($0, model.format)
    }
    let kept = PMChartAxes.thinned(model.bands, length: length, across: model.vertical) {
      model.label(forBand: $0)
    }
    let anchors =
      model.vertical
      ? PMChartAxes.bandAnchors(model.bands, kept: kept, length: length) { model.label(forBand: $0) }
      : [:]
    let band = PMChartAxes.band(
      kept, vertical: model.vertical, gutter: !model.vertical, anchors: anchors
    ) {
      model.label(forBand: $0)
    }
    if model.vertical {
      content
        .chartYScale(domain: model.domain.range)
        .chartYAxis { value }
        .chartXAxis { band }
    } else {
      content
        .chartXScale(domain: model.domain.range)
        .chartXAxis { value }
        .chartYAxis { band }
    }
  }
}

// MARK: - The model

/// What the chart draws, from its props, the hidden series and the theme: the
/// engine's `barChartModel` with the measured geometry left to Swift Charts.
@MainActor
struct BarModel {
  struct Bar {
    let band: String
    let series: PMChartPaint
    let from: Double
    let to: Double
    let positive: Bool
    let paint: PMDynamicColor
    /// The outermost segment of its side, which alone rounds its data end.
    let outermost: Bool
    /// A segment above another on its side, which gives its baseline end a gap.
    let inner: Bool
  }

  let rows: [PMChartRow]
  let x: PMChartXAxis
  let format: PMValueFormat?
  let messages: PMChartMessages
  let text: PMChartText
  /// Every declared series, the bars then the lines: the legend, the twin and the summary.
  let painted: [PMChartPaint]
  /// The shown series, the bars then the lines: the readout and the walk.
  let visible: [PMChartPaint]
  /// The shown bar series, which the marks and the stacks read.
  let bars: [PMChartPaint]
  /// The shown line series.
  let lines: [PMChartPaint]
  /// The keys of the series drawn as lines, whose legend keys are lines.
  let lineKeys: Set<String>
  let vertical: Bool
  let diverging: Bool
  let layered: Bool
  let signed: Bool
  let segments: [[PMChartSegment]]
  let domain: PMChartDomain
  let bands: [String]
  let categories: [String]
  let annotations: [PMChartAnnotation]
  let tooltip: PMChartTooltipStyle
  let summary: String
  let twin: PMChartTwinModel
  let label: String
  /// The measure the values are in, `y.label`, when the chart names one.
  let measure: String?
  let theme: PMTheme

  init(props: PMBarChartProps, theme: PMTheme, locale: Locale, hidden: Set<String>) {
    let messages = props.messages ?? PMSpecDefault.chartMessages
    let text = PMChartText(locale: locale, messages: messages)
    let rows = props.data
    let mode = props.mode ?? .grouped
    let vertical = (props.orientation ?? .vertical) == .vertical
    // A line joins the categories along x, so a horizontal chart draws none.
    let drawnLines = vertical ? props.lines ?? [] : []
    // One resolution, so the lines take the slots after the bars'.
    let all = PMChartPalette.series(props.series + drawnLines, theme)
    let resolved = Array(all.prefix(props.series.count))
    let lineSeries = Array(all.dropFirst(props.series.count))

    // Likert: each side's series take the arms outward from zero, assigned
    // over the declared series, so hiding one never shifts another's arm.
    var armed = resolved
    if mode == .diverging && resolved.count >= 2 {
      let arms = PMChartPalette.arms(rows, resolved.map(\.key))
      armed = zip(resolved, arms).map { entry, arm in
        var entry = entry
        if let arm, entry.tone == nil { entry.paint = PMChartPalette.diverging(arm, theme.chart) }
        return entry
      }
    }
    let paintedBars = PMChartPalette.emphasised(armed, props.emphasis, theme.chart)
    let paintedLines = PMChartPalette.emphasised(lineSeries, props.emphasis, theme.chart)
    let painted = paintedBars + paintedLines
    let bars = paintedBars.filter { !hidden.contains($0.key) }
    let lines = paintedLines.filter { !hidden.contains($0.key) }
    let visible = bars + lines
    let keys = bars.map(\.key)

    let mixed = mode == .stacked && PMChartStack.mixedSigns(rows, keys)
    let stacked = mode == .stacked && !mixed && bars.count > 1
    let diverging = mode == .diverging
    let layered = stacked || (diverging && !bars.isEmpty)
    let segments = layered ? PMChartStack.segments(rows, keys, diverging ? .diverging : .stacked) : []

    // A stack's axis covers its running totals, and the one axis reaches the
    // lines too; with every series hidden the axis keeps the full data's
    // domain rather than invent one.
    let lineValues = rows.flatMap { row in lines.compactMap { row.pmMeasure($0.key) } }
    let values: [Double] =
      layered
      ? segments.flatMap { $0.flatMap { [$0.from, $0.to] } } + lineValues
      : rows.flatMap { row in (visible.isEmpty ? painted : visible).compactMap { row.pmMeasure($0.key) } }

    self.rows = rows
    self.x = props.x
    self.format = props.y?.format
    self.messages = messages
    self.text = text
    self.painted = painted
    self.visible = visible
    self.bars = bars
    self.lines = lines
    self.lineKeys = Set(paintedLines.map(\.key))
    self.vertical = vertical
    self.diverging = diverging
    self.layered = layered
    self.signed =
      paintedBars.count == 1 && rows.contains { ($0.pmMeasure(paintedBars[0].key) ?? 0) < 0 }
    self.segments = segments
    self.domain = PMChartScale.value(values, zero: true, count: props.y?.ticks ?? 5)
    self.bands = rows.map { $0.pmCell(props.x.key)?.written ?? "" }
    self.categories = rows.map { text.value($0.pmCell(props.x.key), props.x.format) }
    self.annotations = (props.baseline.map { [$0.annotation] } ?? []) + (props.annotations ?? [])
    self.tooltip = PMChartTooltipStyle(props.tooltip)
    self.summary = messages.summary(
      PMChartSummaryFacts(
        label: props.label, series: painted.map(\.label), points: Double(rows.count),
        measure: props.y?.label))
    self.twin = .series(
      x: props.x, categories: categories, rows: rows, series: painted, format: props.y?.format,
      text: text)
    self.label = props.label
    self.measure = props.y?.label
    self.theme = theme
  }

  /// `grouped`, `stacked` or `diverging`: what is drawn, which a mixed-sign
  /// stack turns to `grouped`.
  var drawn: String { layered ? (diverging ? "diverging" : "stacked") : "grouped" }

  func label(forBand band: String) -> String {
    bands.firstIndex(of: band).map { categories[$0] } ?? band
  }

  /// One bar's bounds and paint, or `nil` for a gap. `from` is the end
  /// nearer zero and `to` the data end.
  func bar(row index: Int, series at: Int) -> Bar? {
    let entry = bars[at]
    let row = rows[index]
    let band = bands[index]
    if layered {
      guard let segment = segments[at].indices.contains(index) ? segments[at][index] : nil,
        segment.present
      else { return nil }
      let positive = diverging ? segment.from + segment.to > 0 : segment.to >= segment.from
      let sameSide: (Int) -> Bool = { other in
        guard let value = row.pmMeasure(bars[other].key), value != 0 else { return false }
        return (value > 0) == positive
      }
      let outermost =
        diverging ? !(at + 1..<bars.count).contains(where: sameSide) : at == bars.count - 1
      let inner = diverging ? (0..<at).contains(where: sameSide) : at > 0
      // A diverging stack writes a negative segment outer end first.
      let (near, far) =
        abs(segment.from) <= abs(segment.to) ? (segment.from, segment.to) : (segment.to, segment.from)
      // One signed series takes arm 3 by sign in a stack too (`barChartModel`).
      let paint = signed ? PMChartPalette.diverging(positive ? 3 : -3, theme.chart) : entry.paint
      return Bar(
        band: band, series: entry, from: near, to: far, positive: positive,
        paint: paint, outermost: outermost, inner: inner)
    }
    guard let value = row.pmMeasure(entry.key) else { return nil }
    let positive = value >= 0
    let paint = signed ? PMChartPalette.diverging(positive ? 3 : -3, theme.chart) : entry.paint
    return Bar(
      band: band, series: entry, from: 0, to: value, positive: positive, paint: paint,
      outermost: true, inner: false)
  }

  /// Points per unit of value along a value axis `length` long.
  func pointsPerUnit(_ length: CGFloat) -> CGFloat {
    let span = domain.upper - domain.lower
    return span > 0 ? length / CGFloat(span) : 0
  }

  /// Whether a bar is drawn: a segment above another loses the surface gap
  /// from its length, and one no longer than the gap draws nothing, as the
  /// engine's `max(0, length − gap)` draws nothing.
  func draws(_ bar: Bar, pointsPerUnit unit: CGFloat?) -> Bool {
    guard bar.inner else { return true }
    let span = abs(bar.to - bar.from)
    guard let unit else { return span > 0 }
    return CGFloat(span) * unit > PMChartMetrics.gap
  }

  /// What a vertical chart draws of its data on a plot of `size`, in its
  /// points, which a line's or a band's label keeps clear of (`DataInk`):
  /// each bar in its band's group, each line's stroke and points, and the
  /// point annotations' markers.
  func dataInk(_ size: CGSize, theme: PMTheme) -> PMChartDataInk {
    let count = CGFloat(max(1, rows.count))
    let thickness = slot(length: size.width, theme: theme)
    let span = groupSpan(thickness)
    let centre = { (index: Int) in (CGFloat(index) + 0.5) * size.width / count }
    let y = { (value: Double) in self.domain.place(value, length: size.height) }
    var ink = PMChartDataInk(curve: .monotone)
    for index in rows.indices {
      for at in bars.indices {
        guard let bar = self.bar(row: index, series: at) else { continue }
        // Each series takes its own part of the group, the bar centred in it.
        let part = CGFloat(layered ? 0 : at) * (thickness + PMChartMetrics.gap)
        let start = centre(index) - span / 2 + part + PMChartMetrics.gap / 2
        let (near, far) = (y(bar.from), y(bar.to))
        ink.boxes.append(
          CGRect(x: start, y: min(near, far), width: thickness, height: abs(far - near)))
      }
    }
    for entry in lines {
      let points = rows.indices.map { index -> CGPoint? in
        rows[index].pmMeasure(entry.key).map { CGPoint(x: centre(index), y: y($0)) }
      }
      ink.strokes.append(points)
      ink.boxes += points.compactMap { $0.map(PMChartDataInk.marker) }
    }
    for annotation in annotations {
      if case .point(let point) = annotation, let band = self.band(of: point.x),
        let index = bands.firstIndex(of: band)
      {
        ink.boxes.append(PMChartDataInk.marker(CGPoint(x: centre(index), y: y(point.y))))
      }
    }
    return ink
  }

  /// A point annotation's band: its `x` as the band axis writes it, when the
  /// axis has that band (`categoryAt`); `nil` places nothing.
  func band(of value: PMChartValue) -> String? {
    let band = value.written
    return bands.contains(band) ? band : nil
  }

  /// What `onSelect` reports at a reading (`barChartSelection`): the band's
  /// row and the walked series, or the first shown series for a whole band;
  /// `nil` at a walked mark whose value is a gap, where nothing is drawn.
  func selection(at reading: PMChartReading) -> PMChartSeriesSelection? {
    guard rows.indices.contains(reading.index), !visible.isEmpty else { return nil }
    let entry = visible.indices.contains(reading.series) ? visible[reading.series] : visible[0]
    let datum = rows[reading.index]
    if reading.onSeries && datum.pmMeasure(entry.key) == nil { return nil }
    return PMChartSeriesSelection(index: Double(reading.index), key: entry.key, datum: datum)
  }

  /// A bar's thickness for a band axis `length` long: the group fills at most
  /// 80% of its band, its bars 2 points apart, each at most `space-6`.
  func slot(length: CGFloat, theme: PMTheme) -> CGFloat {
    let count = CGFloat(max(1, rows.count))
    let band = length * PMChartMetrics.bandFill / count
    let marks = CGFloat(layered ? 1 : max(1, bars.count))
    return min(
      theme.defaultDensity.space.s6,
      max(PMChartMetrics.hairline, (band - PMChartMetrics.gap * (marks - 1)) / marks))
  }

  /// The span a band's group takes: its bars and their gaps.
  func groupSpan(_ slot: CGFloat) -> CGFloat {
    let marks = CGFloat(layered ? 1 : max(1, bars.count))
    return marks * (slot + PMChartMetrics.gap)
  }

  /// The data end's corners: rounded on the outermost segment, square at the baseline.
  static func dataEnd(vertical: Bool, positive: Bool, rounded: Bool) -> UnevenRoundedRectangle {
    let r = rounded ? PMChartMetrics.barEnd : 0
    switch (vertical, positive) {
    case (true, true):
      return UnevenRoundedRectangle(topLeadingRadius: r, topTrailingRadius: r)
    case (true, false):
      return UnevenRoundedRectangle(bottomLeadingRadius: r, bottomTrailingRadius: r)
    case (false, true):
      return UnevenRoundedRectangle(bottomTrailingRadius: r, topTrailingRadius: r)
    case (false, false):
      return UnevenRoundedRectangle(topLeadingRadius: r, bottomLeadingRadius: r)
    }
  }

  /// A line's runs of rows between gaps: a gap breaks the line, never drops it to zero.
  func runs(_ key: String) -> [[Int]] {
    var runs: [[Int]] = [[]]
    for index in rows.indices {
      if rows[index].pmMeasure(key) != nil {
        runs[runs.count - 1].append(index)
      } else if !runs[runs.count - 1].isEmpty {
        runs.append([])
      }
    }
    return runs.filter { !$0.isEmpty }
  }

  /// The readout's rows at a band: every shown series, a gap said as `noData`.
  func rows(at index: Int) -> [PMChartReadoutRow] {
    visible.map { entry in
      let value = rows[index].pmMeasure(entry.key)
      return PMChartReadoutRow(
        key: entry.key, label: entry.label,
        value: value.map { text.number($0, format) } ?? messages.noData, paint: entry.paint)
    }
  }

  var descriptor: PMChartDescriptor? {
    guard !rows.isEmpty else { return nil }
    return PMChartDescriptor(
      title: label, summary: summary, xTitle: x.label ?? x.key, bands: categories,
      xRange: 0...Double(max(1, rows.count - 1)), xFormat: nil,
      yTitle: measure ?? (painted.count == 1 ? painted[0].label : label), yRange: domain.range,
      yFormat: format, locale: text.locale,
      series: painted.map { entry in
        PMChartDescriptor.Series(
          name: entry.label, continuous: false,
          points: rows.enumerated().compactMap { index, row in
            row.pmMeasure(entry.key).map { (band: categories[index], x: Double(index), y: $0) }
          })
      })
  }
}

// MARK: - States

/// BarChart's states, from the spec's States table, with the reading shown
/// and a series toggled off.
public struct BarChartStates: PMStates {
  public let member = "BarChart"

  public init() {}

  private static let byChannel: [PMChartRow] = [
    ["channel": "Email", "tickets": 214], ["channel": "Chat", "tickets": 96],
    ["channel": "Phone", "tickets": 41], ["channel": "Social", "tickets": 18],
  ]

  private static let byWeekday: [PMChartRow] = [
    ["day": "Mon", "opened": 32, "resolved": 28], ["day": "Tue", "opened": 41, "resolved": 39],
    ["day": "Wed", "opened": 37, "resolved": 40], ["day": "Thu", "opened": 29, "resolved": 31],
    ["day": "Fri", "opened": 22, "resolved": 25],
  ]

  private static let byPriority: [PMChartRow] = [
    ["day": "Mon", "urgent": 4, "high": 11, "normal": 17],
    ["day": "Tue", "urgent": 6, "high": 14, "normal": 21],
    ["day": "Wed", "urgent": 3, "high": 12, "normal": 22],
    ["day": "Thu", "urgent": 5, "high": 9, "normal": 15],
    ["day": "Fri", "urgent": 2, "high": 8, "normal": 12],
  ]

  private static let byAgent: [PMChartRow] = [
    ["agent": "Priya Raghunathan-Iyer", "tickets": 88], ["agent": "Tomás Oyelaran", "tickets": 74],
    ["agent": "Wei Zhang", "tickets": 61], ["agent": "Amara Okonkwo-Bell", "tickets": 52],
    ["agent": "Sam Ferreira", "tickets": 39],
  ]

  private static let backlogDelta: [PMChartRow] = [
    ["week": "W31", "delta": 12], ["week": "W32", "delta": -8], ["week": "W33", "delta": 3],
    ["week": "W34", "delta": -15],
  ]

  private static let pair = [
    PMChartSeries(key: "opened", label: "Opened"), PMChartSeries(key: "resolved", label: "Resolved"),
  ]

  private static let four =
    pair + [
      PMChartSeries(key: "reopened", label: "Reopened"),
      PMChartSeries(key: "escalated", label: "Escalated"),
    ]

  private static var fourRows: [PMChartRow] {
    zip(byWeekday, zip([4, 6, 3, 5, 2], [2, 3, 1, 4, 1])).map { row, extra in
      var row = row
      row["reopened"] = .number(Double(extra.0))
      row["escalated"] = .number(Double(extra.1))
      return row
    }
  }

  private static let eight = ["Email", "Chat", "Phone", "Social", "Portal", "API", "Partner", "Walk-in"]
    .map { PMChartSeries(key: $0.lowercased().filter(\.isLetter), label: $0) }

  private static var eightRows: [PMChartRow] {
    var row: PMChartRow = ["day": "Mon"]
    for (index, entry) in eight.enumerated() { row[entry.key] = .number(Double(40 - index * 4)) }
    return [row]
  }

  private static let thousands: [PMChartRow] = [
    ["month": "May", "tickets": 18_400], ["month": "Jun", "tickets": 21_900],
    ["month": "Jul", "tickets": 24_100], ["month": "Aug", "tickets": 22_700],
  ]

  private static let likert: [PMChartRow] = [
    ["question": "Response speed", "strongDisagree": -9, "disagree": -16, "agree": 31, "strongAgree": 14],
    ["question": "Ease of contact", "strongDisagree": -4, "disagree": -11, "agree": 38, "strongAgree": 17],
    ["question": "Issue resolved", "strongDisagree": -12, "disagree": -19, "agree": 26, "strongAgree": 13],
  ]

  private static let tickets = [PMChartSeries(key: "tickets", label: "Tickets")]
  private static let day = PMChartXAxis(key: "day", label: "Day")

  /// Tickets opened by week, with the app's trailing four-week average.
  private static let byWeek: [PMChartRow] = zip(
    [182, 205, 197, 231, 214, 188, 243, 226, 251, 238],
    [182, 194, 195, 204, 212, 208, 219, 218, 227, 240]
  ).enumerated().map { index, pair in
    [
      "week": .text("W\(40 + index)"), "opened": .number(Double(pair.0)),
      "average": .number(Double(pair.1)),
    ]
  }

  private static let average = [PMChartSeries(key: "average", label: "Four-week average")]
  private static let week = PMChartXAxis(key: "week", label: "Week")

  public var entries: [PMStateEntry] {
    let weekday = PMBarChartProps(
      data: Self.byWeekday, series: Self.pair, x: Self.day,
      label: "Opened and resolved by weekday")
    var entries = [
      PMStateEntry(
        "single series", expect: ["size": "md", "mode": "grouped", "label": "Tickets by channel"]
      ) {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.byChannel, series: Self.tickets,
            x: PMChartXAxis(key: "channel", label: "Channel"), label: "Tickets by channel"))
      },
      PMStateEntry("grouped", expect: ["mode": "grouped"]) { PMBarChart(props: weekday) },
      PMStateEntry("stacked", expect: ["mode": "stacked"]) {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.byPriority,
            series: [
              PMChartSeries(key: "urgent", label: "Urgent"),
              PMChartSeries(key: "high", label: "High"),
              PMChartSeries(key: "normal", label: "Normal"),
            ],
            x: Self.day,
            label: "Tickets by priority and weekday",
            mode: .stacked))
      },
      PMStateEntry("horizontal", expect: ["orientation": "horizontal"]) {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.byAgent, series: Self.tickets, x: PMChartXAxis(key: "agent", label: "Agent"),
            label: "Tickets by agent", orientation: .horizontal))
      },
      PMStateEntry("signed single") {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.backlogDelta, series: [PMChartSeries(key: "delta", label: "Backlog change")],
            x: PMChartXAxis(key: "week", label: "Week"), label: "Backlog change by week"))
      },
      PMStateEntry("status-toned") {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.byWeekday.map { row in
              ["day": row.pmCell("day"), "breaches": .number((row.pmMeasure("opened") ?? 0) / 8)]
            },
            series: [PMChartSeries(key: "breaches", label: "SLA breaches", tone: .danger)],
            x: Self.day,
            label: "SLA breaches by weekday"))
      },
      PMStateEntry("baseline") {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.byWeekday, series: Self.pair, x: Self.day,
            label: "Opened and resolved against target",
            baseline: PMChartBaseline(value: 40, label: "Target")))
      },
      PMStateEntry("emphasis") {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.fourRows, series: Self.four, x: Self.day,
            label: "Ticket flow, resolved emphasised", emphasis: "resolved"))
      },
      PMStateEntry("max series") {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.eightRows, series: Self.eight, x: Self.day,
            label: "Every channel, one day"))
      },
      PMStateEntry("y format") {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.thousands, series: Self.tickets,
            x: PMChartXAxis(key: "month", label: "Month"), label: "Tickets by month",
            y: PMChartYAxis(format: PMValueFormat(style: .compact))))
      },
      PMStateEntry("empty", expect: ["state": "empty"]) {
        PMBarChart(
          props: PMBarChartProps(
            data: [], series: Self.tickets, x: PMChartXAxis(key: "channel"),
            label: "Tickets by channel"))
      },
      PMStateEntry("loading", expect: ["state": "loading"]) {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.byWeekday, series: Self.pair, x: PMChartXAxis(key: "day"),
            label: "Opened and resolved by weekday", loading: true))
      },
      PMStateEntry("loading, first render", expect: ["state": "loading"]) {
        PMBarChart(
          props: PMBarChartProps(
            data: [], series: Self.pair, x: PMChartXAxis(key: "day"),
            label: "Opened and resolved by weekday", loading: true))
      },
      PMStateEntry("tooltip off") {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.byWeekday, series: Self.pair, x: PMChartXAxis(key: "day"),
            label: "Opened and resolved, print", tooltip: .off),
          reading: PMChartReading(index: 1))
      },
      PMStateEntry(
        "diverging (Likert)", expect: ["mode": "diverging", "orientation": "horizontal"]
      ) {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.likert,
            series: [
              PMChartSeries(key: "disagree", label: "Disagree"),
              PMChartSeries(key: "strongDisagree", label: "Strongly disagree"),
              PMChartSeries(key: "agree", label: "Agree"),
              PMChartSeries(key: "strongAgree", label: "Strongly agree"),
            ],
            x: PMChartXAxis(key: "question", label: "Question"),
            label: "Survey agreement by question",
            orientation: .horizontal,
            mode: .diverging))
      },
    ]
    entries += [
      PMStateEntry("line") {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.byWeek, series: [PMChartSeries(key: "opened", label: "Opened")],
            x: Self.week, label: "Tickets opened by week, with the four-week average",
            lines: Self.average))
      },
      PMStateEntry("stacked with line", expect: ["mode": "stacked"]) {
        PMBarChart(
          props: PMBarChartProps(
            data: zip(Self.byPriority, [36, 38, 38, 34, 28]).map { row, capacity in
              var row = row
              row["capacity"] = .number(Double(capacity))
              return row
            },
            series: [
              PMChartSeries(key: "urgent", label: "Urgent"),
              PMChartSeries(key: "high", label: "High"),
              PMChartSeries(key: "normal", label: "Normal"),
            ],
            x: Self.day,
            label: "Tickets by priority, against capacity",
            lines: [PMChartSeries(key: "capacity", label: "Capacity")],
            mode: .stacked))
      },
      PMStateEntry("grouped with line") {
        PMBarChart(
          props: PMBarChartProps(
            data: zip(Self.byWeekday, [30, 38, 35, 31, 20]).map { row, lastWeek in
              var row = row
              row["lastWeek"] = .number(Double(lastWeek))
              return row
            },
            series: Self.pair,
            x: Self.day,
            label: "Opened and resolved by weekday, with last week",
            lines: [PMChartSeries(key: "lastWeek", label: "Opened last week")]))
      },
      PMStateEntry("line with a gap") {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.byWeek.map { row in
              var row = row
              if row.pmCell("week")?.written == "W45" { row["average"] = .some(nil) }
              return row
            },
            series: [PMChartSeries(key: "opened", label: "Opened")],
            x: Self.week,
            label: "Tickets opened by week, one average missing",
            lines: Self.average),
          reading: PMChartReading(index: 2, series: 1, onSeries: true))
      },
    ]
    entries += [
      PMStateEntry("signed with line") {
        PMBarChart(
          props: PMBarChartProps(
            data: zip(Self.backlogDelta, [6, 2, -1, -5]).map { row, trend in
              var row = row
              row["trend"] = .number(Double(trend))
              return row
            },
            series: [PMChartSeries(key: "delta", label: "Backlog change")],
            x: PMChartXAxis(key: "week", label: "Week"),
            label: "Backlog change by week, with its trend",
            lines: [PMChartSeries(key: "trend", label: "Trend")]))
      },
      PMStateEntry("long labels with line") {
        PMBarChart(
          props: PMBarChartProps(
            data: zip(Self.byAgent, [80, 71, 66, 49, 41]).map { row, lastMonth in
              var row = row
              row["lastMonth"] = .number(Double(lastMonth))
              return row
            },
            series: Self.tickets,
            x: PMChartXAxis(key: "agent", label: "Agent"),
            label: "Tickets by agent, with last month",
            lines: [PMChartSeries(key: "lastMonth", label: "Last month")]))
      },
      PMStateEntry("selectable") {
        PMBarChart(
          props: PMBarChartProps(
            data: Self.byChannel, series: Self.tickets,
            x: PMChartXAxis(key: "channel", label: "Channel"), label: "Tickets by channel",
            onSelect: { _ in }))
      },
    ]
    entries += [
      PMStateEntry("reading a band", expect: ["mode": "grouped"]) {
        PMBarChart(props: weekday, reading: PMChartReading(index: 1))
      },
      PMStateEntry("a series hidden", expect: ["mode": "grouped"]) {
        PMBarChart(props: weekday, reading: nil, hidden: ["resolved"])
      },
    ]
    return entries
  }
}
