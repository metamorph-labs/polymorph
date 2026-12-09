// The sign-in picture (`art/tide.ts`): a tide table drawn as a chart. Bands of water rise from the
// foot, a line of readings crosses them, and one reading is marked. The web draws it as an SVG in
// the theme's colours; here it is drawn to a bitmap in the same colours and handed to the Image
// member through the app's image loader, so it follows the pairing and the mode as the web's does.

package dev.polymorph.examples.tidemark

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Path
import androidx.compose.ui.graphics.asImageBitmap
import androidx.core.graphics.createBitmap
import dev.polymorph.tokens.PMDynamicColor
import dev.polymorph.tokens.PMTheme
import dev.polymorph.ui.PMImageLoader
import kotlin.math.sin

object TidePicture {
    /** The address the sign-in screen's Image names. */
    const val SRC = "picture:tide"

    private const val WIDTH = 720
    private const val HEIGHT = 900

    fun loader(theme: PMTheme, dark: Boolean): PMImageLoader = PMImageLoader.decoding { src ->
        if (src == SRC) draw(theme, dark).asImageBitmap() else null
    }

    /** A wave across the picture at a height, as a closed path down to the foot. */
    private fun band(level: Float, swell: Float, shift: Float): Path = Path().apply {
        moveTo(0f, HEIGHT.toFloat())
        var x = 0
        while (x <= WIDTH) {
            val y = level + sin((x + shift) / 86f) * swell + sin((x + shift * 2) / 37f) * swell * 0.3f
            lineTo(x.toFloat(), y)
            x += 24
        }
        lineTo(WIDTH.toFloat(), HEIGHT.toFloat())
        close()
    }

    private fun draw(theme: PMTheme, dark: Boolean): Bitmap {
        val colors = theme.colors
        fun argb(color: PMDynamicColor): Int = color.resolve(dark).argb.toInt()
        val sky = argb(colors.bgSubtle)
        val bitmap = createBitmap(WIDTH, HEIGHT)
        val canvas = Canvas(bitmap)
        canvas.drawColor(sky)
        val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }

        stroke.color = argb(colors.borderDefault)
        stroke.strokeWidth = 1f
        for (y in listOf(180f, 300f, 420f, 540f)) canvas.drawLine(40f, y, WIDTH - 40f, y, stroke)

        fill.color = argb(colors.accentSubtle)
        canvas.drawPath(band(560f, 26f, 0f), fill)
        fill.color = argb(colors.accentSubtleActive)
        canvas.drawPath(band(660f, 22f, 140f), fill)
        fill.color = argb(colors.accentBg)
        canvas.drawPath(band(760f, 18f, 300f), fill)

        val readings = (0 until 13).map { index ->
            (60f + index * 50f) to (380f - sin(index / 1.9f) * 120f - index * 9f)
        }
        val line = Path().apply {
            readings.forEachIndexed { index, (x, y) -> if (index == 0) moveTo(x, y) else lineTo(x, y) }
        }
        stroke.color = argb(colors.textPrimary)
        stroke.strokeWidth = 4f
        stroke.strokeCap = Paint.Cap.ROUND
        stroke.strokeJoin = Paint.Join.ROUND
        canvas.drawPath(line, stroke)
        stroke.strokeWidth = 3f
        fill.color = sky
        for ((x, y) in readings) {
            canvas.drawCircle(x, y, 5f, fill)
            canvas.drawCircle(x, y, 5f, stroke)
        }
        val (markX, markY) = readings[9]
        val mark = argb(colors.accentBg)
        stroke.color = mark
        stroke.strokeWidth = 2f
        stroke.pathEffect = DashPathEffect(floatArrayOf(6f, 8f), 0f)
        canvas.drawLine(markX, markY, markX, HEIGHT.toFloat(), stroke)
        fill.color = mark
        canvas.drawCircle(markX, markY, 11f, fill)
        return bitmap
    }
}
