// Registering or editing a patient: the store side of `IntakeScreen`. The draft lives in the app's
// state, so a form left part-way is as it was when the person comes back.

package dev.polymorph.examples.lindendesk

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMCheckboxGroupOption
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMRadioOption

private fun fieldId(field: IntakeField) = when (field) {
    IntakeField.Privacy, IntakeField.Treatment -> "intake-needed"
    else -> "intake-" + field.name.replaceFirstChar(Char::lowercase)
}

private val NEEDED = listOf(Consent.Privacy, Consent.Treatment)
private val OPTIONAL = listOf(Consent.Reminders, Consent.Sharing, Consent.Research)

@Composable
fun IntakeRoute(app: LindenDeskModel, state: AppState, now: Now) {
    val desk = app.desk
    val format = state.format
    val draft = state.patientDraft ?: PatientDraft()
    val restored = rememberSaveable {
        state.patientDraft?.let { it.id == null && !it.forBooking && it.copy(tried = false) != PatientDraft() } == true
    }
    var discarding by rememberSaveable { mutableStateOf(false) }
    val all = Intake.errors(draft, state.patients, now.day)
    val errors = if (draft.tried) all else emptyList()
    fun error(field: IntakeField) = errors.firstOrNull { it.field == field }?.let(Words.Intake::error)
    fun change(next: PatientDraft) = desk.dispatch(Action.SetPatientDraft(next))
    val editing = draft.id?.let(state::patient)
    val done = Intake.sectionsDone(all).size
    val leave = {
        desk.router.back()
    }
    IntakeScreen(
        model = IntakeModel(
            loadStatus = PMLoadStatus.Ready,
            words = Words.Intake,
            title = editing?.let { Words.Intake.editTitle(it.name) } ?: Words.Intake.NEW_TITLE,
            description = if (editing != null) Words.Intake.EDIT_DESCRIPTION else Words.Intake.NEW_DESCRIPTION,
            backLabel = when {
                editing != null -> Words.Intake.BACK_TO_RECORD
                draft.forBooking -> Words.Book.TITLE
                else -> Words.Intake.BACK
            },
            restored = restored,
            progress = done * 100.0 / IntakeSection.entries.size,
            progressText = Words.Intake.progress(done, IntakeSection.entries.size),
            summaryTitle = Words.Intake.summary(errors.size),
            errors = errors.map { PMErrorSummaryError(Words.Intake.error(it), fieldId(it.field)) },
            submitLabel = if (editing != null) Words.Intake.SUBMIT_EDIT else Words.Intake.SUBMIT_NEW,
            discardOpen = discarding,
            locale = format.locale.toLanguageTag(),
            today = calendarDate(now.day),
            first = draft.first,
            last = draft.last,
            preferred = draft.preferred,
            phone = draft.phone,
            email = draft.email,
            address = draft.address,
            postcode = draft.postcode,
            firstError = error(IntakeField.First),
            lastError = error(IntakeField.Last),
            phoneError = error(IntakeField.Phone),
            emailError = error(IntakeField.Email),
            addressError = error(IntakeField.Address),
            postcodeError = error(IntakeField.Postcode),
            dob = draft.dob?.let(::calendarDate),
            dobError = error(IntakeField.Dob),
            ageText = draft.dob?.takeIf { it <= now.day }?.let { Words.Intake.age(Words.Common.years(Time.ageOn(it, now.day))) } ?: "",
            sexOptions = Sex.entries.map { PMRadioOption(value = it.value, label = Words.sex(it)) },
            sex = draft.sex?.value,
            sexError = error(IntakeField.Sex),
            emergencyName = draft.emergencyName,
            emergencyNameError = error(IntakeField.EmergencyName),
            relationOptions = options(Words.Intake.RELATIONS.map { it to it }),
            emergencyRelation = draft.emergencyRelation.ifBlank { null },
            emergencyRelationError = error(IntakeField.EmergencyRelation),
            emergencyPhone = draft.emergencyPhone,
            emergencyPhoneError = error(IntakeField.EmergencyPhone),
            conditionOptions = Seed.bundled.conditions.map { PMCheckboxGroupOption(value = it, label = it) },
            conditions = draft.conditions,
            yesNoOptions = listOf(PMRadioOption(value = YesNo.Yes.value, label = Words.Intake.YES), PMRadioOption(value = YesNo.No.value, label = Words.Intake.NO)),
            hasAllergies = draft.hasAllergies?.value,
            hasAllergiesError = error(IntakeField.HasAllergies),
            showAllergies = draft.hasAllergies == YesNo.Yes,
            allergies = draft.allergies,
            allergiesError = error(IntakeField.Allergies),
            medications = draft.medications,
            smokingOptions = Smoking.entries.map { PMRadioOption(value = it.value, label = Words.smoking(it)) },
            smoking = draft.smoking?.value,
            smokingError = error(IntakeField.Smoking),
            clinicOptions = options(state.clinics.map { it.id to it.name }),
            clinicId = draft.clinicId,
            clinicIdError = error(IntakeField.ClinicId),
            neededOptions = NEEDED.map { PMCheckboxGroupOption(value = it.value, label = Words.consent(it), description = Words.consentDetail(it)) },
            needed = draft.consents.filter { it in NEEDED }.map { it.value },
            neededError = error(IntakeField.Privacy) ?: error(IntakeField.Treatment),
            optionalOptions = OPTIONAL.map { PMCheckboxGroupOption(value = it.value, label = Words.consent(it), description = Words.consentDetail(it)) },
            optional = draft.consents.filter { it in OPTIONAL }.map { it.value },
        ),
        actions = object : IntakeActions {
            override fun onBack() {
                leave()
            }

            override fun onSubmit() {
                if (all.isNotEmpty()) {
                    change(draft.copy(tried = true))
                    return
                }
                val id = draft.id ?: Intake.nextPatientId(state.patients)
                val patient = Intake.patientOf(draft, id, now.day, editing)
                desk.run(Action.SavePatient(patient, if (editing != null) Words.Intake.saved(patient.name) else Words.Intake.said(patient.name)))
                desk.dispatch(Action.SetPatientDraft(null))
                when {
                    draft.forBooking -> {
                        desk.dispatch(Action.SetBookingDraft((state.bookingDraft ?: BookingDraft()).copy(patientId = id, clinicId = patient.clinicId, step = 1)))
                        desk.router.back()
                    }
                    editing != null -> desk.router.back()
                    else -> desk.router.replace(Destination.PatientRecord(id))
                }
            }

            override fun onDiscardOpenChange(open: Boolean) {
                discarding = open
            }

            override fun onDiscardAsk() {
                discarding = true
            }

            override fun onDiscard() {
                discarding = false
                desk.dispatch(Action.SetPatientDraft(null))
                leave()
            }

            override fun onFirstChange(value: String) = change(draft.copy(first = value))
            override fun onLastChange(value: String) = change(draft.copy(last = value))
            override fun onPreferredChange(value: String) = change(draft.copy(preferred = value))
            override fun onPhoneChange(value: String) = change(draft.copy(phone = value))
            override fun onEmailChange(value: String) = change(draft.copy(email = value))
            override fun onAddressChange(value: String) = change(draft.copy(address = value))
            override fun onPostcodeChange(value: String) = change(draft.copy(postcode = value.uppercase()))
            override fun onDobChange(value: PMCalendarDate?) = change(draft.copy(dob = value?.dayString()))
            override fun onSexChange(value: String) = change(draft.copy(sex = coded<Sex>(value)))
            override fun onEmergencyNameChange(value: String) = change(draft.copy(emergencyName = value))
            override fun onEmergencyRelationChange(value: String?) = change(draft.copy(emergencyRelation = value ?: ""))
            override fun onEmergencyPhoneChange(value: String) = change(draft.copy(emergencyPhone = value))
            override fun onConditionsChange(value: List<String>) = change(draft.copy(conditions = value))
            override fun onHasAllergiesChange(value: String) = change(draft.copy(hasAllergies = coded<YesNo>(value)))
            override fun onAllergiesChange(value: String) = change(draft.copy(allergies = value))
            override fun onMedicationsChange(value: List<String>) = change(draft.copy(medications = value))
            override fun onSmokingChange(value: String) = change(draft.copy(smoking = coded<Smoking>(value)))
            override fun onClinicChange(value: String?) = change(draft.copy(clinicId = value))

            override fun onNeededChange(value: List<String>) =
                change(draft.copy(consents = draft.consents.filter { it !in NEEDED } + value.map { coded<Consent>(it) }))

            override fun onOptionalChange(value: List<String>) =
                change(draft.copy(consents = draft.consents.filter { it !in OPTIONAL } + value.map { coded<Consent>(it) }))
        },
    )
}
