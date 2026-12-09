package dev.polymorph.ui

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotFocused
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipeDown
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.test.v2.runDesktopComposeUiTest
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * What the page archetypes do when a person moves through them, on the JVM
 * target: MasterDetailPage's way back and where it moves focus
 * (`master-detail-page.md`, "Behaviour"), the way back every page's header
 * draws (`page-header.md`, "The way back"), the refresh the data pages offer
 * (`list-page.md`, "Refreshing"), and the pages' parts measured with no width
 * to fill.
 */
@OptIn(ExperimentalTestApi::class)
class PageBehaviourTest {
    /** The node whose identity is `name`, with each of `attributes`. */
    private fun member(name: String, vararg attributes: Pair<String, String>) = SemanticsMatcher("member $name") { node ->
        val member = node.config.getOrNull(PMMemberKey) ?: return@SemanticsMatcher false
        member.name == name && attributes.all { (key, value) -> member.attributes[key] == value }
    }

    /** The first node whose identity is `name`: the archetype's root. */
    private fun ComposeUiTest.root(name: String): PMMember =
        onAllNodes(member(name)).fetchSemanticsNodes().first().config[PMMemberKey]

    /** A Button named `label`. */
    private fun button(label: String) = member("Button") and hasContentDescription(label)

    /** A node that offers TalkBack the action named `label`. */
    private fun offering(label: String) = SemanticsMatcher("an action named $label") { node ->
        node.config.getOrNull(SemanticsActions.CustomActions)?.any { it.label == label } == true
    }

    /** The page's title, the heading TalkBack reads first, offering the action named `label`. */
    private fun titleOffering(title: String, label: String) = offering(label) and isHeading() and hasText(title)

    /** Every node that offers TalkBack any action of its own. */
    private fun ComposeUiTest.withActions(): List<SemanticsNode> =
        onAllNodes(SemanticsMatcher("an action") { it.config.getOrNull(SemanticsActions.CustomActions) != null })
            .fetchSemanticsNodes()

    /** Runs the action named `label` on this node, as TalkBack does. */
    private fun SemanticsNodeInteraction.act(label: String) {
        val node = fetchSemanticsNode()
        assertTrue(node.config[SemanticsActions.CustomActions].first { it.label == label }.action(), "the action ran")
    }

    /** A list item, by its title: the node a press on it reaches. */
    private fun item(title: String) = hasText(title) and hasClickAction()

    private val phone = 360.dp
    private val tablet = 1000.dp

    /** A support inbox `width` wide: two tickets, and the second's detail while `selected`. */
    @Composable
    private fun Inbox(width: Dp, selected: Boolean, onBack: () -> Unit) {
        Harness.Scene(Harness.passes.first()) {
            Box(Modifier.requiredSize(width, 640.dp)) {
                PMMasterDetailPage(
                    loadStatus = PMLoadStatus.Ready,
                    backLabel = "All tickets",
                    detail = if (selected) ({ PMHeading(children = "Refund for a duplicate charge") }) else null,
                    emptyState = PMEmptyStateProps(title = "No ticket selected"),
                    list = {
                        PMList(label = "Tickets") {
                            PMListItem(onSelect = {}, title = "Login loop")
                            PMListItem(current = selected, onSelect = {}, title = "Refund")
                        }
                    },
                    listLabel = "Tickets",
                    onBack = onBack,
                    title = "Support",
                )
            }
        }
    }

    /**
     * On a phone the detail is drawn alone under the way back, which calls
     * `onBack`; the list is out of the tree meanwhile and returns after it.
     */
    @Test
    fun aNarrowPageDrawsTheDetailAloneAndTheWayBackCallsOnBack() = runComposeUiTest {
        var selected by mutableStateOf(true)
        var backs = 0
        setContent {
            Inbox(phone, selected) {
                backs += 1
                selected = false
            }
        }
        onNode(member("MasterDetailPage", "layout" to "single", "pane" to "detail")).assertExists()
        assertTrue(onAllNodes(item("Login loop")).fetchSemanticsNodes().isEmpty(), "the list is drawn beside the detail on a phone")
        onNode(member("Button") and hasContentDescription("All tickets")).performSemanticsAction(SemanticsActions.OnClick)
        waitForIdle()
        assertEquals(1, backs, "the way back calls onBack once")
        onNode(member("MasterDetailPage", "layout" to "single", "pane" to "list")).assertExists()
        onNode(item("Login loop")).assertExists()
    }

    /**
     * On a phone, a pick moves focus from the list to the way back, because
     * the list is no longer drawn, and the way back moves it into the list.
     */
    @Test
    fun aNarrowPageMovesFocusToTheWayBackAndBackToTheList() = runComposeUiTest {
        var selected by mutableStateOf(false)
        setContent { Inbox(phone, selected) { selected = false } }
        onNode(item("Refund")).requestFocus()
        onNode(item("Refund")).assertIsFocused()
        selected = true
        waitForIdle()
        onNode(member("Button") and hasContentDescription("All tickets")).assertIsFocused()
        onNode(member("Button") and hasContentDescription("All tickets")).performSemanticsAction(SemanticsActions.OnClick)
        waitForIdle()
        onNode(item("Login loop")).assertIsFocused()
    }

    /** Beside the list, a pick moves no focus: the reader's place in the list stays. */
    @Test
    fun aSplitPageKeepsFocusInTheListWhenAnItemIsPicked() = runComposeUiTest {
        var selected by mutableStateOf(false)
        setContent { Inbox(tablet, selected) { selected = false } }
        onNode(member("MasterDetailPage", "layout" to "split")).assertExists()
        onNode(item("Refund")).requestFocus()
        selected = true
        waitForIdle()
        onNode(hasText("Refund for a duplicate charge")).assertExists()
        onNode(item("Refund")).assertIsFocused()
        onNode(item("Login loop")).assertIsNotFocused()
    }

    /**
     * The two parents that offer no width to fill: a row that asks each child for its intrinsic
     * width, and a horizontal scroll, which measures its content with no bound.
     */
    @Composable
    private fun Unbounded(scrolls: Boolean, content: @Composable () -> Unit) {
        Harness.Scene(Harness.passes.first()) {
            if (scrolls) Row(Modifier.horizontalScroll(rememberScrollState())) { content() }
            else Row(Modifier.width(IntrinsicSize.Max)) { content() }
        }
    }

    /**
     * A PageHeader offered no width to fill is as wide as its title and its actions side by side,
     * with a title alone and with actions, under either parent.
     */
    @Test
    fun aPageHeaderIsMeasuredWithoutAWidthToFill() {
        for (scrolls in listOf(false, true)) {
            runComposeUiTest {
                setContent {
                    Unbounded(scrolls) {
                        androidx.compose.foundation.layout.Column {
                            PMPageHeader(title = "Tickets")
                            PMPageHeader(actions = { PMButton(label = "New ticket") }, title = "Customers")
                        }
                    }
                }
                waitForIdle()
                onNode(hasText("Tickets")).assertExists()
                onNode(hasText("Customers")).assertExists()
                onNode(member("Button") and hasContentDescription("New ticket")).assertExists()
            }
        }
    }

    /**
     * DetailPage draws its back Button only with `backLabel` and `onBack`; a page under a top
     * app bar that draws the up arrow takes neither, and then draws no second way back
     * (`detail-page.md`, "The way back").
     */
    @Test
    fun aDetailPageDrawsItsWayBackOnlyWithItsNameAndItsAction() = runComposeUiTest {
        var given by mutableStateOf(true)
        var backs = 0
        setContent {
            Harness.Scene(Harness.passes.first()) {
                PMDetailPage(
                    loadStatus = PMLoadStatus.Ready,
                    backLabel = if (given) "Customers" else null,
                    onBack = if (given) ({ backs += 1 }) else null,
                    title = "Northwind Traders",
                ) { Text("The account.") }
            }
        }
        onNode(member("Button") and hasContentDescription("Customers")).performSemanticsAction(SemanticsActions.OnClick)
        waitForIdle()
        assertEquals(1, backs, "the way back calls onBack once")
        given = false
        waitForIdle()
        onNode(hasText("Northwind Traders")).assertExists()
        assertTrue(onAllNodes(member("Button")).fetchSemanticsNodes().isEmpty(), "a page with no way back draws a Button")
    }

    /**
     * A DetailPage whose parent asks for its intrinsic width: its header (the title and the
     * actions) and its regions (the body and the aside) are measured with no width to fill.
     */
    @Test
    fun aDetailPageIsMeasuredWithoutAWidthToFill() = runComposeUiTest {
        setContent {
            Unbounded(scrolls = false) {
                PMDetailPage(
                    loadStatus = PMLoadStatus.Ready,
                    actions = { PMButton(label = "Reply") },
                    aside = { Text("Assigned to Ada") },
                    backLabel = "Tickets",
                    onBack = {},
                    title = "Refund for a duplicate charge",
                ) { Text("Charged twice in March.") }
            }
        }
        waitForIdle()
        onNode(member("DetailPage", "status" to "ready")).assertExists()
        onNode(hasText("Refund for a duplicate charge")).assertExists()
        onNode(member("Button") and hasContentDescription("Reply")).assertExists()
        onNode(hasText("Assigned to Ada")).assertExists()
    }

    /* The way back ---------------------------------------------------------- */

    /** A phone's page, 360 by 800, under the default pairing. */
    @Composable
    private fun Phone(content: @Composable () -> Unit) {
        Harness.Scene(Harness.passes.first()) { Box(Modifier.requiredSize(phone, 800.dp)) { content() } }
    }

    /**
     * PageHeader draws its way back only with `backLabel` and `onBack` both, first in the
     * header, above the title; the Button calls `onBack`. With one of the two, or neither, the
     * header is drawn as it is without them: the same size, the same nodes, the title first.
     */
    @Test
    fun aPageHeaderDrawsItsWayBackOnlyWithItsNameAndItsAction() = runComposeUiTest {
        var label by mutableStateOf<String?>(null)
        var action by mutableStateOf<(() -> Unit)?>(null)
        var backs = 0
        setContent {
            Phone {
                PMPageHeader(
                    actions = { PMButton(label = "Export", appearance = PMButtonAppearance.GhostNeutral) },
                    backLabel = label,
                    description = "Everything customers have asked for, oldest first.",
                    onBack = action,
                    title = "Tickets",
                )
            }
        }
        fun header() = onNode(member("PageHeader")).fetchSemanticsNode()
        fun title() = onNode(hasText("Tickets")).fetchSemanticsNode()
        waitForIdle()
        val plain = header().size
        val plainTitle = title().positionInRoot
        val plainNodes = header().children.size

        for ((name, onBack) in listOf<Pair<String?, (() -> Unit)?>>("Back to projects" to null, null to { backs += 1 })) {
            label = name
            action = onBack
            waitForIdle()
            assertTrue(onAllNodes(button("Back to projects")).fetchSemanticsNodes().isEmpty(), "one of the two draws a way back")
            assertEquals(plain, header().size, "one of the two changes the header's size")
            assertEquals(plainTitle, title().positionInRoot, "one of the two moves the title")
            assertEquals(plainNodes, header().children.size, "one of the two adds a node")
        }

        label = "Back to projects"
        action = { backs += 1 }
        waitForIdle()
        val first = header().children.first().config.getOrNull(PMMemberKey)
        assertEquals("Button", first?.name, "the way back is not first in the header")
        val back = onNode(button("Back to projects")).fetchSemanticsNode()
        assertTrue(back.boundsInRoot.bottom <= title().boundsInRoot.top, "the way back is not above the title")
        assertTrue(header().size.height > plain.height, "the way back takes no room")
        onNode(button("Back to projects")).performSemanticsAction(SemanticsActions.OnClick)
        waitForIdle()
        assertEquals(1, backs, "the way back calls onBack once")
        assertTrue(withActions().isEmpty(), "a PageHeader drawn by itself offers TalkBack an action")
    }

    /** An archetype that holds a PageHeader, drawn with or without the header's pair. */
    private class WithHeader(val name: String, val draw: @Composable (String?, (() -> Unit)?) -> Unit)

    private val headed = listOf(
        WithHeader("ListPage") { label, onBack ->
            PMListPage(
                loadStatus = PMLoadStatus.Ready,
                backLabel = label,
                emptyState = PMEmptyStateProps(title = "No tickets yet"),
                onBack = onBack,
                title = "Tickets",
            ) { Text("The rows.") }
        },
        WithHeader("Dashboard") { label, onBack ->
            PMDashboard(loadStatus = PMLoadStatus.Ready, backLabel = label, onBack = onBack, primary = { Text("The panels.") }, title = "Atlas")
        },
        WithHeader("FormPage") { label, onBack ->
            PMFormPage(
                loadStatus = PMLoadStatus.Ready,
                actions = { PMButton(label = "Save") },
                backLabel = label,
                onBack = onBack,
                title = "Edit ticket",
            ) { PMFormField(label = "Subject") { PMInput() } }
        },
        WithHeader("SettingsPage") { label, onBack ->
            PMSettingsPage(loadStatus = PMLoadStatus.Ready, backLabel = label, onBack = onBack, title = "Notifications") {
                PMSettingsRowGroup(title = "Email") { PMSettingsRow(control = { PMSwitch() }, label = "Daily digest") }
            }
        },
        WithHeader("SearchPage") { label, onBack ->
            PMSearchPage(
                loadStatus = PMLoadStatus.Ready,
                backLabel = label,
                emptyState = PMEmptyStateProps(title = "Nothing matches"),
                onBack = onBack,
                search = { PMSearchInput(ariaLabel = "Search the workspace") },
                searchLabel = "Workspace",
                title = "Search",
            )
        },
        WithHeader("ConversationPage") { label, onBack ->
            PMConversationPage(
                loadStatus = PMLoadStatus.Ready,
                backLabel = label,
                composer = { PMPromptInput(label = "Message", onSubmit = {}) },
                onBack = onBack,
                thread = { PMChatThread(label = "Conversation") },
                title = "Webhook retries",
            )
        },
        WithHeader("MasterDetailPage") { label, onBack ->
            PMMasterDetailPage(
                loadStatus = PMLoadStatus.Ready,
                backLabel = "All tickets",
                emptyState = PMEmptyStateProps(title = "No ticket selected"),
                list = { Text("The tickets.") },
                listLabel = "Tickets",
                onBack = {},
                onPageBack = onBack,
                pageBackLabel = label,
                title = "Support",
            )
        },
    )

    /**
     * Every archetype that holds a PageHeader hands it the pair, MasterDetailPage its
     * `pageBackLabel` and `onPageBack`: the way back is drawn with both and calls its action,
     * and without them no way back is drawn.
     */
    @Test
    fun everyPageWithAHeaderDrawsTheWayBackItIsGiven() {
        for (page in headed) {
            runComposeUiTest {
                var given by mutableStateOf(true)
                var backs = 0
                setContent { Phone { page.draw(if (given) "Back to projects" else null, if (given) ({ backs += 1 }) else null) } }
                onNode(button("Back to projects")).performSemanticsAction(SemanticsActions.OnClick)
                waitForIdle()
                assertEquals(1, backs, "${page.name}: the way back calls its action once")
                given = false
                waitForIdle()
                onNode(member(page.name)).assertExists()
                assertTrue(
                    onAllNodes(button("Back to projects")).fetchSemanticsNodes().isEmpty(),
                    "${page.name}: a page with no way back draws one",
                )
            }
        }
    }

    /**
     * MasterDetailPage on a phone with a LogView as the detail: the log takes the detail's
     * height and scrolls itself, so it opens at its newest line, as the web's does, where it
     * used to grow with its lines and open at the oldest.
     */
    @Test
    fun aNarrowPagesLogDetailOpensAtItsNewestLine() = runComposeUiTest {
        setContent {
            Phone {
                PMMasterDetailPage(
                    loadStatus = PMLoadStatus.Ready,
                    backLabel = "All streams",
                    detail = { PMLogView(label = "Gateway log", lines = List(300) { PMLogLine(id = "l$it", text = "line $it") }) },
                    emptyState = PMEmptyStateProps(title = "No stream selected"),
                    list = { Text("The streams.") },
                    listLabel = "Streams",
                    onBack = {},
                    title = "Logs",
                )
            }
        }
        waitForIdle()
        onNode(hasText("line 299")).assertIsDisplayed()
        assertTrue(onAllNodes(hasText("line 0")).fetchSemanticsNodes().isEmpty(), "the log opens at its oldest line")
    }

    /**
     * MasterDetailPage on a phone with the detail drawn alone draws both ways back: the page's
     * above the title, to the page it was reached from, and the list's above the detail. Each
     * calls its own action.
     */
    @Test
    fun aNarrowPageWithItsOwnWayBackDrawsBothWaysBack() = runComposeUiTest {
        var pageBacks = 0
        var listBacks = 0
        setContent {
            Phone {
                PMMasterDetailPage(
                    loadStatus = PMLoadStatus.Ready,
                    backLabel = "All tickets",
                    detail = { PMHeading(children = "Refund for a duplicate charge") },
                    emptyState = PMEmptyStateProps(title = "No ticket selected"),
                    list = { Text("The tickets.") },
                    listLabel = "Tickets",
                    onBack = { listBacks += 1 },
                    onPageBack = { pageBacks += 1 },
                    pageBackLabel = "Back to projects",
                    title = "Support",
                )
            }
        }
        onNode(member("MasterDetailPage", "layout" to "single", "pane" to "detail")).assertExists()
        val page = onNode(button("Back to projects")).fetchSemanticsNode()
        val list = onNode(button("All tickets")).fetchSemanticsNode()
        val title = onNode(hasText("Support")).fetchSemanticsNode()
        assertTrue(page.boundsInRoot.bottom <= title.boundsInRoot.top, "the page's way back is not above the title")
        assertTrue(title.boundsInRoot.bottom <= list.boundsInRoot.top, "the list's way back is not under the header")
        onNode(button("Back to projects")).performSemanticsAction(SemanticsActions.OnClick)
        onNode(button("All tickets")).performSemanticsAction(SemanticsActions.OnClick)
        waitForIdle()
        assertEquals(1 to 1, pageBacks to listBacks, "each way back calls its own action once")
    }

    /* Refreshing ------------------------------------------------------------ */

    /** An archetype that takes `onRefresh`, titled `title`, drawn in a load status with or without a refresh. */
    private class Refreshable(
        val name: String,
        val title: String,
        val draw: @Composable (status: PMLoadStatus, onRefresh: (() -> Unit)?, refreshing: Boolean, label: String?) -> Unit,
    )

    /** The words each archetype's body draws while it is ready. */
    private val body = "The rows."

    private val refreshable = listOf(
        Refreshable("ListPage", "Tickets") { status, onRefresh, refreshing, label ->
            PMListPage(
                loadStatus = status,
                emptyState = PMEmptyStateProps(title = "No tickets yet"),
                onRefresh = onRefresh,
                refreshLabel = label,
                refreshing = refreshing,
                title = "Tickets",
            ) { Text(body) }
        },
        Refreshable("DetailPage", "Northwind Traders") { status, onRefresh, refreshing, label ->
            PMDetailPage(
                loadStatus = status,
                onRefresh = onRefresh,
                refreshLabel = label,
                refreshing = refreshing,
                title = "Northwind Traders",
            ) { Text(body) }
        },
        Refreshable("Dashboard", "Overview") { status, onRefresh, refreshing, label ->
            PMDashboard(
                loadStatus = status,
                onRefresh = onRefresh,
                primary = { Text(body) },
                refreshLabel = label,
                refreshing = refreshing,
                title = "Overview",
            )
        },
        Refreshable("SearchPage", "Search") { status, onRefresh, refreshing, label ->
            PMSearchPage(
                loadStatus = status,
                emptyState = PMEmptyStateProps(title = "Nothing matches"),
                onRefresh = onRefresh,
                refreshLabel = label,
                refreshing = refreshing,
                search = { PMSearchInput(ariaLabel = "Search the workspace") },
                searchLabel = "Workspace",
                title = "Search",
            ) { Text(body) }
        },
        Refreshable("MasterDetailPage", "Support") { status, onRefresh, refreshing, label ->
            PMMasterDetailPage(
                loadStatus = status,
                backLabel = "All tickets",
                emptyState = PMEmptyStateProps(title = "No ticket selected"),
                list = { Text(body) },
                listLabel = "Tickets",
                onBack = {},
                onRefresh = onRefresh,
                refreshLabel = label,
                refreshing = refreshing,
                title = "Support",
            )
        },
    )

    /**
     * Each page that takes `onRefresh` offers a refresh with it, from `ready`: its identifier
     * records `refresh=ready`, and TalkBack's action, named `refreshLabel` or "Refresh", is on
     * the page's title, the heading, and on no other node, and calls `onRefresh`. While
     * `refreshing` the identifier records `running`, the body of `ready` stays drawn, and the
     * action is gone, as a pull then starts no second refresh. While `loading` the page offers
     * none, whatever `refreshing` says, and without `onRefresh` none: no attribute and no action.
     */
    @Test
    fun aPageOffersItsRefreshOnlyWithOnRefreshAndNotWhileLoading() {
        for (page in refreshable) {
            runComposeUiTest {
                var status by mutableStateOf<PMLoadStatus>(PMLoadStatus.Ready)
                var given by mutableStateOf(true)
                var refreshing by mutableStateOf(false)
                var label by mutableStateOf<String?>(null)
                var refreshes = 0
                setContent { Phone { page.draw(status, if (given) ({ refreshes += 1 }) else null, refreshing, label) } }

                assertEquals("ready", root(page.name).attributes["refresh"], "${page.name}: the identifier")
                assertEquals(1, withActions().size, "${page.name}: the action is on more than one node")
                onNode(titleOffering(page.title, "Refresh")).act("Refresh")
                waitForIdle()
                assertEquals(1, refreshes, "${page.name}: the action calls onRefresh once")

                label = "Reload"
                waitForIdle()
                onNode(titleOffering(page.title, "Reload")).assertExists()

                refreshing = true
                waitForIdle()
                assertEquals("running", root(page.name).attributes["refresh"], "${page.name}: the identifier while refreshing")
                onNode(hasText(body)).assertExists()
                assertTrue(withActions().isEmpty(), "${page.name}: the action is offered while a refresh runs")

                status = PMLoadStatus.Loading
                waitForIdle()
                assertNull(root(page.name).attributes["refresh"], "${page.name}: a loading page offers a refresh")
                assertTrue(withActions().isEmpty(), "${page.name}: a loading page offers TalkBack a refresh")

                status = PMLoadStatus.Ready
                refreshing = false
                given = false
                waitForIdle()
                assertNull(root(page.name).attributes["refresh"], "${page.name}: a page without onRefresh offers a refresh")
                assertTrue(withActions().isEmpty(), "${page.name}: a page without onRefresh offers TalkBack a refresh")
                onNode(hasText(body)).assertExists()
            }
        }
    }

    /** From `empty` and `failed` the page offers a refresh, as from `ready`. */
    @Test
    fun aPageThatIsEmptyOrFailedOffersItsRefresh() = runComposeUiTest {
        var status by mutableStateOf<PMLoadStatus>(PMLoadStatus.Empty)
        setContent { Phone { refreshable.first().draw(status, {}, false, null) } }
        assertEquals("ready", root("ListPage").attributes["refresh"])
        onNode(titleOffering("Tickets", "Refresh")).assertExists()
        status = PMLoadStatus.Failed("The tickets could not be loaded.")
        waitForIdle()
        assertEquals("ready", root("ListPage").attributes["refresh"])
        onNode(titleOffering("Tickets", "Refresh")).assertExists()
    }

    /**
     * A pull down from the top of the page's scroll calls `onRefresh`, and a page that offers
     * no refresh takes no pull.
     */
    @Test
    fun aPullDownTheScrollRefreshesThePage() = runComposeUiTest {
        var status by mutableStateOf<PMLoadStatus>(PMLoadStatus.Ready)
        var refreshes = 0
        setContent { Phone { refreshable.first().draw(status, { refreshes += 1 }, false, null) } }
        onNode(member("ListPage")).performTouchInput { swipeDown(startY = top + 10f, endY = bottom - 10f, durationMillis = 400) }
        waitForIdle()
        assertEquals(1, refreshes, "a pull calls onRefresh once")
        status = PMLoadStatus.Loading
        waitForIdle()
        onNode(member("ListPage")).performTouchInput { swipeDown(startY = top + 10f, endY = bottom - 10f, durationMillis = 400) }
        waitForIdle()
        assertEquals(1, refreshes, "a loading page takes the pull")
    }

    /**
     * Beside the list, both panes' scrolls take the pull, and TalkBack's action is in one place,
     * the page's title, and calls `onRefresh`.
     */
    @Test
    fun aSplitPageOffersTheRefreshOnItsTitle() = runComposeUiTest {
        var refreshes = 0
        setContent {
            Harness.Scene(Harness.passes.first()) {
                Box(Modifier.requiredSize(tablet, 640.dp)) {
                    PMMasterDetailPage(
                        loadStatus = PMLoadStatus.Ready,
                        backLabel = "All tickets",
                        detail = { PMHeading(children = "Refund for a duplicate charge") },
                        emptyState = PMEmptyStateProps(title = "No ticket selected"),
                        list = { Text(body) },
                        listLabel = "Tickets",
                        onBack = {},
                        onRefresh = { refreshes += 1 },
                        title = "Support",
                    )
                }
            }
        }
        onNode(member("MasterDetailPage", "layout" to "split", "refresh" to "ready")).assertExists()
        assertEquals(1, withActions().size, "the action is on more than one node")
        onNode(titleOffering("Support", "Refresh")).act("Refresh")
        waitForIdle()
        assertEquals(1, refreshes, "the action calls onRefresh once")
    }

    /**
     * A page that offers a refresh keeps what its field holds when its status moves to
     * `loading` and back, because the refresh's box is composed whatever the status.
     */
    @Test
    fun aRefreshablePageKeepsItsFieldThroughALoad() = runComposeUiTest {
        var status by mutableStateOf<PMLoadStatus>(PMLoadStatus.Ready)
        setContent { Phone { refreshable.first { it.name == "SearchPage" }.draw(status, {}, false, null) } }
        onNode(hasSetTextAction()).performTextInput("webhook")
        status = PMLoadStatus.Loading
        waitForIdle()
        status = PMLoadStatus.Ready
        waitForIdle()
        onNode(hasSetTextAction()).assert(hasText("webhook"))
    }

    /**
     * A ListPage on a phone takes the narrow steps (`list-page.md`, "In a narrow region";
     * `page-header.md`): the room under its header and the gutter before its filters are each
     * `space.5`, so the header's actions and the filter row are not a band apart.
     */
    @Test
    fun aPhonesListPageKeepsItsFiltersNearItsHeader() = runComposeUiTest {
        setContent {
            Phone {
                PMListPage(
                    actions = { PMButton(label = "New report", size = PMControlSize.Sm) },
                    emptyState = PMEmptyStateProps(title = "No reports"),
                    filters = { PMFilterBar(isFiltered = false, onClear = {}, resultCount = PMFilterResultCount(28.0)) {} },
                    loadStatus = PMLoadStatus.Ready,
                    title = "Reports",
                ) { PMText { Text("Weekly active accounts") } }
            }
        }
        waitForIdle()
        val header = onNode(member("PageHeader")).fetchSemanticsNode().boundsInRoot
        val actions = onNode(button("New report")).fetchSemanticsNode().boundsInRoot
        val filters = onNode(member("FilterBar")).fetchSemanticsNode().boundsInRoot
        val step = Harness.passes.first().theme.defaultDensity.spacing.s5.value
        assertEquals(step, header.bottom - actions.bottom, "the room under the header")
        assertEquals(step, filters.top - header.bottom, "the gutter between the header and the filters")
    }

    /** A conversation of two turns with a title, a description, a way back and a composer. */
    @Composable
    private fun Conversation() {
        Harness.Scene(Harness.passes.first()) {
            PMConversationPage(
                backLabel = "Back",
                composer = { PMPromptInput(label = "Message Fern", onSubmit = {}, placeholder = "Ask about the sources") },
                description = "Ask about deliveries, keys and backoff.",
                loadStatus = PMLoadStatus.Ready,
                onBack = {},
                thread = {
                    PMChatThread(label = "Conversation") {
                        PMChatMessage(author = "Rowan Ellis", role = PMChatMessageRole.User) { Text("Why did the webhook retry twice?") }
                        PMChatMessage(author = "Fern", role = PMChatMessageRole.Assistant) { Text("The receiver answered with a 429.") }
                    }
                },
                title = "Brief for the council",
            )
        }
    }

    /**
     * ConversationPage in a window of compact height, a phone held sideways: the page opens with
     * its header folded, so the turns have the room, and a drag toward older turns unfolds it.
     * In a window of regular height the header stays.
     */
    @Test
    fun aShortConversationPageFoldsItsHeaderForTheThread() {
        runDesktopComposeUiTest(800, 400) {
            setContent { Conversation() }
            waitForIdle()
            val title = onNode(hasText("Brief for the council") and isHeading(), useUnmergedTree = true)
            assertEquals(0f, title.fetchSemanticsNode().boundsInRoot.height, "the header is drawn at a short height")
            onNode(hasText("The receiver answered with a 429."), useUnmergedTree = true).assertIsDisplayed()
            onNode(member("ChatThread")).performTouchInput { swipeDown() }
            waitForIdle()
            assertTrue(title.fetchSemanticsNode().boundsInRoot.height > 0f, "a drag toward older turns leaves the header folded")
        }
        runDesktopComposeUiTest(800, 900) {
            setContent { Conversation() }
            waitForIdle()
            val title = onNode(hasText("Brief for the council") and isHeading(), useUnmergedTree = true)
            assertTrue(title.fetchSemanticsNode().boundsInRoot.height > 0f, "the header folds in a window of regular height")
        }
    }
}
