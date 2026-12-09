// A report's result as the chart member its kind is drawn with (`parts/ReportChart.tsx`). Each kind
// has one member, and the result already holds what that member takes, so this only converts the
// core's values to the members' types and binds.

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMAreaChart
import dev.polymorph.ui.PMBarChart
import dev.polymorph.ui.PMBarChartMode
import dev.polymorph.ui.PMBarChartOrientation
import dev.polymorph.ui.PMChartAnnotation
import dev.polymorph.ui.PMChartBrushRange
import dev.polymorph.ui.PMChartPointAnnotation
import dev.polymorph.ui.PMChartScaleKind
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMChartYAxisDomain
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDateGranularity
import dev.polymorph.ui.PMFunnelChart
import dev.polymorph.ui.PMFunnelStage
import dev.polymorph.ui.PMHeatmap
import dev.polymorph.ui.PMHeatmapValue
import dev.polymorph.ui.PMHeatmapYAxis
import dev.polymorph.ui.PMHistogram
import dev.polymorph.ui.PMHistogramXAxis
import dev.polymorph.ui.PMLineChart
import dev.polymorph.ui.PMLineChartVariant
import dev.polymorph.ui.PMRadarAxis
import dev.polymorph.ui.PMRadarChart
import dev.polymorph.ui.PMScatterBubble
import dev.polymorph.ui.PMScatterChart
import dev.polymorph.ui.PMTreemap
import dev.polymorph.ui.PMTreemapItem
import dev.polymorph.ui.PMValueFormat
import dev.polymorph.ui.PMValueFormatStyle

/** The core's chart format as the members take it. */
fun ChartFormat.member(): PMValueFormat = PMValueFormat(
    style = when (style) {
        ChartFormat.Style.Percent -> PMValueFormatStyle.Percent
        ChartFormat.Style.Currency -> PMValueFormatStyle.Currency
        ChartFormat.Style.Decimal -> PMValueFormatStyle.Decimal
        ChartFormat.Style.Compact -> PMValueFormatStyle.Compact
    },
    currency = currency,
    maximumFractionDigits = maximumFractionDigits?.toDouble(),
)

private fun value(raw: Any?): PMChartValue? = when (raw) {
    null -> null
    is String -> PMChartValue.Text(raw)
    is Number -> PMChartValue.Number(raw.toDouble())
    else -> PMChartValue.Text(raw.toString())
}

private fun rows(data: List<ChartRow>): List<Map<String, PMChartValue?>> = data.map { row -> row.mapValues { value(it.value) } }

private fun series(series: List<ChartSeries>): List<PMChartSeries> = series.map { PMChartSeries(key = it.key, label = it.label) }

private fun text(value: PMChartValue): String = when (value) {
    is PMChartValue.Text -> value.value
    is PMChartValue.Number -> value.value.toString()
}

/**
 * How the bars of a trend share a bucket. This period beside the one before is two bars side by
 * side. Groups stack, and groups of which some are below zero stack each way from zero.
 */
private fun barMode(view: View.Trend): PMBarChartMode {
    if (view.series.size < 2 || view.series.first().key == "current") return PMBarChartMode.Grouped
    var above = false
    var below = false
    for (row in view.data) {
        for (entry in view.series) {
            val number = (row[entry.key] as? Number)?.toDouble() ?: 0.0
            if (number > 0) above = true
            if (number < 0) below = true
        }
    }
    return if (above && below) PMBarChartMode.Diverging else PMBarChartMode.Stacked
}

@Composable
fun ReportChart(
    result: Result,
    label: String,
    format: Format,
    size: PMControlSize = PMControlSize.Md,
    loading: Boolean = false,
    /** Called with the accounts behind a mark someone chose. */
    onDrill: ((Drill) -> Unit)? = null,
    /** Called with one account, for a mark that is one. */
    onAccount: ((String) -> Unit)? = null,
    /** Called with two dates when someone brushes a range on a trend. */
    onRange: ((String, String) -> Unit)? = null,
) {
    val measure = result.measure
    val locale = format.locale.value
    val send = { drill: Drill? -> if (drill != null) onDrill?.invoke(drill) }
    val selectable = onDrill != null
    val brush: ((PMChartBrushRange) -> Unit)? = onRange?.let { range ->
        { picked: PMChartBrushRange ->
            when (picked) {
                is PMChartBrushRange.Time -> range(picked.value.first.take(10), picked.value.second.take(10))
                is PMChartBrushRange.Linear -> Unit
            }
        }
    }
    when (val view = result.view) {
        is View.Trend -> {
            val data = if (result.empty) emptyList() else rows(view.data)
            val annotations = view.annotations.map {
                PMChartAnnotation.Point(PMChartPointAnnotation(x = PMChartValue.Text(it.x), y = it.y, label = it.label))
            }
            val x = PMChartXAxis(
                key = "date",
                scale = PMChartScaleKind.Time,
                label = Words.Chart.DATE,
                format = PMValueFormat(
                    style = PMValueFormatStyle.Date,
                    granularity = if (view.grain == Grain.Month) PMDateGranularity.Month else PMDateGranularity.Day,
                ),
                ticks = 4.0,
            )
            when (view.type) {
                TrendDisplay.Line -> PMLineChart(
                    data = data,
                    series = series(view.series),
                    x = x,
                    y = PMChartYAxis(
                        label = measure,
                        format = format.chart(view.unit).member(),
                        domain = if (view.unit == ValueUnit.Money) PMChartYAxisDomain.Auto else PMChartYAxisDomain.Zero,
                    ),
                    variant = if (view.wash) PMLineChartVariant.Area else PMLineChartVariant.Line,
                    markers = view.series.size > 1 && view.data.size <= 40,
                    annotations = annotations,
                    size = size,
                    label = label,
                    locale = locale,
                    loading = loading,
                    onSelect = if (selectable) { selection -> send(view.drill(selection.index.toInt(), null)) } else null,
                    onBrushEnd = brush,
                )
                TrendDisplay.Area -> PMAreaChart(
                    data = data,
                    series = series(view.series),
                    x = x,
                    y = PMChartYAxis(label = measure, format = format.chart(view.unit).member()),
                    annotations = annotations,
                    size = size,
                    label = label,
                    locale = locale,
                    loading = loading,
                    onSelect = if (selectable) { selection -> send(view.drill(selection.index.toInt(), null)) } else null,
                    onBrushEnd = brush,
                )
                TrendDisplay.Bar -> PMBarChart(
                    data = data,
                    series = series(view.series),
                    x = PMChartXAxis(
                        key = "date",
                        label = Words.Chart.DATE,
                        format = if (view.grain == Grain.Month) {
                            null
                        } else {
                            PMValueFormat(
                                style = PMValueFormatStyle.Date,
                                granularity = if (view.grain == Grain.Week) PMDateGranularity.Week else PMDateGranularity.Day,
                            )
                        },
                    ),
                    y = PMChartYAxis(label = measure, format = format.chart(view.unit).member()),
                    mode = barMode(view),
                    annotations = annotations,
                    size = size,
                    label = label,
                    locale = locale,
                    loading = loading,
                    onSelect = if (selectable) { selection -> send(view.drill(selection.index.toInt(), selection.key)) } else null,
                )
            }
        }
        is View.Funnel -> PMFunnelChart(
            stages = if (result.empty) emptyList() else view.stages.map { PMFunnelStage(key = it.key, label = it.label, value = it.value) },
            size = size,
            label = label,
            locale = locale,
            loading = loading,
            onSelect = if (selectable) { selection -> send(view.drill(selection.index.toInt())) } else null,
        )
        is View.Heatmap -> PMHeatmap(
            data = if (result.empty) emptyList() else rows(view.data),
            x = PMChartXAxis(key = "period", label = Words.Chart.SINCE_SIGN_UP),
            y = PMHeatmapYAxis(key = "cohort", label = Words.Chart.COHORT),
            value = PMHeatmapValue(key = "value", format = PMValueFormat(style = PMValueFormatStyle.Percent, maximumFractionDigits = 0.0)),
            size = size,
            label = label,
            locale = locale,
            loading = loading,
            onSelect = if (selectable) { selection -> send(view.drill(text(selection.y), text(selection.x))) } else null,
        )
        is View.Bars -> PMBarChart(
            data = if (result.empty) emptyList() else rows(view.data),
            series = listOf(PMChartSeries(key = "value", label = measure)),
            x = PMChartXAxis(key = "name"),
            y = PMChartYAxis(label = measure, format = format.chart(view.unit).member()),
            orientation = PMBarChartOrientation.Horizontal,
            size = size,
            label = label,
            locale = locale,
            loading = loading,
            onSelect = if (selectable) { selection -> (selection.datum["key"])?.let { send(view.drill(text(it))) } } else null,
        )
        is View.Treemap -> PMTreemap(
            items = if (result.empty) emptyList() else view.items.map(::treemapItem),
            format = format.chart(view.unit).member(),
            size = size,
            label = label,
            locale = locale,
            loading = loading,
            onSelect = if (selectable) { selection -> send(view.drill(selection.key)) } else null,
        )
        is View.Histogram -> PMHistogram(
            data = view.values,
            bins = view.bins?.toDouble(),
            x = PMHistogramXAxis(
                label = measure,
                format = format.chart(if (view.unit == ValueUnit.Count) ValueUnit.Decimal else view.unit).member(),
            ),
            y = PMChartYAxis(label = Words.Chart.ACCOUNTS),
            size = size,
            label = label,
            locale = locale,
            loading = loading,
            onSelect = if (selectable) { selection -> send(view.drill(selection.bin.from, selection.bin.to)) } else null,
        )
        is View.Scatter -> PMScatterChart(
            data = rows(view.data),
            series = series(view.series),
            x = PMChartXAxis(key = "x", label = view.xLabel, format = format.chart(view.xUnit).member()),
            y = PMChartYAxis(label = view.yLabel, format = format.chart(view.yUnit).member()),
            bubble = view.sizeUnit?.let { unit -> PMScatterBubble(key = "size", label = view.sizeLabel ?: "", format = format.chart(unit).member()) },
            size = size,
            label = label,
            locale = locale,
            loading = loading,
            onSelect = onAccount?.let { open -> { selection -> selection.datum["id"]?.let { open(text(it)) } } },
        )
        is View.Radar -> PMRadarChart(
            axes = view.axes.map { PMRadarAxis(key = it.key, label = it.label) },
            data = if (result.empty) emptyList() else rows(view.data),
            series = series(view.series),
            format = PMValueFormat(style = PMValueFormatStyle.Percent, maximumFractionDigits = 0.0),
            size = size,
            label = label,
            locale = locale,
            loading = loading,
        )
    }
}

private fun treemapItem(item: TreemapItem): PMTreemapItem =
    PMTreemapItem(key = item.key, label = item.label, value = item.value, children = item.children?.map(::treemapItem))
