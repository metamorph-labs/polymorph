// One account read by itself: what it has done, and how much it uses the product. It is the web's
// `logic/account.ts`.

package dev.polymorph.examples.tidemark

enum class MomentKind { Signup, Activate, FirstUse, Upgrade, Downgrade, Churn }

/** A thing an account did that is worth a line in its history. */
data class Moment(
    val kind: MomentKind,
    /** The day it happened, in the workspace's time zone. */
    val day: Int,
    /** The plan after it. */
    val plan: Int,
    /** The plan before it, for a move between plans. */
    val fromPlan: Int,
    /** The feature, for a first use. */
    val feature: Int,
    /** Monthly revenue after it, in US cents, for a move between plans. */
    val mrr: Int,
)

object AccountHistory {
    private fun kindOf(type: Int): MomentKind? = when (type) {
        EventType.SIGNUP -> MomentKind.Signup
        EventType.ACTIVATE -> MomentKind.Activate
        EventType.UPGRADE -> MomentKind.Upgrade
        EventType.DOWNGRADE -> MomentKind.Downgrade
        EventType.CHURN -> MomentKind.Churn
        else -> null
    }

    /**
     * An account's history, newest first. Every feature use would bury the rest, so a feature shows
     * once, the first time the account used it.
     */
    fun momentsOf(data: Dataset, account: Account, offset: Int): List<Moment> {
        val moments = ArrayList<Moment>()
        val seen = HashSet<Int>()
        for (event in data.eventsOf(account.index)) {
            val day = Time.dayOfMinute(event.t, offset)
            if (event.type == EventType.FEATURE) {
                if (!seen.add(event.feature)) continue
                moments.add(Moment(MomentKind.FirstUse, day, event.plan, -1, event.feature, 0))
                continue
            }
            val kind = kindOf(event.type) ?: continue
            moments.add(Moment(kind, day, event.plan, event.fromPlan, -1, event.prev + event.amount))
        }
        return moments.reversed()
    }

    /** How many times an account used a feature in each of the last weeks of data, oldest first. */
    fun weeklyUses(data: Dataset, account: Account, weeks: Int): List<Int> {
        val counts = IntArray(weeks)
        val end = (data.lastDay + 1) * DAY_MINUTES
        val events = data.events
        for (index in data.byAccount[account.index]) {
            if (events.type[index] != EventType.FEATURE) continue
            val back = Math.floorDiv(end - 1 - events.t[index], 7 * DAY_MINUTES)
            if (back in 0 until weeks) counts[weeks - 1 - back] += 1
        }
        return counts.toList()
    }

    /** Every feature use an account has made. */
    fun usesOf(data: Dataset, account: Account): Int =
        data.byAccount[account.index].count { data.events.type[it] == EventType.FEATURE }

    /** The features an account has used, by index, in catalogue order. */
    fun featuresOf(data: Dataset, account: Account): List<Int> =
        Catalog.FEATURES.indices.filter { data.usedFeature[it].get(account.index) }
}
