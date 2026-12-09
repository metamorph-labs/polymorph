// The sign-in picture (`art/climb.ts`): revenue adding up through a quarter. Columns of closed deals
// stand on the floor, a line climbs over them, and a dashed line marks the target it reaches for.
// The web draws it as an SVG in the theme's colours; here it is drawn to a bitmap in the same
// colours and handed to the Image member through the app's image loader, so it follows the
// pairing and the mode as the web's does.

package dev.polymorph.examples.plumbline

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import androidx.compose.ui.graphics.asImageBitmap
import androidx.core.graphics.createBitmap
import dev.polymorph.tokens.PMDynamicColor
import dev.polymorph.tokens.PMTheme
import dev.polymorph.ui.PMImageLoader

object ClimbPicture {
    /** The address the sign-in screen's Image names. */
    const val SRC = "picture:climb"

    private const val WIDTH = 720
    private const val HEIGHT = 900
    private const val FLOOR = 760f

    fun loader(theme: PMTheme, dark: Boolean): PMImageLoader = PMImageLoader.decoding { src ->
        if (src == SRC) draw(theme, dark).asImageBitmap() else null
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
        for (y in listOf(200f, 340f, 480f, 620f)) canvas.drawLine(40f, y, WIDTH - 40f, y, stroke)

        stroke.color = argb(colors.textMuted)
        stroke.strokeWidth = 3f
        stroke.pathEffect = DashPathEffect(floatArrayOf(10f, 9f), 0f)
        canvas.drawLine(40f, 250f, WIDTH - 40f, 250f, stroke)
        stroke.pathEffect = null

        val heights = (0 until 12).map { index -> 70f + (index * 53) % 130 + index * 14 }
        heights.forEachIndexed { index, height ->
            val x = 66f + index * 50
            fill.color = argb(if (index % 3 == 2) colors.accentBg else colors.accentSubtleActive)
            canvas.drawRoundRect(RectF(x, FLOOR - height, x + 34, FLOOR), 5f, 5f, fill)
        }

        val line = argb(colors.textPrimary)
        stroke.color = line
        stroke.strokeWidth = 2f
        canvas.drawLine(40f, FLOOR, WIDTH - 40f, FLOOR, stroke)

        var total = 0f
        val points = heights.mapIndexed { index, height ->
            total += height
            (66f + index * 50 + 17) to (FLOOR - 60 - total * 0.23f)
        }
        val path = Path().apply {
            points.forEachIndexed { index, (x, y) -> if (index == 0) moveTo(x, y) else lineTo(x, y) }
        }
        stroke.strokeWidth = 5f
        stroke.strokeCap = Paint.Cap.ROUND
        stroke.strokeJoin = Paint.Join.ROUND
        canvas.drawPath(path, stroke)

        val (lastX, lastY) = points.last()
        fill.color = argb(colors.accentBg)
        canvas.drawCircle(lastX, lastY, 13f, fill)
        stroke.color = sky
        canvas.drawCircle(lastX, lastY, 13f, stroke)
        return bitmap
    }
}
