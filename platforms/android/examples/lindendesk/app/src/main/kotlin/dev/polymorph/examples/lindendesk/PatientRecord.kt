// A patient's record: their visits, the desk's notes on them and their details, with booking,
// editing, the waiting list and deleting from the top. Written by hand: each tab draws a different
// shape of list, and the notes each carry their own Delete.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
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
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTabDescriptor
import dev.polymorph.ui.PMTabs
import dev.polymorph.ui.PMTabsContent
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea

@Composable
fun PatientRoute(app: LindenDeskModel, state: AppState, now: Now, patientId: String) {
    val desk = app.desk
    val patient = state.patient(patientId)
    if (patient == null) {
        PMDetailPage(
            loadStatus = dev.polymorph.ui.PMLoadStatus.Ready,
            title = Words.Shell.NOT_FOUND_TITLE,
            backLabel = Words.Common.BACK,
            onBack = { desk.router.back() },
        ) {
            PMEmptyState(
                title = Words.Shell.NOT_FOUND_TITLE,
                icon = PMIconRole.Search,
                description = Words.Shell.NOT_FOUND_BODY,
                action = {
                    PMButton(label = Words.Nav.PATIENTS, appearance = PMButtonAppearance.OutlineNeutral, onClick = { desk.router.select(Tab.Patients) })
                },
            )
        }
        return
    }
    val format = state.format
    var tab by rememberSaveable(patientId) { mutableStateOf("visits") }
    var deleting by rememberSaveable { mutableStateOf(false) }
    var waiting by rememberSaveable { mutableStateOf(false) }
    val visits = state.appointments.filter { it.patientId == patientId }
    val upcoming = visits.filter { it.status == AppointmentStatus.Booked || it.status == AppointmentStatus.Arrived }
        .filter { it.day > now.day || (it.day == now.day && it.end > now.minute) || it.status == AppointmentStatus.Arrived && it.day == now.day }
        .sortedWith(Schedule.byTime)
    val past = (visits - upcoming.toSet()).sortedWith(Schedule.byTime).reversed()
    val reminds = Consent.Reminders in patient.consents
    PMDetailPage(
        loadStatus = loadStatus(desk, "patient:$patientId", flaky = patient.flaky, failed = Words.PatientRecord.FAILED),
        onRetry = { desk.loads.retry("patient:$patientId") },
        title = patient.name,
        backLabel = Words.Common.BACK,
        onBack = { desk.router.back() },
        meta = {
            PMText(text = Words.PatientRecord.number(patient.id), tone = PMTextTone.Secondary)
            PMText(text = Words.Common.years(Time.ageOn(patient.dob, now.day)), tone = PMTextTone.Secondary)
            if (patient.allergies.isNotBlank()) PMBadge(children = Words.PatientRecord.allergy(patient.allergies), tone = PMBadgeTone.Warning, icon = PMIconRole.Warning)
            if (!reminds) PMBadge(children = Words.PatientRecord.NO_REMINDERS, variant = PMBadgeVariant.Outline, tone = PMBadgeTone.Neutral)
        },
        actions = if (state.can.desk || state.can.records) {
            {
                PMInline(gap = PMSpaceStep.S2) {
                    if (state.can.desk) {
                        PMButton(
                            label = Words.PatientRecord.BOOK,
                            ariaLabel = Words.PatientRecord.book(patient.name),
                            icon = PMIconRole.Add,
                            appearance = PMButtonAppearance.SolidAccent,
                            size = PMControlSize.Sm,
                            onClick = {
                                desk.dispatch(Action.SetBookingDraft(BookingDraft(step = 1, patientId = patient.id, clinicId = patient.clinicId)))
                                desk.router.open(Destination.Book)
                            },
                        )
                    }
                    PMMenu(
                        trigger = { PMButton(label = Words.PatientRecord.MORE, icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm) },
                        items = buildList {
                            if (state.can.records) {
                                add(
                                    PMMenuEntry.Item(
                                        PMMenuItemEntry(label = Words.PatientRecord.EDIT, icon = PMIconRole.Edit) {
                                            desk.dispatch(Action.SetPatientDraft(Intake.draftOf(patient)))
                                            desk.router.open(Destination.Intake)
                                        },
                                    ),
                                )
                            }
                            if (state.can.desk) add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.PatientRecord.WAIT, icon = PMIconRole.Time) { waiting = true }))
                            if (state.can.records) {
                                add(PMMenuEntry.Separator)
                                add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.PatientRecord.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger) { deleting = true }))
                            }
                        },
                    )
                }
            }
        } else {
            null
        },
        tabs = {
            PMTabs(
                tabs = listOf(
                    PMTabDescriptor(value = "visits", label = Words.PatientRecord.TAB_VISITS, count = upcoming.size.toDouble().takeIf { it > 0 }),
                    PMTabDescriptor(value = "notes", label = Words.PatientRecord.TAB_NOTES, count = patient.notes.size.toDouble().takeIf { it > 0 }),
                    PMTabDescriptor(value = "details", label = Words.PatientRecord.TAB_DETAILS),
                ),
                value = tab,
                onChange = { tab = it },
            ) {
                PMTabsContent(value = "visits") { VisitsTab(app, state, now, upcoming, past) }
                PMTabsContent(value = "notes") { NotesTab(app, state, patient) }
                PMTabsContent(value = "details") { DetailsTab(state, now, patient, format) }
            }
        },
    )
    PMConfirmDialog(
        title = Words.PatientRecord.deleteTitle(patient.name),
        description = Words.PatientRecord.deleteBody(visits.size),
        confirmLabel = Words.PatientRecord.DELETE_CONFIRM,
        cancelLabel = Words.PatientRecord.DELETE_CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = deleting,
        onOpenChange = { deleting = it },
        onConfirm = {
            deleting = false
            desk.router.back()
            desk.run(Action.DeletePatient(patient.id, Words.PatientRecord.deleted(patient.name)))
        },
    )
    WaitDialog(app, state, now, open = waiting, onClose = { waiting = false }, patientId = patient.id)
}

@Composable
private fun VisitsTab(app: LindenDeskModel, state: AppState, now: Now, upcoming: List<Appointment>, past: List<Appointment>) {
    var shown by rememberSaveable { mutableIntStateOf(8) }
    val kept = past.count { it.status == AppointmentStatus.Completed }
    val due = past.count { it.status == AppointmentStatus.Completed || it.status == AppointmentStatus.NoShow }
    PMStack(gap = PMSpaceStep.S5) {
        PMCard(title = Words.PatientRecord.UPCOMING, headingLevel = PMCardHeadingLevel.HeadingLevel2) {
            if (upcoming.isEmpty()) {
                PMText(text = Words.PatientRecord.NO_UPCOMING, tone = PMTextTone.Secondary)
            } else {
                PMList(label = Words.PatientRecord.UPCOMING_LIST) {
                    upcoming.forEach { visit -> RecordVisit(app, state, now, visit) }
                }
            }
        }
        PMCard(title = Words.PatientRecord.ATTENDANCE, headingLevel = PMCardHeadingLevel.HeadingLevel2, description = Words.PatientRecord.ATTENDANCE_HELP) {
            if (due == 0) {
                PMText(text = Words.PatientRecord.ATTENDANCE_NONE, tone = PMTextTone.Secondary)
            } else {
                PMMeter(
                    label = Words.PatientRecord.ATTENDANCE_LABEL,
                    value = kept * 100.0 / due,
                    min = 0.0,
                    max = 100.0,
                    valueText = Words.PatientRecord.attendanceText(kept, due),
                )
            }
        }
        PMCard(title = Words.PatientRecord.PAST, headingLevel = PMCardHeadingLevel.HeadingLevel2) {
            if (past.isEmpty()) {
                PMText(text = Words.PatientRecord.NO_PAST, tone = PMTextTone.Secondary)
            } else {
                PMStack(gap = PMSpaceStep.S3) {
                    PMList(label = Words.PatientRecord.PAST_LIST) {
                        past.take(shown).forEach { visit -> RecordVisit(app, state, now, visit) }
                    }
                    if (past.size > shown) {
                        PMButton(
                            label = Words.PatientRecord.morePast(minOf(8, past.size - shown)),
                            appearance = PMButtonAppearance.OutlineNeutral,
                            size = PMControlSize.Sm,
                            onClick = { shown += 8 },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun RecordVisit(app: LindenDeskModel, state: AppState, now: Now, visit: Appointment) {
    val format = state.format
    PMListItem(
        title = Words.PatientRecord.visit(format.day(visit.day, now.day), format.time(visit.start)),
        description = Words.PatientRecord.visitDetail(state.serviceName(visit.serviceId), state.personName(visit.staffId), state.clinic(visit.clinicId)?.name ?: Words.Common.CLINIC),
        trailing = { StatusBadge(visit.status, Schedule.lateBy(visit, now)) },
        onSelect = { app.sheets.open(visit.id) },
    )
}

@Composable
private fun NotesTab(app: LindenDeskModel, state: AppState, patient: Patient) {
    val desk = app.desk
    val format = state.format
    var note by rememberSaveable(patient.id) { mutableStateOf("") }
    var tried by rememberSaveable(patient.id) { mutableStateOf(false) }
    PMStack(gap = PMSpaceStep.S5) {
        PMCard(title = Words.PatientRecord.ADD_NOTE, headingLevel = PMCardHeadingLevel.HeadingLevel2) {
            PMStack(gap = PMSpaceStep.S3) {
                PMFormField(label = Words.PatientRecord.ADD_NOTE, error = if (tried && note.isBlank()) Words.PatientRecord.NOTE_REQUIRED else null) {
                    PMTextarea(value = note, onChange = { note = it }, placeholder = Words.PatientRecord.NOTE_PLACEHOLDER, rows = 3.0, autosize = true)
                }
                PMButton(
                    label = Words.PatientRecord.SAVE_NOTE,
                    icon = PMIconRole.Add,
                    appearance = PMButtonAppearance.SolidAccent,
                    size = PMControlSize.Sm,
                    onClick = {
                        tried = true
                        if (note.isNotBlank()) {
                            desk.dispatch(Action.AddNote(patient.id, PatientNote(desk.newId("n-"), desk.stamp(), state.me.id, note.trim())))
                            desk.notify(Words.PatientRecord.NOTE_SAVED)
                            note = ""
                            tried = false
                        }
                    },
                )
            }
        }
        if (patient.notes.isEmpty()) {
            PMText(text = Words.PatientRecord.NO_NOTES, tone = PMTextTone.Secondary)
        } else {
            PMList(label = Words.PatientRecord.NOTES_LABEL) {
                patient.notes.sortedByDescending { it.at }.forEach { entry ->
                    val time = format.moment(entry.at)
                    PMListItem(
                        title = entry.text,
                        description = Words.PatientRecord.noteBy(state.personName(entry.authorId), time),
                        trailing = if (state.can.records) {
                            {
                                PMButton(
                                    label = Words.PatientRecord.DELETE_NOTE,
                                    ariaLabel = Words.PatientRecord.deleteNoteLabel(time),
                                    icon = PMIconRole.Delete,
                                    iconOnly = true,
                                    appearance = PMButtonAppearance.GhostNeutral,
                                    size = PMControlSize.Sm,
                                    onClick = { desk.run(Action.DeleteNote(patient.id, entry.id, Words.PatientRecord.NOTE_DELETED)) },
                                )
                            }
                        } else {
                            null
                        },
                    )
                }
            }
        }
    }
}

private fun line(term: String, detail: String) = PMDescriptionListItem(term) { PMText(detail) }

@Composable
private fun DetailsTab(state: AppState, now: Now, patient: Patient, format: Format) {
    val none = Words.PatientRecord.NONE_RECORDED
    PMStack(gap = PMSpaceStep.S5) {
        PMCard(title = Words.PatientRecord.CONTACT, headingLevel = PMCardHeadingLevel.HeadingLevel2) {
            PMDescriptionList(
                items = listOfNotNull(
                    patient.preferred.takeIf(String::isNotBlank)?.let { line(Words.PatientRecord.KNOWN, it) },
                    line(Words.PatientRecord.PHONE, Format.phone(patient.phone)),
                    line(Words.PatientRecord.EMAIL, patient.email.ifBlank { Words.PatientRecord.NO_EMAIL }),
                    line(Words.PatientRecord.ADDRESS, "${patient.address}, ${patient.postcode}"),
                    line(Words.PatientRecord.CLINIC, state.clinic(patient.clinicId)?.name ?: Words.Common.CLINIC),
                    line(Words.PatientRecord.BORN, Words.PatientRecord.bornDetail(format.date(patient.dob), Words.Common.years(Time.ageOn(patient.dob, now.day)))),
                    line(Words.PatientRecord.SEX, Words.sex(patient.sex)),
                    line(Words.PatientRecord.EMERGENCY, Words.PatientRecord.emergencyDetail(patient.emergencyName, patient.emergencyRelation, Format.phone(patient.emergencyPhone))),
                    line(Words.PatientRecord.REGISTERED, format.date(patient.registered)),
                ),
            )
        }
        PMCard(title = Words.PatientRecord.MEDICAL, headingLevel = PMCardHeadingLevel.HeadingLevel2) {
            PMDescriptionList(
                items = listOf(
                    line(Words.PatientRecord.CONDITIONS, patient.conditions.joinToString(", ").ifBlank { none }),
                    line(Words.PatientRecord.ALLERGIES, patient.allergies.ifBlank { none }),
                    line(Words.PatientRecord.MEDICATIONS, patient.medications.joinToString(", ").ifBlank { none }),
                    line(Words.PatientRecord.SMOKING, Words.smoking(patient.smoking)),
                ),
            )
        }
        PMCard(title = Words.PatientRecord.CONSENTS, headingLevel = PMCardHeadingLevel.HeadingLevel2) {
            PMDescriptionList(
                items = Consent.entries.map { consent ->
                    PMDescriptionListItem(Words.consent(consent)) {
                        if (consent in patient.consents) {
                            PMBadge(children = Words.PatientRecord.CONSENT_GIVEN, tone = PMBadgeTone.Success, icon = PMIconRole.Success)
                        } else {
                            PMBadge(children = Words.PatientRecord.CONSENT_NOT, variant = PMBadgeVariant.Outline, tone = PMBadgeTone.Neutral)
                        }
                    }
                },
            )
        }
    }
}
