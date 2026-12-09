// ConversationPage (`design/archetypes/conversation-page.md`): the
// conversation screen. It fills the region that holds it rather than scrolling
// down it: the page header at the top, the composer at the foot, and the
// thread taking the room between them, so the thread scrolls in its own box
// and the composer stays put. The page column is fifteen of the largest space
// step wide at most (`PMRecipe.conversationPageMeasure`), with the page insets
// (one step smaller below 40rem) and `space.5` between the header and the
// body.
//
// In a window of Material's compact height, under 30rem (a phone held
// sideways), a header and a composer at full height leave the thread no line.
// There the header and the room under it fold away as the thread scrolls, as
// Material's top app bar does with its enter-always behaviour: a drag toward
// newer turns folds it before the thread moves, a drag toward older ones
// unfolds it first, and focus that moves into it unfolds it. The page opens
// with it folded. In a window of regular height the header stays at the top.
//
// The conversation is the thread over the composer, `space.4` apart; the
// composer is ChatThread's column measure, eight of the largest space step
// (`PMRecipe.conversationComposerMeasure`), centred under the turns. The aside
// takes one of two forms by the page's own width, as the web's does:
//
// - **From 48rem**: SplitPane's split, the conversation the start pane and the
//   aside the end pane, `space.2` off the seam, at 58 to 42, with floors of
//   320dp for the thread and 280dp for the aside: the web's numbers, read from
//   its source into `PMRecipe`. The page has measured its room, so it asks
//   SplitPane for the split whatever the window's width class.
// - **Below 48rem** (a phone): the thread keeps the whole width, and the
//   header's actions gain an outline/neutral/sm Button with the `artifact`
//   glyph, named `asideLabel`, that opens the aside in Drawer, the web's
//   container for it: from the end at `lg`, titled `asideLabel`, which on a
//   phone is Drawer's sheet. An aside that arrives after the page is drawn
//   opens the drawer, and one the page is drawn with waits behind the toggle.
//   Widening the page closes it.
//
// The load status (`design/native/screen-contract.md`): the header renders in
// every state. `loading` draws Skeleton turns in the thread's place and
// disables the composer (`LocalPMEnabled`); `failed` puts a danger Alert above
// the composer, with `onRetry` when it is set, and the thread stays; `empty` is
// `ready`, because a thread with no turns draws its own empty state.
//
// `asideLabel` names the split's separator, the toggle and the drawer. The web
// requires it with `aside`; the contract cannot pair two optional props, so a
// page given an aside without one names it by its title. The root carries
// `aside=split|drawer` while an aside is given.
//
// The header draws the way back above the title with `backLabel` and `onBack`:
// a conversation reached from the list of them, in a frame that draws no way
// back. The page takes no refresh: the thread arrives as it is written.

package dev.polymorph.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt

object PMConversationPage : PMConversationPageRendering {
    @Composable
    override fun Render(props: PMConversationPageProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val status = props.loadStatus
        val aside = props.aside
        val name = props.asideLabel ?: props.title
        var drawer by remember { mutableStateOf(false) }

        BoxWithConstraints(
            Modifier
                .fillMaxSize()
                .background(theme.colors.bgApp.color),
        ) {
            val page = minOf(maxWidth, space.s10 * PMRecipe.conversationPageMeasure)
            val narrow = page < PMRecipe.pageNarrowBelow
            val split = aside != null && page >= PMRecipe.conversationOneColumnBelow
            // Widening the page closes the drawer.
            LaunchedEffect(split) { if (split) drawer = false }
            // An aside that arrives after the page is drawn, below the breakpoint, opens its
            // drawer; one the page is drawn with waits behind its toggle.
            val given = aside != null
            var hadAside by remember { mutableStateOf(given) }
            LaunchedEffect(given) {
                if (given && !hadAside && !split) drawer = true
                hadAside = given
            }
            val attributes = buildMap {
                put("status", status.kind)
                if (aside != null) put("aside", if (split) "split" else "drawer")
            }
            // A window of Material's compact height (a phone held sideways): the header folds
            // away as the thread scrolls, and the page opens with it folded.
            val density = LocalDensity.current
            val short = with(density) { LocalWindowInfo.current.containerSize.height.toDp() }.let { it > 0.dp && it < PMGeometry.rem * 30 }
            val fold = remember { PMHeaderFold() }
            fold.enabled = short
            Column(
                Modifier
                    .pmMember("ConversationPage", attributes)
                    .align(Alignment.TopCenter)
                    .widthIn(max = space.s10 * PMRecipe.conversationPageMeasure)
                    .fillMaxSize()
                    .padding(horizontal = if (narrow) space.s6 else space.s7, vertical = if (narrow) space.s5 else space.s6)
                    .nestedScroll(fold),
            ) {
                val actions = props.actions
                val toggle = aside != null && !split
                Box(
                    Modifier
                        .clipToBounds()
                        .layout { measurable, constraints ->
                            val placeable = measurable.measure(constraints.copy(minHeight = 0, maxHeight = Constraints.Infinity))
                            val shown = (placeable.height - fold.hidden).roundToInt().coerceIn(0, placeable.height)
                            layout(placeable.width, shown) { placeable.placeRelative(0, shown - placeable.height) }
                        },
                ) {
                    // Focus that moves into a folded header, the way back or an action, unfolds it.
                    Box(
                        Modifier
                            .onFocusChanged { if (it.hasFocus) fold.unfold() }
                            .onSizeChanged { fold.measured(it.height) }
                            .padding(bottom = space.s5),
                    ) {
                        PMPageHeader(
                            actions = if (actions != null || toggle) ({
                                actions?.invoke()
                                if (toggle) {
                                    PMButton(
                                        icon = PMIconRole.Artifact,
                                        label = name,
                                        onClick = { drawer = true },
                                        size = PMControlSize.Sm,
                                        appearance = PMButtonAppearance.OutlineNeutral,
                                    )
                                }
                            }) else null,
                            backLabel = props.backLabel,
                            description = props.description,
                            onBack = props.onBack,
                            title = props.title,
                        )
                    }
                }
                Box(Modifier.weight(1f).fillMaxWidth()) {
                    if (split) {
                        CompositionLocalProvider(LocalPMSplitPaneLayout provides PMSplitPaneLayout.Split) {
                            PMSplitPane(
                                defaultRatio = props.defaultRatio ?: PMRecipe.conversationThreadShare.toDouble(),
                                end = { Box(Modifier.fillMaxSize().padding(start = space.s2)) { aside() } },
                                endMin = PMRecipe.conversationAsideMin.value.toDouble(),
                                label = name,
                                onCommit = props.onCommit,
                                start = { Conversation(props) },
                                startMin = PMRecipe.conversationThreadMin.value.toDouble(),
                            )
                        }
                    } else {
                        Conversation(props)
                    }
                }
            }
            if (aside != null && !split) {
                PMDrawer(
                    onOpenChange = { drawer = it },
                    open = drawer,
                    side = PMDrawerSide.End,
                    size = PMControlSize.Lg,
                    title = name,
                ) { Box(Modifier.fillMaxSize()) { aside() } }
            }
        }
    }

    /** The thread over the composer; Skeleton turns while loading, the failure above the composer. */
    @Composable
    private fun Conversation(props: PMConversationPageProps) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        val status = props.loadStatus
        // Above the keyboard: an app drawn edge to edge is not resized for it,
        // so the composer would sit under it. Insets a parent has already
        // consumed are not applied twice.
        Column(Modifier.fillMaxSize().imePadding(), verticalArrangement = Arrangement.spacedBy(space.s4)) {
            Box(Modifier.weight(1f).fillMaxWidth()) {
                if (status == PMLoadStatus.Loading) {
                    Column(
                        Modifier.fillMaxWidth().padding(space.s5),
                        verticalArrangement = Arrangement.spacedBy(space.s6),
                    ) { repeat(TURNS) { turn -> SkeletonTurn(if (turn == 0) PMSpecDefault.strings.loading else null) } }
                } else {
                    props.thread()
                }
            }
            if (status is PMLoadStatus.Failed) {
                Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    Box(Modifier.widthIn(max = space.s10 * PMRecipe.conversationComposerMeasure)) {
                        PMPageFailure(status.message, props.onRetry)
                    }
                }
            }
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                Box(Modifier.widthIn(max = space.s10 * PMRecipe.conversationComposerMeasure).fillMaxWidth()) {
                    CompositionLocalProvider(LocalPMEnabled provides (LocalPMEnabled.current && status != PMLoadStatus.Loading)) {
                        props.composer()
                    }
                }
            }
        }
    }

    /** A turn standing in while the thread loads: the mark's circle beside two lines, the first named "Loading". */
    @Composable
    private fun SkeletonTurn(label: String?) {
        val theme = PM.theme
        val space = theme.defaultDensity.spacing
        Row(horizontalArrangement = Arrangement.spacedBy(space.s3)) {
            PMSkeleton(shape = PMSkeletonShape.Circle, size = PMSpaceStep.S7)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(space.s2)) {
                PMSkeleton(label = label, textStep = PMSkeletonTextStep.Sm, width = PMSkeletonWidth.Width8)
                PMSkeleton(textStep = PMSkeletonTextStep.Md)
            }
        }
    }

    /** How many turns the loading thread draws. */
    private const val TURNS = 3
}

/**
 * How much of ConversationPage's header is folded away, in pixels: none in a
 * window of regular height. In one of compact height the header, with the
 * room under it, folds as the thread scrolls, as Material's top app bar does
 * with its enter-always behaviour: a drag toward newer turns folds it before
 * the thread moves, and a drag toward older ones unfolds it first. The page
 * opens with it folded, because a header and a composer at full height leave
 * the thread no line; a drag toward older turns brings it back.
 */
private class PMHeaderFold : NestedScrollConnection {
    var enabled by mutableStateOf(false)
    private var height by mutableIntStateOf(0)
    private var folded by mutableFloatStateOf(0f)
    private var opened = false

    /** The pixels folded away now: none unless the window is short. */
    val hidden: Float get() = if (enabled) folded.coerceIn(0f, height.toFloat()) else 0f

    /** The header's height with its room; the first one a short page measures opens it folded. */
    fun measured(value: Int) {
        height = value
        if (!opened && enabled && value > 0) {
            opened = true
            folded = value.toFloat()
        }
    }

    /** Shows the whole header. */
    fun unfold() {
        folded = 0f
    }

    override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
        if (!enabled || height == 0) return Offset.Zero
        val before = folded.coerceIn(0f, height.toFloat())
        folded = (before - available.y).coerceIn(0f, height.toFloat())
        return Offset(0f, before - folded)
    }
}

/**
 * ConversationPage's states: the four load states over a conversation, an
 * aside on a phone (the toggle in the header) and on a tablet (the split), and
 * an empty thread. Each names what its body holds (`contains`).
 */
object ConversationPageStates : PMStates {
    override val member = "ConversationPage"

    private const val title = "Webhook retries"
    private const val description = "Ask about deliveries, keys and backoff."
    private const val failure = "The conversation could not be loaded."
    private const val artifact = "Artifact"
    private const val label = "Conversation"
    private const val back = "Back to conversations"
    private const val first = "Why did the webhook retry twice last night?"
    private const val second = "The receiver answered the first delivery with a **429**, so the retry carried the same key and was refused."
    private const val code = "export function retry(key: string) {\n  return send(key, { attempts: 5 })\n}"

    /** The tablet entry's height, in multiples of `space.10`. */
    private const val TABLET = 8

    @Composable
    private fun Thread() {
        PMChatThread(label = label) {
            PMChatMessage(author = "Rowan Ellis", role = PMChatMessageRole.User) { Text(first) }
            PMChatMessage(author = "Relay", role = PMChatMessageRole.Assistant) { PMMarkdown(children = second) }
        }
    }

    @Composable
    private fun Composer() {
        PMPromptInput(label = "Message Relay", onSubmit = {}, placeholder = "Ask about a ticket…")
    }

    @Composable
    private fun Aside() {
        PMArtifactPane(kind = PMArtifactPaneKind.Code, title = "retry.ts") { PMCodeBlock(children = code) }
    }

    @Composable
    private fun Page(status: PMLoadStatus, aside: Boolean = false, empty: Boolean = false, wayBack: Boolean = false) {
        PMFixturePhone {
            PMConversationPage(
                loadStatus = status,
                onRetry = {},
                actions = if (wayBack) null else ({ PMButton(icon = PMIconRole.Add, iconOnly = true, label = "New conversation", size = PMControlSize.Sm, appearance = PMButtonAppearance.GhostNeutral) }),
                aside = if (aside) ({ Aside() }) else null,
                asideLabel = if (aside) artifact else null,
                backLabel = if (wayBack) back else null,
                composer = { Composer() },
                description = if (wayBack) null else description,
                onBack = if (wayBack) ({}) else null,
                thread = {
                    if (empty) {
                        PMChatThread(empty = { PMEmptyState(title = "Start a conversation") }, label = label)
                    } else {
                        Thread()
                    }
                },
                title = title,
            )
        }
    }

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("ready — a conversation", expect = mapOf("status" to "ready", "contains" to "PageHeader,ChatThread,PromptInput")) {
                Page(PMLoadStatus.Ready)
            },
            PMStateEntry("loading — Skeleton turns, the composer disabled", expect = mapOf("status" to "loading", "contains" to "Skeleton,PromptInput")) {
                Page(PMLoadStatus.Loading)
            },
            PMStateEntry("empty — the thread's own empty state", expect = mapOf("status" to "empty", "contains" to "EmptyState")) {
                Page(PMLoadStatus.Empty, empty = true)
            },
            PMStateEntry("failed — the Alert above the composer, the thread kept", expect = mapOf("status" to "failed", "contains" to "Alert,ChatThread,PromptInput")) {
                Page(PMLoadStatus.Failed(failure))
            },
            PMStateEntry("with an aside, on a phone — the toggle in the header", expect = mapOf("aside" to "drawer", "contains" to "Button")) {
                Page(PMLoadStatus.Ready, aside = true)
            },
            PMStateEntry("with an aside, on a tablet — the split", expect = mapOf("aside" to "split", "contains" to "SplitPane,ArtifactPane")) {
                PMFixtureWidth(PMGeometry.compactWidth * 2) {
                    Box(Modifier.fillMaxWidth().height(PM.theme.defaultDensity.spacing.s10 * TABLET)) { Page(PMLoadStatus.Ready, aside = true) }
                }
            },
            // A conversation reached from the list of them, in a frame that draws no way back.
            PMStateEntry(
                "a way back — the back above the title, before the h1",
                expect = mapOf("status" to "ready", "contains" to "Button[variant=ghost tone=neutral size=sm icon-only=],ChatThread,PromptInput"),
            ) { Page(PMLoadStatus.Ready, wayBack = true) },
        )
}
