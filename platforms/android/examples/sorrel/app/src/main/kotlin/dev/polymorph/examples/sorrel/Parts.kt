// What the app's own screens share: a data screen's load state, and the
// conversions between the core's dates and the members'.

package dev.polymorph.examples.sorrel

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMLoadStatus
import java.time.LocalDate

fun LocalDate.calendar(): PMCalendarDate =
    PMCalendarDate(year = year.toDouble(), month = monthValue.toDouble(), day = dayOfMonth.toDouble())

fun PMCalendarDate.local(): LocalDate = LocalDate.of(year.toInt(), month.toInt(), day.toInt())

/**
 * A data screen's load state. The screen loads once, a failure says so with a retry, and `empty`
 * is the screen's own word that it has nothing to show. A hold on empty draws every screen empty.
 */
@Composable
fun loadStatus(app: Sorrel, key: String, empty: Boolean = false): PMLoadStatus {
    val state by app.loads.state.collectAsState()
    val load = LoadsStore.status(state, key)
    LaunchedEffect(key, load) { app.loads.load(key) }
    return when (load) {
        Load.Loading -> PMLoadStatus.Loading
        Load.Failed -> PMLoadStatus.Failed(Words.Shell.loadFailed(key))
        Load.Ready -> if (empty || state.hold == Hold.Empty) PMLoadStatus.Empty else PMLoadStatus.Ready
    }
}
