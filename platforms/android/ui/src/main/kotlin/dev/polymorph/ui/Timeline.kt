// Timeline (`design/components/timeline.md`): a vertical list of dated past
// events, such as a ticket's history. Nothing in it is active or upcoming. It
// shows each event's `time` as the app formatted it and never sorts the events.
//
// Each event is a marker column `space.6` wide beside its copy, `space.3`
// apart. The mark is an icon in `PMMarkDisc` when the event has an `icon`,
// otherwise a `space.3` dot centred on the same axis; under it a
// `border.subtle` rule, `space.2` clear of the mark, runs to the next event's
// mark whatever the copy's height, and the last event has none. The copy is
// one column at every width: the title in `text.sm`, the time `2dp` under it
// in `text.xs` muted, the detail in `text.sm` secondary `space.2` under that,
// and `space.5` below it on every event but the last. A tone colours the mark
// and nothing else: neutral is the rest recipe, accent the accent family, and
// the four statuses their own (`{tone}.subtle`, `.border` and `.text` on an
// icon mark, `{tone}.solid` on a dot).
//
// An event with an `href` or `onSelect` opens its detail or is picked, as a
// List item is. One node takes its press, and it covers the whole event, the
// marker column included, at least the hit target tall. With an `href`, a
// press runs `onSelect`, as the web runs it beside the click, and then follows
// the `href`: to `onNavigate` when there is one (`link.md` §Routing), and
// otherwise through the composition's `LocalUriHandler`, so the app decides
// where it goes. With `onSelect` alone, a press runs it, and the node is a
// Button. Android has no link role for a control, so an event that opens its
// detail is announced as the action it is, as a List item is. TalkBack reads
// the node as its title, time and detail in order. The current event, an
// interactive one with `current`, is selected, the web's `aria-current`. An
// event with neither is one node of text, as before.
//
// A Timeline with an interactive event gives every event the same box, so the
// marks stay on one axis: `space.2` inside on every side, the events
// `space.1` apart, and no space under the copy. The rule runs on through the
// event's bottom inset and the gap, and from the next event's top edge down
// to its mark. An interactive event has corners of `radius.md`. A pointer over
// it washes it in `bg.subtle`, over the control duration, and a press ripples
// from the touch point in it; the current event is filled with the selected
// surface, the fill the contrast law holds every text role on, and takes its
// hover step under a pointer and in its ripple. An event that is only read is
// never filled. Keyboard focus draws the focus ring inside the event's edge,
// because the events are a small step apart. Nothing moves: the event does not
// scale on a press, and the rule and the marks stay where they are.
//
// The marker column is hidden from accessibility, because a coloured dot
// cannot be read out and the title says what happened. The list is named by
// `label`. An empty Timeline draws nothing: saying so is EmptyState's. No
// motion beyond an interactive event's fill: past events do not change.

package dev.polymorph.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import dev.polymorph.tokens.PMColors
import dev.polymorph.tokens.PMDynamicColor

object PMTimeline : PMTimelineRendering {
    @Composable
    override fun Render(props: PMTimelineProps) {
        if (props.events.isEmpty()) return
        // One interactive event gives every event the same box, so the marks stay on one axis.
        val boxed = props.events.any(::opens)
        val space = PM.theme.defaultDensity.spacing
        Column(
            Modifier
                .pmMember("Timeline", mapOf("events" to props.events.size.toString()))
                .semantics {
                    contentDescription = props.label
                    isTraversalGroup = true
                }
                .fillMaxWidth(),
            verticalArrangement = if (boxed) Arrangement.spacedBy(space.s1) else Arrangement.Top,
        ) {
            props.events.forEachIndexed { index, event ->
                Event(event, props.onNavigate, boxed, first = index == 0, last = index == props.events.size - 1)
            }
        }
    }

    /** Whether an event takes a press: it opens its detail or is picked. */
    internal fun opens(event: PMTimelineEvent): Boolean = event.href != null || event.onSelect != null

    /**
     * One event: the marker column beside the copy, as tall as the copy, so the rule reaches the
     * next mark. An interactive event is one node around the whole event.
     */
    @Composable
    private fun Event(event: PMTimelineEvent, route: ((String) -> Unit)?, boxed: Boolean, first: Boolean, last: Boolean) {
        val theme = PM.theme
        val density = theme.defaultDensity
        val space = density.spacing
        val colors = theme.colors
        val uri = LocalUriHandler.current
        val href = event.href
        val select = event.onSelect
        val open: (() -> Unit)? = when {
            href != null -> {
                {
                    select?.invoke()
                    if (route != null) route(href) else uri.pmOpen(href)
                }
            }
            else -> select
        }
        val inset = if (boxed) space.s2 else 0.dp
        // An interactive event's row is tall enough for the event to be the hit target tall, so
        // the marker column, which is the row's height, still carries the rule to the event's edge.
        val least = if (open != null) density.hitTarget.dp - inset - inset else 0.dp
        val row: @Composable () -> Unit = {
            Row(
                Modifier.fillMaxWidth().heightIn(min = least).height(IntrinsicSize.Min),
                horizontalArrangement = Arrangement.spacedBy(space.s3),
            ) {
                Marker(
                    event,
                    last,
                    above = if (boxed && !first) inset else 0.dp,
                    below = if (boxed) inset + space.s1 else 0.dp,
                )
                Column(
                    Modifier
                        .weight(1f)
                        .heightIn(min = space.s6)
                        .padding(bottom = if (last || boxed) 0.dp else space.s5)
                        // An event that is only read is one node of text; an interactive one's
                        // words merge into its clickable node.
                        .then(if (open == null) Modifier.semantics(mergeDescendants = true) {} else Modifier),
                ) {
                    Text(event.title, style = theme.text.sm.textStyle, color = colors.textPrimary.color)
                    Text(
                        event.time,
                        style = theme.text.xs.textStyle,
                        color = colors.textMuted.color,
                        modifier = Modifier.padding(top = PMGeometry.subline),
                    )
                    event.detail?.let {
                        Text(
                            it,
                            style = theme.text.sm.textStyle,
                            color = colors.textSecondary.color,
                            modifier = Modifier.padding(top = space.s2),
                        )
                    }
                }
            }
        }
        if (open == null) {
            if (boxed) Box(Modifier.fillMaxWidth().padding(inset)) { row() } else row()
            return
        }

        val current = event.current == true
        val interaction = remember { MutableInteractionSource() }
        val hovered by interaction.collectIsHoveredAsState()
        val focused by interaction.collectIsFocusedAsState()
        val fill by animateColorAsState(
            when {
                current && hovered -> colors.selectionSurfaceHover.color
                current -> colors.selectionSurface.color
                hovered -> colors.bgSubtle.color
                else -> Color.Transparent
            },
            theme.defaultMotion.easing.standard.tween(theme.defaultMotion.duration.control),
            label = "event",
        )
        val shape = theme.rounded(theme.radius.md)
        val attributes = buildMap {
            put("part", "event")
            put("interactive", "true")
            if (current) put("current", "true")
        }
        // The mark inside the event's edge at every system's offset: the box it is drawn on is
        // inset by the offset and the width, which is 0 where the mark already lies inside.
        val ring = (theme.focus.offset + theme.focus.width).dp

        Box(
            Modifier
                .pmMember("Timeline", attributes)
                .fillMaxWidth()
                .background(fill, shape)
                // The click merges the event's words into its node, which carries the action.
                .clickable(
                    interactionSource = interaction,
                    indication = null,
                    role = if (href == null) Role.Button else null,
                    onClick = open,
                )
                .semantics { if (current) selected = true },
        ) {
            PMPressLayer(
                interaction,
                (if (current) colors.selectionSurfaceHover else colors.bgSubtle).color,
                Modifier.matchParentSize().clip(shape),
            )
            Box(
                Modifier
                    .matchParentSize()
                    .padding(ring)
                    .pmFocusRing(focused, (theme.radius.md.dp - ring).coerceAtLeast(0.dp)),
            )
            Box(Modifier.padding(inset)) { row() }
        }
    }

    /**
     * The marker column: the mark, then the rule down to the next event. In an interactive
     * Timeline the rule also runs [above] the mark, through the event's top inset, and [below] the
     * column, through its bottom inset and the gap, so it reaches the next mark.
     */
    @Composable
    private fun Marker(event: PMTimelineEvent, last: Boolean, above: Dp = 0.dp, below: Dp = 0.dp) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val recipe = Recipe(event.tone ?: PMTimelineTone.Neutral, theme.colors)
        val rule = theme.colors.borderSubtle.color
        Column(
            Modifier
                .width(space.s6)
                .fillMaxHeight()
                .semantics { hideFromAccessibility() }
                .drawBehind {
                    val x = size.width / 2
                    val stroke = PMGeometry.hairline.toPx()
                    if (above > 0.dp) drawLine(rule, Offset(x, -above.toPx()), Offset(x, 0f), stroke)
                    if (!last && below > 0.dp) drawLine(rule, Offset(x, size.height), Offset(x, size.height + below.toPx()), stroke)
                },
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(space.s2),
        ) {
            val icon = event.icon
            if (icon != null) {
                PMMarkDisc(fill = recipe.wash, border = recipe.border, foreground = recipe.glyph) {
                    PMIconView(icon, PMControlSize.Sm, tint = recipe.glyph.color)
                }
            } else {
                // A dot is smaller than an icon mark, so it sits in a box of the
                // mark's height, on the same centre.
                Box(Modifier.size(space.s6), contentAlignment = Alignment.Center) {
                    Box(
                        Modifier
                            .size(space.s3)
                            .background(recipe.dot.color, theme.rounded(theme.radius.pill)),
                    )
                }
            }
            if (!last) PMRule(theme.colors.borderSubtle, Modifier.weight(1f), vertical = true)
        }
    }

    /** A tone's mark: an icon mark's wash, border and glyph, and a dot's fill. */
    private class Recipe(tone: PMTimelineTone, c: PMColors) {
        val wash: PMDynamicColor
        val border: PMDynamicColor
        val glyph: PMDynamicColor
        val dot: PMDynamicColor

        init {
            val cell = when (tone) {
                PMTimelineTone.Neutral -> listOf(c.neutralSubtle, c.borderDefault, c.textSecondary, c.borderStrong)
                PMTimelineTone.Accent -> listOf(c.accentSubtle, c.accentBg, c.accentText, c.accentBg)
                PMTimelineTone.Info -> listOf(c.infoSubtle, c.infoBorder, c.infoText, c.infoSolid)
                PMTimelineTone.Success -> listOf(c.successSubtle, c.successBorder, c.successText, c.successSolid)
                PMTimelineTone.Warning -> listOf(c.warningSubtle, c.warningBorder, c.warningText, c.warningSolid)
                PMTimelineTone.Danger -> listOf(c.dangerSubtle, c.dangerBorder, c.dangerText, c.dangerSolid)
            }
            wash = cell[0]
            border = cell[1]
            glyph = cell[2]
            dot = cell[3]
        }
    }
}

/**
 * Timeline's states, from the spec's States table. The empty Timeline draws
 * nothing, so it has no entry: the harness holds every entry to drawing.
 */
object TimelineStates : PMStates {
    override val member = "Timeline"

    private const val label = "Ticket history"
    private const val every = "Every tone"

    private val history = listOf(
        PMTimelineEvent("Ticket opened", "3 days ago", icon = PMIconRole.Add, tone = PMTimelineTone.Info),
        PMTimelineEvent("Assigned to Ada Okonkwo", "2 days ago", detail = "Moved out of the Platform queue.", icon = PMIconRole.User),
        PMTimelineEvent(
            "Escalated to urgent",
            "4 hours ago",
            detail = "Second customer reported the same failure.",
            icon = PMIconRole.Warning,
            tone = PMTimelineTone.Danger,
        ),
        PMTimelineEvent("Replied to the customer", "20 minutes ago", icon = PMIconRole.Comment, tone = PMTimelineTone.Accent),
    )

    /** The same events with no icon, for the plain-dot column. */
    private val dots get() = history.map { PMTimelineEvent(it.title, it.time, detail = it.detail) }

    /** The history with three events that open their detail, and the assignment read between them. */
    private val linked get() = history.mapIndexed { at, event -> if (at == 1) event else event.copy(href = "#event-${at + 1}") }

    /** Three events that open their detail, the first of them open. */
    private val opened get() = history.take(3).mapIndexed { at, event -> event.copy(href = "#event-${at + 1}", current = at == 0) }

    /** Three events that are picked, the first of them current. */
    private val picked get() = history.take(3).mapIndexed { at, event -> event.copy(onSelect = {}, current = at == 0) }

    /** One icon event and one dot event per tone. */
    private val tones
        get() = PMTimelineTone.entries.flatMap { tone ->
            listOf(
                PMTimelineEvent("A ${tone.value} event", "just now", icon = PMIconRole.Tag, tone = tone),
                PMTimelineEvent("A ${tone.value} dot", "just now", tone = tone),
            )
        }

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("a history — mixed marks and tones", expect = mapOf("label" to label, "events" to "4")) {
                PMTimeline(events = history, label = label)
            },
            PMStateEntry("dots only — no role on any event", expect = mapOf("events" to "4")) {
                PMTimeline(events = dots, label = label)
            },
            PMStateEntry("every tone", expect = mapOf("label" to every, "events" to "12")) {
                PMTimeline(events = tones, label = every)
            },
            PMStateEntry("detail — with and without", expect = mapOf("events" to "2")) {
                PMTimeline(events = history.subList(1, 3), label = label)
            },
            PMStateEntry("one event — nothing to join it to", expect = mapOf("events" to "1")) {
                PMTimeline(events = history.take(1), label = label)
            },
            PMStateEntry(
                "events that open their detail — a read event between them",
                expect = mapOf("events" to "4", "contains" to "Timeline[part=event interactive=true]"),
            ) {
                PMTimeline(events = linked, label = label)
            },
            PMStateEntry(
                "the event whose detail is open is current",
                expect = mapOf("events" to "3", "contains" to "Timeline[part=event interactive=true current=true]"),
            ) {
                PMTimeline(events = opened, label = label)
            },
            PMStateEntry(
                "events that are picked — the first is current",
                expect = mapOf("events" to "3", "contains" to "Timeline[part=event interactive=true current=true]"),
            ) {
                PMTimeline(events = picked, label = label)
            },
        )
}
