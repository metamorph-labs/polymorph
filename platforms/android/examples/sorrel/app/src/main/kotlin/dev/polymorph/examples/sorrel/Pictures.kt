// The pictures attached to the seeded mail. The app bundles one picture per
// drawing of the web app's `src/art`, as `assets/pictures/<art>.webp`, and
// hands each to Image and Lightbox through the loader the members take
// (`LocalPMImageLoader`). A picture's URL is `art:<name>`, which nothing
// fetches.

package dev.polymorph.examples.sorrel

import android.content.res.AssetManager
import android.graphics.BitmapFactory
import androidx.compose.ui.graphics.asImageBitmap
import dev.polymorph.ui.PMImageLoader

object Pictures {
    fun url(art: String): String = "art:$art"

    /** The asset a URL names, or null for any other URL. */
    fun asset(url: String): String? = url.takeIf { it.startsWith("art:") }?.let { "pictures/${it.removePrefix("art:")}.webp" }

    /** The app's image loader: the bundled picture for an attachment's URL, and none for anything else. */
    fun loader(assets: AssetManager): PMImageLoader = PMImageLoader.decoding { url ->
        asset(url)?.let { asset -> runCatching { assets.open(asset).use(BitmapFactory::decodeStream) }.getOrNull()?.asImageBitmap() }
    }
}
