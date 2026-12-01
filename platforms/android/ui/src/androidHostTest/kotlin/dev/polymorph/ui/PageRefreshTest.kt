package dev.polymorph.ui

import android.view.accessibility.AccessibilityManager
import android.view.accessibility.AccessibilityNodeInfo
import androidx.activity.ComponentActivity
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onRoot
import dev.polymorph.tokens.PMThemes
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * The refresh a page offers, as Android publishes it to TalkBack: the page's
 * title, the heading TalkBack reads first, is published as a node a screen
 * reader focuses and carries an action named `refreshLabel` ("Refresh" by
 * default), and performing it through the accessibility node provider calls
 * `onRefresh`. The page's scroll container carries none, because TalkBack
 * focuses no node that has nothing to say. A page without `onRefresh`, a
 * loading page and a page whose refresh runs publish none. The JVM harness
 * reads Compose's semantics; this reads the `AccessibilityNodeInfo` Android's
 * Compose runtime builds from them, under Robolectric, with the accessibility
 * manager reporting a service on, as TalkBack turns it on.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], qualifiers = "w360dp-h844dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class PageRefreshTest {
    @get:Rule
    val compose = createAndroidComposeRule<ComponentActivity>()

    /** The id Android publishes the page's title under: the heading "Tickets". */
    private fun title(): Int = compose.onNode(isHeading() and hasText("Tickets")).fetchSemanticsNode().id

    /** The id Android publishes the ListPage's scroll container under. */
    private fun container(): Int =
        compose.onAllNodes(SemanticsMatcher("is ListPage") { it.config.getOrNull(PMMemberKey)?.name == "ListPage" })
            .fetchSemanticsNodes()
            .first()
            .id

    /** The window's Compose view, publishing its nodes as it does while a service is on. */
    private fun view(): ViewRootForTest {
        val root = compose.onRoot().fetchSemanticsNode().root as ViewRootForTest
        compose.runOnUiThread { root.forceAccessibilityForTesting(true) }
        compose.waitForIdle()
        return root
    }

    /** The node Android publishes under `id`. */
    private fun published(id: Int): AccessibilityNodeInfo {
        val root = view()
        var info: AccessibilityNodeInfo? = null
        compose.runOnUiThread { info = root.view.accessibilityNodeProvider.createAccessibilityNodeInfo(id) }
        return requireNotNull(info) { "Android publishes no node for $id" }
    }

    /** The action named `label` Android publishes on the node `id`, or null. */
    private fun action(id: Int, label: String): AccessibilityNodeInfo.AccessibilityAction? =
        published(id).actionList.firstOrNull { it.label?.toString() == label }

    /** Performs `action` on the node `id` through the provider, as TalkBack does. */
    private fun perform(id: Int, action: AccessibilityNodeInfo.AccessibilityAction): Boolean {
        val root = view()
        var done = false
        compose.runOnUiThread { done = root.view.accessibilityNodeProvider.performAction(id, action.id, null) }
        compose.waitForIdle()
        return done
    }

    @Test
    fun theTitlePublishesTheRefreshAction() {
        compose.runOnUiThread {
            val manager = compose.activity.getSystemService(AccessibilityManager::class.java)
            shadowOf(manager).setEnabled(true)
            shadowOf(manager).setTouchExplorationEnabled(true)
        }
        var status by mutableStateOf<PMLoadStatus>(PMLoadStatus.Ready)
        var given by mutableStateOf(true)
        var refreshing by mutableStateOf(false)
        var refreshes = 0
        compose.setContent {
            CompositionLocalProvider(LocalPMTheme provides PMThemes.default, LocalPMDark provides false) {
                PMListPage(
                    loadStatus = status,
                    emptyState = PMEmptyStateProps(title = "No tickets yet"),
                    onRefresh = if (given) ({ refreshes += 1 }) else null,
                    refreshing = refreshing,
                    title = "Tickets",
                ) { Text("The rows.") }
            }
        }
        compose.waitForIdle()
        val heading = published(title())
        assertTrue("the page's title is not a node a screen reader focuses", heading.isScreenReaderFocusable)
        assertEquals("the node is not the page's title", "Tickets", heading.text?.toString())
        val offered = action(title(), "Refresh")
        assertNotNull("the page's title publishes no action named Refresh", offered)
        assertNull("the page's scroll container publishes the refresh too", action(container(), "Refresh"))
        assertTrue("the provider does not perform the action", perform(title(), offered!!))
        assertEquals("the action does not call onRefresh once", 1, refreshes)

        refreshing = true
        compose.waitForIdle()
        assertNull("a page whose refresh runs publishes the refresh", action(title(), "Refresh"))

        refreshing = false
        status = PMLoadStatus.Loading
        compose.waitForIdle()
        assertNull("a loading page publishes the refresh", action(title(), "Refresh"))

        status = PMLoadStatus.Ready
        given = false
        compose.waitForIdle()
        assertNull("a page without onRefresh publishes the refresh", action(title(), "Refresh"))
    }
}
