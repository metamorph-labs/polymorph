// The stay screen's map. A map view needs the network and a key, and this app
// has neither, so the Bespoke zone holds a drawn placeholder: a street grid
// and a pin, in the theme's colours, with the stay's coordinates under it.

package dev.polymorph.examples.outbound

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.semantics.clearAndSetSemantics
import dev.polymorph.ui.PM
import dev.polymorph.ui.PMBespoke
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.color
import dev.polymorph.ui.rounded
import java.util.Locale
import kotlin.math.abs

@Composable
fun MapPlaceholder(stay: Stay) {
    val theme = PM.theme
    val land = theme.colors.bgSubtle.color
    val street = theme.colors.bgSurface.color
    val edge = theme.colors.borderSubtle.color
    val pin = theme.colors.accentBg.color
    val pinCentre = theme.colors.accentContrast.color
    PMStack(gap = PMSpaceStep.S2) {
        PMBespoke(
            reason = "A map view. The vocabulary has no map member, and a real map needs the network and " +
                "a key this demo does not have, so the zone draws a placeholder from the theme's colours.",
        ) {
            Canvas(
                Modifier
                    .fillMaxWidth()
                    .aspectRatio(16f / 9f)
                    .clip(theme.rounded(theme.radius.surface))
                    // The picture says nothing the sentence under it does not.
                    .clearAndSetSemantics {},
            ) {
                drawRect(land)
                val lane = size.height / 18
                // The coordinates turn the grid, so each stay's placeholder is its own.
                val shift = (abs(stay.location.latitude + stay.location.longitude) % 1.0).toFloat()
                for (row in 1..3) {
                    val y = size.height * (row + shift * 0.5f) / 4.2f
                    drawRect(street, topLeft = Offset(0f, y), size = Size(size.width, lane))
                    drawRect(edge, topLeft = Offset(0f, y + lane), size = Size(size.width, 1f))
                }
                for (column in 1..5) {
                    val x = size.width * (column - shift * 0.4f) / 5.6f
                    drawRect(street, topLeft = Offset(x, 0f), size = Size(lane, size.height))
                }
                val centre = Offset(size.width / 2, size.height / 2)
                drawCircle(pin, radius = lane * 1.4f, center = centre)
                drawCircle(pinCentre, radius = lane * 0.5f, center = centre)
            }
        }
        PMText(
            "${stay.city}, ${stay.country} (${coordinate(stay.location.latitude, "N", "S")}, " +
                "${coordinate(stay.location.longitude, "E", "W")}). ${AppWords.MAP_NOTE}",
            tone = PMTextTone.Secondary,
            size = PMTextSize.Sm,
        )
    }
}

private fun coordinate(value: Double, positive: String, negative: String): String =
    String.format(Locale.UK, "%.4f° %s", abs(value), if (value >= 0) positive else negative)
