// VirtualList (`design/components/virtual-list.md`): a long list of items of
// one kind that composes only the rows on screen. It is Compose's `LazyColumn`,
// keyed by each item's id: the column composes a row as it scrolls into view,
// so a list of ten thousand costs what a list of thirty does, and the scroll,
// its fling and the rows' heights are the platform's. The list fills the box it
// is given and scrolls inside it; in a column with no height of its own it is
// as tall as its rows, and never taller than the window.
//
// A row is a List item (`PMListItem`) built from the item's fields: the
// leading mark `leading` draws, the title, the description and the meta, the
// same recipe and the same press. A row with an `href` follows it, through
// `onNavigate` or the composition's `LocalUriHandler`; a row of a list that
// takes `onSelect` is a Button that reports the row's id, and a link row
// reports it too before it follows; a row that is neither is read. The current
// row, an interactive one with `current`, is filled with the selected surface
// and is selected. A `border.subtle` hairline is drawn above every row but the
// first, because a row's neighbour may not be composed.
//
// When the last row is on screen, the list calls `onLoadMore`, while `hasMore`
// and not `loading`, once for each length of `items`. While `loading`, three
// placeholder rows follow the last row (Skeleton lines of `text.sm` at half the
// width over `text.xs` at three quarters, `space.3` and `space.4` inside,
// `space.2` apart, the large control height tall), and with no rows they are
// the list; they are hidden from TalkBack, and a polite live region says
// `messages.loading`, the web's status region. With no rows and nothing
// loading, the list draws `EmptyState` from `emptyState` in its place; with
// `emptyState` null it draws the empty list, because the page around it draws
// its own.
//
// TalkBack: the root is a group named by `label`, and the column is a list
// whose row count TalkBack reads; each row says its place in it, its index and
// the count, the web's `aria-posinset` and `aria-setsize`. TalkBack scrolls the
// column with its own gestures and composes each row as it arrives. Compose has
// no busy state; the root carries `loading` and `empty`, the web's
// `data-loading` and `data-empty`. Nothing moves on its own: no row slides in,
// and the scroll is the reader's.

package dev.polymorph.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

object PMVirtualList : PMVirtualListRendering {
    /** The key of the placeholder rows' item, which no item's id is. */
    private const val PLACEHOLDERS = "pm.virtual-list.placeholders"

    /** The placeholder rows drawn while rows load, as the web member draws them. */
    private const val PLACEHOLDER_ROWS = 3

    @Composable
    override fun Render(props: PMVirtualListProps) {
        val loading = props.loading ?: false
        val messages = props.messages ?: PMSpecDefault.strings.virtualListMessages
        val empty = !loading && props.items.isEmpty()
        val emptyState = props.emptyState
        val drawn = emptyState.takeIf { empty }
        val window = with(LocalDensity.current) { LocalWindowInfo.current.containerSize.height.toDp() }
        val state = rememberLazyListState()
        val attributes = buildMap {
            if (loading) put("loading", "true")
            if (drawn != null) put("empty", "true")
        }

        // More rows: once the last row is on screen, while there are more and
        // none load, once for each length of `items`.
        var asked by remember { mutableStateOf<Int?>(null) }
        val last = props.items.lastOrNull()?.id
        val endShown by remember(state, last) {
            derivedStateOf { last != null && state.layoutInfo.visibleItemsInfo.any { it.key == last } }
        }
        LaunchedEffect(endShown, props.hasMore, loading, props.items.size) {
            val more = props.onLoadMore
            if (endShown && props.hasMore == true && !loading && more != null && asked != props.items.size) {
                asked = props.items.size
                more()
            }
        }

        Box(
            Modifier
                .pmMember("VirtualList", attributes)
                .semantics {
                    contentDescription = props.label
                    isTraversalGroup = true
                }
                .fillMaxWidth(),
            propagateMinConstraints = true,
        ) {
            if (drawn != null) {
                Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    PMEmptyState(
                        title = drawn.title,
                        icon = drawn.icon,
                        headingLevel = drawn.headingLevel,
                        description = drawn.description,
                        action = drawn.action,
                        secondaryAction = drawn.secondaryAction,
                    )
                }
            } else {
                LazyColumn(state = state, modifier = Modifier.fillMaxWidth().heightIn(max = window)) {
                    itemsIndexed(props.items, key = { _, item -> item.id }) { index, item -> Row(props, item, index) }
                    if (loading) item(key = PLACEHOLDERS) { Placeholders(ruled = props.items.isNotEmpty()) }
                }
            }
            PMAnnouncement(if (loading) messages.loading else null)
        }
    }

    /** One row: the item's fields as a List item's, its place in the list, and the rule above it. */
    @Composable
    private fun Row(props: PMVirtualListProps, item: PMVirtualListItem, index: Int) {
        val pick = props.onSelect
        val leading = props.leading
        Column(
            Modifier.semantics {
                collectionItemInfo = CollectionItemInfo(rowIndex = index, rowSpan = 1, columnIndex = 0, columnSpan = 1)
            },
        ) {
            if (index > 0) PMRule(PM.theme.colors.borderSubtle)
            PMListItem(
                title = item.title,
                description = item.description,
                meta = item.meta,
                href = item.href,
                onNavigate = props.onNavigate,
                onSelect = pick?.let { { it(item.id) } },
                current = item.current,
                leading = leading?.let { mark -> @Composable { mark(item) } },
            )
        }
    }

    /** Three rows of placeholder lines, a title's over a description's, hidden from TalkBack. */
    @Composable
    private fun Placeholders(ruled: Boolean) {
        val theme = PM.theme
        val density = theme.defaultDensity
        val space = density.spacing
        Column(Modifier.fillMaxWidth().clearAndSetSemantics { hideFromAccessibility() }) {
            for (row in 0 until PLACEHOLDER_ROWS) {
                if (ruled || row > 0) PMRule(theme.colors.borderSubtle)
                Column(
                    Modifier
                        .fillMaxWidth()
                        .heightIn(min = density.controlHeight.lg.dp)
                        .padding(horizontal = space.s4, vertical = space.s3),
                    verticalArrangement = Arrangement.spacedBy(space.s2, Alignment.CenterVertically),
                ) {
                    PMSkeleton(textStep = PMSkeletonTextStep.Sm, width = PMSkeletonWidth.Half)
                    PMSkeleton(textStep = PMSkeletonTextStep.Xs, width = PMSkeletonWidth.ThreeQuarters)
                }
            }
        }
    }
}

/**
 * VirtualList's states, from the spec's States table. A list fills its box,
 * so each entry with more rows than a screen renders in a box four
 * `space.10`s tall, as the web fixture's harness is, and the narrow one in a
 * column three wide.
 */
object VirtualListStates : PMStates {
    override val member = "VirtualList"

    private val senders = listOf("Ada Okafor", "Bao Tran", "Carmen Ruiz", "Dev Patel", "Elif Sahin", "Femi Adeyemi")
    private val subjects = listOf(
        "Invoice 4821 is overdue",
        "Your export is ready to download",
        "Re: the quarterly review, with the numbers from finance and two questions about the forecast",
        "Shift swap for Saturday",
        "Welcome to the team",
        "Build 812 failed on main",
        "Contract renewal: three changes to the terms we agreed in March",
    )

    /** An inbox of `count` messages: a sender, a subject and how long ago it arrived. */
    private fun inbox(count: Int): List<PMVirtualListItem> = List(count) { at ->
        PMVirtualListItem(id = "m$at", title = senders[at % senders.size], description = subjects[at % subjects.size], meta = "${at % 59 + 1}m")
    }

    /** Records of an audit log, which are only read. */
    private val audit: List<PMVirtualListItem> = List(500) { at ->
        PMVirtualListItem(
            id = "a$at",
            title = "Role changed for ${senders[at % senders.size]}",
            description = if (at % 2 == 0) "Member to owner, by an administrator" else "Owner to member",
            meta = "14:${(at % 60).toString().padStart(2, '0')}",
        )
    }

    /** Rows whose heights differ: no description, one line, and a title that wraps. */
    private val uneven: List<PMVirtualListItem> = List(1000) { at ->
        PMVirtualListItem(
            id = "u$at",
            title = if (at % 5 == 0) "export-2026-eu-west-1-production-customer-support-archive-part-$at-of-1000" else "Result ${at + 1}",
            description = if (at % 3 == 0) null else subjects[at % subjects.size],
        )
    }

    private val empty = PMEmptyStateProps(title = "No messages", description = "Messages you receive will appear here.")

    /** The harness box's height and the narrow column's width, in multiples of `space.10`: the web fixture's. */
    private const val BOX = 4
    private const val NARROW = 3

    /** A box for the list to fill; narrow, the narrowest phone's column. */
    @Composable
    private fun Boxed(narrow: Boolean = false, content: @Composable () -> Unit) {
        val step = PM.theme.defaultDensity.spacing.s10
        Box(
            Modifier.then(if (narrow) Modifier.width(step * NARROW) else Modifier.fillMaxWidth()).height(step * BOX),
            propagateMinConstraints = true,
        ) { content() }
    }

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry(
                "an inbox — ten thousand rows that are picked, in a box",
                expect = mapOf("label" to "Inbox", "loading" to "", "empty" to "", "contains" to "List[part=item interactive=true],Avatar"),
            ) {
                Boxed {
                    PMVirtualList(
                        emptyState = empty,
                        items = inbox(10_000),
                        label = "Inbox",
                        leading = { PMAvatar(name = it.title) },
                        onSelect = {},
                    )
                }
            },
            PMStateEntry(
                "rows that navigate — the current one is marked",
                expect = mapOf("contains" to "List[part=item interactive=true current=true]"),
            ) {
                Boxed {
                    PMVirtualList(
                        emptyState = empty,
                        items = inbox(200).mapIndexed { at, item -> item.copy(href = "#${item.id}", current = at == 0) },
                        label = "Messages",
                    )
                }
            },
            PMStateEntry("rows that are read — a log of records", expect = mapOf("label" to "Audit log", "contains" to "List[part=item interactive=]")) {
                Boxed { PMVirtualList(emptyState = null, items = audit, label = "Audit log") }
            },
            PMStateEntry("rows of unequal height — measured as they are drawn", expect = mapOf("label" to "Search results")) {
                Boxed { PMVirtualList(emptyState = null, items = uneven, label = "Search results", onSelect = {}) }
            },
            PMStateEntry("loading more — placeholder rows after the last row", expect = mapOf("loading" to "true", "empty" to "")) {
                PMVirtualList(
                    emptyState = empty,
                    hasMore = true,
                    items = inbox(6),
                    label = "Inbox",
                    loading = true,
                    onLoadMore = {},
                    onSelect = {},
                )
            },
            PMStateEntry("loading — no rows yet", expect = mapOf("loading" to "true", "empty" to "")) {
                PMVirtualList(emptyState = empty, hasMore = true, items = emptyList(), label = "Inbox", loading = true)
            },
            PMStateEntry("empty — nothing to show", expect = mapOf("empty" to "true", "loading" to "", "contains" to "EmptyState")) {
                PMVirtualList(emptyState = empty, items = emptyList(), label = "Inbox")
            },
            PMStateEntry("narrow — a phone’s column", expect = mapOf("label" to "Inbox")) {
                Boxed(narrow = true) {
                    PMVirtualList(
                        emptyState = empty,
                        items = inbox(10_000),
                        label = "Inbox",
                        leading = { PMAvatar(name = it.title) },
                        onSelect = {},
                    )
                }
            },
        )
}
