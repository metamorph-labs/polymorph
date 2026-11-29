// What the app's own screens share: a paragraph, the dates' words, and the
// conversions between the core's dates and the members'.

package dev.polymorph.examples.outbound

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import dev.polymorph.ui.PMLoadStatus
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
private val dayMonthFormat = DateTimeFormatter.ofPattern("d MMM", Locale.UK)

/** `Sat 5 Dec`. */
fun LocalDate.short(): String = format(dayFormat)

/** `5 Dec`. */
fun LocalDate.dayMonth(): String = format(dayMonthFormat)

/** `5 Dec 2026`. */
fun LocalDate.long(): String = format(longFormat)

fun LocalDate.calendar(): PMCalendarDate =
    PMCalendarDate(year = year.toDouble(), month = monthValue.toDouble(), day = dayOfMonth.toDouble())

fun PMCalendarDate.local(): LocalDate = LocalDate.of(year.toInt(), month.toInt(), day.toInt())

/**
 * A data screen's load state. The screen loads once, a failure says so with a
 * retry, and `empty` is the screen's own word that it has nothing to show.
 */
@Composable
fun loadStatus(app: Outbound, key: String, empty: Boolean = false): PMLoadStatus {
    val state by app.loads.state.collectAsState()
    val load = LoadsStore.status(state, key)
    LaunchedEffect(key, load) { app.loads.load(key) }
    return when (load) {
        Load.Loading -> PMLoadStatus.Loading
        Load.Failed -> PMLoadStatus.Failed(AppWords.LOAD_FAILED)
        Load.Ready -> if (empty || state.hold == Hold.Empty) PMLoadStatus.Empty else PMLoadStatus.Ready
    }
}
