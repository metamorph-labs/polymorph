// EventCalendar (`design/components/event-calendar.md`): events laid out on
// the days and hours they fall on, one period at a time, in a month, a week or
// a day, under a header that names the period, moves to the previous and next
// period and to today, and switches the view.
//
// The layout is the engine's (`eventCalendarLayout` in
// `packages/engine/src/dates/event-calendar.ts`), ported below on the dates
// foundation's day counts (`PMDates`): the days a view draws, the lanes an
// event keeps across the days it spans, the columns timed events that overlap
// share. An event's times are wall-clock values with no time zone, so no zone
// moves them. The names come from `PMDateLocale`: the month and year, a day's
// full date, the weekdays' short names and the day's number in the locale's
// digits. A week's name is its first and last day in the medium form, and a
// time is the hour and two-digit minutes in the locale's clock, with its day
// period on a twelve-hour clock, because the formatter the foundation wraps
// writes no time of day and no range. Today is `LocalPMToday`, as on Calendar.
// The module reaches no time zone, so no line marks the current minute.
//
// The Android platform map adapts it. Narrower than 34rem, as on a phone, the
// month marks each day that holds events with a `space.2` dot under its
// number, in place of its events, and a press on the day opens it in the day
// view; the week lists its days one under another, each its heading beside its
// whole-day events and then its timed ones, with the time at the end of each
// line. From 34rem, as on a tablet, the month draws a day's events in lanes, at
// most three, or two and how many more, and the week draws seven columns of
// hours. The day view draws its hours at every width. The calendar measures
// the width it is offered, so a calendar in a narrow pane of a tablet is drawn
// as on a phone.
//
// The header is the period's name in `text.lg` with tabular figures, the
// Spinner beside it while `loading`, then the controls: Today
// (`outline/neutral/sm`), previous and next (`ghost/neutral/sm`, icon-only,
// named per view) `space.1` apart, and the view switch, a SegmentedControl at
// `sm`. On a phone the controls are a line of their own. An event is its
// tone's subtle fill with a rule of its solid colour on its start edge; the
// side it continues from or to has no rule, no margin and no radius, so the
// days of one event join. Nothing moves: a new period replaces the old one.
//
// An event with an `href` opens it, through `onNavigate` when the app gives it
// (`link.md` §Routing), else through `LocalUriHandler`; without one, it is a
// Button that calls `onSelect` with its id when the calendar has it; otherwise
// text. An event takes its press where it is drawn at least the hit target
// tall: in a row of the phone's week and in the day view, whose whole-day
// events are rows too. A lane of the tablet's month or week is one line of
// `text.xs`, and a week's column shares its width between the events that
// overlap, so there an event is drawn for reading and its day's button opens
// the day. Android has no link role for a control, so an event that opens its
// detail is announced as the action it is, as Timeline's are. Each is named by
// its title and its time. A day of the month is a button named by its date and
// its count of events, its state description the calendar's word for today on
// today, the web's `aria-current`. In the week and the day each day is a group
// named the same way, with its whole-day events in a group named "All day".
// The hour labels are not spoken: each event says its own time. The period's
// name is a heading and a polite live region, so a new period is announced.

package dev.polymorph.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import dev.polymorph.tokens.PMColors
import dev.polymorph.tokens.PMDynamicColor
import kotlin.math.max
import kotlin.math.min

object PMEventCalendar : PMEventCalendarRendering {
    @Composable
    override fun Render(props: PMEventCalendarProps) {
        var ownView by remember { mutableStateOf(props.defaultView ?: PMEventCalendarView.Month) }
        // The calendar's own date; null is today.
        var ownDate by remember { mutableStateOf(props.defaultDate) }
        val todayDate = PMDates.today
        val messages = props.messages ?: PMSpecDefault.strings.eventCalendarMessages
        val noEvents = PMSpecDefault.strings.eventCalendarNoEvents
        val uri = LocalUriHandler.current

        PMDateLocale(props.locale, props.firstDayOfWeek?.value) { text ->
            val days = EventCalendarDays(text)
            val today = days.day(todayDate)
            val view = props.view ?: ownView
            val date = days.day(props.date ?: ownDate ?: todayDate)
            val layout = EventCalendarLayout(view, date, props.events, days, today)
            // Shows `day` in `next`, and reports each that changed.
            val change = { next: PMEventCalendarView, day: Int ->
                if (day != date) {
                    ownDate = days.value(day)
                    props.onDateChange?.invoke(days.value(day))
                }
                if (next != view) {
                    ownView = next
                    props.onViewChange?.invoke(next)
                }
            }
            val route = props.onNavigate
            val model = EventCalendarModel(
                layout = layout,
                words = EventCalendarWords(messages, if (props.messages == null) noEvents else null),
                loading = props.loading ?: false,
                select = props.onSelect,
                open = { href -> if (route != null) route(href) else uri.pmOpen(href) },
                step = { by -> change(view, days.step(view, date, by)) },
                today = { change(view, today) },
                choose = { next -> change(next, date) },
                openDay = { day -> change(PMEventCalendarView.Day, day) },
            )
            val attributes = buildMap {
                put("view", view.value)
                put("start", days.iso(layout.start))
                put("end", days.iso(layout.end))
                if (props.loading == true) put("loading", "true")
            }
            BoxWithConstraints(
                Modifier
                    .pmMember("EventCalendar", attributes)
                    .semantics { contentDescription = props.label }
                    .fillMaxWidth(),
            ) {
                val phone = maxWidth < PMRecipe.eventCalendarPhoneBelow
                Column(verticalArrangement = Arrangement.spacedBy(PM.theme.defaultDensity.spacing.s4)) {
                    Header(model, phone)
                    when {
                        view == PMEventCalendarView.Month -> Month(model, phone)
                        view == PMEventCalendarView.Week && phone -> WeekList(model)
                        else -> Hours(model)
                    }
                }
            }
        }
    }

    @Composable
    private fun Header(model: EventCalendarModel, phone: Boolean) {
        val space = PM.theme.defaultDensity.spacing
        if (phone) {
            Column(verticalArrangement = Arrangement.spacedBy(space.s3)) {
                Period(model, Modifier)
                Controls(model)
            }
        } else {
            Row(horizontalArrangement = Arrangement.spacedBy(space.s3), verticalAlignment = Alignment.CenterVertically) {
                Period(model, Modifier.weight(1f))
                Controls(model)
            }
        }
    }

    @Composable
    private fun Period(model: EventCalendarModel, modifier: Modifier) {
        val theme = PM.theme
        Row(
            modifier,
            horizontalArrangement = Arrangement.spacedBy(theme.defaultDensity.spacing.s3),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                model.layout.title,
                style = theme.text.lg.textStyle.tabular(theme),
                color = theme.colors.textPrimary.color,
                modifier = Modifier.semantics {
                    heading()
                    liveRegion = LiveRegionMode.Polite
                },
            )
            if (model.loading) PMSpinner(size = PMControlSize.Sm, label = model.words.messages.loading)
        }
    }

    @Composable
    private fun Controls(model: EventCalendarModel) {
        val space = PM.theme.defaultDensity.spacing
        val words = model.words
        val view = model.layout.view
        Row(horizontalArrangement = Arrangement.spacedBy(space.s3), verticalAlignment = Alignment.CenterVertically) {
            Row(horizontalArrangement = Arrangement.spacedBy(space.s1), verticalAlignment = Alignment.CenterVertically) {
                PMButton(
                    label = words.messages.today,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    size = PMControlSize.Sm,
                    onClick = model.today,
                )
                PMButton(
                    label = words.previous(view),
                    appearance = PMButtonAppearance.GhostNeutral,
                    size = PMControlSize.Sm,
                    icon = PMIconRole.Previous,
                    iconOnly = true,
                    onClick = { model.step(-1) },
                )
                PMButton(
                    label = words.next(view),
                    appearance = PMButtonAppearance.GhostNeutral,
                    size = PMControlSize.Sm,
                    icon = PMIconRole.Next,
                    iconOnly = true,
                    onClick = { model.step(1) },
                )
            }
            PMSegmentedControl(
                options = PMEventCalendarView.entries.map { PMSegmentedControlOption(value = it.value, label = words.option(it)) },
                label = words.messages.view,
                value = view.value,
                onChange = { value -> PMEventCalendarView.entries.firstOrNull { it.value == value }?.let(model.choose) },
                size = PMSegmentedControlSize.Sm,
            )
        }
    }

    /* The month ------------------------------------------------------------ */

    @Composable
    private fun Month(model: EventCalendarModel, phone: Boolean) {
        val theme = PM.theme
        val layout = model.layout
        Column(Modifier.fillMaxWidth().background(theme.colors.bgSurface.color)) {
            // Each day's name says its weekday, so the row is not spoken.
            Row(Modifier.clearAndSetSemantics { hideFromAccessibility() }) {
                for (name in layout.weekdays) {
                    Text(
                        name,
                        style = theme.text.xs.textStyle,
                        color = theme.colors.textMuted.color,
                        textAlign = TextAlign.Center,
                        maxLines = 1,
                        modifier = Modifier.weight(1f).padding(vertical = theme.defaultDensity.spacing.s2),
                    )
                }
            }
            for (week in layout.weeks) {
                Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min)) {
                    for (day in week) {
                        val cell = Modifier.weight(1f).fillMaxHeight()
                        when {
                            // A day of a neighbouring month only holds its column.
                            day == null -> Box(cell.background(theme.colors.bgSubtle.color).cellEdge())
                            phone -> MarkedDay(model, day, cell)
                            else -> FullDay(model, day, cell)
                        }
                    }
                }
            }
        }
    }

    /** A cell's `1px` border, centred on the cell's edge, so two cells that touch share one line. */
    @Composable
    private fun Modifier.cellEdge(): Modifier {
        val color = PM.theme.colors.borderSubtle.color
        return drawBehind { drawRect(color, style = Stroke(PMGeometry.hairline.toPx())) }
    }

    /**
     * A day's number in its `space.6` circle: `text.secondary`, and today
     * `accent.text` inside an `accent.bg` hairline, a border and never a fill.
     */
    @Composable
    private fun DayNumber(day: EventCalendarDay) {
        val theme = PM.theme
        val colors = theme.colors
        val shape = theme.rounded(theme.radius.pill)
        Box(
            Modifier
                .size(theme.defaultDensity.spacing.s6)
                .border(PMGeometry.hairline, if (day.today) colors.accentBg.color else Color.Transparent, shape),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                day.number,
                style = theme.text.xs.textStyle.tabular(theme),
                color = (if (day.today) colors.accentText else colors.textSecondary).color,
                maxLines = 1,
            )
        }
    }

    /**
     * A day as a button that opens it: its name, its state on today, its
     * identity, and the `bg.subtle` wash under the pointer and in its ripple.
     */
    @Composable
    private fun Modifier.dayButton(model: EventCalendarModel, day: EventCalendarDay, interaction: MutableInteractionSource): Modifier {
        val theme = PM.theme
        val hovered by interaction.collectIsHoveredAsState()
        val wash by animateColorAsState(
            if (hovered) theme.colors.bgSubtle.color else Color.Transparent,
            theme.defaultMotion.easing.standard.tween(theme.defaultMotion.duration.control),
            label = "day",
        )
        val name = model.words.name(day)
        val word = model.words.messages.today
        return this
            .pmMember("EventCalendar", if (day.today) mapOf("part" to "day", "today" to "true") else mapOf("part" to "day"))
            .clickable(interactionSource = interaction, indication = null) { model.openDay(day.id) }
            .clearAndSetSemantics {
                contentDescription = name
                role = Role.Button
                if (day.today) stateDescription = word
            }
            .background(wash)
    }

    /**
     * A day of the month on a phone: its number, and a dot under it when it
     * holds events. The whole cell, the hit target tall, is the button that
     * opens the day.
     */
    @Composable
    private fun MarkedDay(model: EventCalendarModel, day: EventCalendarDay, modifier: Modifier) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val colors = theme.colors
        val interaction = remember { MutableInteractionSource() }
        val focused by interaction.collectIsFocusedAsState()
        Box(
            modifier
                .heightIn(min = theme.defaultDensity.hitTarget.dp)
                .dayButton(model, day, interaction)
                .cellEdge(),
        ) {
            PMPressLayer(interaction, colors.bgSubtle.color, Modifier.matchParentSize())
            Box(Modifier.matchParentSize().pmFocusRing(focused, 0.dp))
            Column(
                Modifier.fillMaxWidth().padding(top = space.s1),
                verticalArrangement = Arrangement.spacedBy(space.s1),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                DayNumber(day)
                Box(
                    Modifier
                        .size(space.s2)
                        .background(
                            when {
                                day.count == 0 -> Color.Transparent
                                day.today -> colors.accentBg.color
                                else -> colors.textMuted.color
                            },
                            theme.rounded(theme.radius.pill),
                        ),
                )
            }
        }
    }

    /**
     * A day of the month at full width: its number at the cell's start, its
     * lanes and how many more. The cell is the button that opens the day, under
     * the events, which are drawn for reading and leave a press to the cell. The
     * cell holds the number and four lanes, so a week's rows are as tall as each
     * other.
     */
    @Composable
    private fun FullDay(model: EventCalendarModel, day: EventCalendarDay, modifier: Modifier) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val most = PMRecipe.eventCalendarMonthLanes
        val shown = if (day.more > 0) most - 1 else most
        val lane = laneHeight()
        val top = space.s6 + space.s3
        val interaction = remember { MutableInteractionSource() }
        val focused by interaction.collectIsFocusedAsState()
        Box(modifier.heightIn(min = top + lane * (most + 1) + space.s1 * (most + 1)).cellEdge()) {
            Box(Modifier.matchParentSize().dayButton(model, day, interaction)) {
                PMPressLayer(interaction, theme.colors.bgSubtle.color, Modifier.matchParentSize())
                Box(Modifier.matchParentSize().pmFocusRing(focused, 0.dp))
                Box(Modifier.padding(space.s1)) { DayNumber(day) }
            }
            Column(
                Modifier.fillMaxWidth().padding(top = top, bottom = space.s1),
                verticalArrangement = Arrangement.spacedBy(space.s1),
            ) {
                for (index in 0 until shown) {
                    val item = day.items.firstOrNull { it.lane == index }
                    if (item != null) Event(model, item, EventForm.Lane, reads = true) else Spacer(Modifier.height(lane))
                }
                if (day.more > 0) {
                    // The day's name says how many events it holds, so this is for the eye.
                    Text(
                        model.words.messages.more(day.more.toDouble()),
                        style = theme.text.xs.textStyle,
                        color = theme.colors.textSecondary.color,
                        maxLines = 1,
                        modifier = Modifier
                            .padding(horizontal = space.s3)
                            .padding(top = space.s1)
                            .clearAndSetSemantics { hideFromAccessibility() },
                    )
                }
            }
        }
    }

    /** A lane's height: one line of `text.xs` and `space.1` above and below it. */
    @Composable
    private fun laneHeight(): Dp {
        val theme = PM.theme
        return theme.text.xs.lineBox.dp + PMGeometry.bothEdges(theme.defaultDensity.spacing.s1)
    }

    /* The week on a phone -------------------------------------------------- */

    /**
     * The week's days one under another: each day's heading, `space.9` wide,
     * the button that opens the day, beside its whole-day events and then its
     * timed ones, with no hours.
     */
    @Composable
    private fun WeekList(model: EventCalendarModel) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val colors = theme.colors
        val shape = theme.rounded(theme.radius.md)
        Column(
            Modifier
                .fillMaxWidth()
                .background(colors.bgSurface.color, shape)
                .border(PMGeometry.hairline, colors.borderSubtle.color, shape),
        ) {
            model.layout.days.forEachIndexed { index, day ->
                key(day.id) {
                    if (index > 0) PMRule(colors.borderSubtle)
                    Row(
                        Modifier.fillMaxWidth().dayGroup(model, day).padding(space.s2),
                        horizontalArrangement = Arrangement.spacedBy(space.s3),
                    ) {
                        Box(Modifier.width(space.s9), contentAlignment = Alignment.TopCenter) { Heading(model, day, opens = true) }
                        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(space.s1)) {
                            if (day.items.isNotEmpty()) {
                                Column(Modifier.allDay(model), verticalArrangement = Arrangement.spacedBy(space.s1)) {
                                    for (item in day.items) key(item.id) { Event(model, item, EventForm.Row) }
                                }
                            }
                            for (item in day.timed) key(item.id) { Event(model, item, EventForm.Row) }
                        }
                    }
                }
            }
        }
    }

    /** A day's group: named by its date and its count of events, its state today's word on today. */
    private fun Modifier.dayGroup(model: EventCalendarModel, day: EventCalendarDay): Modifier {
        val name = model.words.name(day)
        val word = model.words.messages.today
        return semantics {
            isTraversalGroup = true
            contentDescription = name
            if (day.today) stateDescription = word
        }
    }

    /** A day's whole-day events, a group named "All day". */
    private fun Modifier.allDay(model: EventCalendarModel): Modifier {
        val name = model.words.messages.allDay
        return semantics {
            isTraversalGroup = true
            contentDescription = name
        }
    }

    /**
     * A day's weekday over its number, the number at least a
     * `control-height-sm` pill in `text.lg`, today's inside an `accent.bg`
     * hairline. In the week it is the button that opens the day; in the day it
     * is text the day's group names.
     */
    @Composable
    private fun Heading(model: EventCalendarModel, day: EventCalendarDay, opens: Boolean) {
        val theme = PM.theme
        val density = theme.defaultDensity
        val space = density.spacing
        val colors = theme.colors
        val shape = theme.rounded(theme.radius.md)
        val interaction = remember { MutableInteractionSource() }
        val hovered by interaction.collectIsHoveredAsState()
        val focused by interaction.collectIsFocusedAsState()
        val wash by animateColorAsState(
            if (opens && hovered) colors.bgSubtle.color else Color.Transparent,
            theme.defaultMotion.easing.standard.tween(theme.defaultMotion.duration.control),
            label = "heading",
        )
        val side = density.controlHeight.sm.dp
        val label = day.label
        val action = if (opens) {
            Modifier
                .pmMember("EventCalendar", mapOf("part" to "heading"))
                .clickable(interactionSource = interaction, indication = null) { model.openDay(day.id) }
                .clearAndSetSemantics {
                    contentDescription = label
                    role = Role.Button
                }
                .pmHitTarget()
        } else {
            Modifier.clearAndSetSemantics { hideFromAccessibility() }
        }
        Column(
            action
                .pmFocusRing(focused, theme.radius.md.dp)
                .clip(shape)
                .background(wash),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Column(
                Modifier.padding(vertical = space.s1, horizontal = space.s3),
                verticalArrangement = Arrangement.spacedBy(space.s1),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(day.weekday, style = theme.text.xs.textStyle, color = colors.textMuted.color, maxLines = 1)
                Box(
                    Modifier
                        .sizeIn(minWidth = side, minHeight = side)
                        .border(PMGeometry.hairline, if (day.today) colors.accentBg.color else Color.Transparent, theme.rounded(theme.radius.pill)),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        day.number,
                        style = theme.text.lg.textStyle.tabular(theme),
                        color = (if (day.today) colors.accentText else colors.textPrimary).color,
                        maxLines = 1,
                    )
                }
            }
        }
    }

    /* The hours ------------------------------------------------------------ */

    /**
     * The hours of a week or a day: the gutter of hour labels and a column per
     * day, each its head (its heading and its whole-day events in lanes, every
     * head as tall as the tallest) over its 24 hours, `space.8` each, a
     * `border.subtle` line at each. At most ten hours show; the rest scroll, and
     * the hours open at the working day.
     */
    @Composable
    private fun Hours(model: EventCalendarModel) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val colors = theme.colors
        val layout = model.layout
        val hour = space.s8
        val whole = hour * EventCalendarDays.HOURS_PER_DAY
        val shown = min(whole.value, (hour * PMRecipe.eventCalendarHoursShown).value).dp
        // The hour the hours open at, with its label's line above it, so the label shows whole.
        val opening = max(0f, (hour * layout.firstHour - theme.text.xs.lineBox.dp).value).dp
        val shape = theme.rounded(theme.radius.md)
        Column(
            Modifier
                .fillMaxWidth()
                .background(colors.bgSurface.color, shape)
                .clip(shape)
                .border(PMGeometry.hairline, colors.borderSubtle.color, shape),
        ) {
            Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min).padding(vertical = space.s2)) {
                Spacer(Modifier.width(hour))
                for (day in layout.days) {
                    key(day.id) {
                        Box(Modifier.weight(1f).fillMaxHeight().leadingRule(colors.borderSubtle)) { Head(model, day) }
                    }
                }
            }
            PMRule(colors.borderSubtle)
            key(layout.view, layout.start, layout.firstHour) {
                val start = with(LocalDensity.current) { minOf(opening, whole - shown).roundToPx() }
                Box(Modifier.fillMaxWidth().height(shown).verticalScroll(rememberScrollState(start))) {
                    Row(Modifier.fillMaxWidth().height(whole)) {
                        Gutter(layout.hours, hour)
                        for (day in layout.days) {
                            key(day.id) {
                                Box(Modifier.weight(1f).fillMaxHeight().leadingRule(colors.borderSubtle)) { Body(model, day) }
                            }
                        }
                    }
                }
            }
        }
    }

    /** A hairline on the start edge, the column rule between days. */
    @Composable
    private fun Modifier.leadingRule(color: PMDynamicColor): Modifier {
        val fill = color.color
        return drawBehind {
            val x = if (layoutDirection == LayoutDirection.Ltr) 0f else size.width
            drawLine(fill, Offset(x, 0f), Offset(x, size.height), PMGeometry.hairline.toPx())
        }
    }

    /**
     * A day's head: its heading, the button that opens the day in the week, and
     * its whole-day events. The week draws them for reading in the lanes the
     * view's whole-day events take. The day view draws each as a row the hit
     * target tall, which takes its press.
     */
    @Composable
    private fun Head(model: EventCalendarModel, day: EventCalendarDay) {
        val space = PM.theme.defaultDensity.spacing
        Column(
            Modifier.fillMaxWidth().dayGroup(model, day),
            verticalArrangement = Arrangement.spacedBy(space.s2),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Heading(model, day, opens = model.layout.view == PMEventCalendarView.Week)
            if (day.lanes > 0 && model.layout.view == PMEventCalendarView.Week) {
                val lane = laneHeight()
                Column(Modifier.fillMaxWidth().allDay(model), verticalArrangement = Arrangement.spacedBy(space.s1)) {
                    for (index in 0 until day.lanes) {
                        val item = day.items.firstOrNull { it.lane == index }
                        if (item != null) Event(model, item, EventForm.Lane, reads = true) else Spacer(Modifier.height(lane))
                    }
                }
            } else if (day.items.isNotEmpty()) {
                Column(
                    Modifier.fillMaxWidth().padding(horizontal = space.s1).allDay(model),
                    verticalArrangement = Arrangement.spacedBy(space.s1),
                ) {
                    for (item in day.items) key(item.id) { Event(model, item, EventForm.Row) }
                }
            }
        }
    }

    /** The hour labels, each centred on its hour's line, midnight unlabelled. */
    @Composable
    private fun Gutter(hours: List<String>, hour: Dp) {
        val theme = PM.theme
        val half = theme.text.xs.lineBox.dp / 2
        Column(
            Modifier
                .width(hour)
                .fillMaxHeight()
                .padding(end = theme.defaultDensity.spacing.s2)
                .clearAndSetSemantics { hideFromAccessibility() },
            horizontalAlignment = Alignment.End,
        ) {
            hours.forEachIndexed { at, label ->
                Box(Modifier.fillMaxWidth().height(hour), contentAlignment = Alignment.TopEnd) {
                    if (at > 0) {
                        Text(
                            label,
                            style = theme.text.xs.textStyle.tabular(theme),
                            color = theme.colors.textMuted.color,
                            maxLines = 1,
                            softWrap = false,
                            modifier = Modifier.offset(y = -half),
                        )
                    }
                }
            }
        }
    }

    /**
     * A day's hours: a line at each hour and its timed events at their times,
     * each at its start and as long as it is, at least one lane, in its share of
     * the width, `space.1` clear of the next column. A layout places them, so a
     * right-to-left screen mirrors them.
     */
    @Composable
    private fun Body(model: EventCalendarModel, day: EventCalendarDay) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val line = theme.colors.borderSubtle.color
        val least = theme.text.xs.lineBox.dp + space.s2
        val gap = space.s1
        val items = day.timed
        // A week's column shares its width between the events that overlap, so its events are read.
        val week = model.layout.view == PMEventCalendarView.Week
        Layout(
            content = { for (item in items) key(item.id) { Event(model, item, EventForm.Hours, reads = week) } },
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight()
                .dayGroup(model, day)
                .drawBehind {
                    val hairline = PMGeometry.hairline.toPx()
                    for (hour in 0 until EventCalendarDays.HOURS_PER_DAY) {
                        val y = size.height * hour / EventCalendarDays.HOURS_PER_DAY
                        drawLine(line, Offset(0f, y), Offset(size.width, y), hairline)
                    }
                },
        ) { measurables, constraints ->
            val width = constraints.maxWidth
            val height = constraints.maxHeight
            val between = gap.roundToPx()
            val edge = PMGeometry.hairline.roundToPx()
            val placed = measurables.mapIndexed { index, measurable ->
                val item = items[index]
                val share = width / item.columns
                val tall = max((item.height * height).toInt(), least.roundToPx())
                val drawn = measurable.measure(Constraints.fixed(max(0, share - between * 2), max(0, tall - edge * 2)))
                Triple(drawn, share * item.column + between, (item.top * height).toInt() + edge)
            }
            layout(width, height) {
                for ((drawn, x, y) in placed) drawn.placeRelative(x, y)
            }
        }
    }

    /* Events --------------------------------------------------------------- */

    /**
     * One event: it opens its `href`, calls `onSelect`, or is text. An event
     * that `reads` is text whatever the calendar was given, because its form is
     * smaller than the hit target.
     */
    @Composable
    private fun Event(model: EventCalendarModel, item: EventCalendarItem, form: EventForm, reads: Boolean = false) {
        val theme = PM.theme
        val event = item.event
        val name = if (item.time.isEmpty()) event.title else "${event.title}, ${item.time}"
        val href = event.href
        val select = model.select
        val press: (() -> Unit)? = when {
            reads -> null
            href != null -> {
                { model.open(href) }
            }
            select != null -> {
                { select(event.id) }
            }
            else -> null
        }
        val interaction = remember { MutableInteractionSource() }
        val hovered by interaction.collectIsHoveredAsState()
        val pressed by interaction.collectIsPressedAsState()
        val focused by interaction.collectIsFocusedAsState()
        val node = if (press == null) {
            Modifier.clearAndSetSemantics { contentDescription = name }
        } else {
            Modifier
                .pmMember("EventCalendar", mapOf("part" to "event", "kind" to if (href != null) "link" else "button"))
                .clickable(
                    interactionSource = interaction,
                    indication = null,
                    role = if (href == null) Role.Button else null,
                    onClick = press,
                )
                .clearAndSetSemantics {
                    contentDescription = name
                    if (href == null) role = Role.Button
                }
        }
        // Each day of the phone's week is its own list, so an event is drawn whole on each.
        val before = form != EventForm.Row && item.before
        val after = form != EventForm.Row && item.after
        val space = theme.defaultDensity.spacing
        val tone = EventCalendarTone.of(event.tone ?: PMEventCalendarTone.Neutral, theme.colors)
        val neutral = (event.tone ?: PMEventCalendarTone.Neutral) == PMEventCalendarTone.Neutral
        val active = press != null && (hovered || pressed)
        val fill by animateColorAsState(
            when {
                !active -> tone.fill
                neutral -> theme.colors.accentSubtle
                else -> tone.hover
            }.color,
            theme.defaultMotion.easing.standard.tween(theme.defaultMotion.duration.control),
            label = "event",
        )
        val title = if (active && neutral) theme.colors.accentText else tone.title
        val radius = theme.radius.sm.dp
        val shape = RoundedCornerShape(
            topStart = if (before) 0.dp else radius,
            bottomStart = if (before) 0.dp else radius,
            topEnd = if (after) 0.dp else radius,
            bottomEnd = if (after) 0.dp else radius,
        )
        val rule = tone.rule.color
        val ruleWidth = PMRecipe.eventCalendarRule
        Box(
            node
                .fillMaxWidth()
                .then(if (form == EventForm.Hours) Modifier.fillMaxHeight() else Modifier)
                .padding(
                    start = if (before || form == EventForm.Row) 0.dp else space.s1,
                    end = if (after || form != EventForm.Lane) 0.dp else space.s1,
                )
                .then(if (form == EventForm.Row) Modifier.heightIn(min = theme.defaultDensity.hitTarget.dp) else Modifier)
                .pmFocusRing(focused, radius)
                .clip(shape)
                .background(fill)
                .drawBehind {
                    if (before) return@drawBehind
                    val width = ruleWidth.toPx()
                    val x = if (layoutDirection == LayoutDirection.Ltr) 0f else size.width - width
                    drawRect(rule, Offset(x, 0f), androidx.compose.ui.geometry.Size(width, size.height))
                },
            contentAlignment = if (form == EventForm.Hours) Alignment.TopStart else Alignment.CenterStart,
        ) {
            if (press != null) {
                PMPressLayer(interaction, (if (neutral) theme.colors.accentSubtleActive else tone.hover).color, Modifier.matchParentSize())
            }
            Box(Modifier.padding(horizontal = space.s2, vertical = space.s1)) { Words(item, form, title, tone.time) }
        }
    }

    /**
     * An event's words: in a lane, the time before the title on one line; in a
     * row of the phone's week, the time at the line's end; on the hours, the
     * title over the time, the time cut first.
     */
    @Composable
    private fun Words(item: EventCalendarItem, form: EventForm, title: PMDynamicColor, time: PMDynamicColor) {
        val theme = PM.theme
        val style = theme.text.xs.textStyle
        val gap = theme.defaultDensity.spacing.s2
        val timed = item.time.isNotEmpty()
        when (form) {
            EventForm.Lane -> Row(horizontalArrangement = Arrangement.spacedBy(gap)) {
                if (timed) Text(item.time, style = style.tabular(theme), color = time.color, maxLines = 1, softWrap = false)
                Text(item.event.title, style = style, color = title.color, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            EventForm.Row -> Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(gap)) {
                Text(item.event.title, style = style, color = title.color, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                if (timed) Text(item.time, style = style.tabular(theme), color = time.color, maxLines = 1, softWrap = false)
            }
            EventForm.Hours -> Column {
                Text(item.event.title, style = style, color = title.color, maxLines = 1, overflow = TextOverflow.Ellipsis)
                if (timed) Text(item.time, style = style.tabular(theme), color = time.color, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

/** How an event is drawn: a month's or a head's lane, a row of the phone's week, or a slot on the hours. */
private enum class EventForm { Lane, Row, Hours }

/**
 * A tone's colours: its subtle fill and that fill's hover step, its text for
 * the title and the time, and its solid rule. Neutral is the rest tone: the
 * neutral wash, the primary title, the secondary time and the strong border.
 */
private class EventCalendarTone(
    val fill: PMDynamicColor,
    val hover: PMDynamicColor,
    val title: PMDynamicColor,
    val time: PMDynamicColor,
    val rule: PMDynamicColor,
) {
    companion object {
        fun of(tone: PMEventCalendarTone, c: PMColors): EventCalendarTone = when (tone) {
            PMEventCalendarTone.Neutral -> EventCalendarTone(c.neutralSubtle, c.accentSubtle, c.textPrimary, c.textSecondary, c.borderStrong)
            PMEventCalendarTone.Accent -> EventCalendarTone(c.accentSubtle, c.accentSubtleHover, c.accentText, c.accentText, c.accentBg)
            PMEventCalendarTone.Info -> EventCalendarTone(c.infoSubtle, c.infoSubtleHover, c.infoText, c.infoText, c.infoSolid)
            PMEventCalendarTone.Success -> EventCalendarTone(c.successSubtle, c.successSubtleHover, c.successText, c.successText, c.successSolid)
            PMEventCalendarTone.Warning -> EventCalendarTone(c.warningSubtle, c.warningSubtleHover, c.warningText, c.warningText, c.warningSolid)
            PMEventCalendarTone.Danger -> EventCalendarTone(c.dangerSubtle, c.dangerSubtleHover, c.dangerText, c.dangerText, c.dangerSolid)
        }
    }
}

/** What every part of the drawing reads: the layout, the words and the calendar's actions. */
private class EventCalendarModel(
    val layout: EventCalendarLayout,
    val words: EventCalendarWords,
    val loading: Boolean,
    val select: ((String) -> Unit)?,
    val open: (String) -> Unit,
    val step: (Int) -> Unit,
    val today: () -> Unit,
    val choose: (PMEventCalendarView) -> Unit,
    val openDay: (Int) -> Unit,
)

/**
 * The words the calendar writes: the app's `messages`, or the spec's
 * English, which says "no events" for a day with none (`noEvents`, null when
 * the app gives its messages).
 */
private class EventCalendarWords(val messages: PMEventCalendarMessages, private val noEvents: String?) {
    fun count(count: Int): String = if (count == 0 && noEvents != null) noEvents else messages.events(count.toDouble())

    /** A day's name: its date and its count of events. */
    fun name(day: EventCalendarDay): String = "${day.label}, ${count(day.count)}"

    fun previous(view: PMEventCalendarView): String = when (view) {
        PMEventCalendarView.Month -> messages.previousMonth
        PMEventCalendarView.Week -> messages.previousWeek
        PMEventCalendarView.Day -> messages.previousDay
    }

    fun next(view: PMEventCalendarView): String = when (view) {
        PMEventCalendarView.Month -> messages.nextMonth
        PMEventCalendarView.Week -> messages.nextWeek
        PMEventCalendarView.Day -> messages.nextDay
    }

    fun option(view: PMEventCalendarView): String = when (view) {
        PMEventCalendarView.Month -> messages.month
        PMEventCalendarView.Week -> messages.week
        PMEventCalendarView.Day -> messages.day
    }
}

/* The days ------------------------------------------------------------------ */

/**
 * The days and the names a locale writes: an event's wall-clock times as day
 * and minute counts from 1970-01-01, so a day is an integer and no time zone
 * moves one.
 */
internal class EventCalendarDays(private val text: PMDateText) {
    /** The week's first day, 0 being Sunday. */
    val firstWeekday: Int get() = text.firstDayOfWeek

    fun day(value: PMCalendarDate): Int = PMDates.epochDay(value).toInt()

    /** The minute a date with a time falls on, counted from 1970-01-01. */
    fun minute(value: PMCalendarDate): Int =
        day(value) * MINUTES_PER_DAY + (value.hour ?: 0.0).toInt() * MINUTES_PER_HOUR + (value.minute ?: 0.0).toInt()

    fun value(day: Int): PMCalendarDate = PMDates.fromEpochDay(day.toLong())

    /** The day's place in its week, 0 being Sunday. */
    fun weekday(day: Int): Int = PMDates.weekday(value(day))

    fun weekStart(day: Int): Int = day - (weekday(day) - firstWeekday).mod(DAYS_PER_WEEK)

    /** The first and last day of the month a day is in. */
    fun month(day: Int): Pair<Int, Int> {
        val first = PMDates.monthOf(value(day))
        val start = day(first)
        return start to start + PMDates.daysIn(first.year.toInt(), first.month.toInt()) - 1
    }

    /** The period a view shows around a day. */
    fun range(view: PMEventCalendarView, day: Int): Pair<Int, Int> = when (view) {
        PMEventCalendarView.Month -> month(day)
        PMEventCalendarView.Week -> weekStart(day) to weekStart(day) + DAYS_PER_WEEK - 1
        PMEventCalendarView.Day -> day to day
    }

    /** The day a step to the next (`1`) or previous (`-1`) period moves to: a month's first day. */
    fun step(view: PMEventCalendarView, day: Int, by: Int): Int = when (view) {
        PMEventCalendarView.Month -> day(PMDates.addMonths(value(day), by))
        PMEventCalendarView.Week -> day + by * DAYS_PER_WEEK
        PMEventCalendarView.Day -> day + by
    }

    /** The period's name: "July 2026", "Jul 12, 2026 – Jul 18, 2026", "Wednesday, July 15, 2026". */
    fun title(view: PMEventCalendarView, day: Int): String = when (view) {
        PMEventCalendarView.Month -> text.monthYear(value(day))
        PMEventCalendarView.Day -> long(day)
        PMEventCalendarView.Week -> {
            val (start, end) = range(view, day)
            "${text.medium(value(start))} – ${text.medium(value(end))}"
        }
    }

    /** The whole date in the locale's words. */
    fun long(day: Int): String = text.full(value(day))

    fun shortWeekday(day: Int): String = text.weekday(weekday(day))

    fun number(day: Int): String = text.day(value(day))

    fun iso(day: Int): String = PMDates.iso(value(day))

    /** A time of day in the locale's clock: "10:00 AM" on a twelve-hour clock, "10:00" on a 24-hour one. */
    fun time(minute: Int): String {
        val hour = (minute / MINUTES_PER_HOUR).mod(HOURS_PER_DAY)
        val minutes = PMDates.two(minute.mod(MINUTES_PER_HOUR))
        return if (text.twelveHour) {
            "${twelve(hour)}:$minutes ${text.dayPeriod(hour >= NOON)}"
        } else {
            "${PMDates.two(hour)}:$minutes"
        }
    }

    /** From one time to another. */
    fun times(from: Int, to: Int): String = "${time(from)} – ${time(to)}"

    /** The hour labels, one per hour from midnight: "9 AM" on a twelve-hour clock, "09:00" on a 24-hour one. */
    fun hours(): List<String> = (0 until HOURS_PER_DAY).map { hour ->
        if (text.twelveHour) "${twelve(hour)} ${text.dayPeriod(hour >= NOON)}" else "${PMDates.two(hour)}:${PMDates.two(0)}"
    }

    private fun twelve(hour: Int): Int = if (hour % NOON == 0) NOON else hour % NOON

    companion object {
        const val MINUTES_PER_HOUR = 60
        const val HOURS_PER_DAY = 24
        const val MINUTES_PER_DAY = MINUTES_PER_HOUR * HOURS_PER_DAY
        const val DAYS_PER_WEEK = 7
        private const val NOON = 12
    }
}

/* The layout ---------------------------------------------------------------- */

/** One event drawn on one day. */
internal class EventCalendarItem(
    val event: PMEventCalendarEvent,
    /** The event's id and the day's, unique within one layout. */
    val id: String,
    /** The row the event takes in its day, the same on every day it spans. */
    val lane: Int,
    /** It began on an earlier day, so its start edge is not drawn. */
    val before: Boolean,
    /** It goes on to a later day, so its end edge is not drawn. */
    val after: Boolean,
    /** The month's start time on the day it starts; the hours' time from start to end. */
    val time: String,
    /** On the hours: its start and length as fractions of the day, and its column among the events it overlaps. */
    val top: Float = 0f,
    val height: Float = 0f,
    val column: Int = 0,
    val columns: Int = 1,
)

/** One day a view draws. */
internal class EventCalendarDay(
    val id: Int,
    val label: String,
    val weekday: String,
    val number: String,
    val today: Boolean,
    /** How many events fall on the day, those not drawn included. */
    val count: Int,
    /** The month's drawn events, or the week's and the day's whole-day ones, by lane. */
    val items: List<EventCalendarItem>,
    /** How many events of the month's day are not drawn. */
    val more: Int,
    /** How many lanes the whole-day events take across the view. */
    val lanes: Int,
    /** The events on the hours, in time order. */
    val timed: List<EventCalendarItem>,
)

/** An event's days and how it is drawn. */
private class EventCalendarSpan(val event: PMEventCalendarEvent, val index: Int, days: EventCalendarDays) {
    val start = days.minute(event.start)
    val end = days.minute(event.end)
    val first = days.day(event.start)
    val last: Int

    /** A whole day or longer: drawn with the whole-day events, never on the hours. */
    val long: Boolean

    init {
        val allDay = event.allDay ?: false
        val ends = days.day(event.end)
        // A timed event ends at its end, so an end at midnight leaves that day untouched.
        val reached = when {
            allDay -> ends
            end <= start -> first
            end == ends * EventCalendarDays.MINUTES_PER_DAY -> ends - 1
            else -> ends
        }
        last = max(reached, first)
        long = allDay || end - start >= EventCalendarDays.MINUTES_PER_DAY
    }

    fun covers(day: Int): Boolean = day in first..last

    companion object {
        /**
         * The order events are laid out and read in: the earlier first day, then
         * the longer, then a whole-day event before a timed one, then the earlier
         * start, then the caller's order.
         */
        val ordered: Comparator<EventCalendarSpan> = compareBy<EventCalendarSpan> { it.first }
            .thenByDescending { it.last - it.first }
            .thenBy { if (it.long) 0 else 1 }
            .thenBy { it.start }
            .thenBy { it.index }
    }
}

/** A timed event on one day's hours, in minutes from the day's start, and where it reaches for overlapping. */
private class EventCalendarSlot(val span: EventCalendarSpan, val start: Int, val end: Int, val reach: Int)

/** The layout of a view around a day: the engine's `eventCalendarLayout`. */
internal class EventCalendarLayout(
    val view: PMEventCalendarView,
    date: Int,
    events: List<PMEventCalendarEvent>,
    days: EventCalendarDays,
    today: Int,
) {
    val start: Int
    val end: Int
    val title: String = days.title(view, date)

    /** The month's column headers from the week's first day. */
    val weekdays: List<String>

    /** The month's weeks; a day of a neighbouring month is null. */
    val weeks: List<List<EventCalendarDay?>>

    /** The week's or the day's days. */
    val days: List<EventCalendarDay>

    /** The hour the hours open at: the working hour, or the first event's when earlier. */
    val firstHour: Int

    /** The hour labels. */
    val hours: List<String> = days.hours()

    init {
        val (from, to) = days.range(view, date)
        start = from
        end = to
        val spans = events.mapIndexed { index, event -> EventCalendarSpan(event, index, days) }
            .filter { it.first <= to && it.last >= from }
        firstHour = spans.filter { !it.long && it.first >= from }
            .map { (it.event.start.hour ?: 0.0).toInt() }
            .fold(PMRecipe.eventCalendarWorkingHour, ::min)

        val named = { day: Int, count: Int, items: List<EventCalendarItem>, more: Int, lanes: Int, timed: List<EventCalendarItem> ->
            EventCalendarDay(day, days.long(day), days.shortWeekday(day), days.number(day), day == today, count, items, more, lanes, timed)
        }

        if (view == PMEventCalendarView.Month) {
            val first = days.weekStart(from)
            weekdays = (0 until EventCalendarDays.DAYS_PER_WEEK).map { days.shortWeekday(first + it) }
            weeks = generateSequence(first) { it + EventCalendarDays.DAYS_PER_WEEK }.takeWhile { it <= to }.map { week ->
                val row = (0 until EventCalendarDays.DAYS_PER_WEEK).map { week + it }.map { if (it in from..to) it else null }
                val placed = lanes(row, spans)
                row.mapIndexed { column, day ->
                    if (day == null) return@mapIndexed null
                    val on = placed[column]
                    val taken = (on.maxOfOrNull { it.second } ?: -1) + 1
                    val most = PMRecipe.eventCalendarMonthLanes
                    val limit = if (taken > most) most - 1 else most
                    val items = on.filter { it.second < limit }.map { (span, lane) ->
                        item(span, day, lane, if (!span.long && span.first == day) days.time(span.start) else "")
                    }
                    named(day, on.size, items, on.size - items.size, 0, emptyList())
                }
            }.toList()
            this.days = emptyList()
        } else {
            weekdays = emptyList()
            weeks = emptyList()
            val row = (from..to).toList()
            val whole = lanes(row, spans.filter { it.long })
            val lanes = whole.flatten().maxOfOrNull { it.second + 1 } ?: 0
            this.days = row.mapIndexed { column, day ->
                val allDay = whole[column].map { (span, lane) -> item(span, day, lane, "") }
                val timed = hours(day, spans, days)
                named(day, allDay.size + timed.size, allDay, 0, lanes, timed)
            }
        }
    }

    private companion object {
        fun item(
            span: EventCalendarSpan,
            day: Int,
            lane: Int,
            time: String,
            top: Float = 0f,
            height: Float = 0f,
            column: Int = 0,
            columns: Int = 1,
        ) = EventCalendarItem(span.event, "${span.event.id}@$day", lane, (span.first < day), (span.last > day), time, top, height, column, columns)

        /**
         * Lays a row of days out in lanes: each event takes the lowest lane free
         * on every day of the row it covers, so an event that spans days stays in
         * one lane across them. Per day, its events and their lanes, by lane.
         */
        fun lanes(row: List<Int?>, spans: List<EventCalendarSpan>): List<List<Pair<EventCalendarSpan, Int>>> {
            val placed = row.map { mutableListOf<Pair<EventCalendarSpan, Int>>() }
            val taken = mutableListOf<BooleanArray>()
            for (span in spans.sortedWith(EventCalendarSpan.ordered)) {
                val columns = row.indices.filter { column -> row[column]?.let(span::covers) ?: false }
                if (columns.isEmpty()) continue
                var lane = 0
                while (columns.any { lane < taken.size && taken[lane][it] }) lane += 1
                while (taken.size <= lane) taken.add(BooleanArray(row.size))
                for (column in columns) {
                    taken[lane][column] = true
                    placed[column].add(span to lane)
                }
            }
            return placed.map { day -> day.sortedBy { it.second } }
        }

        /**
         * The events on a day's hours, in time order, each with its place and its
         * share of the width: events that overlap, directly or through another,
         * share it, each in the first column free at its start.
         */
        fun hours(day: Int, spans: List<EventCalendarSpan>, days: EventCalendarDays): List<EventCalendarItem> {
            val whole = EventCalendarDays.MINUTES_PER_DAY
            val opens = day * whole
            val clamp = { minute: Int -> min(whole, max(0, minute - opens)) }
            val laid = spans.filter { !it.long && it.covers(day) }.map { span ->
                val start = clamp(span.start)
                val end = max(start, clamp(span.end))
                EventCalendarSlot(span, start, end, min(whole, max(end, start + PMRecipe.eventCalendarLeastMinutes)))
            }.sortedWith(compareBy<EventCalendarSlot> { it.start }.thenByDescending { it.end }.thenBy { it.span.index })

            val items = mutableListOf<EventCalendarItem>()
            val cluster = mutableListOf<Pair<EventCalendarSlot, Int>>()
            val columnsEnd = mutableListOf<Int>()
            var clusterEnd = -1
            val close = {
                for ((slot, column) in cluster) {
                    val span = slot.span
                    val time = if (span.end > span.start) days.times(span.start, span.end) else days.time(span.start)
                    items += item(
                        span,
                        day,
                        0,
                        time,
                        top = slot.start.toFloat() / whole,
                        height = (slot.end - slot.start).toFloat() / whole,
                        column = column,
                        columns = columnsEnd.size,
                    )
                }
                cluster.clear()
                columnsEnd.clear()
            }
            for (slot in laid) {
                if (slot.start >= clusterEnd) close()
                val free = columnsEnd.indexOfFirst { it <= slot.start }
                val column = if (free < 0) columnsEnd.size else free
                if (column == columnsEnd.size) columnsEnd.add(slot.reach) else columnsEnd[column] = slot.reach
                cluster += slot to column
                clusterEnd = max(clusterEnd, slot.reach)
            }
            close()
            return items
        }
    }
}

/* States -------------------------------------------------------------------- */

/**
 * EventCalendar's states, from the spec's States table, on July 2026 around
 * Wednesday the 15th, so the renders do not change with the day they are
 * drawn on; the "today" entry provides the 15th as today. Two entries more
 * draw the full layout at a tablet's width, scaled to the canvas.
 */
object EventCalendarStates : PMStates {
    override val member = "EventCalendar"

    private const val label = "Team schedule"
    private const val english = "en-US"
    private val july = PMCalendarDate(year = 2026.0, month = 7.0, day = 15.0)

    private fun at(day: Int, hour: Int, minute: Int = 0) =
        PMCalendarDate(year = 2026.0, month = 7.0, day = day.toDouble(), hour = hour.toDouble(), minute = minute.toDouble())

    /** A team's July: an offsite over three days, meetings, a deadline and a launch. */
    private val schedule = listOf(
        PMEventCalendarEvent(id = "planning", title = "Sprint planning", start = at(6, 10), end = at(6, 11, 30)),
        PMEventCalendarEvent(id = "offsite", title = "Team offsite", start = at(13, 0), end = at(15, 0), allDay = true, tone = PMEventCalendarTone.Accent),
        PMEventCalendarEvent(id = "standup", title = "Standup", start = at(14, 9, 30), end = at(14, 9, 45)),
        PMEventCalendarEvent(id = "review", title = "Design review", start = at(15, 10), end = at(15, 11, 30), tone = PMEventCalendarTone.Info),
        PMEventCalendarEvent(id = "interview", title = "Interview: Ada Okonkwo", start = at(15, 11), end = at(15, 12)),
        PMEventCalendarEvent(id = "launch", title = "Launch", start = at(16, 14), end = at(16, 15), tone = PMEventCalendarTone.Success),
        PMEventCalendarEvent(id = "report", title = "Quarter report due", start = at(17, 0), end = at(17, 0), allDay = true, tone = PMEventCalendarTone.Warning),
        PMEventCalendarEvent(id = "incident", title = "Incident review", start = at(17, 15), end = at(17, 16), tone = PMEventCalendarTone.Danger),
        PMEventCalendarEvent(id = "retro", title = "Retrospective", start = at(24, 16), end = at(24, 17)),
    )

    /** Five events on the 22nd, more than a day of the month draws. */
    private val busy
        get() = schedule + listOf("Standup", "Pairing", "Customer call", "Lunch with Sam", "Release check").mapIndexed { index, title ->
            PMEventCalendarEvent(id = "busy-$index", title = title, start = at(22, 9 + index * 2), end = at(22, 10 + index * 2))
        }

    /** The schedule with every event opening its own page. */
    private val linked get() = schedule.map { it.copy(href = "#events/${it.id}") }

    private val german = PMEventCalendarMessages(
        today = "Heute",
        previousMonth = "Vorheriger Monat",
        nextMonth = "Nächster Monat",
        previousWeek = "Vorherige Woche",
        nextWeek = "Nächste Woche",
        previousDay = "Vorheriger Tag",
        nextDay = "Nächster Tag",
        view = "Ansicht",
        month = "Monat",
        week = "Woche",
        day = "Tag",
        allDay = "Ganztägig",
        events = { count -> if (count == 1.0) "1 Termin" else "${count.toInt()} Termine" },
        more = { count -> "${count.toInt()} weitere" },
        loading = "Termine werden geladen",
    )

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("a month of events", expect = mapOf("view" to "month", "label" to label, "contains" to "EventCalendar[part=day]")) {
                PMEventCalendar(events = schedule, label = label, defaultDate = july, onSelect = {}, locale = english)
            },
            PMStateEntry("a day with more events than fit", expect = mapOf("view" to "month", "contains" to "EventCalendar[part=day]")) {
                PMFixtureWidth(PMGeometry.compactWidth) {
                    PMEventCalendar(
                        events = busy,
                        label = label,
                        defaultDate = PMCalendarDate(year = 2026.0, month = 7.0, day = 22.0),
                        onSelect = {},
                        locale = english,
                    )
                }
            },
            PMStateEntry("a week of events", expect = mapOf("view" to "week", "contains" to "EventCalendar[part=event kind=button]")) {
                PMEventCalendar(events = schedule, label = label, defaultView = PMEventCalendarView.Week, defaultDate = july, onSelect = {}, locale = english)
            },
            PMStateEntry("a day of events", expect = mapOf("view" to "day", "contains" to "EventCalendar[part=event kind=button]")) {
                PMEventCalendar(events = schedule, label = label, defaultView = PMEventCalendarView.Day, defaultDate = july, onSelect = {}, locale = english)
            },
            PMStateEntry("events that open their detail", expect = mapOf("view" to "week", "contains" to "EventCalendar[part=event kind=link]")) {
                PMEventCalendar(events = linked, label = label, defaultView = PMEventCalendarView.Week, defaultDate = july, locale = english)
            },
            PMStateEntry("events that are only read", expect = mapOf("view" to "week")) {
                PMEventCalendar(events = schedule, label = label, defaultView = PMEventCalendarView.Week, defaultDate = july, locale = english)
            },
            PMStateEntry("today — the 15th ringed", expect = mapOf("view" to "month", "contains" to "EventCalendar[part=day today=true]")) {
                CompositionLocalProvider(LocalPMToday provides july) {
                    PMEventCalendar(events = emptyList(), label = label, locale = english)
                }
            },
            PMStateEntry("loading", expect = mapOf("loading" to "true", "contains" to "Spinner")) {
                PMEventCalendar(events = emptyList(), label = label, defaultDate = july, loading = true, locale = english)
            },
            PMStateEntry("empty — a week with no events", expect = mapOf("view" to "week", "start" to "2026-07-12", "end" to "2026-07-18")) {
                PMEventCalendar(events = emptyList(), label = label, defaultView = PMEventCalendarView.Week, defaultDate = july, locale = english)
            },
            PMStateEntry("another locale", expect = mapOf("view" to "week", "label" to "Teamkalender", "start" to "2026-07-13")) {
                PMEventCalendar(
                    events = schedule,
                    label = "Teamkalender",
                    defaultView = PMEventCalendarView.Week,
                    defaultDate = july,
                    onSelect = {},
                    locale = "de-DE",
                    messages = german,
                )
            },
            PMStateEntry(
                "the full layout — a month at a tablet’s width",
                expect = mapOf("view" to "month", "contains" to "EventCalendar[part=day]"),
            ) {
                PMFixtureWidth(PMGeometry.compactWidth) {
                    PMEventCalendar(events = schedule, label = label, defaultDate = july, onSelect = {}, locale = english)
                }
            },
            PMStateEntry(
                "the full layout — a week at a tablet’s width",
                expect = mapOf("view" to "week", "contains" to "EventCalendar[part=heading]"),
            ) {
                PMFixtureWidth(PMGeometry.compactWidth) {
                    PMEventCalendar(
                        events = schedule,
                        label = label,
                        defaultView = PMEventCalendarView.Week,
                        defaultDate = july,
                        onSelect = {},
                        locale = english,
                    )
                }
            },
        )
}
