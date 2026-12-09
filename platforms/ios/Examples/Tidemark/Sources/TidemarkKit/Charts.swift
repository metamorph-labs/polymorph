// A report's result as the chart member its kind is drawn with
// (`apps/analytics/src/parts/ReportChart.tsx`). Each kind has one member, and
// the result already holds what that member takes, so this converts the
// engine's values to the members' types and binds the drill.

import PolymorphUI
import SwiftUI

extension ChartFormat {
  /// The engine's chart format as the members take it.
  var member: PMValueFormat {
    let kind: PMValueFormatStyle =
      switch style {
      case .percent: .percent
      case .currency: .currency
      case .decimal: .decimal
      case .compact: .compact
      }
    return PMValueFormat(
      style: kind, currency: currency, maximumFractionDigits: maximumFractionDigits.map(Double.init))
  }
}

enum ChartData {
  static func value(_ cell: CellValue) -> PMChartValue? {
    switch cell {
    case .text(let text): .text(text)
    case .number(let number): .number(number)
    case .empty: nil
    }
  }

  static func rows(_ data: [ChartRow]) -> [[String: PMChartValue?]] {
    data.map { row in row.mapValues(value) }
  }

  static func series(_ series: [ChartSeries]) -> [PMChartSeries] {
    series.map { PMChartSeries(key: $0.key, label: $0.label) }
  }

  static func text(_ value: PMChartValue?) -> String? {
    switch value {
    case .text(let text): text
    case .number(let number): String(number)
    case nil: nil
    }
  }

  static func treemapItem(_ item: TreemapItem) -> PMTreemapItem {
    PMTreemapItem(
      key: item.key, label: item.label, value: item.value, children: item.children?.map(treemapItem))
  }

  /// How the bars of a trend share a bucket. This period beside the one before is two bars side
  /// by side. Groups stack, and groups of which some are below zero stack each way from zero.
  static func barMode(_ view: ReportView.Trend) -> PMBarChartMode {
    if view.series.count < 2 || view.series.first?.key == "current" { return .grouped }
    var above = false
    var below = false
    for row in view.data {
      for entry in view.series {
        let number = row[entry.key]?.number ?? 0
        if number > 0 { above = true }
        if number < 0 { below = true }
      }
    }
    return above && below ? .diverging : .stacked
  }
}

/// A report's chart. A press on a mark hands the accounts behind it to `onDrill`, a point of a
/// scatter its account to `onAccount`, and a brushed range of a trend its two days to `onRange`.
struct ReportChart: View {
  let result: ReportResult
  let label: String
  let format: Format
  var size: PMControlSize = .md
  var loading = false
  var onDrill: (@MainActor (Drill) -> Void)? = nil
  var onAccount: (@MainActor (String) -> Void)? = nil
  var onRange: (@MainActor (Int, Int) -> Void)? = nil

  var body: some View {
    let measure = result.measure
    let locale = format.locale.rawValue
    switch result.view {
    case .trend(let view):
      trend(view, measure: measure, locale: locale)
    case .funnel(let view):
      PMFunnelChart(
        stages: result.empty
          ? [] : view.stages.map { PMFunnelStage(key: $0.key, label: $0.label, value: $0.value) },
        label: label, size: size, locale: locale,
        onSelect: onDrill.map { open in { picked in view.drill(Int(picked.index)).map(open) } },
        loading: loading)
    case .heatmap(let view):
      PMHeatmap(
        data: result.empty ? [] : ChartData.rows(view.data),
        x: PMChartXAxis(key: "period", label: Words.Chart.sinceSignUp),
        y: PMHeatmapYAxis(key: "cohort", label: Words.Chart.cohort),
        value: PMHeatmapValue(key: "value", format: PMValueFormat(style: .percent, maximumFractionDigits: 0)),
        label: label, size: size, locale: locale,
        onSelect: onDrill.map { open in
          { picked in
            if let cohort = ChartData.text(picked.y), let period = ChartData.text(picked.x),
              let drill = view.drill(cohort, period)
            {
              open(drill)
            }
          }
        },
        loading: loading)
    case .bars(let view):
      PMBarChart(
        data: result.empty ? [] : ChartData.rows(view.data),
        series: [PMChartSeries(key: "value", label: measure)],
        x: PMChartXAxis(key: "name"), label: label,
        y: PMChartYAxis(label: measure, format: format.chart(view.unit).member),
        orientation: .horizontal, size: size, locale: locale,
        onSelect: onDrill.map { open in
          { picked in
            if let key = ChartData.text(picked.datum["key"] ?? nil), let drill = view.drill(key) { open(drill) }
          }
        },
        loading: loading)
    case .treemap(let view):
      PMTreemap(
        items: result.empty ? [] : view.items.map(ChartData.treemapItem), label: label,
        format: format.chart(view.unit).member, size: size, locale: locale,
        onSelect: onDrill.map { open in { picked in view.drill(picked.key).map(open) } },
        loading: loading)
    case .histogram(let view):
      PMHistogram(
        data: view.values, label: label, bins: view.bins.map(Double.init),
        x: PMHistogramXAxis(
          label: measure, format: format.chart(view.unit == .count ? .decimal : view.unit).member),
        y: PMChartYAxis(label: Words.Chart.accounts), size: size, locale: locale,
        onSelect: onDrill.map { open in { picked in open(view.drill(picked.bin.from, picked.bin.to)) } },
        loading: loading)
    case .scatter(let view):
      PMScatterChart(
        data: ChartData.rows(view.data), series: ChartData.series(view.series),
        x: PMChartXAxis(key: "x", label: view.xLabel, format: format.chart(view.xUnit).member),
        label: label,
        y: PMChartYAxis(label: view.yLabel, format: format.chart(view.yUnit).member),
        bubble: view.sizeUnit.map {
          PMScatterBubble(key: "size", label: view.sizeLabel ?? "", format: format.chart($0).member)
        },
        size: size, locale: locale,
        onSelect: onAccount.map { open in
          { picked in ChartData.text(picked.datum["id"] ?? nil).map(open) }
        },
        loading: loading)
    case .radar(let view):
      PMRadarChart(
        axes: view.axes.map { PMRadarAxis(key: $0.key, label: $0.label) },
        data: result.empty ? [] : ChartData.rows(view.data), series: ChartData.series(view.series),
        label: label, format: PMValueFormat(style: .percent, maximumFractionDigits: 0), size: size,
        locale: locale, loading: loading)
    }
  }

  @ViewBuilder
  private func trend(_ view: ReportView.Trend, measure: String, locale: String) -> some View {
    let data = result.empty ? [] : ChartData.rows(view.data)
    let annotations = view.annotations.map {
      PMChartAnnotation.point(PMChartPointAnnotation(x: .text($0.x), y: $0.y, label: $0.label))
    }
    let x = PMChartXAxis(
      key: "date", scale: .time, label: Words.Chart.date,
      format: PMValueFormat(style: .date, granularity: view.grain == .month ? .month : .day), ticks: 4)
    let select: (@MainActor (PMChartRowSelection) -> Void)? = onDrill.map { open in
      { picked in view.drill(Int(picked.index), nil).map(open) }
    }
    let brush: (@MainActor (PMChartBrushRange) -> Void)? = onRange.map { range in
      { picked in
        if case .time(let pair) = picked, let from = Time.dayOfIso(String(pair.0.prefix(10))),
          let to = Time.dayOfIso(String(pair.1.prefix(10)))
        {
          range(from, to)
        }
      }
    }
    switch view.type {
    case .line:
      PMLineChart(
        data: data, series: ChartData.series(view.series), x: x, label: label,
        y: PMChartYAxis(
          label: measure, format: format.chart(view.unit).member,
          domain: view.unit == .money ? .auto : .zero),
        variant: view.wash ? .area : .line,
        markers: view.series.count > 1 && view.data.count <= 40, size: size, locale: locale,
        annotations: annotations, onSelect: select, onBrushEnd: brush, loading: loading)
    case .area:
      PMAreaChart(
        data: data, series: ChartData.series(view.series), x: x, label: label,
        y: PMChartYAxis(label: measure, format: format.chart(view.unit).member), size: size,
        locale: locale, annotations: annotations, onSelect: select, onBrushEnd: brush, loading: loading)
    case .bar:
      PMBarChart(
        data: data, series: ChartData.series(view.series),
        x: PMChartXAxis(
          key: "date", label: Words.Chart.date,
          format: view.grain == .month
            ? nil : PMValueFormat(style: .date, granularity: view.grain == .week ? .week : .day)),
        label: label, y: PMChartYAxis(label: measure, format: format.chart(view.unit).member),
        mode: ChartData.barMode(view), size: size, locale: locale, annotations: annotations,
        onSelect: onDrill.map { open in
          { picked in view.drill(Int(picked.index), picked.key).map(open) }
        },
        loading: loading)
    }
  }
}
