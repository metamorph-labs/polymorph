package dev.polymorph.ui

import android.graphics.Insets
import android.view.WindowInsets
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.imePadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import dev.polymorph.tokens.PMThemes
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * AppShell keeps the app's content clear of the system bars in an app drawn
 * edge to edge, and a page inside it pads for the keyboard only
 * (`docs/native.md`, An app's frame). The JVM harness cannot test it, because
 * Compose for desktop has no window insets, so this runs on the Android
 * target under Robolectric, at a phone's size, with the status bar's, the
 * navigation bar's and the keyboard's insets dispatched to the window's
 * Compose view.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], qualifiers = "w360dp-h844dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class AppShellInsetsTest {
    @get:Rule
    val compose = createAndroidComposeRule<ComponentActivity>()

    @Composable
    private fun Frame(compact: PMAppShellCompactNavigation?) {
        CompositionLocalProvider(LocalPMTheme provides PMThemes.default, LocalPMDark provides false) {
            PMAppShell(
                compactNavigation = compact,
                sidebar = {
                    PMAppShellNavItem(current = true, icon = PMIconRole.Inbox, label = "Inbox", onSelect = {})
                    PMAppShellNavItem(icon = PMIconRole.Settings, label = "Settings", onSelect = {})
                },
                topbar = PMAppShellTopbar(trailing = { PMButton(label = "New ticket") }),
            ) {
                // A page pads for the keyboard and for nothing else.
                Box(Modifier.fillMaxSize().imePadding()) { Box(Modifier.fillMaxSize().testTag(PAGE)) }
            }
        }
    }

    @Test
    fun theDrawersFrameKeepsTheTopbarAndThePageClearOfTheSystemBars() {
        compose.setContent { Frame(compact = null) }
        bars(keyboard = 0)
        val window = compose.onRoot().fetchSemanticsNode().boundsInRoot
        val slot = compose.onNodeWithText("New ticket", useUnmergedTree = true).fetchSemanticsNode().boundsInRoot
        assertTrue("the topbar's slot is under the status bar: $slot", slot.top >= STATUS_PX)
        val page = compose.onNodeWithTag(PAGE, useUnmergedTree = true).fetchSemanticsNode().boundsInRoot
        assertTrue("the page runs under the navigation bar: $page", page.bottom <= window.bottom - NAVIGATION_PX + 1)
    }

    @Test
    fun theBarsFrameLeavesThePageAboveTheBarAndPadsTheKeyboardOnce() {
        compose.setContent { Frame(compact = PMAppShellCompactNavigation.Bar) }
        bars(keyboard = 0)
        val window = compose.onRoot().fetchSemanticsNode().boundsInRoot
        val bar = compose.onNodeWithText("Settings").fetchSemanticsNode().boundsInRoot
        val open = compose.onNodeWithTag(PAGE, useUnmergedTree = true).fetchSemanticsNode().boundsInRoot
        assertTrue("the page runs under the bar: $open, the bar's label at $bar", open.bottom <= bar.top)
        assertTrue("the bar runs under the navigation bar: $bar", bar.bottom <= window.bottom - NAVIGATION_PX)

        // With the keyboard up, the page ends at the keyboard's top, not the keyboard's height above it.
        bars(keyboard = KEYBOARD_PX)
        val typed = compose.onNodeWithTag(PAGE, useUnmergedTree = true).fetchSemanticsNode().boundsInRoot
        assertEquals("the page does not end at the keyboard", window.bottom - KEYBOARD_PX, typed.bottom, 1f)
    }

    /** Dispatches the status bar, the navigation bar and a keyboard of `keyboard` pixels. */
    private fun bars(keyboard: Int) {
        val view = (compose.onRoot().fetchSemanticsNode().root as ViewRootForTest).view
        compose.runOnUiThread {
            val insets = WindowInsets.Builder()
                .setInsets(WindowInsets.Type.statusBars(), Insets.of(0, STATUS_PX, 0, 0))
                .setInsets(WindowInsets.Type.navigationBars(), Insets.of(0, 0, 0, NAVIGATION_PX))
                .setInsets(WindowInsets.Type.ime(), Insets.of(0, 0, 0, keyboard))
                .setVisible(WindowInsets.Type.ime(), keyboard > 0)
                .build()
            view.dispatchApplyWindowInsets(insets)
        }
        compose.waitForIdle()
    }

    private companion object {
        const val PAGE = "page"

        /** A status bar 24dp tall and a gesture navigation bar 24dp tall, at xhdpi. */
        const val STATUS_PX = 48
        const val NAVIGATION_PX = 48

        /** A keyboard taller than the bar, in pixels. */
        const val KEYBOARD_PX = 600
    }
}
