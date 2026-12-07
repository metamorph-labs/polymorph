// NotificationCenter (`design/components/notification-center.md`), adapted on
// Android: the bell in a product's top bar, Button's icon-only ghost/neutral
// `notification` with its count on its corner, which opens the notifications
// in Material 3's modal bottom sheet (`PMBottomSheet`) at every width, as tall
// as the list up to the sheet's cap, with the platform's scrim, drag and back
// gesture. The app places the trigger among its top bar's actions, in
// AppShell's topbar.
//
// The count is `unreadCount` when it is given, and otherwise the number of
// items not `read`. It is Button's count, a Badge in its count form where
// Material puts a BadgedBox's badge: "99+" past 99, nothing at zero, and
// `messages.unread` as the trigger's name while something is unread; at zero
// the trigger is named by `label`.
//
// The sheet is the header (`label` as Heading level 2 at `md`, and, when
// `onReadAll` is given and something is unread, Button's ghost/accent `sm`
// command `messages.markAllRead`), a `border.subtle` hairline, and the body,
// the sheet's one scroll region (`PMOverlayBody`), its foot clear of the
// system bars. The body is a List named by `label`, a row per notification:
// the mark (the unread dot, Badge's accent dot whose words are
// `messages.unreadMark`, in a `space-3` slot that a read row keeps, then the
// author's Avatar at `md`, or the icon in a `space-7` `neutral.subtle` round
// well, `text.secondary`), the title, the description, the time as the row's
// meta, and, with `onRead`, the read control on an unread row (Button's
// ghost/neutral `sm` icon-only `confirm`, named `messages.markRead`) or its
// room on a read row, the hit target the control reserves, so the times stand
// in one column. A row with `href`
// follows it through `onNavigate` or the composition's `LocalUriHandler`;
// without one it is a Button with `onSelect`, and text otherwise. Opening a row
// calls `onSelect` with its id and closes the sheet; it does not call `onRead`.
// With `hasMore` and rows, a command under the list (`messages.more`,
// ghost/neutral `sm`) calls `onLoadMore`, and is busy while `loading`. With
// nothing loaded, `loading` draws three placeholder rows, one polite live node
// named by `messages.loading`, and with nothing loading, EmptyState with the
// `notification` icon and `messages.empty` at heading level 3.
//
// The header and the rows start at the List's edge, `space-4` in, so the
// heading stands over the marks; each row and the hairline cross the sheet.
// The sheet is a pane titled by `label`. A rise in the count after the member
// is composed is announced politely with `messages.unread`, unless it arrives
// as a load ends. `open` with `onOpenChange` is the controlled pair;
// `defaultOpen` opens it on its own. Compose has no busy state, so the body is
// not marked busy while a window loads.

package dev.polymorph.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

object PMNotificationCenter : PMNotificationCenterRendering {
    /** The placeholder rows drawn while the first window loads, as the web member draws them. */
    private const val PLACEHOLDER_ROWS = 3

    @Composable
    override fun Render(props: PMNotificationCenterProps) {
        var own by remember { mutableStateOf(props.defaultOpen ?: false) }
        val open = props.open ?: own
        val setOpen: (Boolean) -> Unit = { next ->
            own = next
            props.onOpenChange?.invoke(next)
        }
        val messages = props.messages ?: PMSpecDefault.strings.notificationCenterMessages
        val count = props.unreadCount?.toInt() ?: props.items.count { !it.read }
        val loading = props.loading ?: false
        val attributes = mapOf("state" to if (open) "open" else "closed")
        val panel = pmInSheet(attributes + ("part" to "panel"))

        // A rise in the count is announced, unless it arrives as a load ends.
        var said by remember { mutableStateOf<String?>(null) }
        var seen by remember { mutableStateOf(count to loading) }
        LaunchedEffect(count, loading) {
            val (before, wasLoading) = seen
            if (count > before && !wasLoading) {
                said = messages.unread(props.label, count.toDouble())
            } else if (count < before) {
                said = null
            }
            seen = count to loading
        }

        Box(Modifier.pmMember("NotificationCenter", attributes)) {
            PMButton(
                label = props.label,
                appearance = PMButtonAppearance.GhostNeutral,
                icon = PMIconRole.Notification,
                iconOnly = true,
                onClick = { setOpen(true) },
                expanded = open,
                count = PMButtonCount(value = count.toDouble(), label = messages.unread(props.label, count.toDouble())),
            )
            PMAnnouncement(said)
        }
        if (open) {
            PMBottomSheet(
                onDismiss = { setOpen(false) },
                modifier = Modifier.pmMember("NotificationCenter", panel),
            ) { Panel(props, messages, count) { setOpen(false) } }
        }
    }

    /** The header, the hairline and the body, which scrolls under the header. */
    @Composable
    private fun Panel(props: PMNotificationCenterProps, messages: PMNotificationCenterMessages, count: Int, close: () -> Unit) {
        val theme = PM.theme
        val density = theme.defaultDensity
        val space = density.spacing
        val loading = props.loading ?: false
        val readAll = props.onReadAll
        Column(
            Modifier
                .fillMaxWidth()
                .semantics { paneTitle = props.label }
                .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Bottom)),
        ) {
            Row(
                Modifier
                    .fillMaxWidth()
                    .heightIn(min = density.controlHeight.sm.dp)
                    .padding(start = space.s4, end = space.s4, bottom = space.s3),
                horizontalArrangement = Arrangement.spacedBy(space.s3),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.weight(1f)) { PMHeading(props.label, level = PMHeadingLevel.Level2, size = PMHeadingSize.Md) }
                if (readAll != null && count > 0) {
                    PMButton(
                        label = messages.markAllRead,
                        appearance = PMButtonAppearance.GhostAccent,
                        size = PMControlSize.Sm,
                        onClick = readAll,
                    )
                }
            }
            PMRule(theme.colors.borderSubtle)
            PMOverlayBody(Modifier.fillMaxWidth()) {
                Column(Modifier.fillMaxWidth()) {
                    when {
                        props.items.isNotEmpty() -> PMList(label = props.label) {
                            for (item in props.items) Item(props, messages, item, close)
                        }
                        loading -> Placeholders(messages.loading)
                        else -> PMEmptyState(
                            title = messages.empty,
                            icon = PMIconRole.Notification,
                            headingLevel = PMEmptyStateHeadingLevel.HeadingLevel3,
                        )
                    }
                    if (props.hasMore == true && props.items.isNotEmpty()) {
                        Box(Modifier.fillMaxWidth().padding(vertical = space.s2), contentAlignment = Alignment.Center) {
                            PMButton(
                                label = messages.more,
                                appearance = PMButtonAppearance.GhostNeutral,
                                size = PMControlSize.Sm,
                                loading = loading,
                                onClick = props.onLoadMore,
                            )
                        }
                    }
                }
            }
        }
    }

    /** One notification as a List item: opening it calls `onSelect` and closes the sheet. */
    @Composable
    private fun Item(props: PMNotificationCenterProps, messages: PMNotificationCenterMessages, item: PMNotificationItem, close: () -> Unit) {
        val select = props.onSelect
        val onRead = props.onRead
        val density = PM.theme.defaultDensity
        // The read control's room: the box it takes in the layout, which reserves the hit target.
        val room = maxOf(density.controlHeight.sm, density.hitTarget)
        PMListItem(
            title = item.title,
            description = item.description,
            meta = item.time,
            href = item.href,
            onNavigate = props.onNavigate,
            onSelect = if (item.href != null || select != null) {
                {
                    select?.invoke(item.id)
                    close()
                }
            } else {
                null
            },
            leading = { Mark(item, messages.unreadMark) },
            trailing = when {
                onRead == null -> null
                item.read -> {
                    { Spacer(Modifier.width(room.dp)) }
                }
                else -> {
                    {
                        PMButton(
                            label = messages.markRead,
                            appearance = PMButtonAppearance.GhostNeutral,
                            size = PMControlSize.Sm,
                            icon = PMIconRole.Confirm,
                            iconOnly = true,
                            onClick = { onRead(item.id) },
                        )
                    }
                }
            },
        )
    }

    /** A row's mark: the unread dot in its slot, then the author's Avatar, or the icon in its well. */
    @Composable
    private fun Mark(item: PMNotificationItem, words: String) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        Row(horizontalArrangement = Arrangement.spacedBy(space.s2), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.width(space.s3), contentAlignment = Alignment.Center) {
                if (!item.read) PMBadge(children = words, tone = PMBadgeTone.Accent, dot = true)
            }
            val author = item.author
            val icon = item.icon
            if (author != null) {
                PMAvatar(name = author, src = item.avatar, size = PMControlSize.Md)
            } else if (icon != null) {
                Box(
                    Modifier.size(space.s7).background(theme.colors.neutralSubtle.color, theme.rounded(theme.radius.pill)),
                    contentAlignment = Alignment.Center,
                ) { PMIconView(icon, PMControlSize.Md, tint = theme.colors.textSecondary.color) }
            }
        }
    }

    /**
     * Three rows of placeholders where the rows will be: a circle where the
     * avatars stand, past the dot's slot, and a title's and a description's
     * lines, one polite live node named by `messages.loading`.
     */
    @Composable
    private fun Placeholders(words: String) {
        val space = PM.theme.defaultDensity.spacing
        Column(
            Modifier
                .fillMaxWidth()
                .clearAndSetSemantics {
                    contentDescription = words
                    liveRegion = LiveRegionMode.Polite
                },
        ) {
            for (row in 0 until PLACEHOLDER_ROWS) {
                Row(
                    Modifier.fillMaxWidth().padding(start = space.s4 + space.s3 + space.s2, end = space.s4, top = space.s3, bottom = space.s3),
                    horizontalArrangement = Arrangement.spacedBy(space.s3),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    PMSkeleton(shape = PMSkeletonShape.Circle, size = PMSpaceStep.S7)
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(space.s1)) {
                        PMSkeleton(textStep = PMSkeletonTextStep.Sm)
                        PMSkeleton(textStep = PMSkeletonTextStep.Xs, width = PMSkeletonWidth.TwoThirds)
                    }
                }
            }
        }
    }
}

/**
 * NotificationCenter's states, from the spec's States table: the closed
 * trigger with its count, and the open sheet, each opened by `defaultOpen` in
 * its own window over the canvas.
 */
object NotificationCenterStates : PMStates {
    override val member = "NotificationCenter"

    private const val label = "Notifications"

    /** Four notifications, newest first: a mention, an assignment, a finished export, a comment. */
    private val items = listOf(
        PMNotificationItem(
            id = "mention",
            title = "Ada Okafor mentioned you in Billing",
            description = "“Can you check the March invoice before Friday?”",
            time = "2m",
            read = false,
            author = "Ada Okafor",
            href = "/notifications/mention",
        ),
        PMNotificationItem(
            id = "assigned",
            title = "Bao Tran assigned you a ticket",
            description = "Invoice shows the wrong currency",
            time = "1h",
            read = false,
            author = "Bao Tran",
            href = "/notifications/assigned",
        ),
        PMNotificationItem(
            id = "export",
            title = "Your export is ready",
            description = "tickets-march.csv, 2.4 MB",
            time = "3h",
            read = false,
            icon = PMIconRole.Download,
            href = "/notifications/export",
        ),
        PMNotificationItem(
            id = "comment",
            title = "Carmen Ruiz replied to your comment",
            time = "1d",
            read = true,
            author = "Carmen Ruiz",
            href = "/notifications/comment",
        ),
    )

    /** The mention and the export unread, so the open sheet shows read and unread rows together. */
    private val someRead = items.mapIndexed { at, item -> item.copy(read = at != 0 && at != 2) }

    private val allRead = items.map { it.copy(read = true) }

    /** The same notifications with no address: each row is picked. */
    private val picked = someRead.map { it.copy(href = null) }

    private val long = PMNotificationItem(
        id = "long",
        title = "ticket-export-2026-eu-west-1-production-customer-support-archive-part-0001-of-0042",
        description = "The export of every ticket in the production workspace finished, and the archive is split into forty-two parts.",
        time = "5m",
        read = false,
        icon = PMIconRole.Download,
        href = "/notifications/long",
    )

    /** The member with every handler, the rows' links going to the app's router. */
    @Composable
    private fun Center(
        items: List<PMNotificationItem>,
        open: Boolean = false,
        unreadCount: Double? = null,
        reads: Boolean = true,
        loading: Boolean? = null,
        hasMore: Boolean? = null,
    ) {
        PMFixturePhone {
            PMNotificationCenter(
                defaultOpen = open,
                hasMore = hasMore,
                items = items,
                label = label,
                loading = loading,
                onLoadMore = if (hasMore == true) ({}) else null,
                onNavigate = {},
                onRead = if (reads) ({ _ -> }) else null,
                onReadAll = if (reads) ({}) else null,
                onSelect = {},
                unreadCount = unreadCount,
            )
        }
    }

    private val opened = mapOf("state" to "open", "presentation" to "sheet", "contains" to "Button[expanded=true]")

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("closed", expect = mapOf("state" to "closed", "contains" to "Button[count=3 expanded=false]")) { Center(items) },
            PMStateEntry("open — links, two read controls", expect = opened) { Center(someRead, open = true) },
            PMStateEntry(
                "everything read — no read-all, no read control",
                expect = mapOf("state" to "open", "presentation" to "sheet", "contains" to "Button[count= expanded=true]"),
            ) { Center(allRead, open = true) },
            PMStateEntry(
                "more unread than loaded — the count reads 99+",
                expect = mapOf("state" to "closed", "contains" to "Button[count=99+]"),
            ) { Center(items, unreadCount = 128.0) },
            PMStateEntry("picked rows — the titles are buttons", expect = opened) { Center(picked, open = true) },
            PMStateEntry("no read controls — the dots only", expect = opened) { Center(someRead, open = true, reads = false) },
            PMStateEntry("empty", expect = opened) { Center(emptyList(), open = true) },
            PMStateEntry("loading — the placeholder rows", expect = opened) { Center(emptyList(), open = true, loading = true) },
            PMStateEntry("a list with more to load — the more command", expect = opened) { Center(someRead, open = true, hasMore = true) },
            PMStateEntry("the next window loading — the more command is busy", expect = opened) {
                Center(someRead, open = true, loading = true, hasMore = true)
            },
            PMStateEntry("long words — they wrap", expect = opened) { Center(listOf(long) + someRead, open = true) },
        )
}
