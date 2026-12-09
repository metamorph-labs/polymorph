// What Linden Desk holds. A time is a day (`YYYY-MM-DD`) and a minute of that
// day on the clinics' clock, so a visit at 09:30 is at 09:30 whatever zone the
// phone is in. The types are the web app's (`apps/scheduler/src/data/types.ts`).

package dev.polymorph.examples.lindendesk

/** An enum whose cases carry the web's string for them, which the seed and the state file use. */
interface Coded {
    val value: String
}

/** The case of an enum a web string names. */
inline fun <reified E> coded(value: String): E where E : Enum<E>, E : Coded =
    enumValues<E>().first { it.value == value }

enum class Role(override val value: String) : Coded { Receptionist("receptionist"), Practitioner("practitioner"), Manager("manager") }

/** One weekday's opening hours in minutes of the day. */
data class DayHours(val open: Int, val close: Int)

data class Room(val id: String, val name: String)

data class Clinic(
    val id: String,
    val name: String,
    val address: String,
    val phone: String,
    /** Seven entries, Sunday first; `null` is closed. */
    val hours: List<DayHours?>,
    val rooms: List<Room>,
)

enum class ServiceGroup(override val value: String) : Coded { General("general"), Nursing("nursing"), Physio("physio"), Wellbeing("wellbeing") }

data class Service(
    val id: String,
    val name: String,
    val group: ServiceGroup,
    val minutes: Int,
    /** In pence. */
    val price: Int,
)

data class Staff(
    val id: String,
    val name: String,
    val role: Role,
    /** What the person is: "GP", "Practice nurse", "Receptionist". */
    val title: String,
    val clinicIds: List<String>,
    /** The groups of service a practitioner offers. Empty for the desk and the manager. */
    val groups: List<ServiceGroup>,
    /** Contracted hours a week. */
    val hours: Int,
)

enum class Sex(override val value: String) : Coded { Female("female"), Male("male"), Other("other"), Unsaid("unsaid") }

enum class Smoking(override val value: String) : Coded { Never("never"), Former("former"), Current("current") }

enum class Consent(override val value: String) : Coded {
    Privacy("privacy"), Treatment("treatment"), Reminders("reminders"), Sharing("sharing"), Research("research")
}

data class PatientNote(
    val id: String,
    /** An ISO moment. */
    val at: String,
    val authorId: String,
    val text: String,
)

data class Patient(
    val id: String,
    val first: String,
    val last: String,
    val preferred: String,
    /** An ISO day. */
    val dob: String,
    val sex: Sex,
    /** E.164. */
    val phone: String,
    val email: String,
    val address: String,
    val postcode: String,
    val emergencyName: String,
    val emergencyRelation: String,
    val emergencyPhone: String,
    val conditions: List<String>,
    val allergies: String,
    val medications: List<String>,
    val smoking: Smoking,
    val consents: List<Consent>,
    val clinicId: String,
    val registered: String,
    val notes: List<PatientNote>,
    /** The record fails its first load in a run, so the failed state can be seen. */
    val flaky: Boolean = false,
) {
    val name: String get() = "$first $last"
}

enum class AppointmentStatus(override val value: String) : Coded {
    Booked("booked"), Arrived("arrived"), Completed("completed"), NoShow("no-show"), Cancelled("cancelled")
}

enum class CancelReason(override val value: String) : Coded {
    Patient("patient"), Unwell("unwell"), Clinic("clinic"), Duplicate("duplicate"), Other("other")
}

enum class EventKind(override val value: String) : Coded {
    Booked("booked"), Arrived("arrived"), Completed("completed"), NoShow("no-show"),
    Cancelled("cancelled"), Moved("moved"), Restored("restored"),
}

data class AppointmentEvent(val at: String, val actorId: String, val kind: EventKind, val detail: String? = null)

data class Appointment(
    val id: String,
    val patientId: String,
    val staffId: String,
    val clinicId: String,
    val roomId: String,
    val serviceId: String,
    val day: String,
    val start: Int,
    val minutes: Int,
    val status: AppointmentStatus,
    val cancelReason: CancelReason? = null,
    val cancelNote: String? = null,
    val note: String,
    val reminder: Boolean,
    val history: List<AppointmentEvent>,
) {
    val end: Int get() = start + minutes
}

enum class ShiftKind(override val value: String) : Coded { Shift("shift"), Leave("leave") }

enum class ShiftState(override val value: String) : Coded { Published("published"), Draft("draft") }

data class Shift(
    val id: String,
    val staffId: String,
    val clinicId: String,
    val day: String,
    val start: Int,
    val end: Int,
    val kind: ShiftKind,
    /** A draft is not on the rota staff see, and booking does not read it. */
    val state: ShiftState,
    /** A published shift a draft takes away. It stays on the rota until the draft is published. */
    val removed: Boolean = false,
)

enum class DayPart(override val value: String) : Coded { Morning("morning"), Afternoon("afternoon"), Evening("evening") }

data class WaitlistEntry(
    val id: String,
    val patientId: String,
    val clinicId: String,
    val serviceId: String,
    /** `null` is anyone who offers the service. */
    val staffId: String?,
    val parts: List<DayPart>,
    val note: String,
    val added: String,
)

/** The seeded world. */
data class World(
    /** The clinics' day the data is built against. */
    val today: String,
    /** The minute of that day it is built against. Visits before it have happened. */
    val minute: Int,
    val clinics: List<Clinic>,
    val services: List<Service>,
    val staff: List<Staff>,
    val patients: List<Patient>,
    val appointments: List<Appointment>,
    val shifts: List<Shift>,
    val waitlist: List<WaitlistEntry>,
)

