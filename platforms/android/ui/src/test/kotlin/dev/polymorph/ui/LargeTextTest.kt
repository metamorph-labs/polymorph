package dev.polymorph.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.v2.runComposeUiTest
import org.jetbrains.skia.Bitmap
import kotlin.test.Test
import kotlin.test.assertContentEquals
import kotlin.test.assertEquals
import kotlin.test.assertNotNull

/**
 * What a member draws at a font scale of 2, Android's largest, where it differs from what its
 * text alone would do.
 */
@OptIn(ExperimentalTestApi::class)
class LargeTextTest {
    /** The pixels of `content` under the default pairing in light mode, 120 by 80 dp at `fontScale`. */
    private fun pixels(fontScale: Float, content: @Composable () -> Unit): ByteArray {
        val scene = ImageComposeScene(240, 160, Density(Harness.SCALE)) {
            CompositionLocalProvider(LocalDensity provides Density(Harness.SCALE, fontScale)) {
                Harness.Scene(Harness.passes.first()) { content() }
            }
        }
        try {
            return assertNotNull(Bitmap.makeFromImage(Harness.settle(scene)).readPixels())
        } finally {
            scene.close()
        }
    }

    /**
     * An Avatar's initials are a picture of the name, sized with the circle: at a font scale of 2
     * the avatar draws exactly what it draws at 1, where the letters used to outgrow the circle
     * and be cut by it.
     */
    @Test
    fun anAvatarsInitialsKeepTheirSizeAtLargeText() {
        for (size in PMControlSize.entries) {
            val drawn = { scale: Float -> pixels(scale) { PMAvatar(name = "Grace Moreno", size = size) } }
            assertContentEquals(drawn(1f), drawn(2f), "the $size avatar changed at a font scale of 2")
        }
    }

    /**
     * SplitButton at a large font scale: the chevron half is as tall as the primary half, whose
     * label grew, where it used to keep the size's height beside it. The scale is 3, so the
     * halves outgrow the hit target each already reserves.
     */
    @Test
    fun aSplitButtonsHalvesStayOneHeightAtLargeText() = runComposeUiTest {
        setContent {
            val density = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(density.density, 3f)) {
                Harness.Scene(Harness.passes.first()) {
                    PMSplitButton(
                        entries = listOf(PMMenuEntry.Item(PMMenuItemEntry(label = "Resolve as duplicate", onSelect = {}))),
                        label = "Resolve",
                        menuLabel = "More resolve options",
                    )
                }
            }
        }
        waitForIdle()
        val primary = onNode(hasContentDescription("Resolve") and hasClickAction()).fetchSemanticsNode().size.height
        val chevron = onNode(hasContentDescription("More resolve options")).fetchSemanticsNode().size.height
        assertEquals(primary, chevron, "the halves are $primary and $chevron px tall")
    }
}
