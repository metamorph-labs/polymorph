// The stays' pictures. The data has no photos: each stay names scenes, a
// subject and three colours, and the app draws each as a picture in code and
// hands it to Image through the loader the member takes (`LocalPMImageLoader`).
// A picture's URL is `scene:<stay>/<index>`, which nothing fetches.

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.painter.Painter
import dev.polymorph.ui.PMImageLoader

object Scenes {
    fun url(stay: Stay, index: Int): String = "scene:${stay.id}/$index"

    fun alt(stay: Stay, scene: Scene): String = "${stay.name}: ${scene.subject}"

    /** The scene a URL names, or null for any other URL. */
    fun find(data: OutboundData, url: String): Scene? {
        if (!url.startsWith("scene:")) return null
        val (stayId, index) = url.removePrefix("scene:").split("/").takeIf { it.size == 2 } ?: return null
        val stay = data.stays.firstOrNull { it.id == stayId } ?: return null
        return stay.scenes.getOrNull(index.toIntOrNull() ?: return null)
    }

    fun color(hex: String): Color = Color(0xFF000000 or hex.removePrefix("#").toLong(16))
}

/** The app's image loader: a drawn scene for a scene's URL, and no picture for anything else. */
class SceneLoader(private val data: OutboundData) : PMImageLoader {
    @Composable
    override fun painter(url: String): Painter? = remember(url) { Scenes.find(data, url)?.let(::ScenePainter) }
}

/**
 * A scene as a picture, three by two: a sky from the first colour to the second, a sun or moon and
 * two ridges in the third, and a block in the first for the building. The subject's letters place
 * the sun and shape the ridges, so each scene is its own picture and the same one every time.
 */
class ScenePainter(private val scene: Scene) : Painter() {
    private val colours = scene.colours.map(Scenes::color)
    private val seed = scene.subject.sumOf { it.code }

    override val intrinsicSize: Size = Size(1200f, 800f)

    override fun DrawScope.onDraw() {
        val (sky, ground, mark) = colours
        val width = size.width
        val height = size.height
        drawRect(Brush.verticalGradient(listOf(sky, ground)))
        val sun = Offset(width * (0.2f + (seed % 7) / 10f), height * (0.2f + (seed % 3) / 12f))
        drawCircle(mark.copy(alpha = 0.9f), radius = height * 0.11f, center = sun)
        drawPath(ridge(width, height, base = 0.62f, lift = 0.16f, phase = seed % 5), mark.copy(alpha = 0.55f))
        drawPath(ridge(width, height, base = 0.76f, lift = 0.1f, phase = seed % 3 + 2), mark)
        val block = Size(width * 0.22f, height * 0.26f)
        val left = width * (0.52f - (seed % 4) / 10f)
        drawRect(sky, topLeft = Offset(left, height - block.height), size = block)
        val pane = Size(block.width * 0.18f, block.height * 0.22f)
        for (column in 0..1) {
            drawRect(
                ground,
                topLeft = Offset(left + block.width * (0.2f + column * 0.42f), height - block.height * 0.72f),
                size = pane,
            )
        }
    }

    private fun ridge(width: Float, height: Float, base: Float, lift: Float, phase: Int): Path = Path().apply {
        moveTo(0f, height)
        lineTo(0f, height * base)
        val peaks = 3 + phase % 2
        for (peak in 0 until peaks) {
            val start = width * peak / peaks
            val end = width * (peak + 1) / peaks
            val top = height * (base - lift * (0.5f + ((phase + peak) % 3) / 4f))
            quadraticTo((start + end) / 2, top, end, height * base)
        }
        lineTo(width, height)
        close()
    }
}
