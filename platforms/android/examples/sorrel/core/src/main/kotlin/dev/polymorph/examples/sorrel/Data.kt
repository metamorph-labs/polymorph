// Reads the bundled data (`sorrel/data.json.txt`, written by `data/seed.mjs`
// from the web app's seed) as a tree. Every instant in it is minutes from the
// moment the seed was built, which the reader adds to the launch, so the mail
// is as fresh as the visit. The out-of-office reply's dates and words are
// written from the day of the launch here, as the web's seed writes them.

package dev.polymorph.examples.sorrel

import java.time.DayOfWeek
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.TextStyle
import java.util.Locale
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject

data class Product(val name: String, val tagline: String)

class SorrelData(
    val product: Product,
    val personas: List<Persona>,
    private val seeds: JsonObject,
) {
    fun persona(id: String): Persona = personas.firstOrNull { it.id == id } ?: personas.first()

    /** A persona's mailbox as seeded, its instants resolved against `now` in `zone`. */
    fun seed(personaId: String, now: Long, zone: ZoneId): Seed {
        val json = seeds[personaId]?.jsonObject ?: seeds.values.first().jsonObject
        val instants = Instants { minutes -> now + minutes * MINUTE }
        val today = Instant.ofEpochMilli(now).atZone(zone).toLocalDate()
        val persona = persona(personaId)
        val preferences = json.obj("preferences")
        return Seed(
            labels = json.list("labels").map(Codec::label),
            contacts = json.list("contacts").map(Codec::contact),
            conversations = json.list("conversations").map { Codec.conversation(it, instants) },
            drafts = json.list("drafts").map { Codec.draft(it, instants) },
            filters = json.list("filters").map(Codec::filter),
            preferences = Codec.preferences(preferences, outOfOffice(today, preferences.text("cover"))),
            arrivals = json.list("arrivals").map(Codec::arrival),
            replies = json.texts("replies").map { it.replace("Maya", persona.name.substringBefore(' ')) },
        )
    }

    companion object {
        const val RESOURCE = "/sorrel/data.json.txt"
        const val MINUTE = 60_000L

        fun bundled(): SorrelData {
            val stream = checkNotNull(SorrelData::class.java.getResourceAsStream(RESOURCE)) {
                "The bundled data is missing: $RESOURCE"
            }
            return read(stream.bufferedReader(Charsets.UTF_8).use { it.readText() })
        }

        fun read(json: String): SorrelData {
            val root = Json.parseToJsonElement(json).jsonObject
            return SorrelData(
                product = root.obj("product").let { Product(it.text("name"), it.text("tagline")) },
                personas = root.list("personas").map(Codec::persona),
                seeds = root.obj("seeds"),
            )
        }

        /** "Monday 14 December". */
        fun longDay(date: LocalDate): String =
            "${date.dayOfWeek.getDisplayName(TextStyle.FULL, Locale.UK)} ${date.dayOfMonth} " +
                date.month.getDisplayName(TextStyle.FULL, Locale.UK)

        /**
         * The out-of-office reply, written for the working week after this one, and off. `cover`
         * says who helps in the meantime.
         */
        fun outOfOffice(today: LocalDate, cover: String): OutOfOffice {
            var start = today.plusDays(1)
            while (start.dayOfWeek != DayOfWeek.MONDAY) start = start.plusDays(1)
            val end = start.plusDays(4)
            val back = longDay(start.plusDays(7))
            return OutOfOffice(
                on = false,
                start = start,
                end = end,
                subject = "Away until $back",
                message = listOf(
                    "Thank you for your email. I am away from ${longDay(start)} to ${longDay(end)} " +
                        "and reading mail only now and then.",
                    cover,
                    "I will reply when I am back on $back.",
                ).filter(String::isNotBlank).joinToString("\n\n"),
            )
        }
    }
}
