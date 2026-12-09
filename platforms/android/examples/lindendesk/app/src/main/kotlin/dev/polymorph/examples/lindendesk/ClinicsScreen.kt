// The clinics: each one's opening hours, the services offered and the rooms, which the practice
// manager changes and everyone else reads. Written by hand: three tabs of different shapes, each
// with its own dialog.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCardHeadingLevel
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMSwitch
import dev.polymorph.ui.PMTabDescriptor
import dev.polymorph.ui.PMTabs
import dev.polymorph.ui.PMTabsContent
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTimeInput

@Composable
fun ClinicsRoute(app: LindenDeskModel, state: AppState, now: Now) {
    val desk = app.desk
    val manage = state.can.manage
    var clinicId by rememberSaveable { mutableStateOf(state.clinicShown(now.day)) }
    var tab by rememberSaveable { mutableStateOf("hours") }
    val clinic = state.clinic(clinicId) ?: state.clinics.first()
    PMDetailPage(
        loadStatus = loadStatus(desk, "clinics"),
        onRetry = { desk.loads.retry("clinics") },
        title = Words.Clinics.TITLE,
        backLabel = Words.Common.BACK,
        onBack = { desk.router.back() },
        meta = {
            PMText(text = clinic.address, tone = PMTextTone.Secondary)
            PMText(text = Format.phone(clinic.phone), tone = PMTextTone.Secondary)
        },
        actions = {
            PMSelect(
                options = options(state.clinics.map { it.id to it.name }),
                value = clinic.id,
                onChange = { value -> value?.let { clinicId = it } },
                ariaLabel = Words.Clinics.SECTIONS,
                size = PMControlSize.Sm,
            )
        },
        tabs = {
            PMTabs(
                tabs = listOf(
                    PMTabDescriptor(value = "hours", label = Words.Clinics.TAB_HOURS),
                    PMTabDescriptor(value = "services", label = Words.Clinics.TAB_SERVICES),
                    PMTabDescriptor(value = "rooms", label = Words.Clinics.TAB_ROOMS, count = clinic.rooms.size.toDouble()),
                ),
                value = tab,
                onChange = { tab = it },
            ) {
                PMTabsContent(value = "hours") { HoursTab(app, state, now, clinic, manage) }
                PMTabsContent(value = "services") { ServicesTab(app, state, now, clinic, manage) }
                PMTabsContent(value = "rooms") { RoomsTab(app, state, now, clinic, manage) }
            }
        },
    ) {
        if (!manage) PMAlert(text = Words.Clinics.READ_ONLY, tone = PMAlertTone.Info)
    }
}

/** The booked visits from today on that a change of hours on a weekday would leave outside them. */
private fun outside(state: AppState, now: Now, clinicId: String, weekday: Int, hours: DayHours?): Int =
    state.appointments.count {
        it.clinicId == clinicId && it.status == AppointmentStatus.Booked && it.day >= now.day && Time.weekdayOf(it.day) == weekday &&
            (hours == null || it.start < hours.open || it.end > hours.close)
    }

@Composable
private fun HoursTab(app: LindenDeskModel, state: AppState, now: Now, clinic: Clinic, manage: Boolean) {
    val format = state.format
    var editing by rememberSaveable(clinic.id) { mutableStateOf<Int?>(null) }
    PMCard(title = Words.Clinics.TAB_HOURS, headingLevel = PMCardHeadingLevel.HeadingLevel2, description = Words.Clinics.HOURS_HELP) {
        PMList(label = Words.Clinics.TAB_HOURS) {
            Time.weekdayOrder(format.firstDay).forEach { weekday ->
                val hours = clinic.hours.getOrNull(weekday)
                val name = format.weekday(weekday, long = true)
                PMListItem(
                    title = name,
                    description = hours?.let { Words.Clinics.open(format.time(it.open), format.time(it.close)) } ?: Words.Clinics.CLOSED,
                    trailing = if (manage) {
                        {
                            PMButton(
                                label = Words.Clinics.CHANGE,
                                ariaLabel = Words.Clinics.changeLabel(name),
                                appearance = PMButtonAppearance.OutlineNeutral,
                                size = PMControlSize.Sm,
                                onClick = { editing = weekday },
                            )
                        }
                    } else {
                        null
                    },
                )
            }
        }
    }
    editing?.let { weekday -> HoursDialog(app, state, now, clinic, weekday) { editing = null } }
}

@Composable
private fun HoursDialog(app: LindenDeskModel, state: AppState, now: Now, clinic: Clinic, weekday: Int, onClose: () -> Unit) {
    val format = state.format
    val old = clinic.hours.getOrNull(weekday)
    val name = format.weekday(weekday, long = true)
    var open by rememberSaveable { mutableStateOf(old != null) }
    var opens by rememberSaveable { mutableStateOf<Int?>(old?.open ?: 480) }
    var closes by rememberSaveable { mutableStateOf<Int?>(old?.close ?: 1080) }
    var tried by rememberSaveable { mutableStateOf(false) }
    val error = when {
        !tried || !open -> null
        opens == null || closes == null -> Words.Clinics.HOURS_REQUIRED
        closes!! <= opens!! -> Words.Clinics.HOURS_ORDER
        else -> null
    }
    val next = if (open && opens != null && closes != null && closes!! > opens!!) DayHours(opens!!, closes!!) else null
    val left = outside(state, now, clinic.id, weekday, if (open) next ?: old else null)
    PMDialog(
        title = Words.Clinics.hoursTitle(name, clinic.name),
        open = true,
        onOpenChange = { if (!it) onClose() },
        closeLabel = Words.Common.CLOSE,
        footer = {
            PMButton(
                label = Words.Clinics.SAVE_HOURS,
                appearance = PMButtonAppearance.SolidAccent,
                onClick = {
                    tried = true
                    if (!open || next != null) {
                        app.desk.dispatch(Action.Hours(clinic.id, weekday, if (open) next else null))
                        app.desk.notify(Words.Clinics.hoursSaved(name))
                        onClose()
                    }
                },
            )
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMErrorSummary(title = Words.Clinics.ERRORS, errors = listOfNotNull(error?.let { PMErrorSummaryError(it, "hours-opens") }))
            PMSwitch(label = Words.Clinics.IS_OPEN, checked = open, onCheckedChange = { open = it })
            if (open) {
                PMFormField(label = Words.Clinics.OPENS, error = error, required = true, id = "hours-opens") {
                    PMTimeInput(value = timeOf(opens), onChange = { opens = it?.minutes() }, hourCycle = format.hourCycleInput(), locale = format.locale.toLanguageTag())
                }
                PMFormField(label = Words.Clinics.CLOSES, required = true) {
                    PMTimeInput(value = timeOf(closes), onChange = { closes = it?.minutes() }, hourCycle = format.hourCycleInput(), locale = format.locale.toLanguageTag())
                }
            }
            if (left > 0) PMAlert(text = Words.Clinics.outside(left, name), tone = PMAlertTone.Warning)
        }
    }
}

@Composable
private fun ServicesTab(app: LindenDeskModel, state: AppState, now: Now, clinic: Clinic, manage: Boolean) {
    val format = state.format
    var editing by rememberSaveable { mutableStateOf<String?>(null) }
    PMCard(
        title = Words.Clinics.TAB_SERVICES,
        headingLevel = PMCardHeadingLevel.HeadingLevel2,
        description = Words.Clinics.SERVICES_HELP,
        trailing = if (manage) {
            { PMButton(label = Words.Clinics.ADD_SERVICE, icon = PMIconRole.Add, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm, onClick = { editing = "" }) }
        } else {
            null
        },
    ) {
        PMList(label = Words.Clinics.SERVICES_TABLE) {
            state.services.sortedWith(compareBy({ it.group.ordinal }, { it.name })).forEach { service ->
                val who = Schedule.offering(state.diary, service, clinic.id).size
                PMListItem(
                    title = service.name,
                    description = "${Words.group(service.group)} · ${Format.duration(service.minutes)} · ${format.money(service.price)}",
                    meta = if (who == 0) Words.Clinics.NOBODY else Words.Clinics.people(who),
                    onSelect = if (manage) ({ editing = service.id }) else null,
                )
            }
        }
    }
    editing?.let { id -> ServiceDialog(app, state, now, state.service(id.ifBlank { null })) { editing = null } }
}

@Composable
private fun ServiceDialog(app: LindenDeskModel, state: AppState, now: Now, old: Service?, onClose: () -> Unit) {
    val desk = app.desk
    var name by rememberSaveable { mutableStateOf(old?.name ?: "") }
    var group by rememberSaveable { mutableStateOf(old?.group?.value ?: ServiceGroup.General.value) }
    var minutes by rememberSaveable { mutableStateOf(old?.minutes?.toDouble()) }
    var price by rememberSaveable { mutableStateOf(old?.price?.let { it / 100.0 }) }
    var tried by rememberSaveable { mutableStateOf(false) }
    val inUse = old?.let { s -> state.appointments.count { it.serviceId == s.id && it.status == AppointmentStatus.Booked && it.day >= now.day } } ?: 0
    val errors = if (!tried) emptyMap() else buildMap {
        when {
            name.isBlank() -> put("service-name", Words.Clinics.NAME_REQUIRED)
            state.services.any { it.id != old?.id && it.name.equals(name.trim(), ignoreCase = true) } -> put("service-name", Words.Clinics.NAME_TAKEN)
        }
        if (minutes == null || minutes!! < 5 || minutes!! > 180) put("service-minutes", Words.Clinics.MINUTES_REQUIRED)
        if (price == null || price!! < 0) put("service-price", Words.Clinics.PRICE_REQUIRED)
    }
    PMDialog(
        title = old?.let { Words.Clinics.serviceEditTitle(it.name) } ?: Words.Clinics.SERVICE_ADD_TITLE,
        open = true,
        onOpenChange = { if (!it) onClose() },
        closeLabel = Words.Common.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, wrap = true) {
                if (old != null) {
                    PMButton(
                        label = Words.Clinics.REMOVE,
                        icon = PMIconRole.Delete,
                        appearance = PMButtonAppearance.OutlineDanger,
                        onClick = {
                            if (inUse > 0) {
                                desk.notify(Words.Clinics.inUse(inUse), success = false)
                            } else {
                                desk.run(Action.RemoveService(old.id, Words.Clinics.serviceRemoved(old.name)))
                                onClose()
                            }
                        },
                    )
                }
                PMButton(
                    label = Words.Clinics.SAVE_SERVICE,
                    appearance = PMButtonAppearance.SolidAccent,
                    onClick = {
                        tried = true
                        val m = minutes
                        val p = price
                        val clean = name.isNotBlank() && state.services.none { it.id != old?.id && it.name.equals(name.trim(), ignoreCase = true) }
                        if (clean && m != null && m in 5.0..180.0 && p != null && p >= 0) {
                            val service = Service(
                                id = old?.id ?: desk.newId("svc-"),
                                name = name.trim(),
                                group = coded(group),
                                minutes = m.toInt(),
                                price = Math.round(p * 100).toInt(),
                            )
                            desk.dispatch(Action.SaveService(service))
                            desk.notify(Words.Clinics.serviceSaved(service.name))
                            onClose()
                        }
                    },
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMErrorSummary(title = Words.Clinics.ERRORS, errors = errors.map { (id, text) -> PMErrorSummaryError(text, id) })
            PMFormField(label = Words.Clinics.NAME, error = errors["service-name"], required = true, id = "service-name") {
                PMInput(value = name, onChange = { name = it })
            }
            PMFormField(label = Words.Clinics.GROUP, required = true) {
                PMSelect(options = options(ServiceGroup.entries.map { it.value to Words.group(it) }), value = group, onChange = { value -> value?.let { group = it } })
            }
            PMFormField(label = Words.Clinics.MINUTES, description = Words.Clinics.MINUTES_HELP, error = errors["service-minutes"], required = true, id = "service-minutes") {
                PMNumberInput(value = minutes, onChange = { minutes = it }, min = 5.0, max = 180.0, step = 5.0, suffix = "min")
            }
            PMFormField(label = Words.Clinics.PRICE, description = Words.Clinics.PRICE_HELP, error = errors["service-price"], required = true, id = "service-price") {
                PMNumberInput(value = price, onChange = { price = it }, min = 0.0, step = 1.0, prefix = "£")
            }
        }
    }
}

@Composable
private fun RoomsTab(app: LindenDeskModel, state: AppState, now: Now, clinic: Clinic, manage: Boolean) {
    val desk = app.desk
    var newRoom by rememberSaveable(clinic.id) { mutableStateOf("") }
    var tried by rememberSaveable(clinic.id) { mutableStateOf(false) }
    var renaming by rememberSaveable(clinic.id) { mutableStateOf<String?>(null) }
    var removing by rememberSaveable(clinic.id) { mutableStateOf<String?>(null) }
    val booked = { roomId: String -> state.appointments.count { it.clinicId == clinic.id && it.roomId == roomId && it.status == AppointmentStatus.Booked && it.day >= now.day } }
    val newError = when {
        !tried -> null
        newRoom.isBlank() -> Words.Clinics.NEW_ROOM_REQUIRED
        clinic.rooms.any { it.name.equals(newRoom.trim(), ignoreCase = true) } -> Words.Clinics.NEW_ROOM_TAKEN
        else -> null
    }
    PMStack(gap = PMSpaceStep.S5) {
        PMCard(title = Words.Clinics.ROOMS_LIST, headingLevel = PMCardHeadingLevel.HeadingLevel2, description = Words.Clinics.ROOMS_HELP) {
            PMList(label = Words.Clinics.ROOMS_LIST) {
                clinic.rooms.forEach { room ->
                    PMListItem(
                        title = room.name,
                        description = Words.Clinics.roomVisits(booked(room.id)),
                        trailing = if (manage) {
                            {
                                PMInline(gap = PMSpaceStep.S1) {
                                    PMButton(label = Words.Clinics.roomName(room.name), icon = PMIconRole.Edit, iconOnly = true, appearance = PMButtonAppearance.GhostNeutral, size = PMControlSize.Sm, onClick = { renaming = room.id })
                                    PMButton(label = Words.Clinics.removeRoom(room.name), icon = PMIconRole.Delete, iconOnly = true, appearance = PMButtonAppearance.GhostNeutral, size = PMControlSize.Sm, onClick = { removing = room.id })
                                }
                            }
                        } else {
                            null
                        },
                    )
                }
            }
        }
        if (manage) {
            PMCard(title = Words.Clinics.ADD_ROOM, headingLevel = PMCardHeadingLevel.HeadingLevel2) {
                PMStack(gap = PMSpaceStep.S3) {
                    PMFormField(label = Words.Clinics.NEW_ROOM, error = newError, required = true) {
                        PMInput(value = newRoom, onChange = { newRoom = it }, placeholder = Words.Clinics.NEW_ROOM_PLACEHOLDER)
                    }
                    PMButton(
                        label = Words.Clinics.ADD_ROOM,
                        icon = PMIconRole.Add,
                        appearance = PMButtonAppearance.SolidAccent,
                        size = PMControlSize.Sm,
                        onClick = {
                            tried = true
                            val name = newRoom.trim()
                            if (name.isNotBlank() && clinic.rooms.none { it.name.equals(name, ignoreCase = true) }) {
                                desk.dispatch(Action.AddRoom(clinic.id, Room(desk.newId("${clinic.id}-r"), name)))
                                desk.notify(Words.Clinics.roomAdded(name))
                                newRoom = ""
                                tried = false
                            }
                        },
                    )
                }
            }
        }
    }
    renaming?.let { id -> clinic.rooms.firstOrNull { it.id == id } }?.let { room ->
        var name by rememberSaveable(room.id) { mutableStateOf(room.name) }
        val taken = clinic.rooms.any { it.id != room.id && it.name.equals(name.trim(), ignoreCase = true) }
        PMDialog(
            title = Words.Clinics.roomName(room.name),
            open = true,
            onOpenChange = { if (!it) renaming = null },
            closeLabel = Words.Common.CLOSE,
            footer = {
                PMButton(
                    label = Words.Common.SAVE,
                    appearance = PMButtonAppearance.SolidAccent,
                    onClick = {
                        if (name.isNotBlank() && !taken) {
                            desk.dispatch(Action.RenameRoom(clinic.id, room.id, name.trim()))
                            desk.notify(Words.Clinics.roomRenamed(name.trim()))
                            renaming = null
                        }
                    },
                )
            },
        ) {
            PMFormField(
                label = Words.Clinics.NAME,
                error = when {
                    name.isBlank() -> Words.Clinics.NEW_ROOM_REQUIRED
                    taken -> Words.Clinics.NEW_ROOM_TAKEN
                    else -> null
                },
                required = true,
            ) {
                PMInput(value = name, onChange = { name = it })
            }
        }
    }
    val room = removing?.let { id -> clinic.rooms.firstOrNull { it.id == id } }
    val inUse = room?.let { booked(it.id) } ?: 0
    PMConfirmDialog(
        title = room?.let { Words.Clinics.removeRoomTitle(it.name) } ?: Words.Clinics.ROOMS_LIST,
        description = when {
            room == null -> null
            clinic.rooms.size <= 1 -> Words.Clinics.LAST_ROOM
            inUse > 0 -> Words.Clinics.roomInUse(room.name, inUse)
            else -> Words.Clinics.REMOVE_ROOM_BODY
        },
        confirmLabel = Words.Clinics.REMOVE,
        cancelLabel = Words.Common.CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = room != null,
        onOpenChange = { if (!it) removing = null },
        onConfirm = {
            removing = null
            if (room != null && clinic.rooms.size > 1 && inUse == 0) {
                desk.run(Action.RemoveRoom(clinic.id, room.id, Words.Clinics.roomRemoved(room.name)))
            }
        },
    )
}
