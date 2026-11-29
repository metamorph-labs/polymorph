// What the app's own screens share: a paragraph, the dates' words, and the
// conversions between the core's dates and the members'.

package dev.polymorph.examples.outbound

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

/** A paragraph: the Text member around the words. */
@Composable
fun Paragraph(text: String, tone: PMTextTone? = null, size: PMTextSize? = null) {
    PMText(tone = tone, size = size) { Text(text) }
}

private val dayFormat = DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)
private val longFormat = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.UK)

/** `Sat 5 Dec`. */
fun LocalDate.short(): String = format(dayFormat)

/** `5 Dec 2026`. */
fun LocalDate.long(): String = format(longFormat)

fun LocalDate.calendar(): PMCalendarDate =
    PMCalendarDate(year = year.toDouble(), month = monthValue.toDouble(), day = dayOfMonth.toDouble())

fun PMCalendarDate.local(): LocalDate = LocalDate.of(year.toInt(), month.toInt(), day.toInt())
