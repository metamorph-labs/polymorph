// The seeded world, built against a day and a minute of it. The tables are the web app's
// (`seed.json.txt`, written by `tools/seed.mjs`), and the builder is the web's
// (`apps/scheduler/src/data/seed.ts`) ported call for call: every choice comes from one seeded
// generator, in the web's order, so the same day and minute build the same world on both.

package dev.polymorph.examples.lindendesk

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlin.math.floor

/** One person's usual day of the week: where they work and when. */
data class Usual(val clinicId: String, val start: Int, val end: Int)

data class Leave(val staffId: String, val from: Int, val days: Int)

data class Want(
    val patient: Int,
    val clinicId: String,
    val serviceId: String,
    val staffId: String?,
    val parts: List<DayPart>,
    val note: String,
    val daysAgo: Int,
)

/** The fixed tables the world is built from. */
data class SeedTables(
    val clinics: List<Clinic>,
    val services: List<Service>,
    val staff: List<Staff>,
    /** Each person's usual week, by weekday (Sunday is 0). */
    val weeks: Map<String, Map<Int, Usual>>,
    val leave: List<Leave>,
    val firstNames: List<String>,
    val lastNames: List<String>,
    val streets: List<String>,
    val conditions: List<String>,
    val medications: List<String>,
    val allergies: List<String>,
    val relations: List<String>,
    val notes: List<String>,
    val visitNotes: List<String>,
    val roomHints: Map<ServiceGroup, Regex>,
    val waitlist: List<Want>,
)

/** The web's generator: the same seed gives the same run of numbers, in 32-bit arithmetic. */
class SeededRandom(seed: Int) {
    private var state = seed

    fun next(): Double {
        state += 0x6d2b79f5
        var mixed = state
        mixed = (mixed xor (mixed ushr 15)) * (mixed or 1)
        mixed = mixed xor (mixed + (mixed xor (mixed ushr 7)) * (mixed or 61))
        return ((mixed xor (mixed ushr 14)).toLong() and 0xffffffffL).toDouble() / 4294967296.0
    }
}

object Seed {
    private const val SEED = 20261203

    private fun h(hour: Int, minute: Int = 0) = hour * 60 + minute

    fun tables(text: String): SeedTables {
        val root = Json.parseToJsonElement(text).jsonObject
        fun strings(key: String) = root.getValue(key).jsonArray.map { it.jsonPrimitive.content }
        fun JsonElement.string(key: String) = jsonObject.getValue(key).jsonPrimitive.content
        fun JsonElement.number(key: String) = jsonObject.getValue(key).jsonPrimitive.int
        return SeedTables(
            clinics = root.getValue("clinics").jsonArray.map { clinic ->
                Clinic(
                    id = clinic.string("id"),
                    name = clinic.string("name"),
                    address = clinic.string("address"),
                    phone = clinic.string("phone"),
                    hours = clinic.jsonObject.getValue("hours").jsonArray.map { hours ->
                        if (hours is JsonNull) null else DayHours(hours.number("open"), hours.number("close"))
                    },
                    rooms = clinic.jsonObject.getValue("rooms").jsonArray.map { Room(it.string("id"), it.string("name")) },
                )
            },
            services = root.getValue("services").jsonArray.map {
                Service(it.string("id"), it.string("name"), coded(it.string("group")), it.number("minutes"), it.number("price"))
            },
            staff = root.getValue("staff").jsonArray.map { person ->
                Staff(
                    id = person.string("id"),
                    name = person.string("name"),
                    role = coded(person.string("role")),
                    title = person.string("title"),
                    clinicIds = person.jsonObject.getValue("clinicIds").jsonArray.map { it.jsonPrimitive.content },
                    groups = person.jsonObject.getValue("groups").jsonArray.map { coded<ServiceGroup>(it.jsonPrimitive.content) },
                    hours = person.number("hours"),
                )
            },
            weeks = root.getValue("weeks").jsonObject.mapValues { (_, pattern) ->
                (pattern as JsonObject).entries.associate { (weekday, usual) ->
                    weekday.toInt() to Usual(usual.string("clinicId"), usual.number("start"), usual.number("end"))
                }
            },
            leave = root.getValue("leave").jsonArray.map { Leave(it.string("staffId"), it.number("from"), it.number("days")) },
            firstNames = strings("firstNames"),
            lastNames = strings("lastNames"),
            streets = strings("streets"),
            conditions = strings("conditions"),
            medications = strings("medications"),
            allergies = strings("allergies"),
            relations = strings("relations"),
            notes = strings("notes"),
            visitNotes = strings("visitNotes"),
            roomHints = root.getValue("roomHints").jsonObject.entries.associate { (group, pattern) ->
                coded<ServiceGroup>(group) to Regex(pattern.jsonPrimitive.content)
            },
            waitlist = root.getValue("waitlist").jsonArray.map { want ->
                val staff = want.jsonObject.getValue("staffId")
                Want(
                    patient = want.number("patient"),
                    clinicId = want.string("clinicId"),
                    serviceId = want.string("serviceId"),
                    staffId = if (staff is JsonNull) null else staff.jsonPrimitive.content,
                    parts = want.jsonObject.getValue("parts").jsonArray.map { coded<DayPart>(it.jsonPrimitive.content) },
                    note = want.string("note"),
                    daysAgo = want.number("daysAgo"),
                )
            },
        )
    }

    /** The tables the app bundles. */
    val bundled: SeedTables by lazy {
        val stream = Seed::class.java.getResourceAsStream("/lindendesk/seed.json.txt")
            ?: error("lindendesk: the bundled seed is missing")
        tables(stream.bufferedReader().use { it.readText() })
    }

    private fun <T> pick(random: SeededRandom, items: List<T>): T = items[floor(random.next() * items.size).toInt()]

    private fun <T> some(random: SeededRandom, items: List<T>, chance: Double): List<T> = items.filter { random.next() < chance }

    private fun pad(value: Int, width: Int) = value.toString().padStart(width, '0')

    private fun floorOf(value: Double) = floor(value).toInt()

    /** The seeded world on a day, with the day's visits marked as they stand at a minute of it. */
    fun build(today: String, nowMinute: Int, tables: SeedTables = bundled): World {
        val random = SeededRandom(SEED)
        val patients = patients(tables, today, random)
        val shifts = shifts(tables, today)
        val appointments = appointments(tables, today, nowMinute, shifts, patients, random)
        return World(
            today = today,
            minute = nowMinute,
            clinics = tables.clinics,
            services = tables.services,
            staff = tables.staff,
            patients = patients,
            appointments = appointments,
            shifts = shifts,
            waitlist = waitlist(tables, today, patients),
        )
    }

    private fun patients(t: SeedTables, today: String, random: SeededRandom): List<Patient> {
        val seen = mutableSetOf<String>()
        val patients = mutableListOf<Patient>()
        while (patients.size < 320) {
            val first = pick(random, t.firstNames)
            val last = pick(random, t.lastNames)
            if (!seen.add("$first $last")) continue
            val index = patients.size
            val age = floorOf(random.next() * random.next() * 60 + random.next() * 34)
            val dob = Time.addDays(today, -(age * 365 + floorOf(random.next() * 364) + 40))
            val adult = age >= 18
            val conditions = some(random, t.conditions, if (age > 50) 0.16 else 0.05)
            val consents = listOf(Consent.Privacy, Consent.Treatment) +
                some(random, listOf(Consent.Reminders, Consent.Sharing, Consent.Research), 0.6)
            val noteCount = if (random.next() < 0.28) 1 + floorOf(random.next() * 3) else 0
            val registered = Time.addDays(today, -floorOf(random.next() * 1400 + 20))
            // The rest in the order the web's object literal reads them.
            val preferred = if (random.next() < 0.12) first.substring(0, 3) else ""
            val sex = if (random.next() < 0.5) Sex.Female else if (random.next() < 0.94) Sex.Male else Sex.Unsaid
            val phone = "+447700900${pad(floorOf(random.next() * 1000), 3)}"
            val email = if (random.next() < 0.86) "${first.lowercase()}.${last.lowercase()}@example.org" else ""
            val house = 1 + floorOf(random.next() * 88)
            val address = "$house ${pick(random, t.streets)}, Lindenbury"
            val district = 1 + floorOf(random.next() * 6)
            val sector = 1 + floorOf(random.next() * 9)
            val postcode = "LR$district $sector${pick(random, listOf("AB", "DN", "HQ", "JT", "PX", "RW"))}"
            val emergencyFirst = pick(random, t.firstNames)
            val emergencyName = "$emergencyFirst ${if (random.next() < 0.6) last else pick(random, t.lastNames)}"
            val emergencyRelation = if (adult) pick(random, t.relations) else pick(random, listOf("Mother", "Father"))
            val emergencyPhone = "+447700900${pad(floorOf(random.next() * 1000), 3)}"
            val allergies = if (random.next() < 0.14) pick(random, t.allergies) else ""
            val medications = if (conditions.isEmpty()) emptyList() else some(random, t.medications, 0.22)
            val smoking = if (random.next() < 0.72) Smoking.Never else if (random.next() < 0.6) Smoking.Former else Smoking.Current
            val clinicId = pick(random, listOf("harbour", "harbour", "mill", "northgate"))
            val notes = (0 until noteCount).map { note ->
                val day = Time.addDays(today, -floorOf(random.next() * 200 + 2))
                PatientNote(
                    id = "n-$index-$note",
                    at = Time.isoString(Time.instantOf(day, h(9) + floorOf(random.next() * 480))),
                    authorId = pick(random, listOf("priya", "owen", "helen", "maeve")),
                    text = pick(random, t.notes),
                )
            }.sortedWith { a, b -> if (a.at < b.at) 1 else -1 }
            patients += Patient(
                id = "p-${pad(index + 1, 4)}",
                first = first,
                last = last,
                preferred = preferred,
                dob = dob,
                sex = sex,
                phone = phone,
                email = email,
                address = address,
                postcode = postcode,
                emergencyName = emergencyName,
                emergencyRelation = emergencyRelation,
                emergencyPhone = emergencyPhone,
                conditions = conditions,
                allergies = allergies,
                medications = medications,
                smoking = smoking,
                consents = consents,
                clinicId = clinicId,
                registered = registered,
                notes = notes,
            )
        }
        // One record fails its first load, so the failed state has a way in.
        patients[11] = patients[11].copy(flaky = true)
        return patients
    }

    private fun shifts(t: SeedTables, today: String): List<Shift> {
        val shifts = mutableListOf<Shift>()
        val thisMonth = Time.monthOf(today)
        val leave = mutableSetOf<String>()
        for ((staffId, from, days) in t.leave) {
            for (offset in 0 until days) leave += "$staffId:${Time.addDays(today, from + offset)}"
        }
        for (offset in -2..2) {
            val month = Time.addMonths(thisMonth, offset)
            // The furthest month is still being planned: it is a draft.
            val state = if (offset == 2) ShiftState.Draft else ShiftState.Published
            for (day in Time.monthDays(month)) {
                for (person in t.staff) {
                    val usual = t.weeks[person.id]?.get(Time.weekdayOf(day)) ?: continue
                    shifts += Shift(
                        id = "s-${person.id}-$day",
                        staffId = person.id,
                        clinicId = usual.clinicId,
                        day = day,
                        start = usual.start,
                        end = usual.end,
                        kind = if ("${person.id}:$day" in leave) ShiftKind.Leave else ShiftKind.Shift,
                        state = state,
                    )
                }
            }
        }
        return shifts
    }

    /** The room each practitioner uses on a day at a clinic: the kind they need first, then any free. */
    private fun roomsFor(t: SeedTables, shifts: List<Shift>): Map<String, String> {
        val rooms = mutableMapOf<String, String>()
        val taken = mutableMapOf<String, MutableSet<String>>()
        for (shift in shifts) {
            if (shift.kind != ShiftKind.Shift) continue
            val person = t.staff.firstOrNull { it.id == shift.staffId } ?: continue
            val clinic = t.clinics.firstOrNull { it.id == shift.clinicId } ?: continue
            val group = person.groups.firstOrNull() ?: continue
            val used = taken.getOrPut("${shift.clinicId}:${shift.day}") { mutableSetOf() }
            val free = clinic.rooms.filter { it.id !in used }
            val hint = t.roomHints.getValue(group)
            val room = free.firstOrNull { hint.containsMatchIn(it.name) } ?: free.firstOrNull() ?: clinic.rooms.firstOrNull() ?: continue
            used += room.id
            rooms[shift.id] = room.id
        }
        return rooms
    }

    private fun fillChance(distance: Int): Double = when {
        distance < 0 -> 0.82
        distance == 0 -> 0.9
        distance <= 3 -> 0.74
        distance <= 7 -> 0.58
        distance <= 14 -> 0.4
        distance <= 30 -> 0.22
        else -> 0.08
    }

    private fun appointments(
        t: SeedTables,
        today: String,
        nowMinute: Int,
        shifts: List<Shift>,
        patients: List<Patient>,
        random: SeededRandom,
    ): List<Appointment> {
        val appointments = mutableListOf<Appointment>()
        val rooms = roomsFor(t, shifts)
        val from = Time.addDays(today, -61)
        val until = Time.addDays(today, 61)
        val busyPatients = mutableSetOf<String>()
        // A few patients miss far more visits than the rest, so the manager's table has something to say.
        val unreliable = patients.filterIndexed { index, _ -> index % 37 == 5 }.map { it.id }.toSet()
        val byClinic = patients.groupBy { it.clinicId }
        var count = 0

        for (shift in shifts) {
            if (shift.kind != ShiftKind.Shift || shift.state != ShiftState.Published) continue
            if (shift.day < from || shift.day > until) continue
            val person = t.staff.firstOrNull { it.id == shift.staffId } ?: continue
            val roomId = rooms[shift.id] ?: continue
            if (person.groups.isEmpty()) continue
            val offered = t.services.filter { it.group in person.groups }
            val distance = Time.daysBetween(today, shift.day)
            val chance = fillChance(distance)
            val lunch = if (shift.end - shift.start > 360) h(12, 30) else -1
            var minute = shift.start

            while (minute < shift.end) {
                if (lunch != -1 && minute >= lunch && minute < lunch + 45) {
                    minute = lunch + 45
                    continue
                }
                val service = pick(random, offered)
                val end = minute + service.minutes
                val intoLunch = lunch != -1 && minute < lunch && end > lunch
                if (end > shift.end || intoLunch) {
                    minute += 5
                    continue
                }
                if (random.next() > chance) {
                    minute += 15
                    continue
                }
                val local = byClinic[shift.clinicId] ?: patients
                var patient = pick(random, if (random.next() < 0.75) local else patients)
                var tries = 0
                while (tries < 6 && "${patient.id}:${shift.day}" in busyPatients) {
                    patient = pick(random, patients)
                    tries += 1
                }
                busyPatients += "${patient.id}:${shift.day}"

                val roll = random.next()
                val missChance = if (patient.id in unreliable) 0.42 else 0.045
                val status = when {
                    distance < 0 -> when {
                        roll < missChance -> AppointmentStatus.NoShow
                        roll < missChance + 0.07 -> AppointmentStatus.Cancelled
                        else -> AppointmentStatus.Completed
                    }
                    distance == 0 -> when {
                        end <= nowMinute -> if (roll < missChance) AppointmentStatus.NoShow else AppointmentStatus.Completed
                        minute <= nowMinute -> AppointmentStatus.Arrived
                        minute - nowMinute <= 25 -> if (roll < 0.55) AppointmentStatus.Arrived else AppointmentStatus.Booked
                        else -> if (roll < 0.03) AppointmentStatus.Cancelled else AppointmentStatus.Booked
                    }
                    else -> if (roll < 0.04) AppointmentStatus.Cancelled else AppointmentStatus.Booked
                }

                val bookedDay = Time.addDays(shift.day, -(1 + floorOf(random.next() * 18)))
                val bookedAt = Time.isoString(Time.instantOf(bookedDay, h(9) + floorOf(random.next() * 480)))
                val desk = if (shift.clinicId == "harbour") "priya" else "owen"
                val history = mutableListOf(AppointmentEvent(bookedAt, desk, EventKind.Booked))
                val startAt = Time.isoString(Time.instantOf(shift.day, minute))
                if (status == AppointmentStatus.Arrived || status == AppointmentStatus.Completed) {
                    history += AppointmentEvent(Time.isoString(Time.instantOf(shift.day, maxOf(0, minute - 6))), desk, EventKind.Arrived)
                }
                if (status == AppointmentStatus.Completed) {
                    history += AppointmentEvent(Time.isoString(Time.instantOf(shift.day, end)), person.id, EventKind.Completed)
                }
                if (status == AppointmentStatus.NoShow) history += AppointmentEvent(startAt, desk, EventKind.NoShow)
                var cancelReason: CancelReason? = null
                if (status == AppointmentStatus.Cancelled) {
                    cancelReason = pick(
                        random,
                        listOf(CancelReason.Patient, CancelReason.Patient, CancelReason.Unwell, CancelReason.Clinic, CancelReason.Other),
                    )
                    val cancelDay = Time.addDays(shift.day, -floorOf(random.next() * 3))
                    history += AppointmentEvent(
                        Time.isoString(Time.instantOf(cancelDay, h(8, 30) + floorOf(random.next() * 60))),
                        desk,
                        EventKind.Cancelled,
                    )
                }

                count += 1
                appointments += Appointment(
                    id = "a-${count.toString(36)}",
                    patientId = patient.id,
                    staffId = person.id,
                    clinicId = shift.clinicId,
                    roomId = roomId,
                    serviceId = service.id,
                    day = shift.day,
                    start = minute,
                    minutes = service.minutes,
                    status = status,
                    cancelReason = cancelReason,
                    note = pick(random, t.visitNotes),
                    reminder = Consent.Reminders in patient.consents,
                    history = history,
                )
                // A cancelled visit gave its time back, so the next one may take it.
                if (status != AppointmentStatus.Cancelled) {
                    busyPatients += "${patient.id}:${shift.day}"
                    minute = end
                } else {
                    busyPatients -= "${patient.id}:${shift.day}"
                }
            }
        }
        return appointments
    }

    private fun waitlist(t: SeedTables, today: String, patients: List<Patient>): List<WaitlistEntry> =
        t.waitlist.mapNotNull { want ->
            val patient = patients.getOrNull(want.patient) ?: return@mapNotNull null
            WaitlistEntry(
                id = "w-${want.patient}",
                patientId = patient.id,
                clinicId = want.clinicId,
                serviceId = want.serviceId,
                staffId = want.staffId,
                parts = want.parts,
                note = want.note,
                added = Time.addDays(today, -want.daysAgo),
            )
        }
}
