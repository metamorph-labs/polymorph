// The stays' pictures. The app bundles one picture per scene of the data, as
// `assets/pictures/<stayId>-<index>.webp`, and hands each to Image through the
// loader the member takes (`LocalPMImageLoader`). A picture's URL is
// `scene:<stayId>/<index>`, which nothing fetches.

package dev.polymorph.examples.outbound

import android.content.res.AssetManager
import android.graphics.BitmapFactory
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.painter.BitmapPainter
import androidx.compose.ui.graphics.painter.Painter
import dev.polymorph.ui.PMImageLoader

object Scenes {
    fun url(stay: Stay, index: Int): String = "scene:${stay.id}/$index"

    /** The asset a URL names, or null for any other URL. */
    fun asset(url: String): String? {
        if (!url.startsWith("scene:")) return null
        val (stayId, index) = url.removePrefix("scene:").split("/").takeIf { it.size == 2 } ?: return null
        return "pictures/$stayId-$index.webp"
    }
}

/**
 * The app's image loader: the bundled picture for a scene's URL, and no picture for anything
 * else. A decoded picture is kept, because a list draws the same one again as it scrolls.
 */
class SceneLoader(private val assets: AssetManager) : PMImageLoader {
    private val decoded = HashMap<String, Painter?>()

    @Composable
    override fun painter(url: String): Painter? = remember(url) {
        decoded.getOrPut(url) {
            Scenes.asset(url)?.let { asset ->
                runCatching { assets.open(asset).use(BitmapFactory::decodeStream) }.getOrNull()
                    ?.let { BitmapPainter(it.asImageBitmap()) }
            }
        }
    }
}
