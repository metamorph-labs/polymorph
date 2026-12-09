package dev.polymorph.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.dropShadow
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.shadow.Shadow
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.unit.dp
import dev.polymorph.tokens.PMShadow
import dev.polymorph.tokens.PMThemes
import org.jetbrains.skia.Bitmap
import kotlin.math.abs
import kotlin.test.Test
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/**
 * `pmShadow` on a surface longer than `PMGeometry.shadowSlice`: it draws the
 * picture Compose's own shadow draws, from a reference no longer than the
 * slice, so a panel around a long list never asks Android's canvas for a
 * bitmap past what it draws (a ListPage of thirty rows closed the app).
 */
class ShadowTest {
    private val theme = PMThemes.default

    /** The surface's pixels, `width` by `height` dp at one pixel a dp, drawn by `shadow` 40dp inside the canvas. */
    private fun render(width: Int, height: Int, shadowed: Modifier): ByteArray {
        val scene = ImageComposeScene(width + 80, height + 80, Density(1f)) {
            CompositionLocalProvider(LocalPMTheme provides theme, LocalPMDark provides false) {
                Box(Modifier.padding(40.dp).size(width.dp, height.dp).then(shadowed))
            }
        }
        try {
            return assertNotNull(Bitmap.makeFromImage(scene.render()).readPixels())
        } finally {
            scene.close()
        }
    }

    /** Compose's own shadow, each layer drawn whole, the first on top. */
    private fun whole(shadow: PMShadow, shape: Shape): Modifier =
        shadow.layers.filter { !it.inset }.asReversed().fold(Modifier as Modifier) { modifier, layer ->
            modifier.dropShadow(
                shape,
                Shadow(layer.blur.dp, layer.color.color, layer.spread.dp, offset = DpOffset(layer.x.dp, layer.y.dp)),
            )
        }

    @Test
    fun aTallSurfaceDrawsTheShadowComposeDrawsWhole() {
        val shape = theme.rounded(theme.radius.surface)
        val shadows = listOf(theme.shadows.resting, theme.shadows.raised, theme.shadows.transient)
        for (shadow in shadows) {
            assertTrue(shadow.layers.isNotEmpty(), "the default pairing's shadow has layers")
            val sliced = render(300, 2400, Modifier.pmShadow(shadow, shape))
            val expected = render(300, 2400, whole(shadow, shape))
            val worst = sliced.indices.maxOf { abs((sliced[it].toInt() and 0xFF) - (expected[it].toInt() and 0xFF)) }
            assertTrue(worst <= 2, "a sliced shadow differs from the whole one by $worst in a channel")
        }
    }

    @Test
    fun aSurfaceThirtyRowsTallDrawsItsShadowFromAShortReference() {
        val axis = PMShadowAxis.of(length = 30 * 72f * 3f, reach = 40f, limit = 1024f * 3f, sliceable = true)
        assertTrue(axis.sliced, "a surface past the slice is drawn in slices")
        assertTrue(axis.reference < 1024f, "the reference is ${axis.reference}px long")
        val short = PMShadowAxis.of(length = 600f, reach = 40f, limit = 1024f * 3f, sliceable = true)
        assertTrue(!short.sliced && short.reference == 600f, "a short surface is drawn whole")
    }
}
