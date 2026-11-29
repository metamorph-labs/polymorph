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

/** What a scene's subject is a picture of. Each kind has a composition of its own. */
private enum class SceneKind { Courtyard, Room, Rooftop, Water, Mountains, NightSky }

private fun kindOf(subject: String): SceneKind = when {
    "lights" in subject -> SceneKind.NightSky
    "mountain" in subject || "cabin" in subject -> SceneKind.Mountains
    "harbour" in subject -> SceneKind.Water
    "roof" in subject || "street" in subject -> SceneKind.Rooftop
    "room" in subject || "loft" in subject || "kitchen" in subject -> SceneKind.Room
    else -> SceneKind.Courtyard
}

/**
 * A scene as a picture, three by two, in the scene's three colours. The subject picks the
 * composition (a courtyard, a room, a roofline, water, mountains or a night sky) and its letters
 * place the parts, so each scene is its own picture and the same one every time.
 */
class ScenePainter(private val scene: Scene) : Painter() {
    private val colours = scene.colours.map(Scenes::color)
    private val seed = scene.subject.sumOf { it.code }
    private val kind = kindOf(scene.subject)

    override val intrinsicSize: Size = Size(1200f, 800f)

    override fun DrawScope.onDraw() {
        val (sky, ground, mark) = colours
        drawRect(Brush.verticalGradient(listOf(sky, ground)))
        when (kind) {
            SceneKind.Courtyard -> courtyard(sky, ground, mark)
            SceneKind.Room -> room(sky, ground, mark)
            SceneKind.Rooftop -> rooftop(sky, ground, mark)
            SceneKind.Water -> water(sky, ground, mark)
            SceneKind.Mountains -> mountains(sky, ground, mark)
            SceneKind.NightSky -> nightSky(sky, ground, mark)
        }
    }

    private fun DrawScope.sun(colour: Color, x: Float, y: Float, radius: Float = 0.1f) =
        drawCircle(colour, radius = size.height * radius, center = Offset(size.width * x, size.height * y))

    private fun DrawScope.block(colour: Color, x: Float, y: Float, w: Float, h: Float) =
        drawRect(colour, topLeft = Offset(size.width * x, size.height * y), size = Size(size.width * w, size.height * h))

    /** A wall with three arches, a tiled floor or a pool, and a tree. */
    private fun DrawScope.courtyard(sky: Color, ground: Color, mark: Color) {
        block(mark.copy(alpha = 0.55f), 0f, 0.36f, 1f, 0.4f)
        for (arch in 0..2) {
            val x = 0.12f + arch * 0.28f
            block(sky, x, 0.5f, 0.18f, 0.26f)
            drawCircle(sky, radius = size.width * 0.09f, center = Offset(size.width * (x + 0.09f), size.height * 0.5f))
        }
        block(mark, 0f, 0.76f, 1f, 0.24f)
        if ("pool" in scene.subject) {
            block(sky, 0.1f, 0.82f, 0.56f, 0.12f)
            block(ground.copy(alpha = 0.6f), 0.14f, 0.86f, 0.2f, 0.012f)
        } else {
            for (tile in 0..7) block(ground.copy(alpha = 0.5f), tile * 0.13f + (seed % 3) / 50f, 0.82f, 0.06f, 0.05f)
        }
        // The tree stands in front of the wall, in a gap between two arches.
        val tree = if (seed % 2 == 0) 0.35f else 0.63f
        block(mark, tree - 0.007f, 0.34f, 0.014f, 0.42f)
        drawCircle(mark, radius = size.height * 0.07f, center = Offset(size.width * tree, size.height * 0.33f))
    }

    /** A wall, a window onto the sky, a bed or table and a lamp. */
    private fun DrawScope.room(sky: Color, ground: Color, mark: Color) {
        drawRect(ground)
        val window = 0.12f + (seed % 4) / 10f
        block(sky, window, 0.14f, 0.34f, 0.4f)
        sun(mark.copy(alpha = 0.9f), window + 0.24f, 0.26f, 0.06f)
        block(ground, window + 0.165f, 0.14f, 0.01f, 0.4f)
        block(ground, window, 0.335f, 0.34f, 0.012f)
        block(mark.copy(alpha = 0.6f), 0f, 0.74f, 1f, 0.26f)
        val bed = if (window < 0.3f) 0.54f else 0.08f
        block(mark, bed, 0.6f, 0.36f, 0.2f)
        block(sky.copy(alpha = 0.85f), bed + 0.02f, 0.55f, 0.12f, 0.07f)
        block(sky, bed + 0.3f, 0.36f, 0.008f, 0.24f)
        drawCircle(sky, radius = size.height * 0.05f, center = Offset(size.width * (bed + 0.304f), size.height * 0.36f))
    }

    /** A low sun over a line of roofs with lit windows. */
    private fun DrawScope.rooftop(sky: Color, ground: Color, mark: Color) {
        sun(mark.copy(alpha = 0.9f), 0.3f + (seed % 5) / 10f, 0.42f, 0.14f)
        var x = 0f
        var roof = 0
        while (x < 1f) {
            val w = 0.09f + ((seed + roof * 3) % 4) / 50f
            val h = 0.24f + ((seed + roof * 5) % 5) / 14f
            block(if (roof % 2 == 0) mark else sky, x, 1f - h, w, h)
            for (row in 0..1) block(ground.copy(alpha = 0.8f), x + w * 0.3f, 1f - h + 0.05f + row * 0.09f, w * 0.3f, 0.04f)
            x += w + 0.008f
            roof += 1
        }
    }

    /** Water with the sun's path on it, a far shore and a boat or a pool's edge. */
    private fun DrawScope.water(sky: Color, ground: Color, mark: Color) {
        val sunX = 0.25f + (seed % 5) / 10f
        sun(mark.copy(alpha = 0.9f), sunX, 0.26f)
        drawPath(ridge(base = 0.5f, lift = 0.1f, phase = seed % 4), mark.copy(alpha = 0.5f))
        block(sky, 0f, 0.5f, 1f, 0.5f)
        for (line in 0..5) block(ground.copy(alpha = 0.55f), sunX - 0.1f + line * 0.012f, 0.56f + line * 0.07f, 0.2f - line * 0.024f, 0.014f)
        val boat = 0.62f - (seed % 3) / 6f
        block(mark, boat, 0.74f, 0.2f, 0.05f)
        block(mark, boat + 0.095f, 0.56f, 0.01f, 0.18f)
        block(ground, 0f, 0.92f, 1f, 0.08f)
    }

    /** Three ranges, a lake or a cabin under them. */
    private fun DrawScope.mountains(sky: Color, ground: Color, mark: Color) {
        sun(ground.copy(alpha = 0.9f), 0.7f - (seed % 4) / 10f, 0.2f, 0.07f)
        drawPath(peaks(base = 0.7f, top = 0.2f, count = 3), mark.copy(alpha = 0.45f))
        drawPath(peaks(base = 0.78f, top = 0.36f, count = 4), mark.copy(alpha = 0.75f))
        block(sky.copy(alpha = 0.8f), 0f, 0.78f, 1f, 0.22f)
        val cabin = 0.2f + (seed % 5) / 10f
        block(mark, cabin, 0.68f, 0.14f, 0.1f)
        drawPath(
            Path().apply {
                moveTo(size.width * (cabin - 0.015f), size.height * 0.68f)
                lineTo(size.width * (cabin + 0.07f), size.height * 0.6f)
                lineTo(size.width * (cabin + 0.155f), size.height * 0.68f)
                close()
            },
            mark,
        )
        block(ground, cabin + 0.05f, 0.71f, 0.035f, 0.04f)
    }

    /** Bands of light over a dark range, with stars. */
    private fun DrawScope.nightSky(sky: Color, ground: Color, mark: Color) {
        drawRect(sky)
        for (band in 0..2) {
            drawPath(
                Path().apply {
                    val y = size.height * (0.16f + band * 0.13f)
                    moveTo(0f, y)
                    cubicTo(size.width * 0.3f, y - size.height * 0.2f, size.width * 0.6f, y + size.height * 0.22f, size.width, y - size.height * 0.08f)
                    lineTo(size.width, y + size.height * 0.1f)
                    cubicTo(size.width * 0.6f, y + size.height * 0.34f, size.width * 0.3f, y - size.height * 0.06f, 0f, y + size.height * 0.12f)
                    close()
                },
                (if (band == 1) mark else ground).copy(alpha = 0.5f),
            )
        }
        for (star in 0..17) {
            drawCircle(
                ground,
                radius = size.height * 0.006f,
                center = Offset(size.width * ((seed * (star + 3) * 37 % 100) / 100f), size.height * ((seed * (star + 7) * 53 % 55) / 100f)),
            )
        }
        drawPath(peaks(base = 1f, top = 0.62f, count = 4), Color.Black.copy(alpha = 0.55f))
        block(mark, 0.46f, 0.88f, 0.06f, 0.05f)
        block(ground, 0.48f, 0.9f, 0.02f, 0.02f)
    }

    private fun DrawScope.ridge(base: Float, lift: Float, phase: Int): Path = Path().apply {
        val width = size.width
        val height = size.height
        moveTo(0f, height)
        lineTo(0f, height * base)
        val count = 3 + phase % 2
        for (peak in 0 until count) {
            val start = width * peak / count
            val end = width * (peak + 1) / count
            val top = height * (base - lift * (0.5f + ((phase + peak) % 3) / 4f))
            quadraticTo((start + end) / 2, top, end, height * base)
        }
        lineTo(width, height)
        close()
    }

    private fun DrawScope.peaks(base: Float, top: Float, count: Int): Path = Path().apply {
        val width = size.width
        val height = size.height
        moveTo(0f, height)
        lineTo(0f, height * base)
        for (peak in 0 until count) {
            val start = width * peak / count
            val end = width * (peak + 1) / count
            val summit = top + ((seed + peak * 3) % 4) / 22f
            lineTo(start + (end - start) * (0.35f + ((seed + peak) % 3) / 10f), height * summit)
            lineTo(end, height * (base - ((seed + peak) % 2) / 20f))
        }
        lineTo(width, height)
        close()
    }
}
