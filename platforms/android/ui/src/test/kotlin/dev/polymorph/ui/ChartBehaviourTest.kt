package dev.polymorph.ui

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipeUp
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.test.withKeyDown
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlin.math.sqrt
import kotlin.math.abs
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/**
 * What the chart members do when a person reads them, composed by Compose for
 * desktop's test host and driven through its input and semantics: a touch, a
 * key, a legend key, the twin's toggle, TalkBack's nodes, a parent that asks
 * for an intrinsic width, a right-to-left layout and a larger font.
 */
@OptIn(ExperimentalTestApi::class)
class ChartBehaviourTest {
    @Composable
    private fun Scene(rtl: Boolean = false, fontScale: Float? = null, content: @Composable () -> Unit) {
        Harness.Scene(Harness.passes.first()) {
            val density = LocalDensity.current
            CompositionLocalProvider(
                LocalLayoutDirection provides if (rtl) LayoutDirection.Rtl else LayoutDirection.Ltr,
                LocalDensity provides Density(density.density, fontScale ?: density.fontScale),
            ) { content() }
        }
    }

    private fun member(name: String, vararg attributes: Pair<String, String>) = SemanticsMatcher("member $name") { node ->
        val member = node.config.getOrNull(PMMemberKey) ?: return@SemanticsMatcher false
        member.name == name && attributes.all { (key, value) -> member.attributes[key] == value }
    }

    /** The plot: the node with the image role the chart's label names. */
    private fun plot(label: String) = hasContentDescription(label) and SemanticsMatcher("an image") {
        it.config.getOrNull(SemanticsProperties.Role) == Role.Image
    }

    private fun ComposeUiTest.spoken(label: String): String? =
        onNode(plot(label)).fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription)

    private val channels = listOf(
        pmRow("channel" to "Email", "tickets" to 214),
        pmRow("channel" to "Chat", "tickets" to 96),
        pmRow("channel" to "Phone", "tickets" to 41),
        pmRow("channel" to "Social", "tickets" to 18),
    )

    private val weekdays = listOf(
        pmRow("day" to "Mon", "opened" to 32, "resolved" to 28),
        pmRow("day" to "Tue", "opened" to 41, "resolved" to 39),
        pmRow("day" to "Wed", "opened" to 37, "resolved" to 40),
    )

    private val pair = listOf(PMChartSeries(key = "opened", label = "Opened"), PMChartSeries(key = "resolved", label = "Resolved"))

    /**
     * BarChart: a touch reads the band under it, as a pointer's hover does on
     * the web, and a tap on the band already read calls `onSelect` with the
     * band's index, the series and the row; the plot's state description is
     * the reading.
     */
    @Test
    fun aBarChartTapReadsABandAndASecondTapSelectsIt() = runComposeUiTest {
        val chosen = mutableListOf<PMChartSeriesSelection>()
        setContent {
            Scene {
                PMBarChart(data = channels, label = "Tickets by channel", onSelect = { chosen += it }, series = listOf(PMChartSeries(key = "tickets", label = "Tickets")), x = PMChartXAxis(key = "channel"))
            }
        }
        val email = onNode(hasContentDescription("Email: Tickets 214"))
        val center = email.fetchSemanticsNode().boundsInRoot.center
        val origin = onNode(plot("Tickets by channel")).fetchSemanticsNode().boundsInRoot.topLeft
        val tap: SemanticsNodeInteraction.() -> Unit = {
            performTouchInput { click(Offset(center.x - origin.x, center.y - origin.y)) }
        }
        onNode(plot("Tickets by channel")).tap()
        waitForIdle()
        assertEquals("Email: Tickets 214", spoken("Tickets by channel"))
        assertTrue(chosen.isEmpty(), "the first tap only reads")
        onNode(plot("Tickets by channel")).tap()
        waitForIdle()
        assertEquals(1, chosen.size)
        assertEquals(0.0, chosen[0].index)
        assertEquals("tickets", chosen[0].key)
        assertEquals(PMChartValue.Text("Email"), chosen[0].datum["channel"])
    }

    /**
     * A touch that a scrolling page takes is the page's: a swipe that starts on
     * the plot scrolls the page and leaves the chart reading what it read
     * before the touch, as a pressed control lets go when the page scrolls.
     */
    @Test
    fun aSwipeThatScrollsThePageLeavesNoReading() = runComposeUiTest {
        val scroll = ScrollState(0)
        setContent {
            Scene {
                Column(Modifier.height(240.dp).verticalScroll(scroll)) {
                    PMBarChart(data = channels, label = "Tickets by channel", series = listOf(PMChartSeries(key = "tickets", label = "Tickets")), x = PMChartXAxis(key = "channel"))
                    Spacer(Modifier.height(600.dp))
                }
            }
        }
        val summary = spoken("Tickets by channel")
        onNode(plot("Tickets by channel")).performTouchInput { swipeUp(startY = centerY, endY = top) }
        waitForIdle()
        assertTrue(scroll.value > 0, "the swipe scrolls the page")
        assertEquals(summary, spoken("Tickets by channel"))
    }

    /**
     * BarChart's keys (`bar-chart.md`, A11y): the first Right reads the first
     * band, End the last, Down walks the series and leads the sentence with
     * it, Enter selects the walked series, Escape returns to the summary.
     */
    @Test
    fun aBarChartIsWalkedByItsKeys() = runComposeUiTest {
        val chosen = mutableListOf<PMChartSeriesSelection>()
        setContent {
            Scene { PMBarChart(data = weekdays, label = "Opened and resolved", onSelect = { chosen += it }, series = pair, x = PMChartXAxis(key = "day")) }
        }
        val plot = onNode(plot("Opened and resolved"))
        val summary = spoken("Opened and resolved")
        assertTrue(summary!!.startsWith("Opened and resolved showing Opened and Resolved, 3 points."), summary)
        assertTrue(summary.endsWith(PMSpecDefault.chartMessages.activationHint), summary)
        plot.requestFocus()
        plot.performKeyInput { pressKey(Key.DirectionRight) }
        assertEquals("Mon: Opened 32, Resolved 28", spoken("Opened and resolved"))
        plot.performKeyInput { pressKey(Key.MoveEnd) }
        assertEquals("Wed: Opened 37, Resolved 40", spoken("Opened and resolved"))
        plot.performKeyInput { pressKey(Key.DirectionDown) }
        plot.performKeyInput { pressKey(Key.DirectionDown) }
        assertEquals("Resolved: 40 — Wed", spoken("Opened and resolved"))
        plot.performKeyInput { pressKey(Key.Enter) }
        assertEquals(listOf("resolved"), chosen.map { it.key })
        assertEquals(2.0, chosen[0].index)
        plot.performKeyInput { pressKey(Key.Escape) }
        assertEquals(summary, spoken("Opened and resolved"))
    }

    /**
     * BarChart's legend: each key is a checkbox named by its series, checked
     * while the series shows. Hiding one takes it out of every band's
     * reading; the twin, opened by its toggle, still lists it.
     */
    @Test
    fun aBarChartLegendHidesASeriesAndTheTwinKeepsIt() = runComposeUiTest {
        setContent {
            Scene { PMBarChart(data = weekdays, label = "Opened and resolved", series = pair, x = PMChartXAxis(key = "day")) }
        }
        val key = onNode(hasText("Resolved") and SemanticsMatcher("a checkbox") { it.config.getOrNull(SemanticsProperties.Role) == Role.Checkbox }, useUnmergedTree = false)
        assertEquals(ToggleableState.On, key.fetchSemanticsNode().config[SemanticsProperties.ToggleableState])
        onAllNodes(hasContentDescription("Mon: Opened 32, Resolved 28")).assertCountEquals(1)
        key.performSemanticsAction(SemanticsActions.OnClick)
        waitForIdle()
        assertEquals(ToggleableState.Off, key.fetchSemanticsNode().config[SemanticsProperties.ToggleableState])
        onAllNodes(hasContentDescription("Mon: Opened 32")).assertCountEquals(1)
        onNode(member("Button") and hasContentDescription(PMSpecDefault.chartMessages.showTable("Opened and resolved")))
            .performSemanticsAction(SemanticsActions.OnClick)
        waitForIdle()
        onAllNodes(hasText("Resolved")).fetchSemanticsNodes().let { assertTrue(it.size >= 2, "the twin keeps the hidden series' column") }
        onAllNodes(hasText("40")).fetchSemanticsNodes().let { assertTrue(it.isNotEmpty(), "the twin keeps the hidden series' values") }
    }

    /**
     * The twin's toggle stands at the end of the legend's line, so the frame
     * leaves no band of two stacked hit targets under the legend.
     */
    @Test
    fun aChartsTableToggleSharesTheLegendsLine() = runComposeUiTest {
        setContent {
            Scene { PMBarChart(data = weekdays, label = "Opened and resolved", series = pair, x = PMChartXAxis(key = "day")) }
        }
        val key = onNode(hasText("Resolved") and SemanticsMatcher("a checkbox") { it.config.getOrNull(SemanticsProperties.Role) == Role.Checkbox })
            .fetchSemanticsNode().boundsInRoot
        val toggle = onNode(member("Button") and hasContentDescription(PMSpecDefault.chartMessages.showTable("Opened and resolved")))
            .fetchSemanticsNode().boundsInRoot
        assertTrue(toggle.top < key.center.y && key.center.y < toggle.bottom, "the table toggle is on a line under the legend")
        assertTrue(toggle.left > key.right, "the table toggle is not at the legend's end")
    }

    /** Every band is a node of its own, named by what the reading says there, which TalkBack reaches. */
    @Test
    fun aBarChartGivesTalkBackANodeForEveryBand() = runComposeUiTest {
        setContent {
            Scene { PMBarChart(data = channels, label = "Tickets by channel", series = listOf(PMChartSeries(key = "tickets", label = "Tickets")), x = PMChartXAxis(key = "channel")) }
        }
        for (said in listOf("Email: Tickets 214", "Chat: Tickets 96", "Phone: Tickets 41", "Social: Tickets 18")) {
            onAllNodes(hasContentDescription(said)).assertCountEquals(1)
        }
        val email = onNode(hasContentDescription("Email: Tickets 214")).fetchSemanticsNode().boundsInRoot
        val social = onNode(hasContentDescription("Social: Tickets 18")).fetchSemanticsNode().boundsInRoot
        assertTrue(email.left < social.left, "the bands run left to right")
        // A band's node spans the plot's height whatever its bar's value: Email's tall bar and
        // Social's short one have nodes of one height, more than half the plot's.
        val plot = onNode(plot("Tickets by channel")).fetchSemanticsNode().boundsInRoot
        assertEquals(email.height, social.height, "a vertical band's node is its bar's height")
        assertTrue(email.height > plot.height / 2, "a vertical band's node is not the plot's height: $email in $plot")
    }

    /**
     * A BarChart whose parent asks for its intrinsic width, as a row of
     * filters or a header's actions does: it measures without a width to
     * fill, and draws at the width it is then given.
     */
    @Test
    fun aBarChartIsMeasuredWithoutAWidthToFill() = runComposeUiTest {
        setContent {
            Scene {
                Row(Modifier.width(IntrinsicSize.Max)) {
                    PMBarChart(data = channels, label = "Tickets by channel", series = listOf(PMChartSeries(key = "tickets", label = "Tickets")), x = PMChartXAxis(key = "channel"))
                }
            }
        }
        waitForIdle()
        onAllNodes(member("BarChart")).assertCountEquals(1)
    }

    /**
     * Right to left (`docs/native.md`): the y gutter moves to the right, as
     * the web's grid puts it, and the bands keep their physical order, as the
     * web lays out its marks.
     */
    @Test
    fun aBarChartRightToLeftKeepsItsBandsAndMovesItsGutter() = runComposeUiTest {
        setContent {
            Scene(rtl = true) {
                PMBarChart(data = channels, label = "Tickets by channel", series = listOf(PMChartSeries(key = "tickets", label = "Tickets")), x = PMChartXAxis(key = "channel"))
            }
        }
        val email = onNode(hasContentDescription("Email: Tickets 214")).fetchSemanticsNode().boundsInRoot
        val social = onNode(hasContentDescription("Social: Tickets 18")).fetchSemanticsNode().boundsInRoot
        val plot = onNode(plot("Tickets by channel")).fetchSemanticsNode().boundsInRoot
        assertTrue(email.left < social.left, "the bands keep their physical order")
        assertTrue(plot.right - social.right > email.left - plot.left, "the gutter is at the right")
    }

    /**
     * The engine's estimate of a word's width follows the font scale, so at
     * twice the type a band axis keeps fewer labels rather than letting them
     * collide.
     */
    @Test
    fun aLargerFontThinsTheBandLabels() {
        val text = PMChartText("en-US", PMSpecDefault.chartMessages)
        val props = PMBarChartProps(
            data = (1..12).map { pmRow("month" to "Month $it", "tickets" to it * 10) },
            label = "Tickets by month",
            series = listOf(PMChartSeries(key = "tickets", label = "Tickets")),
            x = PMChartXAxis(key = "month"),
        )
        val box = PMChartBox(320.0, 200.0)
        val plain = PMBarChartModel(props, emptySet(), text, PMSpecDefault.chartMessages, box, PMChartGeometry.ESTIMATED_TEXT)
        val large = PMBarChartModel(props, emptySet(), text, PMSpecDefault.chartMessages, box, PMChartGeometry.ESTIMATED_TEXT * 2)
        assertTrue(large.xTicks.size < plain.xTicks.size, "${large.xTicks.size} labels at twice the type, ${plain.xTicks.size} at once")
        assertEquals(plain.xTicks.first().label, large.xTicks.first().label)
        assertEquals(plain.xTicks.last().label, large.xTicks.last().label)
    }

    /**
     * A horizontal BarChart names every bar whose row has a line for its name (`bar-chart.md`,
     * row): names stacked down the side keep no gap, as the engine's do, where the side-by-side
     * gap used to leave every second bar of nine unnamed.
     */
    @Test
    fun aHorizontalBarChartNamesEveryRowThatHasALine() {
        val text = PMChartText("en-US", PMSpecDefault.chartMessages)
        val props = PMBarChartProps(
            data = (1..9).map { pmRow("who" to "Practitioner $it", "visits" to it * 4) },
            label = "Visits by practitioner",
            orientation = PMBarChartOrientation.Horizontal,
            series = listOf(PMChartSeries(key = "visits", label = "Visits")),
            x = PMChartXAxis(key = "who"),
        )
        // Nine rows, each a little more than a label's line tall.
        val box = PMChartBox(240.0, 9 * PMChartGeometry.ESTIMATED_TEXT * PMChartGeometry.LABEL_LINE + 9)
        val model = PMBarChartModel(props, emptySet(), text, PMSpecDefault.chartMessages, box, PMChartGeometry.ESTIMATED_TEXT)
        assertEquals(9, model.yTicks.size, "named rows: ${model.yTicks.map { it.label }}")
    }

    /**
     * A horizontal BarChart's frame follows its rows (`bar-chart.md`, `size`): three rows keep
     * the size's height, and twelve take a row each past it, `data-rows` naming the count.
     */
    @Test
    fun aHorizontalBarChartsFrameTakesARowPerCategory() = runComposeUiTest {
        fun chart(count: Int) = PMBarChartProps(
            data = (1..count).map { pmRow("team" to "Team $it", "tickets" to it * 10) },
            label = "Tickets by team, $count",
            orientation = PMBarChartOrientation.Horizontal,
            series = listOf(PMChartSeries(key = "tickets", label = "Tickets")),
            x = PMChartXAxis(key = "team"),
        )
        setContent {
            Scene {
                Column {
                    for (count in listOf(3, 12)) {
                        val props = chart(count)
                        PMBarChart(data = props.data, label = props.label, orientation = props.orientation, series = props.series, x = props.x)
                    }
                }
            }
        }
        waitForIdle()
        val few = onNode(member("BarChart", "rows" to "3")).fetchSemanticsNode().boundsInRoot.height
        val many = onNode(member("BarChart", "rows" to "12")).fetchSemanticsNode().boundsInRoot.height
        val theme = Harness.passes.first().theme
        val row = with(density) { (theme.text.xs.lineBox.toDouble().let { androidx.compose.ui.unit.TextUnit(it.toFloat(), androidx.compose.ui.unit.TextUnitType.Sp) }.toDp() + theme.defaultDensity.spacing.s4).toPx() }
        assertTrue(many >= few + row, "twelve rows are drawn in ${many}px, three in ${few}px")
        assertTrue(many >= 12 * row, "twelve rows are drawn in ${many}px, under twelve rows of ${row}px")
    }

    /**
     * A LineChart's value axis on a short plot at twice the type: every tick stays, and the
     * labels are emptied at an even stride so no two come nearer than a label's line, where
     * they used to overlap.
     */
    @Test
    fun aLargerFontSpacesTheValueLabels() {
        val text = PMChartText("en-US", PMSpecDefault.chartMessages)
        val props = PMLineChartProps(
            data = (1..6).map { pmRow("day" to "Day $it", "requests" to it * 1300) },
            label = "Requests by day",
            series = listOf(PMChartSeries(key = "requests", label = "Requests")),
            x = PMChartXAxis(key = "day"),
        )
        val box = PMChartBox(320.0, 140.0)
        val pitch = { estimate: Double -> estimate * PMChartGeometry.ROW_LABEL_LINE }
        val plain = PMLineChartModel(props, emptySet(), text, PMSpecDefault.chartRangeMessages, box, PMChartGeometry.ESTIMATED_TEXT)
        val large = PMLineChartModel(props, emptySet(), text, PMSpecDefault.chartRangeMessages, box, PMChartGeometry.ESTIMATED_TEXT * 2)
        assertTrue(plain.yTicks.all { it.label.isNotEmpty() }, "at the default type every value label is drawn")
        assertEquals(plain.yTicks.size, large.yTicks.size, "every tick stays at twice the type")
        val drawn = large.yTicks.filter { it.label.isNotEmpty() }
        assertTrue(drawn.size < large.yTicks.size, "no label gave way at twice the type")
        for ((a, b) in drawn.zipWithNext()) {
            assertTrue(abs(a.at - b.at) >= pitch(PMChartGeometry.ESTIMATED_TEXT * 2), "${a.label} and ${b.label} overlap")
        }
    }

    /**
     * DonutChart: each segment is a node at its middle, named by its value and
     * share; a touch there reads it, a second tap selects it with its share,
     * and the arrows walk the segments clockwise.
     */
    @Test
    fun aDonutChartReadsASegmentUnderATouchAndWalksClockwise() = runComposeUiTest {
        val chosen = mutableListOf<PMDonutSelection>()
        val segments = listOf(
            PMDonutSegment(key = "email", label = "Email", value = 214.0),
            PMDonutSegment(key = "chat", label = "Chat", value = 96.0),
            PMDonutSegment(key = "phone", label = "Phone", value = 41.0),
            PMDonutSegment(key = "social", label = "Social", value = 18.0),
        )
        setContent { Scene { PMDonutChart(label = "Open tickets", onSelect = { chosen += it }, segments = segments) } }
        for (said in listOf("Email: 214, 58%", "Chat: 96, 26%", "Phone: 41, 11.1%", "Social: 18, 4.9%")) {
            onAllNodes(hasContentDescription(said)).assertCountEquals(1)
        }
        val chat = onNode(hasContentDescription("Chat: 96, 26%")).fetchSemanticsNode().boundsInRoot.center
        val plot = onNode(plot("Open tickets"))
        val origin = plot.fetchSemanticsNode().boundsInRoot.topLeft
        repeat(2) {
            plot.performTouchInput { click(Offset(chat.x - origin.x, chat.y - origin.y)) }
            waitForIdle()
        }
        assertEquals("Chat: 96, 26%", spoken("Open tickets"))
        assertEquals(listOf("chat"), chosen.map { it.key })
        assertEquals(96.0 / 369, chosen[0].share, 1e-12)
        plot.requestFocus()
        plot.performKeyInput { pressKey(Key.Escape) }
        plot.performKeyInput { pressKey(Key.DirectionLeft) }
        assertEquals("Social: 18, 4.9%", spoken("Open tickets"))
    }

    /**
     * DonutChart's centre (`donut-chart.md`, Recipe), as the web's centre law
     * holds it: in a narrow panel a long value stays on one line inside the
     * square inscribed in the hole, stepped down to fit, and its label is laid
     * out under it. Both are hidden from TalkBack, as the ring is.
     */
    @Test
    fun aDonutChartCentreKeepsALongValueOnOneLineInsideTheHole() = runComposeUiTest {
        val segments = listOf(
            PMDonutSegment(key = "rooms", label = "Rooms", value = 90_000.0),
            PMDonutSegment(key = "food", label = "Food", value = 40_000.0),
            PMDonutSegment(key = "travel", label = "Travel", value = 28_460.0),
        )
        var wide = 0
        setContent {
            Scene {
                // The value's width at text.2xl, the ladder's first step.
                wide = rememberTextMeasurer().measure("JP¥158,460", PM.theme.text.text2xl.textStyle).size.width
                Box(Modifier.width(352.dp)) {
                    PMDonutChart(center = PMDonutCenter(value = "JP¥158,460", label = "Spent"), label = "Spending by category", segments = segments)
                }
            }
        }
        waitForIdle()
        val value = onNode(hasText("JP¥158,460"), useUnmergedTree = true).fetchSemanticsNode()
        val label = onNode(hasText("Spent"), useUnmergedTree = true).fetchSemanticsNode()
        val plot = onNode(plot("Spending by category")).fetchSemanticsNode()
        val box = value.parent!!
        val density = plot.layoutInfo.density.density
        val hole = (minOf(plot.size.width, plot.size.height) - 2 * PMDonutChartModel.RING_THICKNESS.toFloat() * density) / sqrt(2f)
        assertTrue(box.size.width <= hole + 1, "the centre's box ${box.size.width} fits the hole's square $hole")
        assertTrue(value.boundsInRoot.width <= box.size.width + 1, "the value ${value.boundsInRoot.width} fits its box ${box.size.width}")
        assertTrue(wide > box.size.width, "at text.2xl the value, $wide wide, does not fit the box ${box.size.width}")
        val layouts = mutableListOf<TextLayoutResult>()
        value.config[SemanticsActions.GetTextLayoutResult].action?.invoke(layouts)
        assertEquals(1, layouts.single().lineCount)
        assertFalse(layouts.single().didOverflowWidth, "the value is drawn a step smaller, inside its box")
        assertTrue(label.boundsInRoot.top >= value.boundsInRoot.bottom - 1, "the label is under the value")
        assertTrue(box.config.contains(SemanticsProperties.HideFromAccessibility), "the centre is hidden from TalkBack")
    }

    /** Sparkline: fewer than two values draw nothing at all; two or more are one image named by its label. */
    @Test
    fun aSparklineNeedsTwoValuesAndIsOneNamedImage() = runComposeUiTest {
        setContent {
            Scene {
                androidx.compose.foundation.layout.Column {
                    PMSparkline(data = emptyList(), label = "Nothing yet")
                    PMSparkline(data = listOf(7.0), label = "One week")
                    PMSparkline(data = listOf(42.0, 40.0, 41.0, 38.0), label = "First response, trending down")
                }
            }
        }
        onAllNodes(member("Sparkline")).assertCountEquals(1)
        val node = onNode(member("Sparkline", "size" to "sm")).fetchSemanticsNode()
        assertEquals(listOf("First response, trending down"), node.config[SemanticsProperties.ContentDescription])
        assertEquals(Role.Image, node.config[SemanticsProperties.Role])
        assertEquals(4f, node.size.width.toFloat() / node.size.height, 0.05f)
    }

    private val july = List(8) { index ->
        pmRow("day" to "2026-07-0${index + 1}", "opened" to listOf(28, 34, 31, 45, 39, 22, 18, 30)[index], "resolved" to listOf(25, 30, 33, 41, 37, 20, 16, 27)[index])
    }

    /**
     * LineChart's brush (`line-chart.md`): Shift with the arrows extends it
     * from the reading, Enter commits it, and `onBrushEnd` receives the two
     * rows' own ISO strings, sorted; Escape then cancels it, and a second
     * Escape clears the reading.
     */
    @Test
    fun aLineChartBrushIsDrawnByShiftAndTheArrowsAndCommittedByEnter() = runComposeUiTest {
        val ranges = mutableListOf<PMChartBrushRange>()
        setContent {
            Scene {
                PMLineChart(
                    data = july,
                    label = "Opened by day",
                    locale = "en-US",
                    onBrushEnd = { ranges += it },
                    series = listOf(PMChartSeries(key = "opened", label = "Opened")),
                    x = PMChartXAxis(key = "day", scale = PMChartScaleKind.Time),
                )
            }
        }
        val plot = onNode(plot("Opened by day"))
        plot.requestFocus()
        plot.performKeyInput { pressKey(Key.DirectionRight) }
        plot.performKeyInput { pressKey(Key.DirectionRight) }
        plot.performKeyInput { withKeyDown(Key.ShiftLeft) { pressKey(Key.DirectionRight) } }
        plot.performKeyInput { withKeyDown(Key.ShiftLeft) { pressKey(Key.DirectionRight) } }
        plot.performKeyInput { pressKey(Key.Enter) }
        assertEquals(listOf<PMChartBrushRange>(PMChartBrushRange.Time(Pair("2026-07-02", "2026-07-04"))), ranges)
        assertEquals("Jul 4: Opened 45", spoken("Opened by day"))
        plot.performKeyInput { pressKey(Key.Escape) }
        assertEquals("Jul 4: Opened 45", spoken("Opened by day"), "the first Escape cancels the brush")
        plot.performKeyInput { pressKey(Key.Escape) }
        assertTrue(spoken("Opened by day")!!.startsWith("Opened by day showing Opened, 8 points."))
    }

    /**
     * `syncId` (`line-chart.md`): two charts in one group share a reading by
     * the x-domain value, so reading a day on one reads the same day on the
     * other, and Escape clears the group.
     */
    @Test
    fun chartsInOneSyncGroupShareTheirReading() = runComposeUiTest {
        setContent {
            Scene {
                androidx.compose.foundation.layout.Column {
                    PMLineChart(data = july, label = "Opened", locale = "en-US", series = listOf(PMChartSeries(key = "opened", label = "Opened")), syncId = "week", x = PMChartXAxis(key = "day", scale = PMChartScaleKind.Time))
                    PMAreaChart(data = july, label = "Workload", locale = "en-US", series = pair, syncId = "week", x = PMChartXAxis(key = "day", scale = PMChartScaleKind.Time))
                }
            }
        }
        val opened = onNode(plot("Opened"))
        opened.requestFocus()
        opened.performKeyInput { pressKey(Key.DirectionRight) }
        opened.performKeyInput { pressKey(Key.DirectionRight) }
        waitForIdle()
        assertEquals("Jul 2: Opened 34, Resolved 30", spoken("Workload"))
        opened.performKeyInput { pressKey(Key.Escape) }
        waitForIdle()
        assertTrue(spoken("Workload")!!.startsWith("Workload showing Opened and Resolved, 8 points."))
    }

    /** AreaChart: a touch reads the row under it, and a percent stack reads each value with its share. */
    @Test
    fun anAreaChartPercentStackReadsEachValueWithItsShare() = runComposeUiTest {
        val chosen = mutableListOf<PMChartRowSelection>()
        setContent {
            Scene { PMAreaChart(data = weekdays, label = "Share", onSelect = { chosen += it }, series = pair, variant = PMAreaChartVariant.Percent, x = PMChartXAxis(key = "day")) }
        }
        onAllNodes(hasContentDescription("Mon: Opened 32 · 53%, Resolved 28 · 47%")).assertCountEquals(1)
        val plot = onNode(plot("Share"))
        plot.requestFocus()
        plot.performKeyInput { pressKey(Key.DirectionLeft) }
        assertEquals("Wed: Opened 37 · 48%, Resolved 40 · 52%", spoken("Share"))
        plot.performKeyInput { pressKey(Key.Spacebar) }
        assertEquals(listOf(2.0), chosen.map { it.index })
    }

    /** A LineChart whose parent asks for its intrinsic width measures without one. */
    @Test
    fun aLineChartIsMeasuredWithoutAWidthToFill() = runComposeUiTest {
        setContent {
            Scene {
                Row(Modifier.width(IntrinsicSize.Max)) {
                    PMLineChart(data = july, label = "Opened", series = pair, x = PMChartXAxis(key = "day"))
                }
            }
        }
        waitForIdle()
        onAllNodes(member("LineChart")).assertCountEquals(1)
    }

    /** One of each chart, with data, as a states fixture's first entry draws it. */
    private val firstOfEach: List<PMStates> = listOf(
        BarChartStates, LineChartStates, AreaChartStates, DonutChartStates, HistogramStates, ScatterChartStates,
        FunnelChartStates, HeatmapStates, RadarChartStates, TreemapStates,
    )

    /**
     * Every chart whose parent asks for its intrinsic width, as a row of
     * filters or a header's actions does, measures without a width to fill
     * and does not throw.
     */
    @Test
    fun everyChartIsMeasuredWithoutAWidthToFill() {
        for (states in firstOfEach + SparklineStates) {
            runComposeUiTest {
                setContent { Scene { Row(Modifier.width(IntrinsicSize.Max)) { states.entries.first().render() } } }
                waitForIdle()
                onAllNodes(member(states.member)).assertCountEquals(1)
            }
        }
    }

    /**
     * Every chart's plot is one image named by its label, its state the
     * summary sentence with nothing read, and holds a node named by what the
     * reading says for every position TalkBack can reach.
     */
    @Test
    fun everyChartIsOneImageWithANodeForEveryPosition() {
        for (states in firstOfEach) {
            runComposeUiTest {
                setContent { Scene { states.entries.first().render() } }
                waitForIdle()
                val plot = onAllNodes(SemanticsMatcher("an image") { it.config.getOrNull(SemanticsProperties.Role) == Role.Image })
                    .fetchSemanticsNodes().first { it.config.getOrNull(SemanticsProperties.ContentDescription) != null }
                val said = plot.config.getOrNull(SemanticsProperties.StateDescription)
                assertTrue(said?.endsWith("The same data is available as a table.") == true, "${states.member}: $said")
                val named = plot.children.count { child -> child.config.getOrNull(SemanticsProperties.ContentDescription)?.firstOrNull()?.isNotEmpty() == true }
                assertTrue(named > 1, "${states.member} gives TalkBack $named nodes")
            }
        }
    }

    /** Histogram: the keys walk the bins, and Enter selects the bin read with its edges and count. */
    @Test
    fun aHistogramIsWalkedByItsKeysAndSelectsABin() = runComposeUiTest {
        val chosen = mutableListOf<PMHistogramSelection>()
        setContent { Scene { PMHistogram(data = listOf(1.0, 2.0, 2.0, 3.0, 3.0, 3.0, 4.0, 9.0), label = "Minutes", onSelect = { chosen += it }) } }
        val plot = onNode(plot("Minutes"))
        plot.requestFocus()
        plot.performKeyInput { pressKey(Key.DirectionRight) }
        plot.performKeyInput { pressKey(Key.DirectionRight) }
        plot.performKeyInput { pressKey(Key.Enter) }
        assertEquals(1, chosen.size)
        assertEquals(PMHistogramBin(from = 2.0, to = 4.0, count = 5.0), chosen[0].bin)
        assertEquals("2–4: 5", spoken("Minutes"))
    }

    /** A Heatmap's arrows walk the columns and Up and Down the rows, and an absent cell reads as no data. */
    @Test
    fun aHeatmapIsWalkedAlongBothAxes() = runComposeUiTest {
        val data = listOf("Mon", "Tue").flatMap { day -> listOf("AM", "PM").map { band -> pmRow("band" to band, "day" to day, "n" to if (day == "Tue" && band == "PM") null else 3) } }
        setContent { Scene { PMHeatmap(data = data, label = "Volume", value = PMHeatmapValue(key = "n"), x = PMChartXAxis(key = "band"), y = PMHeatmapYAxis(key = "day")) } }
        val plot = onNode(plot("Volume"))
        plot.requestFocus()
        plot.performKeyInput { pressKey(Key.DirectionRight) }
        assertEquals("AM, Mon: 3", spoken("Volume"))
        plot.performKeyInput { pressKey(Key.DirectionRight) }
        plot.performKeyInput { pressKey(Key.DirectionDown) }
        assertEquals("PM, Tue: ${PMSpecDefault.chartGridMessages.noData}", spoken("Volume"))
    }

    /**
     * A small BarChart draws its top y label inside its own bounds: the plot starts half a line
     * down, so a label centred on the top tick is whole, where it used to reach above the frame
     * and be cut by a parent that clips. The chart draws the same with and without a clip.
     */
    @Test
    fun aSmallChartsTopValueLabelIsInsideItsFrame() {
        val drawn = { clip: Boolean ->
            val scene = androidx.compose.ui.ImageComposeScene(Harness.px(Harness.WIDTH), Harness.px(240), Density(Harness.SCALE)) {
                Harness.Scene(Harness.passes.first()) {
                    Column {
                        Spacer(Modifier.height(40.dp))
                        Box(if (clip) Modifier.clipToBounds() else Modifier) {
                            PMBarChart(
                                data = channels,
                                label = "Tickets by channel",
                                series = listOf(PMChartSeries(key = "tickets", label = "Tickets")),
                                size = PMControlSize.Sm,
                                x = PMChartXAxis(key = "channel"),
                            )
                        }
                    }
                }
            }
            try {
                org.jetbrains.skia.Bitmap.makeFromImage(Harness.settle(scene)).readPixels()!!
            } finally {
                scene.close()
            }
        }
        assertTrue(drawn(true).contentEquals(drawn(false)), "the chart draws outside its bounds")
    }
}
