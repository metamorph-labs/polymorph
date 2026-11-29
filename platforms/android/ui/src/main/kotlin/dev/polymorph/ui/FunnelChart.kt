// FunnelChart (`design/components/funnel-chart.md`): loss between ordered
// stages, drawn on Compose's canvas from the engine's model
// (`funnel-chart.ts`, ported here as `PMFunnelChartModel`): one row per
// stage, in the order given, a bar from the label column's end whose length
// is the stage's share of the largest, at most 24dp thick, its data end
// rounded, in `chart.1`. The label column is as wide as the longest label's
// estimate, at most two fifths of the plot, a longer label ending in an
// ellipsis; each bar's value and its share of the first stage follow it,
// when the plot has room for them and a 48dp run; the share that continued
// from the stage before sits between two rows, when every row has room for it
// and the thinnest bar. Rows shorter than a line drop whole labels at an even
// stride. A stage that rises is drawn as given, a negative or zero one draws
// no bar. Labels are `text.xs` in `text.secondary`, values in
// `text.primary`, steps in `text.muted`, with tabular figures. In a
// right-to-left layout the plot mirrors, as the web's does: the labels at the
// right and the bars growing left. The bars reach out a stagger step apart;
// with a reading, the others ease to the lift.
//
// The reading walks the stages; a touch reads the stage whose row is under
// the finger, and a tap on the stage already read calls `onSelect`. Each
// stage is a TalkBack node over its row, named by its value, its share and
// the share that continued into it.

package dev.polymorph.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import kotlin.math.max
import kotlin.math.floor
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt

/** What FunnelChart draws from its props: the engine's `funnelChartModel`. */
internal class PMFunnelChartModel(
    props: PMFunnelChartProps,
    text: PMChartFormat,
    messages: PMChartMessages,
    box: PMChartBox?,
    estimate: Double = PMChartGeometry.ESTIMATED_TEXT,
) {
    class Bar(val index: Int, val shape: PMChartBarShape?, val hit: PMChartRect)
    class Words(val index: Int, val text: String, val x: Double, val y: Double)
    class Plot(
        val width: Double,
        val height: Double,
        val start: Double,
        val labelWidth: Double,
        val bars: List<Bar>,
        val labels: List<Words>,
        val values: List<Words>,
        val steps: List<Words>,
    )

    val stages: List<PMFunnelStage> = props.stages
    val paint: PMChartPaint = PMChartSeriesMath.resolve(listOf(PMChartSeries(key = STAGES_KEY, label = props.label)))[0].paint
    val shares: List<Double?>
    val rates: List<Double?>
    val summary: String = PMChartReadouts.spoken(
        messages.funnelSummary(PMFunnelSummaryFacts(label = props.label, stages = props.stages.size.toDouble())),
        messages,
        props.onSelect != null,
    )
    val twin: PMChartTwin
    var positions: List<Double> = emptyList()
        private set
    var ends: List<Double> = emptyList()
        private set
    val plot: Plot?

    init {
        val first = stages.firstOrNull()?.value ?: 0.0
        shares = stages.map { ratio(it.value, first) }
        rates = stages.mapIndexed { index, stage -> if (index == 0) null else ratio(stage.value, stages.getOrNull(index - 1)?.value ?: 0.0) }
        twin = PMChartTwin(
            listOf(
                PMChartTwinColumn(messages.stageColumn),
                PMChartTwinColumn(messages.valueColumn, numeric = true),
                PMChartTwinColumn(messages.shareColumn, numeric = true),
                PMChartTwinColumn(messages.continuedColumn, numeric = true),
            ),
            stages.mapIndexed { index, stage ->
                listOf(
                    stage.label,
                    text.number(stage.value, props.format),
                    shares[index]?.let { text.number(it, SHARE) } ?: "",
                    rates[index]?.let { text.number(it, SHARE) } ?: "",
                )
            },
        )
        plot = if (box == null || box.width <= 0 || box.height <= 0 || stages.isEmpty()) null else {
            val (width, height) = box
            val count = stages.size
            val row = height / count
            val line = estimate * LINE
            positions = stages.indices.map { row * (it + PMChartMath.HALF) }
            val kept = PMChartScales.thin(stages.indices.toList(), PMChartGeometry.labelCapacity(height, line, 0.0)).toSet()
            val labelWidth = min(width * LABEL_SHARE, max(0.0, stages.maxOf { PMChartGeometry.textWidth(it.label, estimate) }))
            val start = if (labelWidth > 0) labelWidth + TEXT_GAP else 0.0
            val amounts = stages.mapIndexed { index, stage -> amount(stage.value, shares[index], props.format, text) }
            val amountWidth = max(0.0, amounts.maxOf { PMChartGeometry.textWidth(it, estimate) })
            val withValues = width - start - TEXT_GAP - amountWidth
            val valuesShown = withValues >= MIN_BAR_RUN
            val run = max(0.0, if (valuesShown) withValues else width - start)
            val largest = max(0.0, stages.maxOf { if (counts(it.value)) it.value else 0.0 })
            val lengthOf = { value: Double -> if (largest > 0 && counts(value)) value / largest * run else 0.0 }
            val stepTexts = rates.map { rate -> rate?.let { messages.continued(text.number(it, SHARE)) } ?: "" }
            val stepsShown = count > 1 && row - line >= MIN_BAR && max(0.0, stepTexts.maxOf { PMChartGeometry.textWidth(it, estimate) }) <= width - start
            val thickness = min(MAX_BAR, max(1.0, if (stepsShown) row - line else row * (1 - ROW_SPACING)))
            ends = stages.map { start + lengthOf(it.value) }
            Plot(
                width, height, start, labelWidth,
                stages.mapIndexed { index, stage ->
                    val center = positions[index]
                    val length = lengthOf(stage.value)
                    val (hitStart, hitSize) = PMChartGeometry.hitBox(center, row)
                    Bar(
                        index,
                        if (length > 0) PMChartBarShape(start, center - thickness / 2, length, thickness, PMBarEnd.Right, PMChartGeometry.BAR_END_RADIUS) else null,
                        PMChartRect(0.0, hitStart, width, hitSize),
                    )
                },
                stages.indices.filter { it in kept }.map { Words(it, stages[it].label, 0.0, positions[it]) },
                if (valuesShown) stages.indices.filter { it in kept }.map { Words(it, amounts[it], ends[it] + TEXT_GAP, positions[it]) } else emptyList(),
                if (stepsShown) stages.indices.filter { it != 0 && stepTexts[it].isNotEmpty() }.map { Words(it, stepTexts[it], start, row * it) } else emptyList(),
            )
        }
    }

    /** A stage's value and its share of the first as one line, "1,180 · 95.2%" (`amountText`). */
    fun amount(value: Double, share: Double?, format: PMValueFormat?, text: PMChartFormat): String {
        val printed = text.number(value, format)
        val shown = printed.ifEmpty { EM_DASH }
        return if (share == null) shown else "$shown · ${text.number(share, SHARE)}"
    }

    /** The readout's one row at a stage (`funnelChartReadout`). */
    fun row(index: Int, format: PMValueFormat?, text: PMChartFormat): PMChartReadoutRow? =
        stages.getOrNull(index)?.let { PMChartReadoutRow(it.key, it.label, amount(it.value, shares[index], format, text), paint) }

    /** The step into a stage in the catalog's words ("62% continued"); null for the first and after a zero. */
    fun step(index: Int, messages: PMChartMessages, text: PMChartFormat): String? =
        rates.getOrNull(index)?.let { messages.continued(text.number(it, SHARE)) }

    /** What a reader hears at a stage: its label and value, its share and its step. */
    fun announcement(index: Int, format: PMValueFormat?, text: PMChartFormat, messages: PMChartMessages): String {
        val stage = stages.getOrNull(index) ?: return ""
        val value = text.number(stage.value, format).ifEmpty { EM_DASH }
        return (listOf("${stage.label}: $value") + listOfNotNull(shares[index]?.let { text.number(it, SHARE) }, step(index, messages, text))).joinToString(", ")
    }

    /** Where the readout sits at a stage: at its bar's end, kept inside the plot. */
    fun anchor(index: Int): PMChartAnchor? {
        val drawn = plot ?: return null
        val x = min(drawn.width, max(drawn.start, ends.getOrNull(index) ?: 0.0))
        return PMChartAnchor(x, positions.getOrNull(index) ?: 0.0, opensStart = x > drawn.width / 2)
    }

    /** The stage whose row holds a point `y` down the plot. */
    fun indexAt(y: Double): Int {
        val drawn = plot ?: return -1
        if (stages.isEmpty()) return -1
        val row = drawn.height / stages.size
        return min(stages.size - 1, max(0, floor(y / row).toInt()))
    }

    /** What `onSelect` receives at a stage (`funnelChartSelection`); null for a value that is not a number. */
    fun selection(index: Int?): PMFunnelSelection? {
        val stage = index?.let { stages.getOrNull(it) } ?: return null
        if (!stage.value.isFinite()) return null
        return PMFunnelSelection(index = index.toDouble(), key = stage.key, label = stage.label, value = stage.value)
    }

    companion object {
        /** A share and a step: a percentage to one decimal place (`SHARE`). */
        val SHARE = PMValueFormat(style = PMValueFormatStyle.Percent, maximumFractionDigits = 1.0)

        /** The engine's numbers (`funnel-chart.ts`), each the recipe's where `PMRecipe` holds it. */
        const val MAX_BAR = 24.0
        val MIN_BAR: Double = PMRecipe.funnelMinBar.value.toDouble()
        val LINE: Double = PMRecipe.chartLineEstimate.toDouble()
        const val ROW_SPACING = 0.4
        val TEXT_GAP: Double = PMRecipe.funnelTextGap.value.toDouble()
        const val LABEL_SHARE = 0.4
        val MIN_BAR_RUN: Double = PMRecipe.funnelMinRun.value.toDouble()

        private const val EM_DASH = "—"
        private const val STAGES_KEY = "stages"

        /** Whether a value is a count a bar can draw: finite, zero or more. */
        fun counts(value: Double): Boolean = value.isFinite() && value >= 0

        /** `part` over `whole`, or null where there is no ratio to state. */
        fun ratio(part: Double, whole: Double): Double? = if (counts(part) && counts(whole) && whole > 0) part / whole else null
    }
}

object PMFunnelChart : PMFunnelChartRendering {
    @Composable
    override fun Render(props: PMFunnelChartProps) = Chart(props)

    @Composable
    internal fun Chart(props: PMFunnelChartProps, reading: PMChartReading = PMChartReading()) {
        val theme = PM.theme
        val messages = props.messages ?: PMSpecDefault.chartMessages
        val text = remember(props.locale, messages) { PMChartText(props.locale, messages) }
        var shown by remember { mutableStateOf(reading) }
        val model = PMFunnelChartModel(props, text, messages, null)
        val count = props.stages.size
        val view = PMChartWalk.view(shown, count)
        val active = PMChartWalk.active(view, count)
        val style = PMChartTooltipStyle.of(props.tooltip)
        val announcement = if (active) model.announcement(view.index ?: 0, props.format, text, messages) else ""
        val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
        val xs = theme.text.xs.textStyle
        val styles = Triple(
            xs.copy(color = theme.colors.textSecondary.color),
            xs.tabular(theme).copy(color = theme.colors.textPrimary.color),
            xs.tabular(theme).copy(color = theme.colors.textMuted.color),
        )

        PMChartFrame(
            member = "FunnelChart",
            label = props.label,
            size = props.size ?: PMControlSize.Md,
            state = PMChartState.of(props.stages.isEmpty(), props.loading),
            attributes = emptyMap(),
            empty = messages.empty,
            twin = model.twin,
            messages = messages,
            announcement = announcement.ifEmpty { null },
        ) {
            if (props.stages.isEmpty()) {
                PMChartSkeleton()
                return@PMChartFrame
            }
            val lift = rememberPMChartLift(active)
            val entrance = rememberPMChartEntrance()
            PMChartPlot(
                label = props.label,
                spoken = if (active) announcement else model.summary,
                selectable = props.onSelect != null,
                reading = view,
                announcements = List(count) { model.announcement(it, props.format, text, messages) },
                xAxis = false,
                onKey = { key, _ ->
                    val next = PMChartWalk.key(view, key, count)
                    if (next != null) shown = next
                    next != null
                },
                onRead = { index -> shown = PMChartReading(index) },
                onActivate = {
                    val onSelect = props.onSelect
                    if (onSelect != null) model.selection(view.index)?.let(onSelect)
                },
                readout = if (style.visible) {
                    {
                        val index = view.index ?: 0
                        val header = if (style.hideLabel) null else model.step(index, messages, text)
                        model.row(index, props.format, text)?.let { PMChartReadout(header, listOf(it), style) }
                    }
                } else {
                    null
                },
            ) { box, estimate ->
                val measured = PMFunnelChartModel(props, text, messages, box, estimate)
                measured.plot?.let { Geometry(measured, it, view, lift, entrance, theme, rtl, styles) }
            }
        }
    }

    private class Geometry(
        val model: PMFunnelChartModel,
        val plot: PMFunnelChartModel.Plot,
        val reading: PMChartReading,
        val lift: Float,
        val entrance: () -> Float,
        val theme: dev.polymorph.tokens.PMTheme,
        val rtl: Boolean,
        val styles: Triple<TextStyle, TextStyle, TextStyle>,
    ) : PMChartPlotGeometry {
        override val yTicks: List<PMChartAxisTick> = emptyList()
        override val xTicks: List<PMChartAxisTick> = emptyList()
        override val hits: List<PMChartRect?> = plot.bars.map { it.hit }

        override fun indexAt(x: Double, y: Double): Int = model.indexAt(y)

        override fun anchor(index: Int): PMChartAnchor? =
            model.anchor(index)?.let { if (rtl) PMChartAnchor(plot.width - it.x, it.y, !it.opensStart) else it }

        /** A place across the plot as drawn: mirrored in a right-to-left layout. */
        private fun across(x: Double, width: Double = 0.0): Double = if (rtl) plot.width - x - width else x

        override fun DrawScope.marks(ink: PMChartInk) {
            val elapsed = entrance()
            val paint = ink.color(model.paint)
            for (bar in plot.bars) {
                val shape = bar.shape ?: continue
                val reach = theme.staggered(elapsed, bar.index)
                val width = shape.width * reach
                val alpha = if (reading.index == null || reading.index == bar.index) 1f else lift
                val drawn = shape.copy(x = across(shape.x, width), width = width, end = if (rtl) PMBarEnd.Left else PMBarEnd.Right)
                drawChartBar(drawn, paint, alpha)
            }
            val (label, value, step) = styles
            for (words in plot.labels) drawWords(words, label, ink, plot.labelWidth)
            for (words in plot.values) drawWords(words, value, ink, null)
            for (words in plot.steps) drawWords(words, step, ink, null)
        }

        private fun DrawScope.drawWords(words: PMFunnelChartModel.Words, style: TextStyle, ink: PMChartInk, room: Double?) {
            val layout = ink.measurer.measure(
                words.text,
                style,
                overflow = TextOverflow.Ellipsis,
                maxLines = 1,
                constraints = room?.let { Constraints(maxWidth = max(0, (it * density).roundToInt())) } ?: Constraints(),
            )
            val left = if (rtl) px(plot.width - words.x) - layout.size.width else px(words.x)
            drawText(layout, topLeft = Offset(left, px(words.y) - layout.size.height / 2f))
        }
    }
}

/** FunnelChart's states, from the spec's States table, with a stage read. */
object FunnelChartStates : PMStates {
    override val member = "FunnelChart"

    private val lifecycle = listOf(
        PMFunnelStage(key = "opened", label = "Opened", value = 1240.0),
        PMFunnelStage(key = "assigned", label = "Assigned", value = 1180.0),
        PMFunnelStage(key = "replied", label = "First reply", value = 1020.0),
        PMFunnelStage(key = "resolved", label = "Resolved", value = 860.0),
        PMFunnelStage(key = "rated", label = "Rated", value = 312.0),
    )
    private val twelve = listOf(
        "Searched", "Opened an article", "Read to the end", "Opened a second article", "Used the contact form", "Picked a topic",
        "Wrote a message", "Attached a file", "Sent", "Got an answer", "Marked solved", "Rated the answer",
    ).mapIndexed { index, label ->
        PMFunnelStage(key = "step-${index + 1}", label = label, value = PMChartMath.jsRound(9600 * 0.82.pow(index)))
    }
    private val opened = PMFunnelChartProps(label = "Tickets from opened to rated", stages = lifecycle)

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("lifecycle", expect = mapOf("size" to "md")) { PMFunnelChart.Render(opened) },
            PMStateEntry("two stages") { PMFunnelChart(label = "Tickets opened and assigned", stages = lifecycle.take(2)) },
            PMStateEntry("one stage") { PMFunnelChart(label = "Tickets opened", stages = lifecycle.take(1)) },
            PMStateEntry("first stage zero") {
                PMFunnelChart(
                    label = "Agents invited this week",
                    stages = listOf(
                        PMFunnelStage(key = "invited", label = "Invited", value = 0.0),
                        PMFunnelStage(key = "joined", label = "Joined", value = 0.0),
                        PMFunnelStage(key = "active", label = "Active", value = 0.0),
                    ),
                )
            },
            PMStateEntry("zero in the middle") {
                PMFunnelChart(
                    label = "Escalations this week",
                    stages = listOf(
                        PMFunnelStage(key = "escalated", label = "Escalated", value = 46.0),
                        PMFunnelStage(key = "engineering", label = "Sent to engineering", value = 0.0),
                        PMFunnelStage(key = "fixed", label = "Fixed", value = 0.0),
                    ),
                )
            },
            PMStateEntry("equal stages") {
                PMFunnelChart(
                    label = "Urgent tickets",
                    stages = listOf(
                        PMFunnelStage(key = "opened", label = "Opened", value = 320.0),
                        PMFunnelStage(key = "assigned", label = "Assigned", value = 320.0),
                        PMFunnelStage(key = "replied", label = "First reply", value = 290.0),
                    ),
                )
            },
            PMStateEntry("rising stage") {
                PMFunnelChart(
                    label = "Workspaces from trial to paid",
                    stages = listOf(
                        PMFunnelStage(key = "trial", label = "Started a trial", value = 400.0),
                        PMFunnelStage(key = "invited", label = "Invited a teammate", value = 520.0),
                        PMFunnelStage(key = "paid", label = "Paid", value = 180.0),
                    ),
                )
            },
            PMStateEntry("long labels") {
                PMFunnelChart(
                    label = "Identity verification",
                    stages = listOf(
                        PMFunnelStage(key = "verify", label = "Started the identity verification with a passport or a national card", value = 2048.0),
                        PMFunnelStage(key = "upload", label = "Uploaded both sides of the card and a recent photograph", value = 1630.0),
                        PMFunnelStage(key = "approved", label = "Approved", value = 1410.0),
                    ),
                )
            },
            PMStateEntry("twelve stages") { PMFunnelChart(label = "Self-serve help path", stages = twelve) },
            PMStateEntry("format") {
                PMFunnelChart(
                    format = PMValueFormat(style = PMValueFormatStyle.Currency, currency = "USD", maximumFractionDigits = 0.0),
                    label = "Seat revenue by stage",
                    stages = listOf(
                        PMFunnelStage(key = "pipeline", label = "Pipeline", value = 1_840_000.0),
                        PMFunnelStage(key = "qualified", label = "Qualified", value = 920_000.0),
                        PMFunnelStage(key = "proposal", label = "Proposal", value = 410_000.0),
                        PMFunnelStage(key = "won", label = "Won", value = 126_000.0),
                    ),
                )
            },
            PMStateEntry("small", expect = mapOf("size" to "sm")) {
                PMFunnelChart(label = "Tickets from opened to rated", size = PMControlSize.Sm, stages = lifecycle)
            },
            PMStateEntry("empty", expect = mapOf("state" to "empty")) { PMFunnelChart(label = "Tickets from opened to rated", stages = emptyList()) },
            PMStateEntry("loading", expect = mapOf("state" to "loading")) {
                PMFunnelChart(label = "Tickets from opened to rated", loading = true, stages = lifecycle)
            },
            PMStateEntry("tooltip off") {
                PMFunnelChart.Chart(PMFunnelChartProps(label = "Tickets from opened to rated, print", stages = lifecycle, tooltip = PMChartTooltip.Off), reading = PMChartReading(2))
            },
            PMStateEntry("selectable") { PMFunnelChart(label = "Tickets from opened to rated", onSelect = {}, stages = lifecycle) },
            PMStateEntry("reading a stage") { PMFunnelChart.Chart(opened, reading = PMChartReading(3)) },
        )
}
