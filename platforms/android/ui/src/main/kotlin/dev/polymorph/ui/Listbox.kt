// Listbox (`design/components/listbox.md`): a list of options that stays open
// on the page, from which a person chooses one or, with `multiple`, several.
// It is Material's open list of choices: a column of selectable rows, each
// with the `confirm` check at its end while its option is chosen. The web's
// field box, its keys and its roving stop do not apply on a phone (the
// platform map's reason).
//
// The list sits in the field family's container (`pmFieldBox`): `bg.surface`
// in a `border.field` hairline at `radius.control`, `danger.border` while
// invalid, and `bg.subtle` in `border.subtle` while disabled. A row is the
// option's label in the size's type step (`text.xs`, `text.sm`, `text.md`)
// in `text.primary`, its description under it in `text.xs` `text.secondary`,
// both wrapping, so a long word never widens the list; then the check column,
// the `sm` glyph's width, kept while empty so a label never moves. The row is
// the field's padding across and `space.2` above and below, and at least the
// small control height (the medium one at `lg`) and the hit target tall. Rows
// are separated by `border.subtle` hairlines. A pointer over a row washes it
// in `bg.subtle`, and a press ripples in the same wash; keyboard focus draws
// the focus ring inside the row's edge, because rows share their edges. The
// choice is the check in `accent.text`, never a fill, as Material's list of
// choices shows it. A disabled option, and every option of a disabled list, is
// drawn in `text.disabled` and takes no press. A group is a heading row
// (Menu's label entry: `text.xs` `text.muted`, in the system's overline case)
// over its options.
//
// The list is as tall as its rows, up to eight rows of the least height
// (`PMRecipe.listboxRows`); past that it scrolls inside its box, and it starts
// scrolled to the first chosen option. The list alone scrolls: the page stays
// where it is.
//
// In a list of one choice a press chooses the option, and choosing the chosen
// option again reports nothing: a person cannot let go of the choice. In a
// list of several, a press toggles the option and the others keep their
// state. `onChange` reports the chosen values in the options' order, never the
// order they were pressed. `value` makes the choice the app's; without it the
// list holds its own, from `defaultValue`.
//
// The list is one node named by `ariaLabel` or its FormField's label, which
// TalkBack reads as a list with its number of options, carrying the field's
// message, or "Invalid", as its error while invalid. A list of one choice is
// a selectable group, each option a selectable row; in a list of several each
// option is a checkbox. A row is named by its label and its description, and a
// group's heading is a heading. An empty list says `messages.empty` as its
// state. `name`, `id`, `ariaRequired` and the `aria-*by` ids have no Compose
// counterpart.

package dev.polymorph.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.layout.positionInParent
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

object PMListbox : PMListboxRendering {
    @Composable
    override fun Render(props: PMListboxProps) {
        val theme = PM.theme
        val colors = theme.colors
        val field = LocalPMField.current
        val strings = PMSpecDefault.strings
        var own by remember { mutableStateOf(props.defaultValue) }
        val multiple = props.multiple ?: false
        val size = props.size ?: PMControlSize.Md
        val disabled = (props.disabled ?: false) || !LocalPMEnabled.current
        val invalid = (props.invalid ?: false) || (field?.invalid ?: false)
        val required = (props.ariaRequired ?: false) || (field?.required ?: false)
        val report = LocalPMFieldReport.current
        SideEffect { report?.invoke(PMFieldControl(disabled = disabled)) }
        val rows = rows(props.options)
        val order = rows.mapNotNull { it.option?.value }
        val chosen = chosen(props.value.or(own), order, multiple)
        val empty = order.isEmpty()
        val words = props.messages?.empty ?: strings.listboxMessages.empty.orEmpty()
        val least = least(size)
        val attributes = buildMap {
            put("size", size.value)
            if (multiple) put("multiple", "true")
            if (chosen.isNotEmpty()) put("selected", chosen.joinToString(","))
            if (empty) put("empty", "true")
            if (invalid) put("invalid", "true")
            if (disabled) put("disabled", "true")
            if (required) put("required", "true")
        }
        val choose = { value: String ->
            val next: PMChoiceValue? = when {
                multiple -> PMChoiceValue.Multiple(PMChoices.toggled(order, chosen, value, value !in chosen))
                chosen.firstOrNull() != value -> PMChoiceValue.Single(value)
                else -> null
            }
            if (next != null) {
                own = next
                props.onChange?.invoke(next)
            }
        }
        // Where the first chosen option's row starts, once it is placed: the
        // list starts scrolled to it, and only the list scrolls.
        val scroll = rememberScrollState()
        var first by remember { mutableStateOf<Int?>(null) }
        LaunchedEffect(first) { first?.let { scroll.scrollTo(it) } }

        Box(
            Modifier
                .pmMember("Listbox", attributes)
                .pmChoiceGroup(
                    name = props.ariaLabel ?: field?.label,
                    error = if (invalid) field?.error ?: strings.invalid else null,
                    single = !multiple,
                )
                .semantics {
                    collectionInfo = CollectionInfo(rowCount = order.size, columnCount = 1)
                    if (empty) stateDescription = words
                }
                .fillMaxWidth()
                .pmFieldBox(invalid = invalid, disabled = disabled, readOnly = false, focused = false)
                .clip(theme.rounded(theme.radius.control)),
        ) {
            if (empty) {
                Box(
                    Modifier
                        .fillMaxWidth()
                        .heightIn(min = least)
                        .padding(horizontal = theme.defaultDensity.spacing.s3)
                        .clearAndSetSemantics {},
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = words,
                        style = PMControlMetrics(size, theme).text.textStyle,
                        color = (if (disabled) colors.textDisabled else colors.textMuted).color,
                        textAlign = TextAlign.Center,
                    )
                }
            } else {
                Column(Modifier.fillMaxWidth().heightIn(max = least * PMRecipe.listboxRows).verticalScroll(scroll)) {
                    rows.forEachIndexed { index, row ->
                        val previous = rows.getOrNull(index - 1)
                        val option = row.option
                        if (option != null) {
                            key(option.value) {
                                val selected = option.value in chosen
                                OptionRow(
                                    option = option,
                                    chosen = selected,
                                    multiple = multiple,
                                    size = size,
                                    least = least,
                                    disabled = disabled || option.disabled == true,
                                    // A rule between two options; a heading's words stand between groups.
                                    ruled = previous?.option != null,
                                    choose = { choose(option.value) },
                                    modifier = if (selected && option.value == chosen.first()) {
                                        Modifier.onPlaced { if (first == null) first = it.positionInParent().y.toInt() }
                                    } else {
                                        Modifier
                                    },
                                )
                            }
                        } else {
                            Heading(row.heading.orEmpty(), ruled = previous != null, size = size)
                        }
                    }
                }
            }
        }
    }

    /** A row's least height: the small control height (the medium one at `lg`), and at least the hit target. */
    @Composable
    private fun least(size: PMControlSize): Dp {
        val density = PM.theme.defaultDensity
        val control = if (size == PMControlSize.Lg) density.controlHeight.md else density.controlHeight.sm
        return maxOf(control, density.hitTarget).dp
    }

    /** One row of the list: a group's heading or an option. */
    private class Row(val heading: String? = null, val option: PMListboxOption? = null)

    /** The options as rows, a group as its heading followed by its options. */
    private fun rows(entries: List<PMListboxOptionEntry>): List<Row> = entries.flatMap { entry ->
        when (entry) {
            is PMListboxOptionEntry.Option -> listOf(Row(option = entry.value))
            is PMListboxOptionEntry.Group -> listOf(Row(heading = entry.value.label)) +
                entry.value.options.map { Row(option = it) }
        }
    }

    /** The chosen values in the options' order, one at most in a list of one choice. */
    private fun chosen(value: PMChoiceValue?, order: List<String>, multiple: Boolean): List<String> {
        val held = when (value) {
            is PMChoiceValue.Single -> listOf(value.value)
            is PMChoiceValue.Multiple -> value.value
            null -> emptyList()
        }
        val ordered = PMChoices.ordered(order, held)
        return if (multiple) ordered else ordered.take(1)
    }

    /** An option's row: the label and the description, then the check column. */
    @Composable
    private fun OptionRow(
        option: PMListboxOption,
        chosen: Boolean,
        multiple: Boolean,
        size: PMControlSize,
        least: Dp,
        disabled: Boolean,
        ruled: Boolean,
        choose: () -> Unit,
        modifier: Modifier,
    ) {
        val theme = PM.theme
        val colors = theme.colors
        val space = theme.defaultDensity.spacing
        val interaction = remember { MutableInteractionSource() }
        val hovered by interaction.collectIsHoveredAsState()
        val focused by interaction.collectIsFocusedAsState()
        val press = if (multiple) {
            Modifier.toggleable(
                value = chosen,
                interactionSource = interaction,
                indication = null,
                enabled = !disabled,
                role = Role.Checkbox,
            ) { choose() }
        } else {
            Modifier.selectable(
                selected = chosen,
                interactionSource = interaction,
                indication = null,
                enabled = !disabled,
                onClick = choose,
            )
        }
        val attributes = buildMap {
            put("part", "option")
            put("value", option.value)
            if (chosen) put("selected", "true")
            if (disabled) put("disabled", "true")
        }
        // The mark inside the row's edge at every system's offset.
        val ring = (theme.focus.offset + theme.focus.width).dp

        Column(modifier.fillMaxWidth()) {
            if (ruled) PMRule(colors.borderSubtle)
            Box(
                Modifier
                    .pmMember("Listbox", attributes)
                    .fillMaxWidth()
                    .then(press)
                    .heightIn(min = least)
                    .background(if (hovered && !disabled) colors.bgSubtle.color else Color.Transparent),
                contentAlignment = Alignment.CenterStart,
            ) {
                if (!disabled) PMPressLayer(interaction, colors.bgSubtle.color, Modifier.matchParentSize())
                Box(Modifier.matchParentSize().padding(ring).pmFocusRing(focused, 0.dp))
                Row(
                    Modifier
                        .fillMaxWidth()
                        .padding(horizontal = PMControlMetrics(size, theme).padding, vertical = space.s2),
                    horizontalArrangement = Arrangement.spacedBy(space.s3),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(space.s1)) {
                        Text(
                            text = option.label,
                            style = PMControlMetrics(size, theme).text.textStyle,
                            color = (if (disabled) colors.textDisabled else colors.textPrimary).color,
                        )
                        option.description?.let {
                            Text(
                                text = it,
                                style = theme.text.xs.textStyle,
                                color = (if (disabled) colors.textDisabled else colors.textSecondary).color,
                            )
                        }
                    }
                    PMIconView(
                        PMIconRole.Confirm,
                        PMControlSize.Sm,
                        Modifier.graphicsLayer { alpha = if (chosen) 1f else 0f },
                        tint = (if (disabled) colors.textDisabled else colors.accentText).color,
                    )
                }
            }
        }
    }

    /** A group's heading: Menu's label entry, `text.xs` in `text.muted`, in the system's overline case. */
    @Composable
    private fun Heading(label: String, ruled: Boolean, size: PMControlSize) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        Column(Modifier.fillMaxWidth()) {
            if (ruled) PMRule(theme.colors.borderSubtle)
            Text(
                text = theme.overline(label),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(
                        start = PMControlMetrics(size, theme).padding,
                        end = PMControlMetrics(size, theme).padding,
                        top = if (ruled) space.s4 else space.s2,
                        bottom = space.s2,
                    )
                    .semantics { heading() },
                style = theme.text.xs.textStyle,
                color = theme.colors.textMuted.color,
            )
        }
    }
}

/** Listbox's states, from the spec's States table. */
object ListboxStates : PMStates {
    override val member = "Listbox"

    private const val view = "Saved view"
    private const val columnsLabel = "Columns to export"

    private val views = listOf(
        PMListboxOptionEntry.Option(PMListboxOption(value = "open", label = "Open tickets")),
        PMListboxOptionEntry.Option(PMListboxOption(value = "mine", label = "Assigned to me")),
        PMListboxOptionEntry.Option(PMListboxOption(value = "waiting", label = "Waiting on customer")),
        PMListboxOptionEntry.Option(PMListboxOption(value = "solved", label = "Solved this week")),
    )

    private val columns = listOf(
        PMListboxOptionEntry.Option(PMListboxOption(value = "id", label = "Ticket number")),
        PMListboxOptionEntry.Option(PMListboxOption(value = "subject", label = "Subject")),
        PMListboxOptionEntry.Option(PMListboxOption(value = "requester", label = "Requester")),
        PMListboxOptionEntry.Option(PMListboxOption(value = "assignee", label = "Assignee")),
        PMListboxOptionEntry.Option(PMListboxOption(value = "status", label = "Status")),
        PMListboxOptionEntry.Option(PMListboxOption(value = "updated", label = "Last updated")),
    )

    private val grouped = listOf(
        PMListboxOptionEntry.Group(
            PMListboxOptionGroup(
                label = "Ticket",
                options = listOf(
                    PMListboxOption(value = "id", label = "Ticket number"),
                    PMListboxOption(value = "subject", label = "Subject"),
                    PMListboxOption(value = "status", label = "Status"),
                ),
            ),
        ),
        PMListboxOptionEntry.Group(
            PMListboxOptionGroup(
                label = "People",
                options = listOf(
                    PMListboxOption(value = "requester", label = "Requester"),
                    PMListboxOption(value = "assignee", label = "Assignee"),
                ),
            ),
        ),
    )

    private val described = listOf(
        PMListboxOptionEntry.Option(PMListboxOption("csv", "CSV", description = "One row per ticket, for a spreadsheet.")),
        PMListboxOptionEntry.Option(PMListboxOption("json", "JSON", description = "Every field, for another program.")),
        PMListboxOptionEntry.Option(PMListboxOption("pdf", "PDF", description = "A printed report.", disabled = true)),
    )

    private val regions = listOf(
        "Amsterdam", "Bangalore", "Cape Town", "Dublin", "Frankfurt", "Hong Kong", "Jakarta", "London",
        "Madrid", "Montreal", "Mumbai", "Oregon", "Paris", "São Paulo", "Seoul", "Singapore",
        "Stockholm", "Sydney", "Tokyo", "Zurich",
    ).map { PMListboxOptionEntry.Option(PMListboxOption(value = it.lowercase(), label = it)) }

    private val long = listOf(
        PMListboxOptionEntry.Option(
            PMListboxOption(value = "programme", label = "Customer support operations for Europe, the Middle East and Africa"),
        ),
        PMListboxOptionEntry.Option(
            PMListboxOption(
                value = "archive",
                label = "ticket-export-eu-west-1-production-customer-support-archive",
                description = "Holds the exports of the last twelve months, one unit for each region",
            ),
        ),
    )

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("one choice — nothing chosen", expect = mapOf("label" to view, "size" to "md", "selected" to "")) {
                PMListbox(ariaLabel = view, options = views)
            },
            PMStateEntry("one choice — an option chosen", expect = mapOf("selected" to "waiting")) {
                PMListbox(ariaLabel = view, defaultValue = PMChoiceValue.Single("waiting"), options = views)
            },
            PMStateEntry("several choices — nothing chosen", expect = mapOf("multiple" to "true", "selected" to "")) {
                PMListbox(ariaLabel = columnsLabel, multiple = true, options = columns)
            },
            PMStateEntry("several choices — three chosen", expect = mapOf("selected" to "id,subject,status")) {
                PMListbox(
                    ariaLabel = columnsLabel,
                    defaultValue = PMChoiceValue.Multiple(listOf("status", "id", "subject")),
                    multiple = true,
                    options = columns,
                )
            },
            PMStateEntry("groups", expect = mapOf("multiple" to "true", "selected" to "subject")) {
                PMListbox(
                    ariaLabel = columnsLabel,
                    defaultValue = PMChoiceValue.Multiple(listOf("subject")),
                    multiple = true,
                    options = grouped,
                )
            },
            PMStateEntry("descriptions and a disabled option", expect = mapOf("label" to "Format")) {
                PMListbox(ariaLabel = "Format", options = described)
            },
            PMStateEntry("a long list — the chosen option in view", expect = mapOf("selected" to "sydney")) {
                PMListbox(ariaLabel = "Region", defaultValue = PMChoiceValue.Single("sydney"), options = regions)
            },
            PMStateEntry(
                "empty",
                expect = mapOf("empty" to "true", "label" to columnsLabel, "value" to "No columns to add"),
            ) {
                PMListbox(
                    ariaLabel = columnsLabel,
                    messages = PMListboxMessages(empty = "No columns to add"),
                    multiple = true,
                    options = emptyList(),
                )
            },
            PMStateEntry("small", expect = mapOf("size" to "sm", "selected" to "mine")) {
                PMListbox(ariaLabel = view, defaultValue = PMChoiceValue.Single("mine"), options = views, size = PMControlSize.Sm)
            },
            PMStateEntry("large", expect = mapOf("size" to "lg", "selected" to "mine")) {
                PMListbox(ariaLabel = view, defaultValue = PMChoiceValue.Single("mine"), options = views, size = PMControlSize.Lg)
            },
            PMStateEntry("invalid", expect = mapOf("invalid" to "true")) {
                PMListbox(ariaLabel = columnsLabel, invalid = true, multiple = true, options = columns)
            },
            PMStateEntry("disabled", expect = mapOf("disabled" to "true", "selected" to "subject")) {
                PMListbox(
                    ariaLabel = columnsLabel,
                    defaultValue = PMChoiceValue.Multiple(listOf("subject")),
                    disabled = true,
                    multiple = true,
                    options = columns,
                )
            },
            PMStateEntry(
                "via FormField — the field label names the list",
                expect = mapOf("label" to columnsLabel, "required" to "true", "selected" to "id"),
            ) {
                CompositionLocalProvider(
                    LocalPMField provides PMFieldContext(label = columnsLabel, error = null, required = true, invalid = false),
                ) {
                    PMListbox(defaultValue = PMChoiceValue.Multiple(listOf("id")), multiple = true, options = columns)
                }
            },
            PMStateEntry("long labels at a narrow width", expect = mapOf("selected" to "archive")) {
                PMListbox(ariaLabel = "Unit", defaultValue = PMChoiceValue.Single("archive"), options = long)
            },
        )
}
