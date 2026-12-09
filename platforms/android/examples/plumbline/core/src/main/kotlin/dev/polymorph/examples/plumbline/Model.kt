// What Plumbline keeps (`apps/sales/src/data/types.ts`). A day is a whole number of days since
// 1 January 1970. Each closed set keeps the key the web writes, so the seed reads the same on both.

package dev.polymorph.examples.plumbline

/** A set whose cases each have the key the web writes. */
interface Keyed {
    val key: String
}

inline fun <reified T> keyOf(key: String?): T? where T : Enum<T>, T : Keyed =
    enumValues<T>().firstOrNull { it.key == key }

enum class Region(override val key: String) : Keyed { NA("na"), EMEA("emea"), APAC("apac"), LATAM("latam") }

enum class Role(override val key: String) : Keyed { Lead("lead"), Rep("rep"), Ops("ops") }

enum class Stage(override val key: String) : Keyed {
    Lead("lead"), Qualified("qualified"), Proposal("proposal"), Negotiation("negotiation"), Won("won"), Lost("lost");

    val open: Boolean get() = this != Won && this != Lost

    companion object {
        /** The stages a deal moves through before it closes, in order. */
        val OPEN: List<Stage> = listOf(Lead, Qualified, Proposal, Negotiation)
    }
}

/** A deal's forecast category. The order is the web's: commit, best case, pipeline. */
enum class Forecast(override val key: String) : Keyed { Commit("commit"), Best("best"), Pipeline("pipeline") }

enum class Source(override val key: String) : Keyed {
    Inbound("inbound"), Outbound("outbound"), Referral("referral"), Event("event"), Partner("partner"),
}

enum class LostReason(override val key: String) : Keyed {
    Price("price"), Competitor("competitor"), Timing("timing"), NoDecision("noDecision"), Fit("fit"),
}

enum class ActivityKind(override val key: String) : Keyed { Call("call"), Email("email"), Meeting("meeting"), Note("note") }

data class Person(
    val id: String,
    val name: String,
    val title: String,
    val role: Role,
    val region: Region,
    /** What a rep is asked to close in a quarter, in dollars. Zero for a person with no quota. */
    val quota: Double,
) {
    val first: String get() = name.substringBefore(' ')
}

data class Account(
    val id: String,
    val name: String,
    val industry: String,
    val region: Region,
    val city: String,
    val employees: Int,
    val ownerId: String,
    /** The day the account was first worked. */
    val since: Int,
)

data class Contact(val id: String, val accountId: String, val name: String, val title: String, val email: String)

data class StageChange(val stage: Stage, val day: Int)

data class Deal(
    val id: String,
    val name: String,
    val accountId: String,
    val ownerId: String,
    /** In dollars. */
    val value: Double,
    val stage: Stage,
    val forecast: Forecast,
    val created: Int,
    /** The day the deal is expected to close, or the day it closed. */
    val close: Int,
    val source: Source,
    val nextStep: String,
    val nextStepDay: Int?,
    val contactIds: List<String>,
    val lostReason: LostReason?,
    /** Every stage the deal has been in, oldest first. The first is the day it was created. */
    val history: List<StageChange>,
) {
    val isOpen: Boolean get() = stage.open

    /** The day the deal entered the stage it is in. */
    val stageSince: Int get() = history.lastOrNull { it.stage == stage }?.day ?: created
}

data class Activity(
    val id: String,
    val dealId: String,
    val day: Int,
    val kind: ActivityKind,
    val text: String,
    val byId: String,
)
