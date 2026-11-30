package dev.polymorph.starter

import android.content.Intent
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.junit4.v2.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Launches the app as a debug launch does, at each destination, under Robolectric on the JVM. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], qualifiers = "w411dp-h914dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class LaunchTest {
    @get:Rule
    val compose = createEmptyComposeRule()

    private fun launch(vararg extras: Pair<String, String>): ActivityScenario<MainActivity> {
        val intent = Intent(ApplicationProvider.getApplicationContext(), MainActivity::class.java)
        extras.forEach { (name, value) -> intent.putExtra(name, value) }
        return ActivityScenario.launch(intent)
    }

    @Test
    fun eachDestinationOpensWithItsPage() {
        for ((screen, title) in listOf("home" to "Home", "settings" to "Settings")) {
            launch("screen" to screen).use {
                compose.onNode(hasText(title) and isHeading()).assertExists()
            }
        }
    }

    @Test
    fun aHeldStateIsDrawnOnThePage() {
        launch("screen" to "settings", "state" to "failed").use {
            compose.onNodeWithText(Store.FAILED).assertExists()
        }
    }
}
