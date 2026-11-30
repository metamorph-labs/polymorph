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
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotFocused
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * What the page archetypes do when a person moves through them, on the JVM
 * target: MasterDetailPage's way back and where it moves focus
 * (`master-detail-page.md`, "Behaviour"), and the pages' parts measured with
 * no width to fill.
 */
@OptIn(ExperimentalTestApi::class)
class PageBehaviourTest {
    /** The node whose identity is `name`, with each of `attributes`. */
    private fun member(name: String, vararg attributes: Pair<String, String>) = SemanticsMatcher("member $name") { node ->
        val member = node.config.getOrNull(PMMemberKey) ?: return@SemanticsMatcher false
        member.name == name && attributes.all { (key, value) -> member.attributes[key] == value }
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
}
