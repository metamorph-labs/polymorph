// PricingTable (`design/components/pricing-table.md`): a product's plans side
// by side, each plan's name, price, who it is for, what it includes and lacks,
// and the one action that starts it. Native on Android: each action opens a
// page or calls the app, as on the web.
//
// Each plan is drawn on Card's surface: `bg.surface`, a `border.subtle`
// hairline, `radius.surface`, the resting shadow and the inset top, padded by
// the surface inset. The featured plan's edge is two `accent.bg` hairlines, the
// border and a ring inside it, so its box is the other plans' to the dp.
// Inside a plan, in reading order: the head, the name in Heading's `lg` step
// at every level, a heading for TalkBack, with the Badge at the row's end, or
// under the name when the two do not fit (solid accent on the featured plan,
// soft neutral on any other); the description, `text.sm` secondary, `space.2`
// under the head; the price, `space.5` under, a figure (`PMFigure`) on one
// line that steps down from `text.3xl` to `text.lg` and is scaled below it,
// over the period, `text.sm` secondary, `space.1` apart; the lines, `space.5`
// under, `space.3` apart, each `text.sm` beside the `confirm` glyph in
// `accent.text`, or for a line the plan lacks the `remove` glyph and its words
// in `text.muted`, the glyph one line tall; and the action, `space.6` under, a
// large Button, or a Link drawn as a Button with `href`, filling the plan's
// width, solid accent on the featured plan and outline neutral on any other.
// A Link with `href` routes through `onNavigate` when the app passes it.
//
// The plans stand side by side where each has 15rem: two plans from 30rem of
// the width offered, three from 45rem, four from 60rem; three below 45rem are
// one column, and four are two by two from 30rem. A fifth plan starts a row of
// its own. The plans of a row share their rows: each part starts on one line
// with the same part of its neighbours, and a part a plan lacks leaves its
// row empty, so the prices and the actions line up across. The action sits at
// the foot of its row. `space.5` is between the plans and between their rows.
//
// The current plan (`current`, at most one; `pricing-table.md`, "The current
// plan") says so in words: its Badge is soft success and says `currentLabel`,
// "Current plan" by default, in place of the plan's own badge, the featured
// one's included, and its action is a disabled Button with the same words in
// the plan's look (solid accent when featured, outline neutral otherwise),
// whatever `action` holds, never a Link. The action's row is drawn even when
// the plan has no action, so the actions beside it still line up. A featured
// current plan keeps its accent edge. TalkBack reads the Badge after the name
// and the Button as disabled, the platform's own disabled button.
//
// The table is a traversal group named by `label`. Each part is read plan by
// plan in the order given, whatever the columns. A line the plan lacks is one
// node that says `excludedLabel`, "Not included" by default, before its words.
// An empty `plans` renders nothing. The root carries `columns`, the number of
// plans up to four, and `current`, the current plan's id.

package dev.polymorph.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

object PMPricingTable : PMPricingTableRendering {
    /** The most plans in a row. */
    private const val WIDEST = 4

    /** The rows of a plan: the head, the description, the price, the lines and the action. */
    private const val ROWS = 5

    @Composable
    override fun Render(props: PMPricingTableProps) {
        val plans = props.plans
        if (plans.isEmpty()) return
        val theme = PM.theme
        val colors = theme.colors
        val space = theme.defaultDensity.spacing
        val excluded = props.excludedLabel ?: PMSpecDefault.strings.notIncluded
        val currentLabel = props.currentLabel ?: PMSpecDefault.strings.currentPlan
        val attributes = buildMap {
            put("columns", minOf(plans.size, WIDEST).toString())
            plans.firstOrNull { it.current == true }?.let { put("current", it.id) }
        }

        Layout(
            content = {
                plans.forEachIndexed { index, plan ->
                    key(plan.id) {
                        val featured = plan.featured ?: false
                        // Each part's place in the reading order: plan by plan, then row by row.
                        val part = { row: Int ->
                            Modifier
                                .layoutId(PMPricingSlot(index, row))
                                .semantics { traversalIndex = (index * ROWS + row).toFloat() }
                        }
                        Surface(featured, Modifier.layoutId(PMPricingSlot(index, null)))
                        Head(plan, currentLabel, part(0))
                        plan.description?.let { description ->
                            Text(
                                description,
                                modifier = part(1).padding(top = space.s2),
                                style = theme.text.sm.textStyle,
                                color = colors.textSecondary.color,
                            )
                        }
                        Column(part(2).padding(top = space.s5), verticalArrangement = Arrangement.spacedBy(space.s1)) {
                            PMFigure(
                                text = plan.price,
                                ladder = listOf(theme.text.text3xl, theme.text.text2xl, theme.text.xl, theme.text.lg),
                                color = colors.textPrimary.color,
                                tabular = true,
                            )
                            plan.period?.let { Text(it, style = theme.text.sm.textStyle, color = colors.textSecondary.color) }
                        }
                        plan.features?.takeIf { it.isNotEmpty() }?.let { features ->
                            Column(part(3).padding(top = space.s5), verticalArrangement = Arrangement.spacedBy(space.s3)) {
                                features.forEach { Line(it, excluded) }
                            }
                        }
                        if (plan.current == true) {
                            Box(part(4).padding(top = space.s6), propagateMinConstraints = true) {
                                Current(currentLabel, featured)
                            }
                        } else {
                            plan.action?.let { action ->
                                Box(part(4).padding(top = space.s6), propagateMinConstraints = true) {
                                    Action(action, featured, props.onNavigate)
                                }
                            }
                        }
                    }
                }
            },
            modifier = Modifier
                .pmMember("PricingTable", attributes)
                .semantics {
                    contentDescription = props.label
                    isTraversalGroup = true
                }
                .fillMaxWidth(),
        ) { measurables, constraints ->
            val gap = space.s5.roundToPx()
            val inset = theme.defaultDensity.inset.surface.dp.roundToPx()
            val width = if (constraints.hasBoundedWidth) constraints.maxWidth else PMRecipe.pricingTableFourFrom.roundToPx()
            val columns = columns(plans.size, width.toDp())
            val track = ((width - gap * (columns - 1)) / columns).coerceAtLeast(0)
            val inner = (track - inset * 2).coerceAtLeast(0)
            val slots = measurables.map { it.layoutId as PMPricingSlot }

            // Every part at the plan's inner width, the action filling it.
            val parts = HashMap<Measurable, Placeable>()
            measurables.forEachIndexed { at, measurable ->
                val row = slots[at].row ?: return@forEachIndexed
                val fill = row == ROWS - 1
                parts[measurable] = measurable.measure(Constraints(minWidth = if (fill) inner else 0, maxWidth = inner))
            }
            val heights = Array(plans.size) { IntArray(ROWS) }
            measurables.forEachIndexed { at, measurable ->
                val slot = slots[at]
                val row = slot.row ?: return@forEachIndexed
                heights[slot.plan][row] = parts.getValue(measurable).height
            }
            // Each row of plans: its top and the height of each of its five rows.
            val bands = ArrayList<Pair<Int, IntArray>>()
            var top = 0
            for (first in 0 until plans.size step columns) {
                val band = heights.slice(first until minOf(first + columns, plans.size))
                val rows = IntArray(ROWS) { row -> band.maxOf { it[row] } }
                if (bands.isNotEmpty()) top += gap
                bands += top to rows
                top += rows.sum() + inset * 2
            }

            layout(width, top) {
                measurables.forEachIndexed { at, measurable ->
                    val slot = slots[at]
                    val (bandTop, rows) = bands[slot.plan / columns]
                    val x = (slot.plan % columns) * (track + gap)
                    val row = slot.row
                    if (row == null) {
                        val surface = measurable.measure(Constraints.fixed(track, rows.sum() + inset * 2))
                        surface.placeRelative(x, bandTop)
                    } else {
                        val placeable = parts.getValue(measurable)
                        var y = bandTop + inset + rows.take(row).sum()
                        // The action sits at the foot of its row.
                        if (row == ROWS - 1) y += rows[row] - placeable.height
                        placeable.placeRelative(x + inset, y)
                    }
                }
            }
        }
    }

    /**
     * How many plans stand side by side at `width`: all of them up to four
     * where each has 15rem, four as two by two from 30rem, else one.
     */
    private fun columns(count: Int, width: Dp): Int = when (minOf(count, WIDEST)) {
        4 -> if (width >= PMRecipe.pricingTableFourFrom) 4 else if (width >= PMRecipe.pricingTablePairFrom) 2 else 1
        3 -> if (width >= PMRecipe.pricingTableThreeFrom) 3 else 1
        2 -> if (width >= PMRecipe.pricingTablePairFrom) 2 else 1
        else -> 1
    }

    /** Card's surface, with the featured plan's edge of two accent hairlines. */
    @Composable
    private fun Surface(featured: Boolean, modifier: Modifier) {
        val theme = PM.theme
        val colors = theme.colors
        val radius = theme.radius.surface
        val shape = theme.rounded(radius)
        val edge = (if (featured) colors.accentBg else colors.borderSubtle).color
        val hairline = PMGeometry.hairline
        Box(
            modifier
                .pmShadow(theme.shadows.resting, shape)
                .background(colors.bgSurface.color, shape)
                .pmInsetShadow(theme.shadows.insetTop, shape)
                .border(hairline, edge, shape)
                .then(
                    if (featured) {
                        Modifier.padding(hairline).border(hairline, edge, theme.rounded((radius - hairline.value).coerceAtLeast(0f)))
                    } else {
                        Modifier
                    },
                ),
        )
    }

    /**
     * The name and the Badge on one row, or the Badge under the name when the
     * two do not fit. The current plan's Badge says `currentLabel` in the
     * success tone, in place of the plan's own.
     */
    @Composable
    private fun Head(plan: PMPricingPlan, currentLabel: String, modifier: Modifier) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val featured = plan.featured ?: false
        val current = plan.current == true
        Layout(
            content = {
                Text(
                    plan.name,
                    modifier = Modifier.semantics { heading() },
                    style = PMHeading.style(theme, PMHeadingLevel.Level3).textStyle,
                    color = theme.colors.textPrimary.color,
                )
                if (current) {
                    PMBadge(children = currentLabel, variant = PMBadgeVariant.Soft, tone = PMBadgeTone.Success)
                } else {
                    plan.badge?.let { words ->
                        PMBadge(
                            children = words,
                            variant = if (featured) PMBadgeVariant.Solid else PMBadgeVariant.Soft,
                            tone = if (featured) PMBadgeTone.Accent else PMBadgeTone.Neutral,
                        )
                    }
                }
            },
            modifier = modifier,
        ) { measurables, constraints ->
            val across = space.s3.roundToPx()
            val down = space.s2.roundToPx()
            val name = measurables[0]
            val badge = measurables.getOrNull(1)?.measure(Constraints(maxWidth = constraints.maxWidth))
            val natural = name.maxIntrinsicWidth(constraints.maxHeight)
            // Offered no bound (an intrinsic measure), the head is its name's one line beside the Badge.
            val width = if (constraints.hasBoundedWidth) constraints.maxWidth else natural + (badge?.let { across + it.width } ?: 0)
            // One row when the name's one line and the Badge fit side by side.
            val beside = badge == null || natural + across + badge.width <= width
            val text = name.measure(Constraints(maxWidth = if (badge != null && beside) width - across - badge.width else width))
            val height = when {
                badge == null -> text.height
                beside -> maxOf(text.height, badge.height)
                else -> text.height + down + badge.height
            }
            layout(width, height) {
                if (badge == null) {
                    text.placeRelative(0, 0)
                } else if (beside) {
                    text.placeRelative(0, (height - text.height) / 2)
                    badge.placeRelative(width - badge.width, (height - badge.height) / 2)
                } else {
                    text.placeRelative(0, 0)
                    badge.placeRelative(0, text.height + down)
                }
            }
        }
    }

    /** A line beside its glyph; a line the plan lacks says so first. */
    @Composable
    private fun Line(feature: PMPricingFeature, excluded: String) {
        val theme = PM.theme
        val colors = theme.colors
        val included = feature.included ?: true
        Row(
            Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
            horizontalArrangement = Arrangement.spacedBy(theme.defaultDensity.spacing.s2),
        ) {
            // One text line tall, so the glyph sits by the line's first line.
            Box(
                Modifier
                    .heightIn(min = theme.text.sm.lineBox.dp)
                    .then(if (included) Modifier else Modifier.semantics { contentDescription = excluded }),
                contentAlignment = Alignment.Center,
            ) {
                PMIconView(
                    if (included) PMIconRole.Confirm else PMIconRole.Remove,
                    PMControlSize.Sm,
                    tint = (if (included) colors.accentText else colors.textMuted).color,
                )
            }
            Text(
                feature.label,
                modifier = Modifier.weight(1f),
                style = theme.text.sm.textStyle,
                color = (if (included) colors.textPrimary else colors.textMuted).color,
            )
        }
    }

    /**
     * The current plan's action: a disabled Button that says `currentLabel`,
     * in the plan's look, which starts nothing.
     */
    @Composable
    private fun Current(label: String, featured: Boolean) {
        PMButton(
            label = label,
            appearance = if (featured) PMButtonAppearance.SolidAccent else PMButtonAppearance.OutlineNeutral,
            size = PMControlSize.Lg,
            disabled = true,
        )
    }

    /** The plan's action: a Link drawn as a Button with `href`, a Button without. */
    @Composable
    private fun Action(action: PMPricingAction, featured: Boolean, onNavigate: ((String) -> Unit)?) {
        val href = action.href
        if (href != null) {
            PMLink(
                children = action.label,
                href = href,
                onNavigate = onNavigate,
                variant = PMLinkVariant.Button,
                buttonVariant = if (featured) PMLinkButtonVariant.Solid else PMLinkButtonVariant.Outline,
                tone = if (featured) PMLinkTone.Accent else PMLinkTone.Neutral,
                size = PMControlSize.Lg,
            )
        } else {
            PMButton(
                label = action.label,
                appearance = if (featured) PMButtonAppearance.SolidAccent else PMButtonAppearance.OutlineNeutral,
                size = PMControlSize.Lg,
                onClick = action.onSelect,
            )
        }
    }
}

/** Which plan a part of the table belongs to, and which of its five rows it fills; the surface has none. */
private data class PMPricingSlot(val plan: Int, val row: Int?)

/**
 * PricingTable's states, from the spec's States table. The harness's canvas
 * is a phone's width, narrower than 30rem, so the renders draw one column;
 * the entries of two and four plans, and three side by side, are laid out at
 * the width that admits them and scaled to the canvas, so the plans side by
 * side and their shared rows show.
 */
object PricingTableStates : PMStates {
    override val member = "PricingTable"

    private fun plans(href: Boolean = false): List<PMPricingPlan> {
        fun action(label: String, path: String) =
            if (href) PMPricingAction(label = label, href = path) else PMPricingAction(label = label, onSelect = {})
        return listOf(
            PMPricingPlan(
                id = "starter",
                name = "Starter",
                price = "$0",
                period = "per month",
                description = "For trying the product on one project.",
                features = listOf(
                    PMPricingFeature(label = "One project"),
                    PMPricingFeature(label = "Community support"),
                    PMPricingFeature(label = "Single sign-on", included = false),
                ),
                action = action("Start free", "/signup?plan=starter"),
            ),
            PMPricingPlan(
                id = "team",
                name = "Team",
                price = "$29",
                period = "per seat per month, billed yearly",
                description = "For a team that ships every week and needs its work in one place.",
                features = listOf(
                    PMPricingFeature(label = "Unlimited projects"),
                    PMPricingFeature(label = "Priority support"),
                    PMPricingFeature(label = "Single sign-on", included = false),
                ),
                action = action("Start a trial", "/signup?plan=team"),
                featured = true,
                badge = "Most popular",
            ),
            PMPricingPlan(
                id = "enterprise",
                name = "Enterprise",
                price = "Custom",
                description = "For an organisation with its own security review.",
                features = listOf(
                    PMPricingFeature(label = "Unlimited projects"),
                    PMPricingFeature(label = "A named support engineer"),
                    PMPricingFeature(label = "Single sign-on"),
                ),
                action = action("Contact sales", "/contact?topic=enterprise"),
            ),
            PMPricingPlan(
                id = "scale",
                name = "Scale",
                price = "$79",
                period = "per seat per month",
                description = "For several teams under one bill.",
                features = listOf(
                    PMPricingFeature(label = "Everything in Team"),
                    PMPricingFeature(label = "Audit log"),
                ),
                action = action("Start a trial", "/signup?plan=scale"),
                badge = "New",
            ),
        )
    }

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("three plans — the middle one featured", expect = mapOf("label" to "Plans", "columns" to "3")) {
                PMPricingTable(label = "Plans", plans = plans().take(3))
            },
            PMStateEntry("three plans side by side", expect = mapOf("label" to "Plans", "columns" to "3")) {
                PMFixtureWidth(PMRecipe.pricingTableThreeFrom) { PMPricingTable(label = "Plans", plans = plans().take(3)) }
            },
            PMStateEntry("actions that open pages", expect = mapOf("columns" to "3", "contains" to "Link")) {
                PMPricingTable(label = "Plans", plans = plans(href = true).take(3))
            },
            PMStateEntry("two plans", expect = mapOf("columns" to "2")) {
                PMFixtureWidth(PMRecipe.pricingTablePairFrom) { PMPricingTable(label = "Plans", plans = plans().take(2)) }
            },
            PMStateEntry("four plans", expect = mapOf("columns" to "4")) {
                PMFixtureWidth(PMRecipe.pricingTableFourFrom) { PMPricingTable(label = "Plans", plans = plans()) }
            },
            PMStateEntry(
                "optional parts left out — no badge, description, period, features or action",
                expect = mapOf("columns" to "2"),
            ) {
                PMFixtureWidth(PMRecipe.pricingTablePairFrom) {
                    PMPricingTable(
                        label = "Plans",
                        plans = listOf(
                            PMPricingPlan(id = "free", name = "Free", price = "$0"),
                            PMPricingPlan(
                                id = "pro",
                                name = "Pro",
                                price = "$12",
                                period = "per month",
                                features = listOf(PMPricingFeature(label = "Unlimited projects")),
                                action = PMPricingAction(label = "Upgrade", onSelect = {}),
                            ),
                        ),
                    )
                }
            },
            PMStateEntry("long copy", expect = mapOf("columns" to "2")) {
                PMPricingTable(
                    label = "Plans",
                    plans = listOf(
                        PMPricingPlan(
                            id = "organisation",
                            name = "Organisation-wide deployment with dedicated infrastructure",
                            price = "$1,250,000.00",
                            period = "per organisation per year, billed annually in advance, excluding taxes",
                            description = "Antidisestablishmentarianistically configured workspaces.",
                            features = listOf(
                                PMPricingFeature(label = "Single sign-on with every identity provider your organisation already uses"),
                                PMPricingFeature(label = "Supercalifragilisticexpialidocious", included = false),
                            ),
                            action = PMPricingAction(label = "Talk to the team that runs deployments", onSelect = {}),
                            featured = true,
                            badge = "Recommended for regulated industries",
                        ),
                        plans()[0],
                    ),
                )
            },
            PMStateEntry("names at level 3", expect = mapOf("columns" to "3")) {
                PMPricingTable(headingLevel = PMPricingTableHeadingLevel.HeadingLevel3, label = "Plans", plans = plans().take(3))
            },
            PMStateEntry(
                "the current plan, beside the featured one",
                expect = mapOf("label" to "Plans", "columns" to "3", "current" to "starter", "contains" to "Badge,Button"),
            ) {
                PMPricingTable(label = "Plans", plans = plans().take(3).mapIndexed { index, plan -> plan.copy(current = index == 0) })
            },
            PMStateEntry(
                "the current plan is the featured one",
                expect = mapOf("label" to "Plans", "columns" to "3", "current" to "team"),
            ) {
                PMFixtureWidth(PMRecipe.pricingTableThreeFrom) {
                    PMPricingTable(label = "Plans", plans = plans().take(3).map { it.copy(current = it.featured == true) })
                }
            },
            PMStateEntry("excluded lines in German", expect = mapOf("label" to "Tarife", "columns" to "2")) {
                PMPricingTable(
                    excludedLabel = "Nicht enthalten",
                    label = "Tarife",
                    plans = listOf(
                        PMPricingPlan(
                            id = "basis",
                            name = "Basis",
                            price = "0 €",
                            period = "pro Monat",
                            features = listOf(
                                PMPricingFeature(label = "Ein Projekt"),
                                PMPricingFeature(label = "Single Sign-on", included = false),
                            ),
                            action = PMPricingAction(label = "Kostenlos starten", onSelect = {}),
                        ),
                        PMPricingPlan(
                            id = "team",
                            name = "Team",
                            price = "29 €",
                            period = "pro Platz und Monat",
                            features = listOf(
                                PMPricingFeature(label = "Unbegrenzte Projekte"),
                                PMPricingFeature(label = "Single Sign-on"),
                            ),
                            action = PMPricingAction(label = "Testphase starten", onSelect = {}),
                            featured = true,
                            badge = "Beliebt",
                        ),
                    ),
                )
            },
        )
}
