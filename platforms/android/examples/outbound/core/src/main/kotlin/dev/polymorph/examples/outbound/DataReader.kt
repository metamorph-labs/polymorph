// Reads `data.json` as a tree. The file is bundled unchanged as a resource of
// this module (`outbound/data.json.txt`: the extension keeps the repository's
// formatter from rewriting a file both apps must hold byte for byte).

package dev.polymorph.examples.outbound

import java.time.LocalDate
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.double
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

object OutboundDataReader {
    const val RESOURCE = "/outbound/data.json.txt"

    /** The pictures' index: each picture's alt text, by stay and position. */
    const val PICTURES = "/outbound/pictures.json.txt"

    /** The bundled data, its day offsets resolved against `today`. */
    fun bundled(today: LocalDate): OutboundData {
        val stream = checkNotNull(OutboundDataReader::class.java.getResourceAsStream(RESOURCE)) {
            "The bundled data is missing: $RESOURCE"
        }
        val pictures = checkNotNull(OutboundDataReader::class.java.getResourceAsStream(PICTURES)) {
            "The pictures' index is missing: $PICTURES"
        }
        return read(
            stream.bufferedReader(Charsets.UTF_8).use { it.readText() },
            today,
            alts(pictures.bufferedReader(Charsets.UTF_8).use { it.readText() }),
        )
    }

    /** Each picture's alt text, keyed `<stayId>-<index>`. */
    fun alts(json: String): Map<String, String> =
        Json.parseToJsonElement(json).jsonObject.list("pictures").associate {
            "${it.text("stayId")}-${it.field("index").jsonPrimitive.int}" to it.text("alt")
        }

    /** `alts` names what each picture shows. A scene without an entry is described by its subject. */
    fun read(json: String, today: LocalDate, alts: Map<String, String> = emptyMap()): OutboundData {
        val root = Json.parseToJsonElement(json).jsonObject
        val stays = root.list("stays").map { stay(it, today, alts) }
        return OutboundData(
            today = today,
            product = root.obj("product").let { Product(it.text("name"), it.text("tagline")) },
            words = words(root.obj("words")),
            person = root.obj("person").let {
                Person(it.text("name"), it.text("email"), it.text("phone"), it.text("currency"))
            },
            currencies = root.list("currencies").map {
                Currency(it.text("code"), it.text("name"), it.number("perGBP"))
            },
            amenities = root.texts("amenities"),
            stays = stays,
            extras = root.list("extras").map {
                Extra(it.text("id"), it.text("name"), it.numberOrNull("priceGBP"), it.numberOrNull("pricePerNightGBP"))
            },
            trips = root.list("trips").map { trip(it, today) },
            assistant = root.obj("assistant").let { assistant ->
                AssistantScript(
                    suggestions = assistant.list("suggestions").map { Suggestion(it.text("id"), it.text("prompt")) },
                    turns = assistant.obj("turns").mapValues { (_, turn) -> turn(turn.jsonObject) },
                )
            },
        )
    }

    private fun stay(it: JsonObject, today: LocalDate, alts: Map<String, String>) = Stay(
        id = it.text("id"),
        name = it.text("name"),
        city = it.text("city"),
        country = it.text("country"),
        kind = it.text("kind"),
        pricePerNightGBP = it.number("pricePerNightGBP"),
        rating = it.number("rating"),
        reviewCount = it.whole("reviewCount"),
        sleeps = it.whole("sleeps"),
        host = it.text("host"),
        checkIn = it.text("checkIn"),
        checkOut = it.text("checkOut"),
        cancellation = it.text("cancellation"),
        amenities = it.texts("amenities"),
        about = it.text("about"),
        location = it.obj("location").let { at -> Location(at.number("latitude"), at.number("longitude")) },
        scenes = it.list("scenes").mapIndexed { index, scene ->
            val subject = scene.text("subject")
            Scene(subject, alts["${it.text("id")}-$index"] ?: subject)
        },
        rooms = it.list("rooms").map { room ->
            Room(room.text("id"), room.text("name"), room.text("description"), room.number("extraPerNightGBP"))
        },
        reviews = it.list("reviews").map { review ->
            Review(
                author = review.text("author"),
                rating = review.number("rating"),
                date = today.minusDays(review.whole("daysAgo").toLong()),
                text = review.text("text"),
            )
        },
    )

    private fun trip(it: JsonObject, today: LocalDate) = Trip(
        id = it.text("id"),
        title = it.text("title"),
        stayId = it.text("stayId"),
        status = TripStatus.entries.first { status -> status.key == it.text("status") },
        start = today.plusDays(it.whole("startInDays").toLong()),
        nights = it.whole("nights"),
        guests = it.whole("guests"),
        budgetGBP = it.number("budgetGBP"),
        items = it.list("items").map(::item),
        spending = it.list("spending").map(::spend),
    )

    private fun item(it: JsonObject) = TripItem(
        id = it.text("id"),
        day = it.whole("day"),
        time = it.text("time"),
        kind = it.text("kind"),
        title = it.text("title"),
        detail = it.text("detail"),
        ticket = it.textOrNull("ticket"),
        delay = it.objOrNull("delay")?.let { delay -> Delay(delay.whole("minutes"), delay.text("message")) },
    )

    private fun spend(it: JsonObject) =
        Spend(it.whole("day"), it.text("what"), it.text("category"), it.number("amountGBP"))

    private fun turn(it: JsonObject) = ScriptTurn(
        tripId = it.textOrNull("tripId"),
        reasoning = it.textOrNull("reasoning"),
        plan = it.objOrNull("plan")?.let { plan ->
            ScriptPlan(plan.text("title"), plan.list("steps").map { PlanStep(it.text("title"), it.text("status")) })
        },
        toolCalls = it.listOrEmpty("toolCalls").map { call ->
            ScriptToolCall(call.text("name"), call.text("input"), call.text("result"))
        },
        text = it.text("text"),
        approval = it.objOrNull("approval")?.let { approval ->
            ScriptApproval(
                title = approval.text("title"),
                summary = approval.text("summary"),
                adds = item(approval.obj("adds")),
                spends = spend(approval.obj("spends")),
                approved = approval.text("approved"),
                declined = approval.text("declined"),
            )
        },
        sources = it.listOrEmpty("sources").map { source -> ScriptSource(source.text("title"), source.text("site")) },
    )

    private fun words(it: JsonObject) = Words(
        tabs = it.texts("tabs"),
        signIn = it.obj("signIn").let { w ->
            SignInWords(
                w.text("title"), w.text("phoneLabel"), w.text("sendCode"), w.text("codeLabel"),
                w.text("codeHint"), w.text("verify"), w.texts("providers"),
            )
        },
        explore = it.obj("explore").let { w ->
            val filters = w.obj("filters")
            ExploreWords(
                w.text("searchLabel"), w.text("searchPlaceholder"), w.text("datesLabel"), w.text("guestsLabel"),
                filters.text("price"), filters.text("rating"), filters.text("amenities"),
                w.text("emptyTitle"), w.text("emptyBody"), w.text("clearFilters"), w.text("perNight"),
            )
        },
        stay = it.obj("stay").let { w ->
            val facts = w.obj("facts")
            StayWords(
                w.texts("tabs"), facts.text("checkIn"), facts.text("checkOut"), facts.text("sleeps"),
                facts.text("host"), facts.text("cancellation"), w.text("book"), w.text("mapLabel"),
            )
        },
        book = it.obj("book").let { w ->
            val errors = w.obj("errors")
            BookWords(
                w.texts("steps"), w.text("roomLabel"), w.text("extrasLabel"), w.text("nameLabel"),
                w.text("emailLabel"), w.text("phoneLabel"), w.text("arrivalLabel"), w.text("notesLabel"),
                w.text("next"), w.text("back"), w.text("submit"), w.text("confirmTitle"), w.text("confirmBody"),
                w.text("confirmAction"), w.text("cancelAction"), w.text("booked"),
                BookErrorWords(
                    errors.text("datesRequired"), errors.text("nameRequired"),
                    errors.text("emailInvalid"), errors.text("roomRequired"),
                ),
            )
        },
        trips = it.obj("trips").let { w ->
            TripsWords(
                w.texts("filters"),
                w.obj("statuses").mapValues { (_, word) -> word.jsonPrimitive.content },
                w.text("emptyUpcomingTitle"), w.text("emptyUpcomingBody"),
                w.text("emptyPastTitle"), w.text("emptyPastBody"), w.text("findStay"),
            )
        },
        itinerary = it.obj("itinerary").let { w ->
            ItineraryWords(
                w.text("countdownLabel"), w.text("ticket"), w.text("showTicket"), w.text("cancelBooking"),
                w.text("cancelTitle"), w.text("cancelBody"), w.text("cancelAction"), w.text("keepAction"),
                w.text("cancelled"), w.text("budget"),
            )
        },
        budget = it.obj("budget").let { w ->
            val columns = w.obj("columns")
            BudgetWords(
                w.text("spent"), w.text("remaining"), w.text("perDay"), w.text("byCategory"), w.text("byDay"),
                w.text("rows"), columns.text("day"), columns.text("what"), columns.text("category"),
                columns.text("amount"),
            )
        },
        assistant = it.obj("assistant").let { w ->
            AssistantWords(
                w.text("title"), w.text("composerLabel"), w.text("composerPlaceholder"), w.text("emptyTitle"),
                w.text("emptyBody"), w.text("stop"), w.text("approve"), w.text("decline"),
            )
        },
        settings = it.obj("settings").let { w ->
            SettingsWords(
                w.text("profile"), w.text("nameLabel"), w.text("appearance"), w.text("pairingLabel"),
                w.text("modeLabel"), w.texts("modes"), w.text("notifications"), w.text("notifyDelays"),
                w.text("notifyReminders"), w.text("notifyOffers"), w.text("currencyLabel"), w.text("signOut"),
                w.text("signOutTitle"), w.text("signOutAction"), w.text("stayAction"),
            )
        },
    )

    private fun JsonObject.field(name: String): JsonElement =
        checkNotNull(get(name)) { "data.json has no \"$name\" where one is read" }

    private fun JsonObject.optional(name: String): JsonElement? = get(name).takeUnless { it is JsonNull }

    private fun JsonObject.text(name: String): String = field(name).jsonPrimitive.content

    private fun JsonObject.textOrNull(name: String): String? = optional(name)?.jsonPrimitive?.content

    private fun JsonObject.number(name: String): Double = field(name).jsonPrimitive.double

    private fun JsonObject.numberOrNull(name: String): Double? = optional(name)?.jsonPrimitive?.double

    private fun JsonObject.whole(name: String): Int = field(name).jsonPrimitive.int

    private fun JsonObject.obj(name: String): JsonObject = field(name).jsonObject

    private fun JsonObject.objOrNull(name: String): JsonObject? = optional(name)?.jsonObject

    private fun JsonObject.list(name: String): List<JsonObject> = field(name).jsonArray.map { it.jsonObject }

    private fun JsonObject.listOrEmpty(name: String): List<JsonObject> =
        optional(name)?.jsonArray?.map { it.jsonObject }.orEmpty()

    private fun JsonObject.texts(name: String): List<String> = field(name).jsonArray.map { it.jsonPrimitive.content }
}
