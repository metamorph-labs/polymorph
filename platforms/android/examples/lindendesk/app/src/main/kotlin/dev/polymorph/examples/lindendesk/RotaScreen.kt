// The rota: a clinic's month of shifts and leave, week by week, with each person's planned hours
// against their contract. The practice manager edits it as a draft and publishes it; everyone else
// reads what is published. Written by hand: each week groups its own days, and each shift opens
// the shift dialog with its own problems.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCardHeadingLevel
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDatePicker
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioGroupOrientation
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTimeInput

/** The shift dialog's subject: a shift being changed, or a new one on a day. */
private data class Editing(val shiftId: String?, val day: String)

@Composable
fun RotaRoute(app: LindenDeskModel, state: AppState, now: Now) {
    val desk = app.desk
    val format = state.format
    val me = state.me
    val manage = state.can.manage
    val thisMonth = Time.monthOf(now.day)
    val month = app.rotaMonth ?: thisMonth
    var clinic by rememberSaveable { mutableStateOf<String?>(null) }
    var mine by rememberSaveable { mutableStateOf(me.role == Role.Practitioner) }
    var editingDay by rememberSaveable { mutableStateOf<String?>(null) }
    var editingShift by rememberSaveable { mutableStateOf<String?>(null) }
    var discarding by rememberSaveable { mutableStateOf(false) }
    val clinicId = clinic ?: (state.clinic(me.clinicIds.firstOrNull())?.id ?: state.clinics.first().id)
    val months = (-1..2).map { Time.addMonths(thisMonth, it) }
    val status = Rota.monthStatus(state.shifts, month, clinicId)
    // Staff see the published rota; the manager sees it as it is being edited.
    val visible = state.shifts.filter { shift ->
        Time.monthOf(shift.day) == month &&
            (if (manage) true else shift.state == ShiftState.Published) &&
            (if (mine) shift.staffId == me.id else shift.clinicId == clinicId || shift.kind == ShiftKind.Leave && state.person(shift.staffId)?.clinicIds?.contains(clinicId) == true)
    }
    val previous = Time.addMonths(month, -1)
    val empty = visible.isEmpty()
    PMListPage(
        loadStatus = loadStatus(desk, "rota:$month", empty = empty),
        onRetry = { desk.loads.retry("rota:$month") },
        title = Words.RotaWords.TITLE,
        description = if (mine) Words.RotaWords.ownDescription(format.month(month)) else Words.RotaWords.description(format.month(month), state.clinic(clinicId)?.name ?: Words.Common.CLINIC),
        backLabel = if (Tab.Rota in Rights.tabs(me.role)) null else Words.Common.BACK,
        onBack = if (Tab.Rota in Rights.tabs(me.role)) null else ({ desk.router.back() }),
        emptyState = PMEmptyStateProps(
            title = Words.RotaWords.emptyTitle(format.month(month)),
            icon = PMIconRole.Calendar,
            description = if (manage) Words.RotaWords.EMPTY_BODY else Words.RotaWords.EMPTY_BODY_STAFF,
            action = if (manage) {
                {
                    PMButton(
                        label = Words.RotaWords.copy(format.month(previous)),
                        icon = PMIconRole.Copy,
                        appearance = PMButtonAppearance.SolidAccent,
                        onClick = { copy(desk, state, previous, month, clinicId, format) },
                    )
                }
            } else {
                null
            },
        ),
        actions = if (manage) {
            {
                PMInline(gap = PMSpaceStep.S2) {
                    PMButton(
                        label = Words.RotaWords.ADD,
                        icon = PMIconRole.Add,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        size = PMControlSize.Sm,
                        onClick = {
                            editingShift = null
                            editingDay = maxOf(now.day, "$month-01")
                        },
                    )
                    if (status.state == MonthState.Changed || status.state == MonthState.Draft) {
                        PMButton(
                            label = Words.RotaWords.PUBLISH,
                            icon = PMIconRole.Send,
                            appearance = PMButtonAppearance.SolidAccent,
                            size = PMControlSize.Sm,
                            onClick = { desk.run(Action.PublishMonth(month, Words.RotaWords.published(format.month(month)))) },
                        )
                    }
                    PMMenu(
                        trigger = { PMButton(label = Words.RotaWords.MORE, icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm) },
                        items = buildList {
                            add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.RotaWords.copy(format.month(previous)), icon = PMIconRole.Copy) { copy(desk, state, previous, month, clinicId, format) }))
                            if (status.changes > 0) {
                                add(PMMenuEntry.Separator)
                                add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.RotaWords.DISCARD, icon = PMIconRole.Undo, tone = PMMenuItemEntryTone.Danger) { discarding = true }))
                            }
                        },
                    )
                }
            }
        } else {
            null
        },
        filters = {
            PMFilterBar(
                isFiltered = month != thisMonth || clinic != null,
                onClear = {
                    app.rotaMonth = null
                    clinic = null
                },
            ) {
                PMSelect(
                    options = options(months.map { it to format.month(it) }),
                    value = month,
                    onChange = { app.rotaMonth = it },
                    ariaLabel = Words.RotaWords.MONTH,
                    size = PMControlSize.Sm,
                )
                if (!mine) {
                    PMSelect(
                        options = options(state.clinics.map { it.id to it.name }),
                        value = clinicId,
                        onChange = { clinic = it },
                        ariaLabel = Words.RotaWords.CLINIC,
                        size = PMControlSize.Sm,
                    )
                }
                if (me.role == Role.Practitioner) {
                    PMSegmentedControl(
                        options = listOf(
                            PMSegmentedControlOption(value = "mine", label = Words.RotaWords.MINE),
                            PMSegmentedControlOption(value = "everyone", label = Words.RotaWords.EVERYONE),
                        ),
                        label = Words.RotaWords.WHO,
                        value = if (mine) "mine" else "everyone",
                        onChange = { mine = it == "mine" },
                    )
                }
            }
        },
        body = PMListPageBody.Bare,
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            if (manage) {
                PMAlert(
                    text = Words.RotaWords.stateHelp(status.state, status.changes),
                    tone = if (status.state == MonthState.Published) PMAlertTone.Success else PMAlertTone.Info,
                    title = Words.RotaWords.state(status.state),
                )
            }
            Time.monthWeeks(month, format.firstDay).forEach { week ->
                val days = week.filter { Time.monthOf(it) == month }
                val inWeek = visible.filter { it.day in days }.sortedWith(compareBy({ it.day }, { it.start }))
                val leave = inWeek.count { it.kind == ShiftKind.Leave }
                PMCard(
                    title = Words.RotaWords.week(format.day(days.first(), now.day), format.day(days.last(), now.day)),
                    headingLevel = PMCardHeadingLevel.HeadingLevel2,
                    description = Words.RotaWords.weekSummary(inWeek.size - leave, leave),
                ) {
                    if (inWeek.isEmpty()) {
                        PMText(text = Words.RotaWords.NOTHING_THIS_WEEK, tone = PMTextTone.Secondary)
                    } else {
                        PMList(label = Words.RotaWords.week(format.day(days.first(), now.day), format.day(days.last(), now.day))) {
                            inWeek.forEach { shift -> ShiftRow(state, now, shift, mine, manage) { editingShift = shift.id; editingDay = shift.day } }
                        }
                    }
                }
            }
            if (!mine) Hours(state, visible, month, clinicId, format)
        }
    }
    if (manage) {
        ShiftDialog(
            app = app,
            state = state,
            now = now,
            editing = editingDay?.let { Editing(editingShift, it) },
            clinicId = clinicId,
            onClose = {
                editingDay = null
                editingShift = null
            },
        )
        PMConfirmDialog(
            title = Words.RotaWords.discardTitle(format.month(month)),
            description = Words.RotaWords.discardBody(status.changes),
            confirmLabel = Words.RotaWords.DISCARD_CONFIRM,
            cancelLabel = Words.RotaWords.DISCARD_CANCEL,
            tone = PMConfirmDialogTone.Danger,
            open = discarding,
            onOpenChange = { discarding = it },
            onConfirm = {
                discarding = false
                desk.run(Action.DiscardMonth(month, Words.RotaWords.discarded(format.month(month))))
            },
        )
    }
}

private fun copy(desk: Desk, state: AppState, from: String, to: String, clinicId: String, format: Format) {
    val existing = state.shifts.filter { Time.monthOf(it.day) == to && it.clinicId == clinicId }.map { it.id }.toSet()
    val copied = Rota.copyMonth(state.shifts, from, to, clinicId).filter { it.id !in existing }
    if (copied.isEmpty()) {
        desk.notify(Words.RotaWords.nothingToCopy(format.month(from)), success = false)
    } else {
        desk.dispatch(Action.CopyMonth(copied))
        desk.notify(Words.RotaWords.copied(copied.size, format.month(from)))
    }
}

@Composable
private fun ShiftRow(state: AppState, now: Now, shift: Shift, mine: Boolean, manage: Boolean, onEdit: () -> Unit) {
    val format = state.format
    val person = state.personName(shift.staffId)
    val day = format.day(shift.day, now.day)
    PMListItem(
        title = if (mine) day else "$day · $person",
        description = if (shift.kind == ShiftKind.Leave) Words.RotaWords.LEAVE else "${format.span(shift.start, shift.end - shift.start)} ${Words.RotaWords.at(state.clinic(shift.clinicId)?.name ?: Words.Common.CLINIC)}",
        trailing = {
            PMInline(gap = PMSpaceStep.S1) {
                when {
                    shift.removed -> PMBadge(children = Words.RotaWords.GOING, tone = PMBadgeTone.Danger, variant = PMBadgeVariant.Outline)
                    shift.state == ShiftState.Draft -> PMBadge(children = Words.RotaWords.DRAFT, tone = PMBadgeTone.Info)
                    shift.kind == ShiftKind.Leave -> PMBadge(children = Words.RotaWords.LEAVE, tone = PMBadgeTone.Warning, variant = PMBadgeVariant.Outline)
                }
            }
        },
        onSelect = if (manage && !shift.removed) onEdit else null,
    )
}

/** Each person's planned hours this month against their contract, drafts counted. */
@Composable
private fun Hours(state: AppState, visible: List<Shift>, month: String, clinicId: String, format: Format) {
    val days = Time.monthDays(month)
    val weeks = days.size / 7.0
    val people = state.staff.filter { clinicId in it.clinicIds && it.hours > 0 && visible.any { s -> s.staffId == it.id } }
    if (people.isEmpty()) return
    PMCard(title = Words.RotaWords.hoursTitle(format.month(month)), headingLevel = PMCardHeadingLevel.HeadingLevel2, description = Words.RotaWords.HOURS_HELP) {
        PMStack(gap = PMSpaceStep.S4) {
            people.forEach { person ->
                val planned = Rota.hoursOver(state.shifts, person.id, days)
                val contract = (person.hours * weeks).toInt()
                PMMeter(
                    label = Words.RotaWords.hoursLabel(person.name),
                    value = planned,
                    min = 0.0,
                    max = maxOf(contract.toDouble(), planned),
                    valueText = Words.RotaWords.hoursText(if (planned % 1.0 == 0.0) planned.toInt().toString() else planned.toString(), contract),
                )
            }
        }
    }
}

/** Adds a shift or leave to the draft, or changes or removes one, refusing what the clinic's hours or the person's other shifts rule out. */
@Composable
private fun ShiftDialog(app: LindenDeskModel, state: AppState, now: Now, editing: Editing?, clinicId: String, onClose: () -> Unit) {
    val desk = app.desk
    val format = state.format
    val old = editing?.shiftId?.let { id -> state.shifts.firstOrNull { it.id == id } }
    val key = "${editing?.shiftId}/${editing?.day}"
    var staffId by rememberSaveable(key) { mutableStateOf(old?.staffId) }
    var day by rememberSaveable(key) { mutableStateOf(old?.day ?: editing?.day ?: now.day) }
    var kind by rememberSaveable(key) { mutableStateOf(old?.kind?.value ?: ShiftKind.Shift.value) }
    var start by rememberSaveable(key) { mutableStateOf<Int?>(old?.start ?: 480) }
    var end by rememberSaveable(key) { mutableStateOf<Int?>(old?.end ?: 960) }
    var tried by rememberSaveable(key) { mutableStateOf(false) }
    val leave = kind == ShiftKind.Leave.value
    val shiftClinic = old?.clinicId ?: clinicId
    val clinic = state.clinic(shiftClinic)
    val people = state.staff.filter { shiftClinic in it.clinicIds && it.role != Role.Receptionist || it.id == old?.staffId }
    val shift = staffId?.let { who ->
        Shift(
            id = old?.id ?: "s-$who-$shiftClinic-$day",
            staffId = who,
            clinicId = shiftClinic,
            day = day,
            start = if (leave) 0 else start ?: 0,
            end = if (leave) 1440 else end ?: 0,
            kind = if (leave) ShiftKind.Leave else ShiftKind.Shift,
            state = ShiftState.Draft,
        )
    }
    val problem = shift?.takeIf { leave || (start != null && end != null) }?.let { Rota.shiftProblem(state.diary, it) }
    val personError = if (tried && staffId == null) Words.RotaWords.PERSON_REQUIRED else null
    val timeError = when {
        !tried -> null
        !leave && (start == null || end == null) -> Words.RotaWords.TIME_REQUIRED
        problem == ShiftProblem.Order -> Words.RotaWords.ORDER
        problem == ShiftProblem.Closed -> Words.RotaWords.closed(clinic?.name ?: Words.Common.CLINIC)
        problem is ShiftProblem.OutsideHours -> Words.RotaWords.outside(clinic?.name ?: Words.Common.CLINIC, format.time(problem.open), format.time(problem.close))
        problem is ShiftProblem.Overlap -> Words.RotaWords.overlap(
            if (problem.with.kind == ShiftKind.Leave) Words.RotaWords.OVERLAP_LEAVE else Words.RotaWords.overlapShift(format.span(problem.with.start, problem.with.end - problem.with.start)),
        )
        else -> null
    }
    val uncovered = staffId?.let { who -> Rota.visitsUncovered(state.appointments, who, day, shift?.takeIf { it.kind == ShiftKind.Shift }) }
        ?.filter { old != null || leave }
        .orEmpty()
    PMDialog(
        title = old?.let { Words.RotaWords.dialogEdit(state.personName(it.staffId)) } ?: Words.RotaWords.DIALOG_ADD,
        open = editing != null,
        onOpenChange = { if (!it) onClose() },
        closeLabel = Words.Common.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, wrap = true) {
                if (old != null) {
                    PMButton(
                        label = Words.RotaWords.REMOVE,
                        icon = PMIconRole.Delete,
                        appearance = PMButtonAppearance.OutlineDanger,
                        onClick = {
                            desk.dispatch(Action.RemoveShift(old.id))
                            desk.notify(Words.RotaWords.REMOVED)
                            onClose()
                        },
                    )
                }
                PMButton(
                    label = Words.RotaWords.SAVE,
                    appearance = PMButtonAppearance.SolidAccent,
                    onClick = {
                        tried = true
                        if (shift != null && problem == null && (leave || (start != null && end != null))) {
                            desk.dispatch(Action.SaveShift(shift))
                            desk.notify(Words.RotaWords.SAVED)
                            onClose()
                        }
                    },
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMErrorSummary(
                title = Words.RotaWords.ERRORS,
                errors = listOfNotNull(personError?.let { PMErrorSummaryError(it, "shift-person") }, timeError?.let { PMErrorSummaryError(it, "shift-time") }),
            )
            PMFormField(label = Words.RotaWords.PERSON, error = personError, required = true, id = "shift-person") {
                PMSelect(options = options(people.map { it.id to it.name }), value = staffId, onChange = { staffId = it }, disabled = old != null)
            }
            PMFormField(label = Words.RotaWords.DAY, required = true) {
                PMDatePicker(
                    value = calendarDate(day),
                    onChange = { date -> date?.let { day = it.dayString() } },
                    locale = format.locale.toLanguageTag(),
                    firstDayOfWeek = format.firstDayOfWeek(),
                )
            }
            PMFormField(label = Words.RotaWords.KIND) {
                PMRadioGroup(
                    options = listOf(
                        PMRadioOption(value = ShiftKind.Shift.value, label = Words.RotaWords.KIND_SHIFT),
                        PMRadioOption(value = ShiftKind.Leave.value, label = Words.RotaWords.KIND_LEAVE),
                    ),
                    value = kind,
                    onChange = { kind = it },
                    orientation = PMRadioGroupOrientation.Horizontal,
                )
            }
            if (!leave) {
                PMFormField(label = Words.RotaWords.START, error = timeError, required = true, id = "shift-time") {
                    PMTimeInput(value = timeOf(start), onChange = { start = it?.minutes() }, hourCycle = format.hourCycleInput(), locale = format.locale.toLanguageTag())
                }
                PMFormField(label = Words.RotaWords.END, required = true) {
                    PMTimeInput(value = timeOf(end), onChange = { end = it?.minutes() }, hourCycle = format.hourCycleInput(), locale = format.locale.toLanguageTag())
                }
            } else if (timeError != null) {
                PMText(text = timeError, tone = PMTextTone.Secondary)
            }
            if (uncovered.isNotEmpty()) {
                PMAlert(text = Words.RotaWords.uncovered(uncovered.size), tone = PMAlertTone.Warning)
            }
        }
    }
}
