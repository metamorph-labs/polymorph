package dev.polymorph.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import org.jetbrains.skia.Bitmap
import kotlin.test.Test
import kotlin.test.assertContentEquals
import kotlin.test.assertNotNull

/**
 * What a member draws at a font scale of 2, Android's largest, where it differs from what its
 * text alone would do.
 */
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
}
