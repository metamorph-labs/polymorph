package dev.polymorph.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathData
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import dev.polymorph.tokens.PMThemes
import org.jetbrains.skia.Bitmap
import kotlin.test.Test
import kotlin.test.assertContentEquals
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/**
 * A brand's drawings (`PMBrandIcons`): the icon gateway draws the brand's drawing for a role the
 * set names, fitted to the icon's box as the Material glyph is, and the glyph for every other
 * role. The drawings are vectors made in code, a solid square and a square solid on its left
 * half, as an app's vector drawable is a vector; a square shows exactly which frame it fills.
 */
class BrandIconsTest {
    private val theme = PMThemes.default

    /** The icon's box at `Md`, in dp. */
    private val box = theme.icon.md.size.toInt()

    /** The rendered pixels: four bytes a pixel, the alpha last, `width` pixels a row. */
    private class Pixels(val bytes: ByteArray, val width: Int) {
        fun alpha(x: Int, y: Int): Int = bytes[(y * width + x) * 4 + 3].toInt() and 0xFF
        fun pixel(x: Int, y: Int): List<Byte> = bytes.slice((y * width + x) * 4 until (y * width + x) * 4 + 4)
    }

    /** `content` under the default pairing in light mode on a clear canvas `width` by the box dp, two pixels a dp. */
    private fun render(width: Int = box, content: @Composable () -> Unit): Pixels {
        val scene = ImageComposeScene(Harness.px(width), Harness.px(box), Density(Harness.SCALE)) {
            CompositionLocalProvider(LocalPMTheme provides theme, LocalPMDark provides false) { content() }
        }
        try {
            return Pixels(assertNotNull(Bitmap.makeFromImage(Harness.settle(scene)).readPixels()), Harness.px(width))
        } finally {
            scene.close()
        }
    }

    /** A 24-unit vector drawn solid where `left` to `right` covers, the full height. */
    private fun vector(right: Float, left: Float = 0f): ImageVector =
        ImageVector.Builder(defaultWidth = 24.dp, defaultHeight = 24.dp, viewportWidth = 24f, viewportHeight = 24f)
            .addPath(
                PathData {
                    moveTo(left, 0f)
                    lineTo(right, 0f)
                    lineTo(right, 24f)
                    lineTo(left, 24f)
                    close()
                },
                fill = SolidColor(Color.Black),
            )
            .build()

    private val square = vector(right = 24f)
    private val half = vector(right = 12f)

    @Composable
    private fun painter(vector: ImageVector): Painter = rememberVectorPainter(vector)

    /** A role in the set draws the brand's drawing, which fills the icon's box to its edges. */
    @Test
    fun aRoleInTheSetDrawsTheBrandsDrawing() {
        val drawn = render {
            ProvidePMBrandIcons(mapOf(PMIconRole.Delete to painter(square))) { PMIconView(PMIconRole.Delete) }
        }
        val house = render { PMIconView(PMIconRole.Delete) }
        assertFalse(drawn.bytes.contentEquals(house.bytes), "the brand's role drew its glyph")
        val side = Harness.px(box)
        val ink = drawn.alpha(side / 2, side / 2)
        assertTrue(ink > 0, "the middle of the box is not drawn")
        for ((x, y) in listOf(1 to 1, side - 2 to side - 2, 1 to side - 2, side - 2 to 1)) {
            assertEquals(ink, drawn.alpha(x, y), "($x, $y) inside the box is not drawn")
        }
    }

    /** A role the set does not name draws its glyph, exactly as with no set. */
    @Test
    fun aRoleOutsideTheSetDrawsItsGlyph() {
        val drawn = render {
            ProvidePMBrandIcons(mapOf(PMIconRole.Delete to painter(square))) { PMIconView(PMIconRole.Search) }
        }
        val house = render { PMIconView(PMIconRole.Search) }
        assertContentEquals(house.bytes, drawn.bytes, "a role the set does not name changed")
    }

    /** The drawing is tinted with the colour the gateway is given, the content colour by default. */
    @Test
    fun theDrawingTakesTheTint() {
        val danger = theme.colors.dangerText.resolve(false).color
        val drawn = render {
            ProvidePMBrandIcons(mapOf(PMIconRole.Delete to painter(square))) {
                PMIconView(PMIconRole.Delete, tint = danger)
            }
        }
        val fill = render { Box(Modifier.size(box.dp).background(danger)) }
        val middle = Harness.px(box) / 2
        assertEquals(fill.pixel(middle, middle), drawn.pixel(middle, middle), "the drawing is not in its tint")
    }

    /** `filled`, which Rating asks for, draws the role's filled drawing. */
    @Test
    fun filledDrawsTheFilledDrawing() {
        val drawn = render {
            ProvidePMBrandIcons(
                mapOf(PMIconRole.Rating to painter(square)),
                filled = mapOf(PMIconRole.Rating to painter(half)),
            ) { PMIconView(PMIconRole.Rating, filled = true) }
        }
        val expected = render {
            ProvidePMBrandIcons(mapOf(PMIconRole.Rating to painter(half))) { PMIconView(PMIconRole.Rating) }
        }
        assertContentEquals(expected.bytes, drawn.bytes, "filled did not draw the filled drawing")
    }

    /** A filled drawing for a role the set does not name is not drawn. */
    @Test
    fun aFilledDrawingAloneIsNotDrawn() {
        val drawn = render {
            ProvidePMBrandIcons(emptyMap(), filled = mapOf(PMIconRole.Rating to painter(half))) {
                PMIconView(PMIconRole.Rating, filled = true)
            }
        }
        val house = render { PMIconView(PMIconRole.Rating, filled = true) }
        assertContentEquals(house.bytes, drawn.bytes)
    }

    /** Rating draws a brand's star only with its filled drawing, so a filled mark and an empty one differ in shape. */
    @Test
    fun ratingKeepsItsStarWithoutAFilledDrawing() {
        val width = box * 8
        val rating = @Composable { PMRating(label = "Rating", value = 3.0, readOnly = true) }
        val house = render(width) { rating() }
        val unpaired = render(width) {
            ProvidePMBrandIcons(mapOf(PMIconRole.Rating to painter(square))) { rating() }
        }
        assertContentEquals(house.bytes, unpaired.bytes, "a brand's star without its filled drawing was drawn")
        val paired = render(width) {
            ProvidePMBrandIcons(
                mapOf(PMIconRole.Rating to painter(square)),
                filled = mapOf(PMIconRole.Rating to painter(half)),
            ) { rating() }
        }
        assertFalse(house.bytes.contentEquals(paired.bytes), "a brand's star with its filled drawing was not drawn")
    }

    /**
     * A root that recomposes with the same drawings provides an equal set, so nothing under it
     * recomposes: the set is a static composition local, and a changed value recomposes all of its
     * content.
     */
    @Test
    fun aRootThatRecomposesWithTheSameDrawingsLeavesItsContentAlone() {
        var tick by mutableStateOf(0)
        var sets = emptyList<PMBrandIcons>()
        Recompositions.count = 0
        val scene = ImageComposeScene(Harness.px(box), Harness.px(box), Density(Harness.SCALE)) {
            CompositionLocalProvider(LocalPMTheme provides theme, LocalPMDark provides false) {
                val drawings = mapOf(PMIconRole.Delete to painter(square), PMIconRole.Search to painter(half))
                sets = sets + PMBrandIcons(drawings)
                Box(Modifier.size(tick.dp)) {}
                ProvidePMBrandIcons(drawings) { CountedContent() }
            }
        }
        try {
            Harness.settle(scene)
            val before = Recompositions.count
            assertEquals(1, before, "the content was not composed once")
            tick = 1
            scene.render(Harness.SETTLED * 3)
            scene.render(Harness.SETTLED * 4)
            assertTrue(sets.size > 1, "the root did not recompose")
            assertEquals(sets.first(), sets.last(), "the same drawings made a different set")
            assertEquals(before, Recompositions.count, "the content recomposed with the same drawings")
        } finally {
            scene.close()
        }
    }
}

/** How many times `CountedContent` has been composed. */
private object Recompositions {
    var count = 0
}

/** Content that reads the brand set and counts each time it is composed. */
@Composable
private fun CountedContent() {
    LocalPMBrandIcons.current
    Recompositions.count++
}
