// SettingsRow (`design/components/settings-row.md`): a label and a description
// beside one control, for settings screens. `PMSettingsRowGroup` is a section:
// its title is the overline heading (the section-heading recipe), and its rows
// share one Card-like surface, separated by rules that reach the surface's
// edges. No error surface: a setting applies at once and reports failure in a
// Toast; a screen that validates is a FormPage.
//
// A row is the label (`text.sm`, primary) over the description (`text.xs`,
// secondary, no wider than the recipe's measure), `space.1` apart, beside the
// control, `space.6` across, inside `space.4` and `space.6`. The control is
// centred on the row and never grows; the text column takes the room. When the
// room beside the control is less than the text column's basis, twice
// `space.9`, the control moves under the text, at its start, `space.3` below,
// and is at most the row's width, as the web's row wraps: a wide control or a
// large font scale stacks the row instead of squeezing the label to a letter a
// line.
//
// The row labels its control, as the web sets `aria-labelledby` on it: it
// hands the control its label through `LocalPMField` with `nameOnly`, so a
// Switch, Checkbox, Select or icon-only Button is named by the row's label and
// draws none of it, and the drawn label is not read again. A control that draws
// its own words (a Button's label, a Link's text, a Switch's or Checkbox's own
// `label`) keeps them as its name, so a person who speaks the words they see
// names it (WCAG 2.5.3); it reports so through `LocalPMFieldReport`, and the
// row's label is then read as a node of its own, the web's description. Android
// has no hint for a control, so the description is read as a node of its own
// too, as FormField's is.
//
// Each row in a group draws the rule above it; the group lifts its rows by one
// rule's thickness under the surface's clip, so the first row's rule is hidden
// and the surface's own border is the outer edge. A row on its own draws none.

package dev.polymorph.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.toUpperCase
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp

/** Whether a SettingsRow draws the rule above it: inside a group, where rows are separated. */
private val LocalRuledRows = compositionLocalOf { false }

object PMSettingsRow : PMSettingsRowRendering {
    @Composable
    override fun Render(props: PMSettingsRowProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val ruled = LocalRuledRows.current
        val field = PMFieldContext(label = props.label, error = null, required = false, invalid = false, nameOnly = true)
        // What the control reported: whether it keeps its own words as its name.
        var control by remember { mutableStateOf(PMFieldControl()) }

        Column(
            Modifier
                .pmMember("SettingsRow", if (props.description == null) emptyMap() else mapOf("described" to "true"))
                .semantics { isTraversalGroup = true }
                .fillMaxWidth(),
        ) {
            if (ruled) PMRule(theme.colors.borderSubtle)
            RowLayout(
                Modifier.fillMaxWidth().padding(horizontal = space.s6, vertical = space.s4),
                gap = space.s6,
                rowGap = space.s3,
                basis = space.s9 * PMRecipe.settingsRowTextBasis,
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(space.s1)) {
                    Text(
                        text = props.label,
                        style = theme.text.sm.textStyle,
                        color = theme.colors.textPrimary.color,
                        // The control speaks it, unless the control keeps its own words as its name.
                        modifier = if (control.ownName) Modifier else Modifier.semantics { hideFromAccessibility() },
                    )
                    props.description?.let {
                        Text(
                            text = it,
                            style = theme.text.xs.textStyle,
                            color = theme.colors.textSecondary.color,
                            modifier = Modifier.widthIn(max = space.s10 * PMRecipe.settingsRowMeasure),
                        )
                    }
                }
                // The control's own width, never more: a field that fills what it
                // is offered (a Select) would take the text column's room.
                Box {
                    CompositionLocalProvider(
                        LocalPMField provides field,
                        LocalPMFieldReport provides { reported -> if (reported != control) control = reported },
                    ) { props.control() }
                }
            }
        }
    }

    /**
     * The text column and the control: side by side, the control at its own
     * width at the end and both centred on the row, or, when the room beside
     * the control is less than `basis`, the control under the text at the
     * start, at most the row's width.
     */
    @Composable
    private fun RowLayout(modifier: Modifier, gap: Dp, rowGap: Dp, basis: Dp, content: @Composable () -> Unit) {
        Layout(content, modifier) { measurables, constraints ->
            val (text, control) = measurables
            val width = if (constraints.hasBoundedWidth) constraints.maxWidth else constraints.minWidth
            val across = gap.roundToPx()
            // The control's own width: what it asks for, never what it is offered.
            val natural = control.maxIntrinsicWidth(Constraints.Infinity).coerceAtMost(width)
            val stacked = width - natural - across < basis.roundToPx()
            val loose = constraints.copy(minWidth = 0, minHeight = 0)
            val controlPlaced = control.measure(loose.copy(maxWidth = natural))
            val textPlaced = text.measure(
                loose.copy(maxWidth = if (stacked) width else (width - natural - across).coerceAtLeast(0)),
            )
            val down = rowGap.roundToPx()
            val height = if (stacked) textPlaced.height + down + controlPlaced.height else maxOf(textPlaced.height, controlPlaced.height)
            layout(width, height) {
                if (stacked) {
                    textPlaced.placeRelative(0, 0)
                    controlPlaced.placeRelative(0, textPlaced.height + down)
                } else {
                    textPlaced.placeRelative(0, (height - textPlaced.height) / 2)
                    controlPlaced.placeRelative(width - controlPlaced.width, (height - controlPlaced.height) / 2)
                }
            }
        }
    }

    /** A section of settings: the overline title, then the rows on one surface. */
    @Composable
    override fun RenderGroup(props: PMSettingsRowGroupProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val shape = theme.rounded(theme.radius.surface)
        val hairline = PMGeometry.hairline

        Column(
            Modifier
                // The part's identity: the member's name with the part, as the
                // harness reads one identifier per root.
                .pmMember("SettingsRow", mapOf("part" to "group"))
                .semantics { isTraversalGroup = true }
                .fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(space.s2),
        ) {
            // The uppercase is drawn only: the title is spoken as written.
            Text(
                text = props.title.toUpperCase(LocaleList.current),
                style = theme.text.xs.textStyle,
                color = theme.colors.textSecondary.color,
                modifier = Modifier.semantics {
                    contentDescription = props.title
                    heading()
                },
            )
            Box(
                Modifier
                    .fillMaxWidth()
                    .pmShadow(theme.shadows.resting, shape)
                    .clip(shape)
                    .background(theme.colors.bgSurface.color)
                    .pmInsetShadow(theme.shadows.insetTop, shape)
                    .border(hairline, theme.colors.borderSubtle.color, shape),
            ) {
                Column(
                    Modifier
                        .fillMaxWidth()
                        // One rule's thickness up, so the first row's rule is under the clip.
                        .layout { measurable, constraints ->
                            val lift = hairline.roundToPx()
                            val placeable = measurable.measure(constraints)
                            layout(placeable.width, maxOf(0, placeable.height - lift)) { placeable.placeRelative(0, -lift) }
                        },
                ) {
                    CompositionLocalProvider(LocalRuledRows provides true) { props.children() }
                }
            }
        }
    }
}

/**
 * SettingsRow's states, from the spec: a group of three rows (a Switch, a
 * Select and a Button), a row without a description, a row on its own, and
 * two groups stacked.
 */
object SettingsRowStates : PMStates {
    override val member = "SettingsRow"

    private const val notifications = "Notifications"
    private const val email = "Email digests"
    private const val emailNote = "A summary of open tickets every morning."
    private const val mobile = "Mobile push"
    private const val digest = "Digest time"
    private const val export = "Export data"
    private const val exportNote = "A CSV of every ticket in this workspace."
    private const val download = "Download"
    private const val data = "Data"
    private const val retention = "Keep deleted tickets"

    private val times = listOf(
        PMSelectOptionEntry.Option(PMSelectOption(value = "7", label = "07:00")),
        PMSelectOptionEntry.Option(PMSelectOption(value = "9", label = "09:00")),
    )

    @Composable
    private fun Notifications() {
        PMSettingsRowGroup(title = notifications) {
            PMSettingsRow(control = { PMSwitch(defaultChecked = true) }, description = emailNote, label = email)
            PMSettingsRow(control = { PMSelect(defaultValue = "7", options = times, size = PMControlSize.Sm) }, label = digest)
            PMSettingsRow(
                control = { PMButton(label = download, size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineNeutral) },
                description = exportNote,
                label = export,
            )
        }
    }

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("row", expect = mapOf("described" to "true", "contains" to "Switch")) {
                PMSettingsRow(control = { PMSwitch(defaultChecked = true) }, description = emailNote, label = email)
            },
            PMStateEntry("row without description", expect = mapOf("contains" to "Switch")) {
                PMSettingsRow(control = { PMSwitch() }, label = mobile)
            },
            PMStateEntry("group of three rows — a Switch, a Select and a Button", expect = mapOf("part" to "group", "contains" to "SettingsRow,Switch,Select,Button")) {
                Notifications()
            },
            PMStateEntry("two groups stacked", expect = mapOf("part" to "group")) {
                Column(verticalArrangement = Arrangement.spacedBy(PM.theme.defaultDensity.spacing.s6)) {
                    Notifications()
                    PMSettingsRowGroup(title = data) {
                        PMSettingsRow(control = { PMCheckbox(defaultChecked = PMCheckedState.Checked) }, label = retention)
                    }
                }
            },
        )
}
