// What is kept across a relaunch, as JSON. The seeded visits are thousands of records, so the file
// holds only how they differ from the seed, which is built again from the moment in the base, as
// the web app's storage does. The undo point belongs to one run.

package dev.polymorph.examples.lindendesk

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

object StateFile {
    /** The file's shape. A file of another version is not read, and the app starts from the seed. */
    private const val VERSION = 1

    private fun str(value: String?): JsonElement = if (value == null) JsonNull else JsonPrimitive(value)
    private fun num(value: Int?): JsonElement = if (value == null) JsonNull else JsonPrimitive(value)
    private fun strings(values: List<String>) = JsonArray(values.map(::JsonPrimitive))
    private fun codes(values: List<Coded>) = JsonArray(values.map { JsonPrimitive(it.value) })

    private fun JsonObject.s(key: String): String = getValue(key).jsonPrimitive.content
    private fun JsonObject.sOrNull(key: String): String? = get(key)?.takeUnless { it is JsonNull }?.jsonPrimitive?.content
    private fun JsonObject.i(key: String): Int = getValue(key).jsonPrimitive.int
    private fun JsonObject.iOrNull(key: String): Int? = get(key)?.takeUnless { it is JsonNull }?.jsonPrimitive?.int
    private fun JsonObject.b(key: String): Boolean = get(key)?.jsonPrimitive?.boolean ?: false
    private fun JsonObject.list(key: String): List<JsonObject> = getValue(key).jsonArray.map { it.jsonObject }
    private fun JsonObject.texts(key: String): List<String> = getValue(key).jsonArray.map { it.jsonPrimitive.content }

    /* Each record ------------------------------------------------------------ */

    private fun clinic(c: Clinic) = buildJsonObject {
        put("id", c.id)
        put("name", c.name)
        put("address", c.address)
        put("phone", c.phone)
        put("hours", JsonArray(c.hours.map { h -> if (h == null) JsonNull else buildJsonObject { put("open", h.open); put("close", h.close) } }))
        put("rooms", JsonArray(c.rooms.map { r -> buildJsonObject { put("id", r.id); put("name", r.name) } }))
    }

    private fun clinic(o: JsonObject) = Clinic(
        id = o.s("id"),
        name = o.s("name"),
        address = o.s("address"),
        phone = o.s("phone"),
        hours = o.getValue("hours").jsonArray.map { if (it is JsonNull) null else DayHours(it.jsonObject.i("open"), it.jsonObject.i("close")) },
        rooms = o.list("rooms").map { Room(it.s("id"), it.s("name")) },
    )

    private fun service(s: Service) = buildJsonObject {
        put("id", s.id)
        put("name", s.name)
        put("group", s.group.value)
        put("minutes", s.minutes)
        put("price", s.price)
    }

    private fun service(o: JsonObject) = Service(o.s("id"), o.s("name"), coded(o.s("group")), o.i("minutes"), o.i("price"))

    private fun patient(p: Patient) = buildJsonObject {
        put("id", p.id)
        put("first", p.first)
        put("last", p.last)
        put("preferred", p.preferred)
        put("dob", p.dob)
        put("sex", p.sex.value)
        put("phone", p.phone)
        put("email", p.email)
        put("address", p.address)
        put("postcode", p.postcode)
        put("emergencyName", p.emergencyName)
        put("emergencyRelation", p.emergencyRelation)
        put("emergencyPhone", p.emergencyPhone)
        put("conditions", strings(p.conditions))
        put("allergies", p.allergies)
        put("medications", strings(p.medications))
        put("smoking", p.smoking.value)
        put("consents", codes(p.consents))
        put("clinicId", p.clinicId)
        put("registered", p.registered)
        put(
            "notes",
            JsonArray(
                p.notes.map { n ->
                    buildJsonObject { put("id", n.id); put("at", n.at); put("authorId", n.authorId); put("text", n.text) }
                },
            ),
        )
        put("flaky", p.flaky)
    }

    private fun patient(o: JsonObject) = Patient(
        id = o.s("id"),
        first = o.s("first"),
        last = o.s("last"),
        preferred = o.s("preferred"),
        dob = o.s("dob"),
        sex = coded(o.s("sex")),
        phone = o.s("phone"),
        email = o.s("email"),
        address = o.s("address"),
        postcode = o.s("postcode"),
        emergencyName = o.s("emergencyName"),
        emergencyRelation = o.s("emergencyRelation"),
        emergencyPhone = o.s("emergencyPhone"),
        conditions = o.texts("conditions"),
        allergies = o.s("allergies"),
        medications = o.texts("medications"),
        smoking = coded(o.s("smoking")),
        consents = o.texts("consents").map { coded<Consent>(it) },
        clinicId = o.s("clinicId"),
        registered = o.s("registered"),
        notes = o.list("notes").map { PatientNote(it.s("id"), it.s("at"), it.s("authorId"), it.s("text")) },
        flaky = o.b("flaky"),
    )

    private fun visit(a: Appointment) = buildJsonObject {
        put("id", a.id)
        put("patientId", a.patientId)
        put("staffId", a.staffId)
        put("clinicId", a.clinicId)
        put("roomId", a.roomId)
        put("serviceId", a.serviceId)
        put("day", a.day)
        put("start", a.start)
        put("minutes", a.minutes)
        put("status", a.status.value)
        put("cancelReason", str(a.cancelReason?.value))
        put("cancelNote", str(a.cancelNote))
        put("note", a.note)
        put("reminder", a.reminder)
        put(
            "history",
            JsonArray(
                a.history.map { e ->
                    buildJsonObject { put("at", e.at); put("actorId", e.actorId); put("kind", e.kind.value); put("detail", str(e.detail)) }
                },
            ),
        )
    }

    private fun visit(o: JsonObject) = Appointment(
        id = o.s("id"),
        patientId = o.s("patientId"),
        staffId = o.s("staffId"),
        clinicId = o.s("clinicId"),
        roomId = o.s("roomId"),
        serviceId = o.s("serviceId"),
        day = o.s("day"),
        start = o.i("start"),
        minutes = o.i("minutes"),
        status = coded(o.s("status")),
        cancelReason = o.sOrNull("cancelReason")?.let { coded<CancelReason>(it) },
        cancelNote = o.sOrNull("cancelNote"),
        note = o.s("note"),
        reminder = o.b("reminder"),
        history = o.list("history").map { AppointmentEvent(it.s("at"), it.s("actorId"), coded(it.s("kind")), it.sOrNull("detail")) },
    )

    private fun shift(s: Shift) = buildJsonObject {
        put("id", s.id)
        put("staffId", s.staffId)
        put("clinicId", s.clinicId)
        put("day", s.day)
        put("start", s.start)
        put("end", s.end)
        put("kind", s.kind.value)
        put("state", s.state.value)
        put("removed", s.removed)
    }

    private fun shift(o: JsonObject) = Shift(
        id = o.s("id"),
        staffId = o.s("staffId"),
        clinicId = o.s("clinicId"),
        day = o.s("day"),
        start = o.i("start"),
        end = o.i("end"),
        kind = coded(o.s("kind")),
        state = coded(o.s("state")),
        removed = o.b("removed"),
    )

    private fun wait(w: WaitlistEntry) = buildJsonObject {
        put("id", w.id)
        put("patientId", w.patientId)
        put("clinicId", w.clinicId)
        put("serviceId", w.serviceId)
        put("staffId", str(w.staffId))
        put("parts", codes(w.parts))
        put("note", w.note)
        put("added", w.added)
    }

    private fun wait(o: JsonObject) = WaitlistEntry(
        id = o.s("id"),
        patientId = o.s("patientId"),
        clinicId = o.s("clinicId"),
        serviceId = o.s("serviceId"),
        staffId = o.sOrNull("staffId"),
        parts = o.texts("parts").map { coded<DayPart>(it) },
        note = o.s("note"),
        added = o.s("added"),
    )

    private fun prefs(p: Prefs) = buildJsonObject {
        put("density", str(p.density?.value))
        put("region", p.region.value)
        put("clock", p.clock.value)
        put("weekStart", p.weekStart.value)
        put("clinicId", str(p.clinicId))
        put("toured", strings(p.toured))
        put("pairing", p.pairing)
        put("mode", p.mode.value)
    }

    private fun prefs(o: JsonObject) = Prefs(
        density = o.sOrNull("density")?.let { coded<Density>(it) },
        region = coded(o.s("region")),
        clock = coded(o.s("clock")),
        weekStart = coded(o.s("weekStart")),
        clinicId = o.sOrNull("clinicId"),
        toured = o.texts("toured"),
        pairing = o.s("pairing"),
        mode = coded(o.s("mode")),
    )

    private fun patientDraft(d: PatientDraft) = buildJsonObject {
        put("id", str(d.id))
        put("first", d.first)
        put("last", d.last)
        put("preferred", d.preferred)
        put("dob", str(d.dob))
        put("sex", str(d.sex?.value))
        put("phone", d.phone)
        put("email", d.email)
        put("address", d.address)
        put("postcode", d.postcode)
        put("emergencyName", d.emergencyName)
        put("emergencyRelation", d.emergencyRelation)
        put("emergencyPhone", d.emergencyPhone)
        put("conditions", strings(d.conditions))
        put("hasAllergies", str(d.hasAllergies?.value))
        put("allergies", d.allergies)
        put("medications", strings(d.medications))
        put("smoking", str(d.smoking?.value))
        put("consents", codes(d.consents))
        put("clinicId", str(d.clinicId))
        put("tried", d.tried)
        put("forBooking", d.forBooking)
    }

    private fun patientDraft(o: JsonObject) = PatientDraft(
        id = o.sOrNull("id"),
        first = o.s("first"),
        last = o.s("last"),
        preferred = o.s("preferred"),
        dob = o.sOrNull("dob"),
        sex = o.sOrNull("sex")?.let { coded<Sex>(it) },
        phone = o.s("phone"),
        email = o.s("email"),
        address = o.s("address"),
        postcode = o.s("postcode"),
        emergencyName = o.s("emergencyName"),
        emergencyRelation = o.s("emergencyRelation"),
        emergencyPhone = o.s("emergencyPhone"),
        conditions = o.texts("conditions"),
        hasAllergies = o.sOrNull("hasAllergies")?.let { coded<YesNo>(it) },
        allergies = o.s("allergies"),
        medications = o.texts("medications"),
        smoking = o.sOrNull("smoking")?.let { coded<Smoking>(it) },
        consents = o.texts("consents").map { coded<Consent>(it) },
        clinicId = o.sOrNull("clinicId"),
        tried = o.b("tried"),
        forBooking = o.b("forBooking"),
    )

    private fun bookingDraft(d: BookingDraft) = buildJsonObject {
        put("step", d.step)
        put("patientId", str(d.patientId))
        put("clinicId", str(d.clinicId))
        put("serviceId", str(d.serviceId))
        put("staffId", str(d.staffId))
        put("day", str(d.day))
        put("slot", str(d.slot))
        put("own", d.own)
        put("ownStart", num(d.ownStart))
        put("ownMinutes", num(d.ownMinutes))
        put("note", d.note)
        put("reminder", d.reminder)
        put("waitlistId", str(d.waitlistId))
    }

    private fun bookingDraft(o: JsonObject) = BookingDraft(
        step = o.i("step"),
        patientId = o.sOrNull("patientId"),
        clinicId = o.sOrNull("clinicId"),
        serviceId = o.sOrNull("serviceId"),
        staffId = o.sOrNull("staffId"),
        day = o.sOrNull("day"),
        slot = o.sOrNull("slot"),
        own = o.b("own"),
        ownStart = o.iOrNull("ownStart"),
        ownMinutes = o.iOrNull("ownMinutes"),
        note = o.s("note"),
        reminder = o.b("reminder"),
        waitlistId = o.sOrNull("waitlistId"),
    )

    /* The whole state -------------------------------------------------------- */

    /** The state as the file holds it, with the visits as their difference from `seeded`. */
    fun write(state: AppState, seeded: List<Appointment>): String {
        val before = seeded.associateBy { it.id }
        val now = state.appointments.map { it.id }.toSet()
        val root = buildJsonObject {
            put("version", VERSION)
            put("baseDay", state.baseDay)
            put("baseMinute", state.baseMinute)
            put("accountId", str(state.accountId))
            put("prefs", prefs(state.prefs))
            put("pins", JsonObject(state.pins.mapValues { JsonPrimitive(it.value) }))
            put("locked", state.locked)
            put("clinics", JsonArray(state.clinics.map(::clinic)))
            put("services", JsonArray(state.services.map(::service)))
            put("patients", JsonArray(state.patients.map(::patient)))
            put("shifts", JsonArray(state.shifts.map(::shift)))
            put("waitlist", JsonArray(state.waitlist.map(::wait)))
            put("changed", JsonArray(state.appointments.filter { before[it.id] != it }.map(::visit)))
            put("removed", strings(seeded.filter { it.id !in now }.map { it.id }))
            put("patientDraft", state.patientDraft?.let(::patientDraft) ?: JsonNull)
            put("bookingDraft", state.bookingDraft?.let(::bookingDraft) ?: JsonNull)
        }
        return root.toString()
    }

    /** The base a file was built against, read before the seed is built again from it. */
    fun base(text: String): Pair<String, Int>? = runCatching {
        val root = Json.parseToJsonElement(text).jsonObject
        if (root.i("version") != VERSION) return null
        root.s("baseDay") to root.i("baseMinute")
    }.getOrNull()

    /** The state a file holds over the world built from its base, or `null` for a file that cannot be read. */
    fun read(text: String, world: World): AppState? = runCatching {
        val root = Json.parseToJsonElement(text).jsonObject
        if (root.i("version") != VERSION) return null
        val changed = root.list("changed").map(::visit).associateBy { it.id }
        val removed = root.texts("removed").toSet()
        val known = world.appointments.map { it.id }.toSet()
        AppState(
            baseDay = root.s("baseDay"),
            baseMinute = root.i("baseMinute"),
            accountId = root.sOrNull("accountId"),
            prefs = prefs(root.getValue("prefs").jsonObject),
            pins = root.getValue("pins").jsonObject.mapValues { it.value.jsonPrimitive.content },
            locked = root.b("locked"),
            clinics = root.list("clinics").map(::clinic),
            services = root.list("services").map(::service),
            staff = world.staff,
            patients = root.list("patients").map(::patient),
            appointments = world.appointments.filter { it.id !in removed }.map { changed[it.id] ?: it } +
                changed.values.filter { it.id !in known },
            shifts = root.list("shifts").map(::shift),
            waitlist = root.list("waitlist").map(::wait),
            patientDraft = (root["patientDraft"] as? JsonObject)?.let(::patientDraft),
            bookingDraft = (root["bookingDraft"] as? JsonObject)?.let(::bookingDraft),
            undo = null,
        )
    }.getOrNull()
}
