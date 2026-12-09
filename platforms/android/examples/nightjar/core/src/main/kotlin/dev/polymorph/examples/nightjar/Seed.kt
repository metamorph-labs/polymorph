// The bundled seed: what never changes (the people, the services, the zones,
// the channels and the scopes) and the history Nightjar starts with, whose
// moments are offsets resolved against the moment the history is laid down.

package dev.polymorph.examples.nightjar

import dev.polymorph.examples.nightjar.Codec.objects
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull

/** What does not change: the company's people and services and what a rule or a token can name. */
data class Catalog(
    val people: List<Person>,
    val services: List<Service>,
    val zones: List<String>,
    val channels: List<Choice>,
    val scopes: List<Choice>,
) {
    fun person(id: String): Person? = people.firstOrNull { it.id == id }

    fun service(id: String): Service? = services.firstOrNull { it.id == id }

    /** The stand-in accounts the sign-in screen offers. */
    val accounts: List<Person> get() = people.filter { it.account }
}

/** The seeded history at one moment. */
data class History(
    val releases: List<Release>,
    val deploys: List<Deploy>,
    val incidents: List<Incident>,
    val rules: List<AlertRule>,
    val tokens: List<Token>,
    val audit: List<AuditEvent>,
    val serial: Int,
)

class Seed(private val root: JsonObject) {
    val catalog: Catalog = Catalog(
        people = root.objects("people").map(Codec::person),
        services = root.objects("services").map(Codec::service),
        zones = (root["zones"] as? kotlinx.serialization.json.JsonArray)?.mapNotNull { (it as? JsonPrimitive)?.contentOrNull } ?: emptyList(),
        channels = root.objects("channels").map(Codec::choice),
        scopes = root.objects("scopes").map(Codec::choice),
    )

    /** The releases laid down at `now`. They are a function of that moment and are not stored. */
    fun releases(now: Long): List<Release> = root.objects("releases").map { Codec.release(it, now) }

    /** The history as it stands when it is laid down at `now`. */
    fun history(now: Long): History = History(
        releases = releases(now),
        deploys = root.objects("deploys").map { Codec.deploy(it, now) },
        incidents = root.objects("incidents").map { Codec.incident(it, now) },
        rules = root.objects("rules").map { Codec.rule(it, now) },
        tokens = root.objects("tokens").map { Codec.token(it, now) },
        audit = root.objects("audit").map { Codec.event(it, now) },
        serial = (root["serial"] as? JsonPrimitive)?.intOrNull ?: 1000,
    )

    companion object {
        /** The seed the app bundles, `nightjar/data.json.txt` on the class path. */
        fun bundled(): Seed {
            val text = Seed::class.java.classLoader!!.getResourceAsStream("nightjar/data.json.txt")!!.bufferedReader().use { it.readText() }
            return Seed(Codec.parse(text))
        }
    }
}
