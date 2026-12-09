// The intake form's rules (`apps/scheduler/src/logic/intake.ts`). A field's error is a key, and
// its words are in `Words`, so the summary at the top and the text at the field are always the
// same sentence.

package dev.polymorph.examples.lindendesk

enum class YesNo(override val value: String) : Coded { Yes("yes"), No("no") }

/** The intake form as it is being written. Every field is text or a choice, so nothing is lost. */
data class PatientDraft(
    /** The patient being edited, or `null` for a new one. */
    val id: String? = null,
    val first: String = "",
    val last: String = "",
    val preferred: String = "",
    val dob: String? = null,
    val sex: Sex? = null,
    val phone: String = "",
    val email: String = "",
    val address: String = "",
    val postcode: String = "",
    val emergencyName: String = "",
    val emergencyRelation: String = "",
    val emergencyPhone: String = "",
    val conditions: List<String> = emptyList(),
    val hasAllergies: YesNo? = null,
    val allergies: String = "",
    val medications: List<String> = emptyList(),
    val smoking: Smoking? = null,
    val consents: List<Consent> = emptyList(),
    val clinicId: String? = null,
    /** Whether a submit has been tried, so the errors show. */
    val tried: Boolean = false,
    /** Where to go once it is saved: back to a booking that was waiting for the new patient. */
    val forBooking: Boolean = false,
)

enum class IntakeField {
    First, Last, Dob, Sex, Phone, Email, Address, Postcode, EmergencyName, EmergencyRelation, EmergencyPhone,
    HasAllergies, Allergies, Smoking, ClinicId, Privacy, Treatment,
}

enum class IntakeProblem { Required, Future, TooOld, Phone, Email, Postcode, SamePhone, Duplicate }

data class IntakeError(val field: IntakeField, val problem: IntakeProblem)

enum class IntakeSection { Contact, Birth, Emergency, Medical, Consents }

object Intake {
    private val PHONE = Regex("^\\+\\d{9,15}$")
    private val EMAIL = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$")
    private val POSTCODE = Regex("^[A-Za-z]{1,2}\\d[A-Za-z\\d]?\\s*\\d[A-Za-z]{2}$")

    /** Every error in the draft, in the order of the form, which is the order of the summary. */
    fun errors(draft: PatientDraft, patients: List<Patient>, today: String): List<IntakeError> {
        val errors = mutableListOf<IntakeError>()
        fun add(field: IntakeField, problem: IntakeProblem) {
            errors += IntakeError(field, problem)
        }
        if (draft.first.isBlank()) add(IntakeField.First, IntakeProblem.Required)
        if (draft.last.isBlank()) add(IntakeField.Last, IntakeProblem.Required)
        val dob = draft.dob
        when {
            dob == null -> add(IntakeField.Dob, IntakeProblem.Required)
            dob > today -> add(IntakeField.Dob, IntakeProblem.Future)
            Time.ageOn(dob, today) > 120 -> add(IntakeField.Dob, IntakeProblem.TooOld)
            draft.first.isNotBlank() && draft.last.isNotBlank() -> {
                val same = patients.firstOrNull {
                    it.id != draft.id && it.dob == dob &&
                        it.first.lowercase() == draft.first.trim().lowercase() &&
                        it.last.lowercase() == draft.last.trim().lowercase()
                }
                if (same != null) add(IntakeField.First, IntakeProblem.Duplicate)
            }
        }
        if (draft.sex == null) add(IntakeField.Sex, IntakeProblem.Required)

        if (draft.phone.isBlank()) add(IntakeField.Phone, IntakeProblem.Required)
        else if (!PHONE.matches(draft.phone)) add(IntakeField.Phone, IntakeProblem.Phone)
        if (draft.email.isNotBlank() && !EMAIL.matches(draft.email.trim())) add(IntakeField.Email, IntakeProblem.Email)
        if (draft.address.isBlank()) add(IntakeField.Address, IntakeProblem.Required)
        if (draft.postcode.isBlank()) add(IntakeField.Postcode, IntakeProblem.Required)
        else if (!POSTCODE.matches(draft.postcode.trim())) add(IntakeField.Postcode, IntakeProblem.Postcode)

        if (draft.emergencyName.isBlank()) add(IntakeField.EmergencyName, IntakeProblem.Required)
        if (draft.emergencyRelation.isBlank()) add(IntakeField.EmergencyRelation, IntakeProblem.Required)
        if (draft.emergencyPhone.isBlank()) add(IntakeField.EmergencyPhone, IntakeProblem.Required)
        else if (!PHONE.matches(draft.emergencyPhone)) add(IntakeField.EmergencyPhone, IntakeProblem.Phone)
        else if (draft.emergencyPhone == draft.phone) add(IntakeField.EmergencyPhone, IntakeProblem.SamePhone)

        if (draft.hasAllergies == null) add(IntakeField.HasAllergies, IntakeProblem.Required)
        if (draft.hasAllergies == YesNo.Yes && draft.allergies.isBlank()) add(IntakeField.Allergies, IntakeProblem.Required)
        if (draft.smoking == null) add(IntakeField.Smoking, IntakeProblem.Required)

        if (draft.clinicId == null) add(IntakeField.ClinicId, IntakeProblem.Required)
        if (Consent.Privacy !in draft.consents) add(IntakeField.Privacy, IntakeProblem.Required)
        if (Consent.Treatment !in draft.consents) add(IntakeField.Treatment, IntakeProblem.Required)
        return errors
    }

    fun sectionOf(field: IntakeField): IntakeSection = when (field) {
        IntakeField.First, IntakeField.Last, IntakeField.Phone, IntakeField.Email, IntakeField.Address,
        IntakeField.Postcode -> IntakeSection.Contact
        IntakeField.Dob, IntakeField.Sex -> IntakeSection.Birth
        IntakeField.EmergencyName, IntakeField.EmergencyRelation, IntakeField.EmergencyPhone -> IntakeSection.Emergency
        IntakeField.HasAllergies, IntakeField.Allergies, IntakeField.Smoking -> IntakeSection.Medical
        IntakeField.ClinicId, IntakeField.Privacy, IntakeField.Treatment -> IntakeSection.Consents
    }

    /** The sections with nothing left to fix. */
    fun sectionsDone(errors: List<IntakeError>): List<IntakeSection> {
        val open = errors.map { sectionOf(it.field) }.toSet()
        return IntakeSection.entries.filter { it !in open }
    }

    fun draftOf(patient: Patient) = PatientDraft(
        id = patient.id,
        first = patient.first,
        last = patient.last,
        preferred = patient.preferred,
        dob = patient.dob,
        sex = patient.sex,
        phone = patient.phone,
        email = patient.email,
        address = patient.address,
        postcode = patient.postcode,
        emergencyName = patient.emergencyName,
        emergencyRelation = patient.emergencyRelation,
        emergencyPhone = patient.emergencyPhone,
        conditions = patient.conditions,
        hasAllergies = if (patient.allergies.isEmpty()) YesNo.No else YesNo.Yes,
        allergies = patient.allergies,
        medications = patient.medications,
        smoking = patient.smoking,
        consents = patient.consents,
        clinicId = patient.clinicId,
    )

    /** The patient a valid draft describes. `before` is the record being edited, whose notes are kept. */
    fun patientOf(draft: PatientDraft, id: String, today: String, before: Patient?) = Patient(
        id = id,
        first = draft.first.trim(),
        last = draft.last.trim(),
        preferred = draft.preferred.trim(),
        dob = draft.dob ?: today,
        sex = draft.sex ?: Sex.Unsaid,
        phone = draft.phone,
        email = draft.email.trim(),
        address = draft.address.trim(),
        postcode = draft.postcode.trim().uppercase(),
        emergencyName = draft.emergencyName.trim(),
        emergencyRelation = draft.emergencyRelation.trim(),
        emergencyPhone = draft.emergencyPhone,
        conditions = draft.conditions,
        allergies = if (draft.hasAllergies == YesNo.Yes) draft.allergies.trim() else "",
        medications = draft.medications,
        smoking = draft.smoking ?: Smoking.Never,
        consents = Consent.entries.filter { it in draft.consents },
        clinicId = draft.clinicId ?: "",
        registered = before?.registered ?: today,
        notes = before?.notes ?: emptyList(),
        flaky = before?.flaky ?: false,
    )

    /** The next patient id: one past the highest number in use. */
    fun nextPatientId(patients: List<Patient>): String {
        val highest = patients.maxOfOrNull { it.id.drop(2).toIntOrNull() ?: 0 } ?: 0
        return "p-${(highest + 1).toString().padStart(4, '0')}"
    }
}
