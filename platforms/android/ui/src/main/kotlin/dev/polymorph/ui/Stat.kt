// Stat (`design/components/stat.md`): one key number with its label and the way
// it is moving. Content, not a surface: a Dashboard puts each in a Card. The
// value is formatted by the app; it snaps to a new value, because a counting
// animation would be decoration.
//
// Two ways to say the number moved, never both on one stat: `delta` carries
// sentiment (the success or the danger tone, from `positive`, which defaults to
// the direction being up, because down can be good news), and `trend` is the
// neutral outline Badge on the label row that says only which way. The footer's
// two lines differ by colour, not weight, and its trailing glyph is the trend's
// direction, so the chip and the line agree.
//
// The stat is one node: its label, value and delta read as one statement. The
// delta is spoken with its direction and its sentiment, because neither the
// arrow nor the colour is read aloud. `deltaLabel` gives the sentence in the
// app's words, and `PMStrings`' "up 12% — positive" stands in for it.
//
// `spark` draws a small Sparkline at the value row's end, the path beside the
// number, its foot on the value's baseline. The spark keeps its size and the
// number takes the rest of the row, so the number steps down its ladder before
// the spark would squash. `sparkLabel` names it from the stat's label,
// "Revenue, recent trend" by default, and it reads as part of the one
// statement.
//
// The value is a figure (`PMFigure`): one line that never breaks inside
// itself, at the first of `text.3xl`, `text.2xl`, `text.xl` and `text.lg` at
// which it fits, and at `text.lg` scaled down when even that does not.
//
// `loading` says the number has not arrived. The label row stays, and the value
// and each part the caller passes that states the number (the trend chip, the
// spark, the delta or the description, the footer) is a Skeleton of that part's
// size, so the stat keeps its height when the number arrives. The value's
// Skeleton is named by `loadingLabel`, "Loading" by default, and the rest are
// hidden, so the stat reads as its label and "Loading": no value, delta, chip
// label or spark name is drawn or read for a number that has not arrived.

package dev.polymorph.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.toUpperCase

object PMStat : PMStatRendering {
    @Composable
    override fun Render(props: PMStatProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val colors = theme.colors
        val strings = PMSpecDefault.strings
        val numeric = props.numeric ?: true
        val loading = props.loading ?: false
        val delta = props.delta
        val positive = delta?.let { it.positive ?: (it.direction == PMDeltaDirection.Up) }
        val attributes = buildMap {
            if (loading) put("loading", "true")
            delta?.let { put("direction", it.direction.value) }
            positive?.let { put("positive", it.toString()) }
            props.trend?.let { put("trend", it.direction.value) }
            if (props.footer != null) put("footer", "true")
            if (props.spark != null) put("spark", "true")
        }

        Column(
            modifier = Modifier
                .pmMember("Stat", attributes)
                .semantics(mergeDescendants = true) {}
                .fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(space.s2),
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(space.s3), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = props.label.toUpperCase(LocaleList.current),
                    style = theme.text.xs.textStyle,
                    color = colors.textSecondary.color,
                    modifier = Modifier.weight(1f).clearAndSetSemantics { contentDescription = props.label },
                )
                if (props.icon != null || props.trend != null) {
                    // The end never shrinks, so the number, not the trend label, sets the width.
                    Row(horizontalArrangement = Arrangement.spacedBy(space.s2), verticalAlignment = Alignment.CenterVertically) {
                        props.icon?.let { PMIconView(it, PMControlSize.Md, tint = colors.textMuted.color) }
                        props.trend?.let {
                            if (loading) {
                                // The chip's box, Badge's padding around a Skeleton of its
                                // line, so the label row keeps the chip's height.
                                Box(Modifier.padding(horizontal = space.s3, vertical = space.s1)) {
                                    PMSkeleton(textStep = PMSkeletonTextStep.Xs, width = PMSkeletonWidth.Width7)
                                }
                            } else {
                                PMBadge(children = it.label, icon = glyph(it.direction), variant = PMBadgeVariant.Outline)
                            }
                        }
                    }
                }
            }
            val value: @Composable (Modifier) -> Unit = { modifier ->
                if (loading) {
                    // The value's line box, and the one placeholder TalkBack reads.
                    Box(modifier) {
                        PMSkeleton(
                            label = props.loadingLabel ?: strings.loading,
                            textStep = PMSkeletonTextStep.TextStep3xl,
                            width = PMSkeletonWidth.Width10,
                        )
                    }
                } else {
                    // A figure: one line, stepped down the ladder to fit (`stat.md`, The value's fit).
                    PMFigure(
                        text = props.value,
                        ladder = listOf(theme.text.text3xl, theme.text.text2xl, theme.text.xl, theme.text.lg),
                        color = colors.textPrimary.color,
                        tabular = numeric,
                        modifier = modifier,
                    )
                }
            }
            val spark = props.spark
            if (spark == null) {
                value(Modifier)
            } else {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(space.s3)) {
                    // The figure sits on its baseline; a placeholder has none, so its foot stands in.
                    val line = if (loading) Modifier.alignBy { it.measuredHeight } else Modifier.alignByBaseline()
                    value(Modifier.weight(1f).then(line))
                    Box(Modifier.alignBy { it.measuredHeight }) {
                        if (loading) {
                            // Shorter than the value's line box, so the row keeps its height.
                            PMSkeleton(shape = PMSkeletonShape.Rect, size = PMSpaceStep.S6, width = PMSkeletonWidth.Width9)
                        } else {
                            PMSparkline(
                                data = spark,
                                label = props.sparkLabel?.invoke(props.label) ?: PMSpecDefault.sparkLabel(props.label),
                            )
                        }
                    }
                }
            }
            if (loading && delta != null) {
                // No direction, value or sentiment for a number that has not arrived.
                PMSkeleton(textStep = PMSkeletonTextStep.Sm, width = PMSkeletonWidth.Width9)
            } else if (loading && props.description != null) {
                PMSkeleton(textStep = PMSkeletonTextStep.Xs, width = PMSkeletonWidth.Width10)
            } else if (delta != null && positive != null) {
                val tone = (if (positive) colors.successText else colors.dangerText).color
                Row(
                    // "up 12% — positive", or the app's words from `deltaLabel`:
                    // the arrow and the colour say what TalkBack would not hear.
                    modifier = Modifier.clearAndSetSemantics {
                        contentDescription = props.deltaLabel?.invoke(PMStatDeltaFacts(delta.value, delta.direction, positive))
                            ?: strings.delta(
                                if (delta.direction == PMDeltaDirection.Up) strings.up else strings.down,
                                delta.value,
                                if (positive) strings.positive else strings.negative,
                            )
                    },
                    horizontalArrangement = Arrangement.spacedBy(space.s1),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    PMIconView(glyph(delta.direction), PMControlSize.Sm, tint = tone)
                    // The delta's value is a figure too: one line.
                    Text(text = delta.value, style = theme.text.sm.textStyle, color = tone, maxLines = 1, softWrap = false)
                }
            } else {
                props.description?.let {
                    Text(text = it, style = theme.text.xs.textStyle, color = colors.textMuted.color)
                }
            }
            props.footer?.let { footer ->
                // Further from the number than the rows above (the column's gap
                // and this): the footer comments on the statement the label,
                // value and delta make.
                Column(Modifier.padding(top = space.s5), verticalArrangement = Arrangement.spacedBy(space.s2)) {
                    if (loading) {
                        // The footer's two lines; its words come with the number.
                        PMSkeleton(textStep = PMSkeletonTextStep.Sm)
                        PMSkeleton(textStep = PMSkeletonTextStep.Sm, width = PMSkeletonWidth.Width10)
                    } else {
                        Row(horizontalArrangement = Arrangement.spacedBy(space.s3), verticalAlignment = Alignment.CenterVertically) {
                            Text(text = footer.primary, style = theme.text.sm.textStyle, color = colors.textPrimary.color)
                            props.trend?.let { PMIconView(glyph(it.direction), PMControlSize.Sm, tint = colors.textPrimary.color) }
                        }
                        Text(text = footer.secondary, style = theme.text.sm.textStyle, color = colors.textMuted.color)
                    }
                }
            }
        }
    }

    fun glyph(direction: PMDeltaDirection): PMIconRole = when (direction) {
        PMDeltaDirection.Up -> PMIconRole.Up
        PMDeltaDirection.Down -> PMIconRole.Down
    }
}

/** Stat's states, from the spec's list of entries. */
object StatStates : PMStates {
    override val member = "Stat"

    private const val open = "Open tickets"
    private const val response = "First response"
    private const val plan = "Plan"
    private const val revenue = "Revenue"

    private val falling = listOf(42.0, 40.0, 41.0, 38.0, 35.0, 36.0, 33.0, 31.0, 32.0, 29.0, 27.0, 26.0)
    private val rising = listOf(180.0, 195.0, 190.0, 210.0, 220.0, 216.0, 240.0, 251.0, 248.0, 262.0, 270.0, 284.0)

    private val footer = PMStatFooter(primary = "Trending up this month", secondary = "Visitors for the last six months")
    private val fewer = PMStatFooter(primary = "Fewer escalations", secondary = "Compared with last quarter")

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("plain") { PMStat(label = open, value = "128") },
            PMStateEntry("with icon") { PMStat(icon = PMIconRole.Inbox, label = open, value = "128") },
            PMStateEntry("delta up positive", expect = mapOf("direction" to "up", "positive" to "true")) {
                PMStat(delta = PMStatDelta("12%", PMDeltaDirection.Up), label = revenue, value = "$48,200")
            },
            PMStateEntry("delta down positive", expect = mapOf("direction" to "down", "positive" to "true")) {
                PMStat(delta = PMStatDelta("8", PMDeltaDirection.Down, positive = true), label = open, value = "128")
            },
            PMStateEntry("delta down negative", expect = mapOf("direction" to "down", "positive" to "false")) {
                PMStat(delta = PMStatDelta("4%", PMDeltaDirection.Down), label = revenue, value = "$41,900")
            },
            PMStateEntry("delta up negative", expect = mapOf("direction" to "up", "positive" to "false")) {
                PMStat(delta = PMStatDelta("4", PMDeltaDirection.Up, positive = false), label = "Escalations", value = "17")
            },
            PMStateEntry("description") { PMStat(description = "vs last week", label = open, value = "128") },
            PMStateEntry("non-numeric") { PMStat(label = plan, numeric = false, value = "Business") },
            PMStateEntry("trend up with a footer", expect = mapOf("trend" to "up", "footer" to "true")) {
                PMStat(footer = footer, label = revenue, trend = PMStatTrend(PMDeltaDirection.Up, "+12.5%"), value = "$48,200")
            },
            PMStateEntry("trend down with a footer", expect = mapOf("trend" to "down", "footer" to "true")) {
                PMStat(footer = fewer, label = open, trend = PMStatTrend(PMDeltaDirection.Down, "-20%"), value = "128")
            },
            PMStateEntry("footer without a trend", expect = mapOf("footer" to "true")) {
                PMStat(footer = fewer, label = open, value = "128")
            },
            PMStateEntry("trend without a footer", expect = mapOf("trend" to "up")) {
                PMStat(label = response, trend = PMStatTrend(PMDeltaDirection.Up, "4 fewer"), value = "2h 14m")
            },
            PMStateEntry(
                "spark down beside a down-positive delta",
                expect = mapOf("direction" to "down", "positive" to "true", "spark" to "true"),
            ) {
                PMStat(
                    delta = PMStatDelta("16m", PMDeltaDirection.Down, positive = true),
                    label = response,
                    spark = falling,
                    value = "26m",
                )
            },
            PMStateEntry("spark with the trend chip", expect = mapOf("trend" to "up", "spark" to "true")) {
                PMStat(label = revenue, spark = rising, trend = PMStatTrend(PMDeltaDirection.Up, "+12.5%"), value = "$48,200")
            },
            PMStateEntry("spark alone", expect = mapOf("spark" to "true")) {
                PMStat(label = open, spark = rising, value = "128")
            },
            PMStateEntry("loading", expect = mapOf("loading" to "true")) {
                PMStat(icon = PMIconRole.Time, label = response, loading = true, value = "")
            },
            PMStateEntry("loading with a delta", expect = mapOf("loading" to "true", "direction" to "up")) {
                PMStat(delta = PMStatDelta("12%", PMDeltaDirection.Up), label = revenue, loading = true, value = "$48,200")
            },
            PMStateEntry(
                "loading with a trend, a spark and a footer",
                expect = mapOf("loading" to "true", "trend" to "up", "footer" to "true", "spark" to "true"),
            ) {
                PMStat(
                    footer = footer,
                    label = revenue,
                    loading = true,
                    spark = rising,
                    trend = PMStatTrend(PMDeltaDirection.Up, "+12.5%"),
                    value = "$48,200",
                )
            },
        )
}
