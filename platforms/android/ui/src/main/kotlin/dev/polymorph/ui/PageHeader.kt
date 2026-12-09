// PageHeader (`design/components/page-header.md`): the title, description and
// actions at the top of a working page. No size, variant or tone: the law keeps
// page headers alike. The title is the page's one top-level heading. The
// actions sit beside the text when both fit on one line, and wrap under it when
// they do not, as the web's wrapping row does; on a phone that is usually below.
// No border: the page body separates the header from what follows.
//
// The way back, with `backLabel` and `onBack` both given, is on a row of its
// own above the title and the actions, `space.2` above the title because it
// belongs to it, and first in reading order (`PMPageBack`). A page under a top
// app bar that draws the up arrow takes neither, and then the header is drawn
// as it is without them: the title is its first line.
//
// A page archetype that offers a refresh hands it to its header
// (`LocalPMPageRefresh`), and the title, the heading TalkBack reads first,
// carries TalkBack's action for it, named `refreshLabel`
// (`design/archetypes/list-page.md`, "Refreshing"). A header handed none, or
// drawn by itself, carries no action.
//
// The actions are the app's Buttons in an Inline: at most one solid, the rest
// outline or ghost (the hierarchy law, held by review).

package dev.polymorph.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.offset
import kotlin.math.max

object PMPageHeader : PMPageHeaderRendering {
    @Composable
    override fun Render(props: PMPageHeaderProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val actions = props.actions
        val beside = space.s5
        val under = space.s4
        val above = space.s2
        val backLabel = props.backLabel
        val onBack = props.onBack
        val back = backLabel != null && onBack != null
        val refresh = LocalPMPageRefresh.current

        Layout(
            content = {
                if (backLabel != null && onBack != null) PMPageBack(backLabel, onBack)
                Column(verticalArrangement = Arrangement.spacedBy(space.s2)) {
                    Text(
                        text = props.title,
                        style = theme.text.text2xl.textStyle,
                        color = theme.colors.textPrimary.color,
                        modifier = Modifier.semantics { heading() }.pmPageRefreshAction(refresh),
                    )
                    props.description?.let {
                        Text(
                            text = it,
                            style = theme.text.md.textStyle,
                            color = theme.colors.textSecondary.color,
                            // A line length, not a width: the recipe's multiple of the largest space step.
                            modifier = Modifier.widthIn(max = space.s10 * PMRecipe.pageHeaderMeasure),
                        )
                    }
                }
                if (actions != null) PMInline(gap = PMSpaceStep.S3, wrap = true) { actions() }
            },
            modifier = Modifier
                .pmMember("PageHeader", if (actions == null) emptyMap() else mapOf("actions" to "true"))
                .fillMaxWidth()
                // The room under the header, one step smaller in a header narrower than the
                // phone register's line (`page-header.md`, the root's padding).
                .layout { measurable, constraints ->
                    val narrow = constraints.hasBoundedWidth && constraints.maxWidth < (PMGeometry.rem * 30).roundToPx()
                    val room = (if (narrow) space.s5 else space.s6).roundToPx()
                    val placeable = measurable.measure(constraints.offset(vertical = -room))
                    layout(placeable.width, placeable.height + room) { placeable.placeRelative(0, 0) }
                },
        ) { measurables, constraints ->
            // Offered no width to fill (a parent asking for an intrinsic width, a horizontal
            // scroll), the header is as wide as its text and its actions side by side, and
            // no narrower than its way back.
            val bounded = constraints.hasBoundedWidth
            // The way back, when drawn, is the first child, and the text and the actions
            // are laid out under it as they are without it.
            val wayBack = if (back) measurables[0].measure(constraints.copy(minWidth = 0, minHeight = 0)) else null
            val top = if (wayBack != null) wayBack.height + above.roundToPx() else 0
            val parts = if (wayBack != null) measurables.drop(1) else measurables
            val least = max(constraints.minWidth, wayBack?.width ?: 0)
            val loose = constraints.copy(minWidth = 0, minHeight = 0).offset(vertical = -top)
            if (parts.size == 1) {
                val text = parts[0].measure(loose)
                val width = if (bounded) constraints.maxWidth else max(least, text.width)
                return@Layout layout(width, top + text.height) {
                    wayBack?.placeRelative(0, 0)
                    text.placeRelative(0, top)
                }
            }
            val gap = beside.roundToPx()
            val actionsWidth = parts[1].maxIntrinsicWidth(Constraints.Infinity)
            val textWidth = parts[0].maxIntrinsicWidth(Constraints.Infinity)
            val width = if (bounded) constraints.maxWidth else max(least, textWidth + gap + actionsWidth)
            if (textWidth + gap + actionsWidth <= width) {
                val text = parts[0].measure(loose.copy(maxWidth = width - gap - actionsWidth))
                val row = parts[1].measure(Constraints.fixedWidth(actionsWidth))
                layout(width, top + max(text.height, row.height)) {
                    wayBack?.placeRelative(0, 0)
                    text.placeRelative(0, top)
                    row.placeRelative(width - actionsWidth, top)
                }
            } else {
                val text = parts[0].measure(loose)
                val row = parts[1].measure(loose)
                val stacked = under.roundToPx()
                layout(width, top + text.height + stacked + row.height) {
                    wayBack?.placeRelative(0, 0)
                    text.placeRelative(0, top)
                    row.placeRelative(0, top + text.height + stacked)
                }
            }
        }
    }
}

/** PageHeader's states, from the spec's States table. */
object PageHeaderStates : PMStates {
    override val member = "PageHeader"

    private const val title = "Tickets"
    private const val long = "Customer escalations awaiting a reply from the billing team"
    private const val description = "Everything customers have asked, newest first."
    private const val create = "New ticket"
    private const val export = "Export"
    private const val back = "Back to projects"
    private const val oldest = "Everything customers have asked for, oldest first."

    @Composable
    private fun Actions() {
        PMButton(label = export, appearance = PMButtonAppearance.GhostNeutral)
        PMButton(icon = PMIconRole.Add, label = create)
    }

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("title only") { PMPageHeader(title = title) },
            PMStateEntry("with description") { PMPageHeader(description = description, title = title) },
            PMStateEntry("with actions", expect = mapOf("actions" to "true", "contains" to "Button")) {
                PMPageHeader(actions = { Actions() }, title = title)
            },
            PMStateEntry("full", expect = mapOf("actions" to "true")) {
                PMPageHeader(actions = { Actions() }, description = description, title = title)
            },
            PMStateEntry("long title and actions", expect = mapOf("actions" to "true")) {
                PMPageHeader(actions = { Actions() }, title = long)
            },
            // A page reached from another, in a frame that draws no way back of its own.
            PMStateEntry(
                "with a way back — the back above the title, before the h1",
                expect = mapOf("actions" to "true", "contains" to "Button[variant=ghost tone=neutral size=sm icon-only=]"),
            ) {
                PMPageHeader(actions = { Actions() }, backLabel = back, description = oldest, onBack = {}, title = title)
            },
        )
}
