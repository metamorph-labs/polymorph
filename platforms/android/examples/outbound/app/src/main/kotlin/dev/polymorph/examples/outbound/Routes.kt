// The routes of the emitted screens. Each reads its store, builds the model
// its screen's spec declares, and implements the screen's actions against the
// stores and the router. The screens themselves (`*Screen.kt`, written by
// `emit-screens.sh` from `Screens/*.json`) hold none of this.

package dev.polymorph.examples.outbound

import androidx.activity.compose.BackHandler
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBespoke
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMChoiceValue
import dev.polymorph.ui.PMDataTableColumn
import dev.polymorph.ui.PMDataTableSort
import dev.polymorph.ui.PMDateRange
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMRelativeTime
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSortDirection
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMStep
import dev.polymorph.ui.PMTime
import java.time.LocalDate
import kotlinx.coroutines.launch

/* Sign in ------------------------------------------------------------------ */

@Composable
fun SignInRoute(app: Outbound) {
    val session by app.session.state.collectAsState()
    val words = app.data.words.signIn
    val focus = LocalFocusManager.current
    if (session.step == SignInStep.Phone) {
        SignInScreen(
            model = SignInModel(
                loadStatus = PMLoadStatus.Ready,
                words = words,
                tagline = app.data.product.tagline,
                phone = session.phone,
                appleLabel = words.providers[0],
                googleLabel = words.providers[1],
                phoneError = AppWords.PHONE_REQUIRED.takeIf { session.fault == SignInFault.Phone },
            ),
            actions = object : SignInActions {
                override fun onPhoneChange(value: String) = app.session.setPhone(value)
                // PhoneInput reports its number when the field loses focus, and a tap on a
                // Button moves no focus in Compose, so the focus is cleared before the store reads.
                override fun onSendCode() {
                    focus.clearFocus()
                    app.session.sendCode()
                }
                override fun onProvider() = app.session.signInWithProvider()
            },
        )
    } else {
        BackHandler { app.session.backToPhone() }
        SignInCodeScreen(
            model = SignInCodeModel(
                loadStatus = PMLoadStatus.Ready,
                words = words,
                backLabel = app.data.words.book.back,
                code = session.code,
                codeError = AppWords.CODE_REQUIRED.takeIf { session.fault == SignInFault.Code },
            ),
            actions = object : SignInCodeActions {
                override fun onCodeChange(value: String) = app.session.setCode(value)
                override fun onVerify() = app.session.verify()
                override fun onBack() = app.session.backToPhone()
            },
        )
    }
}

/* Settings ----------------------------------------------------------------- */

@Composable
fun SettingsRoute(app: Outbound) {
    val session by app.session.state.collectAsState()
    var signOutOpen by remember { mutableStateOf(false) }
    val words = app.data.words.settings
    SettingsScreen(
        model = SettingsModel(
            loadStatus = PMLoadStatus.Ready,
            title = app.data.words.tabs[Tab.Settings.ordinal],
            words = words,
            name = session.name,
            pairing = session.pairing,
            pairingOptions = Pairings.options,
            mode = when (session.mode) {
                ModeChoice.System -> PMModePreference.System
                ModeChoice.Light -> PMModePreference.Light
                ModeChoice.Dark -> PMModePreference.Dark
            },
            modeMessages = PMModeSwitchMessages(system = words.modes[0], light = words.modes[1], dark = words.modes[2]),
            notifyDelays = session.notifyDelays,
            notifyReminders = session.notifyReminders,
            notifyOffers = session.notifyOffers,
            currency = session.currencyCode,
            currencyOptions = app.data.currencies.map {
                PMSelectOptionEntry.Option(PMSelectOption(value = it.code, label = "${it.name} (${it.code})"))
            },
            accountTitle = AppWords.ACCOUNT,
            signOutBody = AppWords.SIGN_OUT_BODY,
            signOutOpen = signOutOpen,
        ),
        actions = object : SettingsActions {
            override fun onNameCommit(value: String) = app.session.setName(value)
            override fun onPairingChange(value: String?) {
                value?.let(app.session::setPairing)
            }
            override fun onModeChange(value: PMModePreference) = app.session.setMode(
                when (value) {
                    PMModePreference.System -> ModeChoice.System
                    PMModePreference.Light -> ModeChoice.Light
                    PMModePreference.Dark -> ModeChoice.Dark
                },
            )
            override fun onNotifyDelaysChange(next: Boolean) = app.session.setNotifyDelays(next)
            override fun onNotifyRemindersChange(next: Boolean) = app.session.setNotifyReminders(next)
            override fun onNotifyOffersChange(next: Boolean) = app.session.setNotifyOffers(next)
            override fun onCurrencyChange(value: String?) {
                value?.let(app.session::setCurrency)
            }
            override fun onSignOutOpenChange(open: Boolean) {
                signOutOpen = open
            }
            override fun onSignOutAsk() {
                signOutOpen = true
            }
            override fun onSignOut() {
                signOutOpen = false
                app.signOut()
            }
        },
    )
}

/* Trips -------------------------------------------------------------------- */

/** A trip as the list shows it. */
data class TripRow(
    val id: String,
    val title: String,
    val dates: String,
    val status: TripStatus,
    val statusLabel: String,
    /** The first day as an ISO date, which RelativeTime measures from today. */
    val start: String,
)

fun tripRows(trips: List<Trip>, words: TripsWords): List<TripRow> = trips.map {
    TripRow(
        id = it.id,
        title = it.title,
        dates = "${it.start.short()} to ${it.end.short()}",
        status = it.status,
        statusLabel = words.status(it.status),
        start = it.start.toString(),
    )
}

fun statusTone(status: TripStatus): PMBadgeTone = when (status) {
    TripStatus.Confirmed -> PMBadgeTone.Success
    TripStatus.Pending -> PMBadgeTone.Info
    TripStatus.Delayed -> PMBadgeTone.Warning
    TripStatus.Completed -> PMBadgeTone.Neutral
    TripStatus.Cancelled -> PMBadgeTone.Danger
}

private val tripColumns: List<PMDataTableColumn<TripRow>> = listOf(
    PMDataTableColumn(key = "trip", header = AppWords.TRIP, value = { it.title }),
    PMDataTableColumn(key = "dates", header = AppWords.DAYS, value = { it.dates }),
    PMDataTableColumn(
        key = "status",
        header = AppWords.STATUS,
        value = { it.statusLabel },
        cell = { PMBadge(children = it.statusLabel, tone = statusTone(it.status)) },
    ),
    PMDataTableColumn(
        key = "starts",
        header = AppWords.STARTS,
        value = { it.start },
        cell = { PMRelativeTime(value = it.start) },
    ),
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TripsRoute(app: Outbound) {
    val state by app.trips.state.collectAsState()
    val scope = rememberCoroutineScope()
    val words = app.data.words.trips
    LaunchedEffect(app) { app.trips.load() }
    val visible = TripsStore.visible(state.trips, state.filter, app.data.today)
    val upcoming = state.filter == TripFilter.Upcoming
    val model = TripsModel(
        loadStatus = when {
            state.loading -> PMLoadStatus.Loading
            visible.isEmpty() -> PMLoadStatus.Empty
            else -> PMLoadStatus.Ready
        },
        title = app.data.words.tabs[Tab.Trips.ordinal],
        filterLabel = AppWords.TRIP_FILTER,
        filter = state.filter.name,
        filterOptions = TripFilter.entries.map { PMSegmentedControlOption(value = it.name, label = words.filters[it.ordinal]) },
        columns = tripColumns,
        trips = tripRows(visible, words),
        emptyState = PMEmptyStateProps(
            title = if (upcoming) words.emptyUpcomingTitle else words.emptyPastTitle,
            description = if (upcoming) words.emptyUpcomingBody else words.emptyPastBody,
            icon = PMIconRole.Calendar,
            action = if (upcoming) {
                { PMButton(label = words.findStay, onClick = { app.router.select(Tab.Explore) }) }
            } else {
                null
            },
        ),
    )
    val actions = object : TripsActions {
        override fun onFilterChange(value: String) = app.trips.setFilter(TripFilter.valueOf(value))
        override fun getRowId(trip: TripRow): String = trip.id
        override fun onRowClick(trip: TripRow) = app.router.open(Destination.Itinerary(trip.id))
    }
    PMBespoke(
        reason = "Pull to refresh. No member refreshes a page, so Material's pull-to-refresh box wraps " +
            "the screen and reads the page's own scroll.",
    ) {
        PullToRefreshBox(isRefreshing = state.refreshing, onRefresh = { scope.launch { app.trips.refresh() } }) {
            TripsScreen(model = model, actions = actions)
        }
    }
}

/* Budget ------------------------------------------------------------------- */

/** One total of the budget's two summaries: a category's or a day's. */
data class BudgetTotal(
    val id: String,
    val label: String,
    val amount: String,
    /** The total as a part of everything spent, from 0 to 100. */
    val share: Double,
)

/** One expense as the table shows it, with what the sort orders by. */
data class BudgetRow(
    val id: String,
    val date: LocalDate,
    val day: String,
    val what: String,
    val category: String,
    val amountGBP: Double,
    val amount: String,
)

fun sortedRows(rows: List<BudgetRow>, sort: PMDataTableSort): List<BudgetRow> {
    val order: Comparator<BudgetRow> = when (sort.key) {
        "what" -> compareBy { it.what }
        "category" -> compareBy { it.category }
        "amount" -> compareBy { it.amountGBP }
        else -> compareBy { it.date }
    }
    return rows.sortedWith(if (sort.direction == PMSortDirection.Asc) order else order.reversed())
}

@Composable
fun BudgetRoute(app: Outbound, tripId: String) {
    val state by app.trips.state.collectAsState()
    val session by app.session.state.collectAsState()
    val (sort, setSort) = remember { mutableStateOf(PMDataTableSort(key = "day", direction = PMSortDirection.Asc)) }
    val trip = state.trips.firstOrNull { it.id == tripId } ?: return
    val words = app.data.words.budget
    val currency = app.data.currency(session.currencyCode)
    val budget = Budget.of(trip)
    fun money(amountGBP: Double) = Money.format(amountGBP, currency)
    fun share(amountGBP: Double) = if (budget.spentGBP > 0) amountGBP / budget.spentGBP * 100 else 0.0
    val totalColumns = { first: String ->
        listOf(
            PMDataTableColumn<BudgetTotal>(key = "label", header = first, value = { it.label }),
            PMDataTableColumn(key = "amount", header = words.columnAmount, value = { it.amount }, numeric = true),
            // Android has no chart members, so each total's part of the spending is a Meter.
            PMDataTableColumn(
                key = "share",
                header = AppWords.SHARE,
                value = { AppWords.percent(it.share) },
                cell = {
                    PMMeter(
                        label = "${it.label}: ${AppWords.SHARE}",
                        value = it.share,
                        max = 100.0,
                        valueText = AppWords.percent(it.share),
                    )
                },
            ),
        )
    }
    val rows = budget.rows.mapIndexed { index, (date, spend) ->
        BudgetRow("row-$index", date, date.short(), spend.what, spend.category, spend.amountGBP, money(spend.amountGBP))
    }
    BudgetScreen(
        model = BudgetModel(
            loadStatus = PMLoadStatus.Ready,
            title = app.data.words.itinerary.budget,
            tripTitle = trip.title,
            words = words,
            backLabel = app.data.words.book.back,
            stats = listOf(
                PMStatProps(
                    label = words.spent,
                    value = money(budget.spentGBP),
                    description = AppWords.ofBudget(money(budget.budgetGBP)),
                    numeric = true,
                ),
                PMStatProps(label = words.remaining, value = money(budget.remainingGBP), numeric = true),
                PMStatProps(label = words.perDay, value = money(budget.perDayGBP), numeric = true),
            ),
            categoryColumns = totalColumns(words.columnCategory),
            categories = budget.byCategory.map { (category, amount) -> BudgetTotal(category, category, money(amount), share(amount)) },
            dayColumns = totalColumns(words.columnDay),
            days = budget.byDay.map { (date, amount) -> BudgetTotal(date.toString(), date.short(), money(amount), share(amount)) },
            rowColumns = listOf(
                PMDataTableColumn(key = "what", header = words.columnWhat, value = { it.what }, sortable = true),
                PMDataTableColumn(key = "day", header = words.columnDay, value = { it.day }, sortable = true),
                PMDataTableColumn(key = "category", header = words.columnCategory, value = { it.category }, sortable = true),
                PMDataTableColumn(
                    key = "amount",
                    header = words.columnAmount,
                    value = { it.amount },
                    sortable = true,
                    numeric = true,
                ),
            ),
            rows = sortedRows(rows, sort),
            sort = sort,
            emptyState = PMEmptyStateProps(title = AppWords.NO_EXPENSES, icon = PMIconRole.Ledger),
        ),
        actions = object : BudgetActions {
            override fun onBack() {
                app.router.back()
            }
            override fun getTotalId(total: BudgetTotal): String = total.id
            override fun getRowId(row: BudgetRow): String = row.id
            override fun onSortChange(sort: PMDataTableSort) = setSort(sort)
        },
    )
}

/* Book --------------------------------------------------------------------- */

private fun fieldId(field: BookingField): String = when (field) {
    BookingField.Dates -> "dates"
    BookingField.Room -> "room"
    BookingField.Name -> "name"
    BookingField.Email -> "email"
}

@Composable
fun BookRoute(app: Outbound, stayId: String) {
    val draft by app.booking.draft.collectAsState()
    val session by app.session.state.collectAsState()
    val current = draft ?: return
    val stay = app.data.stay(stayId)
    val words = app.data.words.book
    val focus = LocalFocusManager.current
    // PhoneInput and NumberInput report when the field loses focus, and a tap on a Button moves
    // no focus in Compose, so the focus is cleared before the store reads the draft.
    val leaveFieldThen: (() -> Unit) -> Unit = { then ->
        focus.clearFocus()
        then()
    }
    val currency = app.data.currency(session.currencyCode)
    val title = app.data.words.stay.book
    val steps = words.steps.mapIndexed { index, label ->
        PMStep(label = label, error = current.errors.any { it.field.step == index }.takeIf { it })
    }
    val errors = current.errors.filter { it.field.step == current.step }
        .map { PMErrorSummaryError(label = it.message, fieldId = fieldId(it.field)) }
    val leave = {
        app.booking.close()
        app.router.back()
        Unit
    }
    // Back returns a step, and leaves the form from the first.
    BackHandler { if (current.step == 0) leave() else app.booking.back() }
    when (current.step) {
        0 -> BookDatesScreen(
            model = BookDatesModel(
                loadStatus = PMLoadStatus.Ready,
                title = title,
                stayName = stay.name,
                words = words,
                steps = steps,
                errorTitle = AppWords.ERROR_SUMMARY,
                errors = errors,
                datesLabel = app.data.words.explore.datesLabel,
                guestsLabel = app.data.words.explore.guestsLabel,
                dates = range(current.checkIn, current.checkOut),
                today = app.data.today.calendar(),
                datesError = current.error(BookingField.Dates),
                guests = current.guests.toDouble(),
                maxGuests = stay.sleeps.toDouble(),
            ),
            actions = object : BookDatesActions {
                override fun onDatesChange(value: PMDateRange?) =
                    app.booking.edit { copy(checkIn = value?.start?.local(), checkOut = value?.end?.local()) }
                override fun onGuestsChange(value: Double?) =
                    app.booking.edit { copy(guests = (value ?: 1.0).toInt().coerceIn(1, stay.sleeps)) }
                override fun onNext() = leaveFieldThen { app.booking.next() }
                override fun onBack() = leave()
                override fun onSubmit() = leaveFieldThen { app.booking.next() }
            },
        )
        1 -> BookRoomScreen(
            model = BookRoomModel(
                loadStatus = PMLoadStatus.Ready,
                title = title,
                stayName = stay.name,
                words = words,
                steps = steps,
                errorTitle = AppWords.ERROR_SUMMARY,
                errors = errors,
                roomOptions = stay.rooms.map { room ->
                    val price = Money.format(stay.pricePerNightGBP + room.extraPerNightGBP, currency)
                    PMChoiceCardOption(
                        value = room.id,
                        label = room.name,
                        description = "${room.description} $price ${app.data.words.explore.perNight}.",
                    )
                },
                room = current.roomId?.let { PMChoiceValue.Single(it) },
                roomError = current.error(BookingField.Room),
                extraOptions = app.data.extras.map { extra ->
                    val price = extra.pricePerNightGBP?.let {
                        "${Money.format(it, currency)} ${app.data.words.explore.perNight}"
                    } ?: Money.format(extra.priceGBP ?: 0.0, currency)
                    PMChoiceCardOption(value = extra.id, label = extra.name, description = price)
                },
                extras = PMChoiceValue.Multiple(current.extras.toList()),
            ),
            actions = object : BookRoomActions {
                override fun onRoomChange(value: PMChoiceValue) =
                    app.booking.edit { copy(roomId = (value as? PMChoiceValue.Single)?.value) }
                override fun onExtrasChange(value: PMChoiceValue) =
                    app.booking.edit { copy(extras = (value as? PMChoiceValue.Multiple)?.value.orEmpty().toSet()) }
                override fun onNext() = leaveFieldThen { app.booking.next() }
                override fun onBack() = app.booking.back()
                override fun onSubmit() = leaveFieldThen { app.booking.next() }
            },
        )
        else -> BookDetailsScreen(
            model = BookDetailsModel(
                loadStatus = PMLoadStatus.Ready,
                title = title,
                stayName = stay.name,
                words = words,
                steps = steps,
                errorTitle = AppWords.ERROR_SUMMARY,
                errors = errors,
                name = current.name,
                nameError = current.error(BookingField.Name),
                email = current.email,
                emailError = current.error(BookingField.Email),
                phone = current.phone,
                arrival = current.arrival?.let(::time),
                notes = current.notes,
                total = Money.format(BookingStore.totalGBP(current, app.data), currency),
                confirming = current.confirming,
            ),
            actions = object : BookDetailsActions {
                override fun onNameChange(value: String) = app.booking.edit { copy(name = value) }
                override fun onEmailChange(value: String) = app.booking.edit { copy(email = value) }
                override fun onPhoneChange(value: String) = app.booking.edit { copy(phone = value) }
                override fun onArrivalChange(value: PMTime?) = app.booking.edit {
                    copy(arrival = value?.let { "%02d:%02d".format(it.hour.toInt(), it.minute.toInt()) })
                }
                override fun onNotesChange(value: String) = app.booking.edit { copy(notes = value) }
                override fun onConfirmOpenChange(open: Boolean) {
                    if (!open) app.booking.dismissConfirm()
                }
                override fun onConfirm() {
                    if (app.booking.confirm() != null) {
                        app.router.select(Tab.Trips)
                        app.trips.setFilter(TripFilter.Upcoming)
                        app.notify(words.booked)
                    }
                }
                override fun onBack() = app.booking.back()
                override fun onSubmit() = leaveFieldThen { app.booking.submit() }
            },
        )
    }
}

private fun range(checkIn: LocalDate?, checkOut: LocalDate?): PMDateRange? =
    if (checkIn != null && checkOut != null) PMDateRange(checkIn.calendar(), checkOut.calendar()) else null

private fun time(text: String): PMTime {
    val (hour, minute) = text.split(":").map(String::toDouble)
    return PMTime(hour = hour, minute = minute, second = 0.0, millisecond = 0.0)
}
