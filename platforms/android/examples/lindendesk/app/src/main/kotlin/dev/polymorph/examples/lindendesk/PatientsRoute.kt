// The patients list: the store side of `PatientsScreen`.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIconRole
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** One patient as the list shows them. */
data class PatientRow(val id: String, val name: String, val detail: String, val number: String, val allergy: Boolean)

private const val PAGE = 20
private const val ALL = "all"

@Composable
fun PatientsRoute(app: LindenDeskModel, state: AppState, now: Now) {
    val desk = app.desk
    val format = state.format
    val scope = rememberCoroutineScope()
    var query by rememberSaveable { mutableStateOf("") }
    var clinic by rememberSaveable { mutableStateOf(ALL) }
    var show by rememberSaveable { mutableStateOf(ALL) }
    var page by rememberSaveable { mutableIntStateOf(1) }
    var refreshing by rememberSaveable { mutableStateOf(false) }
    val next = remember(state.appointments, now.day) {
        state.appointments
            .filter { it.status == AppointmentStatus.Booked && (it.day > now.day || (it.day == now.day && it.start >= now.minute)) }
            .groupBy { it.patientId }
            .mapValues { (_, visits) -> visits.minWith(Schedule.byTime) }
    }
    val missed = remember(state.appointments, now.day) {
        val since = Time.addDays(now.day, -90)
        state.appointments.filter { it.status == AppointmentStatus.NoShow && it.day >= since }.map { it.patientId }.toSet()
    }
    val sorted = remember(state.patients) { state.patients.sortedWith(compareBy({ it.last }, { it.first })) }
    val words = query.trim().lowercase().split(" ").filter(String::isNotBlank)
    val digits = query.filter(Char::isDigit)
    val shown = sorted.filter { p ->
        val matches = words.isEmpty() ||
            words.all { w -> p.first.lowercase().startsWith(w) || p.last.lowercase().startsWith(w) || p.preferred.lowercase().startsWith(w) } ||
            (digits.length >= 3 && (p.phone.filter(Char::isDigit).contains(digits) || p.id.drop(2).contains(digits)))
        val inClinic = clinic == ALL || p.clinicId == clinic
        val fits = when (show) {
            "booked" -> p.id in next
            "allergies" -> p.allergies.isNotBlank()
            "recent" -> Time.daysBetween(p.registered, now.day) <= 90
            "missed" -> p.id in missed
            else -> true
        }
        matches && inClinic && fits
    }
    val pageCount = maxOf(1, (shown.size + PAGE - 1) / PAGE)
    val current = page.coerceIn(1, pageCount)
    val isFiltered = query.isNotBlank() || clinic != ALL || show != ALL
    val clear = {
        query = ""
        clinic = ALL
        show = ALL
        page = 1
    }
    val turn = { next: Double -> page = next.toInt() }
    PatientsScreen(
        model = PatientsModel(
            loadStatus = loadStatus(desk, "patients", empty = shown.isEmpty()),
            words = Words.Patients,
            description = Words.Patients.description(state.patients.size),
            refreshing = refreshing,
            canRegister = state.can.records,
            query = query,
            clinicOptions = options(listOf(ALL to Words.Common.ALL_CLINICS) + state.clinics.map { it.id to it.name }),
            clinic = clinic,
            showOptions = options(
                ALL to Words.Patients.SHOW_ALL,
                "booked" to Words.Patients.SHOW_BOOKED,
                "allergies" to Words.Patients.SHOW_ALLERGIES,
                "recent" to Words.Patients.SHOW_RECENT,
                "missed" to Words.Patients.SHOW_MISSED,
            ),
            show = show,
            isFiltered = isFiltered,
            resultCount = PMFilterResultCount(shown = shown.size.toDouble(), total = state.patients.size.toDouble()),
            emptyState = PMEmptyStateProps(
                title = Words.Patients.EMPTY_TITLE,
                icon = PMIconRole.Search,
                description = Words.Patients.EMPTY_BODY,
                action = if (isFiltered) {
                    { PMButton(label = Words.Patients.EMPTY_ACTION, appearance = PMButtonAppearance.OutlineNeutral, onClick = clear) }
                } else {
                    null
                },
            ),
            rows = shown.drop((current - 1) * PAGE).take(PAGE).map { p ->
                val visit = next[p.id]
                PatientRow(
                    id = p.id,
                    name = p.name,
                    detail = Words.Patients.row(format.date(p.dob), visit?.let { Words.Patients.next(format.day(it.day, now.day), format.time(it.start)) } ?: Words.Patients.NO_NEXT),
                    number = Words.Patients.number(p.id),
                    allergy = p.allergies.isNotBlank(),
                )
            },
            page = current.toDouble(),
            pageCount = pageCount.toDouble(),
            hasPages = pageCount > 1,
        ),
        actions = object : PatientsActions {
            override fun onRetry() = desk.loads.retry("patients")

            override fun onRefresh() {
                scope.launch {
                    refreshing = true
                    delay(600)
                    refreshing = false
                }
            }

            override fun onRegister() {
                desk.dispatch(Action.SetPatientDraft(state.patientDraft?.takeIf { it.id == null && !it.forBooking } ?: PatientDraft()))
                desk.router.open(Destination.Intake)
            }

            override fun onQueryChange(value: String) {
                query = value
                page = 1
            }

            override fun onClinicChange(value: String?) {
                clinic = value ?: ALL
                page = 1
            }

            override fun onShowChange(value: String?) {
                show = value ?: ALL
                page = 1
            }

            override fun onClear() = clear()

            override fun onOpen(patientId: String) = desk.router.open(Destination.PatientRecord(patientId))

            override fun onPageChange(page: Double) = turn(page)
        },
    )
}
