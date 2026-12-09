package dev.polymorph.examples.lindendesk

import java.security.MessageDigest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/**
 * Holds the Kotlin build of the world to the web's. `web-world.json.txt` is the web's world on two
 * days, written by `tools/seed.mjs` as one line per record, hashed; the lines here are written the
 * same way.
 */
class SeedTest {
    private fun hash(lines: List<String>): String =
        MessageDigest.getInstance("SHA-256").digest(lines.joinToString("\n").toByteArray())
            .joinToString("") { "%02x".format(it) }

    private fun patientLine(p: Patient) = listOf(
        p.id, p.first, p.last, p.preferred, p.dob, p.sex.value, p.phone, p.email, p.address, p.postcode,
        p.emergencyName, p.emergencyRelation, p.emergencyPhone, p.conditions.joinToString(","), p.allergies,
        p.medications.joinToString(","), p.smoking.value, p.consents.joinToString(",") { it.value }, p.clinicId,
        p.registered, p.notes.joinToString(";") { "${it.id}@${it.at}@${it.authorId}@${it.text}" },
        if (p.flaky) "flaky" else "",
    ).joinToString("|")

    private fun visitLine(a: Appointment) = listOf(
        a.id, a.patientId, a.staffId, a.clinicId, a.roomId, a.serviceId, a.day, a.start.toString(),
        a.minutes.toString(), a.status.value, a.cancelReason?.value ?: "", a.note, a.reminder.toString(),
        a.history.joinToString(";") { "${it.kind.value}@${it.at}@${it.actorId}" },
    ).joinToString("|")

    private fun shiftLine(s: Shift) =
        listOf(s.id, s.staffId, s.clinicId, s.day, s.start, s.end, s.kind.value, s.state.value).joinToString("|")

    @Test
    fun theWorldIsTheWebsOnEachDay() {
        val text = SeedTest::class.java.getResourceAsStream("/lindendesk/web-world.json.txt")!!.bufferedReader().readText()
        val worlds = Json.parseToJsonElement(text).jsonArray
        for (expected in worlds) {
            val e = expected.jsonObject
            val day = e.getValue("day").jsonPrimitive.content
            val world = Seed.build(day, e.getValue("minute").jsonPrimitive.int)
            val patients = e.getValue("patients").jsonObject
            val visits = e.getValue("appointments").jsonObject
            val shifts = e.getValue("shifts").jsonObject
            assertEquals(e.getValue("firstPatient").jsonPrimitive.content, patientLine(world.patients.first()), day)
            assertEquals(patients.getValue("count").jsonPrimitive.int, world.patients.size, day)
            assertEquals(patients.getValue("sha256").jsonPrimitive.content, hash(world.patients.map(::patientLine)), day)
            assertEquals(shifts.getValue("count").jsonPrimitive.int, world.shifts.size, day)
            assertEquals(shifts.getValue("sha256").jsonPrimitive.content, hash(world.shifts.map(::shiftLine)), day)
            assertEquals(
                visits.getValue("first").jsonArray.map { it.jsonPrimitive.content },
                world.appointments.take(3).map(::visitLine),
                day,
            )
            assertEquals(visits.getValue("count").jsonPrimitive.int, world.appointments.size, day)
            assertEquals(visits.getValue("sha256").jsonPrimitive.content, hash(world.appointments.map(::visitLine)), day)
        }
    }

    @Test
    fun theWaitingListAndTheFlakyRecordAreSeeded() {
        val world = Seed.build("2026-12-09", 640)
        assertEquals(8, world.waitlist.size)
        assertEquals("2026-12-07", world.waitlist.first().added)
        assertTrue(world.patients[11].flaky)
        assertEquals(1, world.patients.count { it.flaky })
    }
}
