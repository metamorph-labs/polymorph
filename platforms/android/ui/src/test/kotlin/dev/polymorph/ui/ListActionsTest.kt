package dev.polymorph.ui

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.UriHandler
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasAnyDescendant
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.test.swipeRight
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * A List row's actions (`list.md`, "Actions on a row") on Android: TalkBack's
 * custom actions, the long press's menu, and the swipe that shows an edge's
 * tray, driven through Compose for desktop's input and semantics.
 */
@OptIn(ExperimentalTestApi::class)
class ListActionsTest {
    @Composable
    private fun Scene(rtl: Boolean = false, content: @Composable () -> Unit) {
        Harness.Scene(Harness.passes.first()) {
            CompositionLocalProvider(LocalLayoutDirection provides if (rtl) LayoutDirection.Rtl else LayoutDirection.Ltr) { content() }
        }
    }

    /** The node whose identity is `name`, with each of `attributes`. */
    private fun member(name: String, vararg attributes: Pair<String, String>) = SemanticsMatcher("member $name") { node ->
        val member = node.config.getOrNull(PMMemberKey) ?: return@SemanticsMatcher false
        member.name == name && attributes.all { (key, value) -> member.attributes[key] == value }
    }

    /** The List item whose title is `title`. */
    private fun ComposeUiTest.item(title: String) = onNode(member("List", "part" to "item") and hasAnyDescendant(hasText(title)))

    /** The edge whose tray the item shows, or null while it is closed. */
    private val SemanticsNodeInteraction.swipe: String?
        get() = fetchSemanticsNode().config[PMMemberKey].attributes["swipe"]

    /** The node that takes the row's press: its text, its actions and its long press. */
    private fun ComposeUiTest.row(title: String) = onNode(hasText(title) and hasClickAction())

    /** Everything a row's action or press did, in order. */
    private class Did {
        val log = mutableListOf<String>()
        fun action(id: String, label: String, icon: PMIconRole? = null, danger: Boolean = false, disabled: Boolean = false) =
            PMListItemAction(
                id = id,
                label = label,
                icon = icon,
                tone = if (danger) PMListItemActionTone.Danger else null,
                disabled = disabled,
                onSelect = { log += id },
            )
    }

    @Composable
    private fun Members(did: Did, actionsLabel: ((String) -> String)? = null) {
        val handler = object : UriHandler {
            override fun openUri(uri: String) {
                did.log += "opened $uri"
            }
        }
        CompositionLocalProvider(LocalUriHandler provides handler) {
            PMList(label = "Members") {
                PMListItem(
                    actionsLabel = actionsLabel,
                    href = "/members/ada",
                    leadingActions = listOf(did.action("pin", "Pin", PMIconRole.Pinned)),
                    title = "Ada Okafor",
                    trailingActions = listOf(
                        did.action("resend", "Resend invitation", disabled = true),
                        did.action("archive", "Archive", PMIconRole.Archive),
                        did.action("delete", "Delete", PMIconRole.Delete, danger = true),
                    ),
                )
                PMListItem(onSelect = { did.log += "picked Bao" }, title = "Bao Tran")
            }
        }
    }

    /**
     * The Android map records List as adapted and says how a row's actions
     * are drawn, since Android draws no `more` control.
     */
    @Test
    fun theCatalogueSaysHowARowsActionsAreDrawn() {
        val entry = PMCatalogue.members.first { it.name == "List" }
        assertEquals(PMPlatformStatus.Adapted, entry.status)
        val renders = entry.rendersAs.orEmpty()
        assertTrue("swipe" in renders && "long press" in renders, renders)
    }

    /**
     * TalkBack offers each enabled action, leading then trailing, as one of
     * the row's custom actions, and runs it from there; the disabled one is
     * left out. The long press is named "More actions for" the title, or by
     * `actionsLabel`, and opens the menu, which lists every action, the
     * disabled one disabled.
     */
    @Test
    fun aRowsActionsAreCustomActionsAndItsLongPressListsEveryOne() {
        for (named in listOf(null, { title: String -> "Actions for $title" })) {
            runComposeUiTest {
                val did = Did()
                setContent { Scene { Members(did, named) } }
                val node = row("Ada Okafor").fetchSemanticsNode()
                val actions = node.config[SemanticsActions.CustomActions]
                assertEquals(listOf("Pin", "Archive", "Delete"), actions.map { it.label })
                actions.first { it.label == "Archive" }.action()
                waitForIdle()
                assertEquals(listOf("archive"), did.log)
                val longPress = node.config[SemanticsActions.OnLongClick]
                assertEquals(named?.invoke("Ada Okafor") ?: PMStrings().moreActionsFor("Ada Okafor"), longPress.label)
                row("Ada Okafor").performSemanticsAction(SemanticsActions.OnLongClick)
                waitForIdle()
                onNode(member("List", "part" to "menu")).assertExists()
                onNode(hasContentDescription("Resend invitation") and hasClickAction()).assertIsNotEnabled()
                onNode(hasContentDescription("Delete") and hasClickAction()).performClick()
                waitForIdle()
                assertEquals(listOf("archive", "delete"), did.log)
                onNode(member("List", "part" to "menu")).assertDoesNotExist()
            }
        }
    }

    /** A long press with a finger opens the menu and does not follow the row's link. */
    @Test
    fun aLongPressOpensTheMenuAndIsNotAPressOnTheRow() = runComposeUiTest {
        val did = Did()
        setContent { Scene { Members(did) } }
        row("Ada Okafor").performTouchInput { longClick(center) }
        waitForIdle()
        onNode(member("List", "part" to "menu")).assertExists()
        assertEquals(emptyList(), did.log)
    }

    /**
     * A swipe toward the row's start shows the trailing tray at its end, and
     * one toward its end the leading tray at its start, mirrored right to
     * left. A swipe of the whole row's width runs nothing. A press on a tray's
     * first button, at the row's edge, runs its action and closes the row.
     */
    @Test
    fun aSwipeShowsAnEdgesTrayAndAPressOnItsButtonRunsTheAction() {
        for (rtl in listOf(false, true)) {
            runComposeUiTest {
                val did = Did()
                setContent { Scene(rtl) { Members(did) } }
                val ada = item("Ada Okafor")
                assertNull(ada.swipe)
                // Toward the start: leftward left to right, rightward right to left.
                ada.performTouchInput { if (rtl) swipeRight() else swipeLeft() }
                waitForIdle()
                assertEquals("trailing", ada.swipe, "rtl $rtl")
                onNode(member("List", "part" to "tray", "edge" to "trailing"), useUnmergedTree = true).assertExists()
                assertEquals(emptyList(), did.log, "a full swipe ran an action")
                // The trailing tray's first action is at the row's end.
                ada.performTouchInput { click(Offset(if (rtl) EDGE else width - EDGE, centerY)) }
                waitForIdle()
                assertEquals(listOf("archive"), did.log, "rtl $rtl")
                assertNull(ada.swipe, "the row stayed open after its action, rtl $rtl")
                ada.performTouchInput { if (rtl) swipeLeft() else swipeRight() }
                waitForIdle()
                assertEquals("leading", ada.swipe, "rtl $rtl")
                ada.performTouchInput { click(Offset(if (rtl) width - EDGE else EDGE, centerY)) }
                waitForIdle()
                assertEquals(listOf("archive", "pin"), did.log, "rtl $rtl")
                assertNull(ada.swipe)
            }
        }
    }

    /**
     * A press on the open row's content closes it and neither follows its link
     * nor picks it; a press on another row in the List closes the open one and
     * is that row's press.
     */
    @Test
    fun aPressOnTheOpenRowClosesItAndAPressElsewhereInTheListToo() = runComposeUiTest {
        val did = Did()
        setContent { Scene { Members(did) } }
        val ada = item("Ada Okafor")
        ada.performTouchInput { swipeRight() }
        waitForIdle()
        assertEquals("leading", ada.swipe)
        ada.performTouchInput { click(Offset(width - EDGE, centerY)) }
        waitForIdle()
        assertNull(ada.swipe)
        assertEquals(emptyList(), did.log, "the press on the open row was a press on the row")
        ada.performTouchInput { swipeLeft() }
        waitForIdle()
        assertEquals("trailing", ada.swipe)
        row("Bao Tran").performClick()
        waitForIdle()
        assertNull(ada.swipe)
        assertEquals(listOf("picked Bao"), did.log)
    }

    /**
     * In a row that scrolls sideways, a row with leading actions alone takes a
     * swipe toward its end, which shows the leading tray, and one that brings
     * the open row back; a swipe toward its start on the closed row, an edge
     * with no action, is the scroller's, which moves, and the row stays closed.
     */
    @Test
    fun aSwipeTowardAnEdgeWithNoActionIsLeftToTheScrollerThatHoldsTheRow() = runComposeUiTest {
        val did = Did()
        lateinit var sideways: ScrollState
        setContent {
            Scene {
                sideways = rememberScrollState()
                Row(Modifier.horizontalScroll(sideways)) {
                    Box(Modifier.width(320.dp)) {
                        PMList(label = "Members") {
                            PMListItem(title = "Ada Okafor", leadingActions = listOf(did.action("pin", "Pin", PMIconRole.Pinned)))
                        }
                    }
                    Box(Modifier.width(2000.dp).height(1.dp))
                }
            }
        }
        waitForIdle()
        val ada = item("Ada Okafor")
        ada.performTouchInput { swipeRight() }
        waitForIdle()
        assertEquals("leading", ada.swipe)
        assertEquals(0, sideways.value, "the row's own swipe scrolled the row that holds it")
        ada.performTouchInput { swipeLeft() }
        waitForIdle()
        assertNull(ada.swipe)
        assertEquals(0, sideways.value, "the swipe that closed the row scrolled the row that holds it")
        ada.performTouchInput { swipeLeft() }
        waitForIdle()
        assertNull(ada.swipe)
        assertTrue(sideways.value > 0, "the row took a swipe toward an edge with no action")
        assertEquals(emptyList(), did.log)
    }

    /**
     * An item that is only read, with actions, is a hit target tall and takes
     * keyboard focus for its menu; one with no action is drawn as before: no
     * `actions` attribute, no custom actions, no long press, no tray.
     */
    @Test
    fun aReadRowWithActionsTakesFocusAndARowWithoutIsUnchanged() = runComposeUiTest {
        val did = Did()
        var hit = 0f
        setContent {
            Scene {
                hit = PM.theme.defaultDensity.hitTarget
                PMList(label = "Notifications") {
                    PMListItem(title = "Deploy finished", trailingActions = listOf(did.action("archive", "Archive")))
                    PMListItem(title = "Invoice paid")
                }
            }
        }
        val deploy = onNode(hasText("Deploy finished")).fetchSemanticsNode()
        assertTrue(deploy.config.getOrNull(SemanticsProperties.Focused) != null, "the read row with actions takes no focus")
        assertEquals(listOf("Archive"), deploy.config[SemanticsActions.CustomActions].map { it.label })
        assertTrue(deploy.boundsInRoot.height >= hit * density.density - 0.5f, "the row is shorter than the hit target")
        val invoice = onNode(hasText("Invoice paid")).fetchSemanticsNode()
        assertNull(invoice.config.getOrNull(SemanticsActions.CustomActions))
        assertNull(invoice.config.getOrNull(SemanticsActions.OnLongClick))
        assertNull(invoice.config.getOrNull(SemanticsProperties.Focused))
        assertEquals(null, item("Invoice paid").fetchSemanticsNode().config[PMMemberKey].attributes["actions"])
        assertEquals("true", item("Deploy finished").fetchSemanticsNode().config[PMMemberKey].attributes["actions"])
    }

    private companion object {
        /** How far inside the row's edge a press on a tray's edge button lands, in pixels. */
        const val EDGE = 4f
    }
}
