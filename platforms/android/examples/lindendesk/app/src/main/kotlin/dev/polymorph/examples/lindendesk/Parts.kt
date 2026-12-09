// What the app's own screens share: the load states, the conversions between the core's days and
// minutes and the members' dates and times, and the visit's status badge.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMFirstDayOfWeek
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMTime
import dev.polymorph.ui.PMTimeInputHourCycle

/**
 * A data screen's load state. The screen loads once in a run, a failure says so with a retry, and
 * `empty` is the screen's own word that it has nothing to show.
 */
@Composable
fun loadStatus(desk: Desk, key: String, empty: Boolean = false, flaky: Boolean = false, failed: String = Words.Common.LOAD_FAILED): PMLoadStatus {
    val state by desk.loads.state.collectAsState()
    val load = LoadsStore.status(state, key)
    LaunchedEffect(key, load) { desk.loads.load(key, flaky) }
    return when (load) {
        Load.Loading -> PMLoadStatus.Loading
        Load.Failed -> PMLoadStatus.Failed(failed)
        Load.Ready -> if (empty || state.hold == Hold.Empty) PMLoadStatus.Empty else PMLoadStatus.Ready
    }
}

fun calendarDate(day: String): PMCalendarDate {
    val (year, month, date) = day.split("-").map(String::toInt)
    return PMCalendarDate(year = year.toDouble(), month = month.toDouble(), day = date.toDouble())
}

fun calendarDate(day: String, minute: Int): PMCalendarDate =
    calendarDate(day).copy(hour = (minute / 60).toDouble(), minute = (minute % 60).toDouble())

fun PMCalendarDate.dayString(): String = "%04d-%02d-%02d".format(year.toInt(), month.toInt(), day.toInt())

fun timeOf(minute: Int?): PMTime? = minute?.let { PMTime(hour = (it / 60).toDouble(), minute = (it % 60).toDouble(), second = 0.0, millisecond = 0.0) }

fun PMTime.minutes(): Int = hour.toInt() * 60 + minute.toInt()

fun Format.hourCycleInput(): PMTimeInputHourCycle = if (hourCycle == 12) PMTimeInputHourCycle.HourCycle12 else PMTimeInputHourCycle.HourCycle24

fun Format.firstDayOfWeek(): PMFirstDayOfWeek = PMFirstDayOfWeek.entries.first { it.value == firstDay }

fun options(vararg pairs: Pair<String, String>): List<PMSelectOptionEntry> =
    pairs.map { (value, label) -> PMSelectOptionEntry.Option(PMSelectOption(value = value, label = label)) }

fun options(pairs: List<Pair<String, String>>): List<PMSelectOptionEntry> = options(*pairs.toTypedArray())

/** A visit's status, and how late it is when it is late. */
@Composable
fun StatusBadge(status: AppointmentStatus, late: Int = 0) {
    if (status == AppointmentStatus.Booked && late >= 5) {
        PMBadge(children = Words.late(late), tone = PMBadgeTone.Warning)
        return
    }
    when (status) {
        AppointmentStatus.Booked -> PMBadge(children = Words.status(status), variant = PMBadgeVariant.Outline, tone = PMBadgeTone.Neutral)
        AppointmentStatus.Arrived -> PMBadge(children = Words.status(status), tone = PMBadgeTone.Info)
        AppointmentStatus.Completed -> PMBadge(children = Words.status(status), tone = PMBadgeTone.Success)
        AppointmentStatus.NoShow -> PMBadge(children = Words.status(status), tone = PMBadgeTone.Danger)
        AppointmentStatus.Cancelled -> PMBadge(children = Words.status(status), tone = PMBadgeTone.Neutral)
    }
}
