// Insights: the store side of `InsightsScreen`.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMChartBaseline
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartSlot
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMChartYAxisDomain
import dev.polymorph.ui.PMDeltaDirection
import dev.polymorph.ui.PMHeatmapValue
import dev.polymorph.ui.PMHeatmapYAxis
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMSeriesTone
import dev.polymorph.ui.PMStatDelta
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMValueFormat
import dev.polymorph.ui.PMValueFormatStyle
import kotlin.math.abs
import kotlin.math.roundToInt

/** A patient who missed visits, as the list shows them. */
data class MissedRow(val id: String, val name: String, val detail: String)

/** A practitioner's share of rota time booked, as its Meter shows it. */
data class StaffRow(val id: String, val name: String, val value: Double, val text: String)

private const val ALL = "all"

/** Everything the screen counts, counted once for a period and a clinic. */
private data class Counted(
    val summary: Summary,
    val previous: Summary,
    val grid: List<HeatCell>,
    val people: List<StaffLine>,
    val weeks: List<WeekLine>,
    val missed: List<MissLine>,
)

/** A change in points between two shares, said with its sign, and whether it is good news. */
private fun delta(now: Double, before: Double, upIsGood: Boolean): PMStatDelta? {
    val points = ((now - before) * 100).roundToInt()
    if (points == 0) return null
    return PMStatDelta(value = Words.InsightsWords.points(abs(points)), direction = if (points > 0) PMDeltaDirection.Up else PMDeltaDirection.Down, positive = (points > 0) == upIsGood)
}

@Composable
fun InsightsRoute(app: LindenDeskModel, state: AppState, now: Now) {
    val desk = app.desk
    val format = state.format
    var days by rememberSaveable { mutableStateOf("28") }
    var clinic by rememberSaveable { mutableStateOf(ALL) }
    val clinicId = clinic.takeUnless { it == ALL }
    val range = Insights.rangeBefore(now.day, days.toInt())
    val before = Insights.rangeBefore(range.from, days.toInt())
    val diary = state.diary
    val data = remember(state.appointments, state.shifts, days, clinic, now.day, format.firstDay) {
        val summary = Insights.summarise(diary, range, clinicId)
        val previous = Insights.summarise(diary, before, clinicId)
        val grid = Insights.utilisationGrid(diary, range, clinicId)
        val people = Insights.byPractitioner(diary, range, clinicId)
        val weeks = Insights.byWeek(diary, range, clinicId, format.firstDay)
        val missed = Insights.mostMissed(diary, state.patients, range, clinicId, 6)
        Counted(summary, previous, grid, people, weeks, missed)
    }
    val (summary, previous, grid, people, weeks, missed) = data
    val order = Time.weekdayOrder(format.firstDay)
    val heat = grid.filter { it.percent != null }
        .sortedWith(compareBy({ order.indexOf(it.weekday) }, { it.hour }))
        .map {
            mapOf(
                "day" to PMChartValue.Text(format.weekday(it.weekday)),
                "hour" to PMChartValue.Text(format.time(it.hour * 60)),
                "used" to PMChartValue.Number((it.percent ?: 0) / 100.0),
            )
        }
    val clinicName = clinicId?.let { state.clinic(it)?.name } ?: Words.Common.ALL_CLINICS
    InsightsScreen(
        model = InsightsModel(
            loadStatus = loadStatus(desk, "insights:$days:$clinic", empty = summary.visits == 0 && heat.isEmpty()),
            words = Words.InsightsWords,
            description = Words.InsightsWords.description(Words.InsightsWords.rangeText(format.day(range.from, now.day), format.day(range.to, now.day)), clinicName),
            rangeOptions = options("28" to Words.InsightsWords.WEEKS_4, "56" to Words.InsightsWords.WEEKS_8),
            range = days,
            clinicOptions = options(listOf(ALL to Words.Common.ALL_CLINICS) + state.clinics.map { it.id to it.name }),
            clinic = clinic,
            stats = listOf(
                PMStatProps(
                    label = Words.InsightsWords.UTILISATION,
                    value = format.percent(summary.utilisation),
                    numeric = true,
                    icon = PMIconRole.Time,
                    delta = delta(summary.utilisation, previous.utilisation, upIsGood = true),
                    description = Words.InsightsWords.UTILISATION_HELP,
                ),
                PMStatProps(
                    label = Words.InsightsWords.VISITS,
                    value = summary.visits.toString(),
                    numeric = true,
                    icon = PMIconRole.Calendar,
                    description = Words.InsightsWords.VISITS_HELP,
                ),
                PMStatProps(
                    label = Words.InsightsWords.NO_SHOWS,
                    value = format.percent(summary.noShowRate),
                    numeric = true,
                    icon = PMIconRole.Warning,
                    delta = delta(summary.noShowRate, previous.noShowRate, upIsGood = false),
                    description = Words.InsightsWords.noShowsHelp(summary.missed),
                ),
                PMStatProps(
                    label = Words.InsightsWords.CANCELLED,
                    value = format.percent(summary.cancelRate),
                    numeric = true,
                    icon = PMIconRole.Close,
                    delta = delta(summary.cancelRate, previous.cancelRate, upIsGood = false),
                    description = Words.InsightsWords.cancelledHelp(summary.cancelled),
                ),
            ),
            hasHeat = heat.isNotEmpty(),
            heat = heat,
            heatX = PMChartXAxis(key = "hour"),
            heatY = PMHeatmapYAxis(key = "day"),
            heatValue = PMHeatmapValue(key = "used", format = PMValueFormat(style = PMValueFormatStyle.Percent)),
            people = people.map {
                mapOf(
                    "name" to PMChartValue.Text(it.staff.name),
                    "kept" to PMChartValue.Number((it.visits - it.missed).toDouble()),
                    "missed" to PMChartValue.Number(it.missed.toDouble()),
                )
            },
            peopleX = PMChartXAxis(key = "name"),
            peopleY = PMChartYAxis(label = Words.InsightsWords.PEOPLE_AXIS),
            peopleSeries = listOf(
                PMChartSeries(key = "kept", label = Words.InsightsWords.KEPT, slot = PMChartSlot.Slot1),
                PMChartSeries(key = "missed", label = Words.InsightsWords.MISSED, tone = PMSeriesTone.Danger),
            ),
            weeks = weeks.map { mapOf("week" to PMChartValue.Text(format.day(it.week, now.day)), "rate" to PMChartValue.Number(it.rate / 100)) },
            weeksX = PMChartXAxis(key = "week"),
            weeksSeries = listOf(PMChartSeries(key = "rate", label = Words.InsightsWords.WEEKS_SERIES, tone = PMSeriesTone.Danger)),
            weeksY = PMChartYAxis(label = Words.InsightsWords.WEEKS_AXIS, format = PMValueFormat(style = PMValueFormatStyle.Percent, maximumFractionDigits = 1.0), domain = PMChartYAxisDomain.Zero),
            weeksBaseline = PMChartBaseline(value = 0.05, label = Words.InsightsWords.WEEKS_TARGET),
            staff = people.sortedByDescending { it.utilisation }.map {
                StaffRow(it.staff.id, it.staff.name, (it.utilisation * 100).roundToInt().toDouble(), Words.InsightsWords.peopleText(format.percent(it.utilisation), it.visits, it.missed))
            },
            hasStaff = people.isNotEmpty(),
            missed = missed.map { MissedRow(it.patient.id, it.patient.name, Words.InsightsWords.missedCount(it.missed, it.visits)) },
            hasMissed = missed.isNotEmpty(),
        ),
        actions = object : InsightsActions {
            override fun onRetry() = desk.loads.retry("insights:$days:$clinic")
            override fun onRangeChange(value: String?) {
                days = value ?: "28"
            }

            override fun onClinicChange(value: String?) {
                clinic = value ?: ALL
            }

            override fun onOpenPatient(patientId: String) = desk.router.open(Destination.PatientRecord(patientId))
        },
    )
}
