// The seeded event stream: two years of Ferrule's accounts and what they did, ending the day before
// the seed day. The same seed day gives the same stream, so nothing is stored but the day. It is
// the web's generator (`apps/analytics/src/logic/events.ts`), draw for draw.
//
// The stream has a shape a growth team would recognise. Sign-ups grow over the two years, fall at
// weekends, dip in summer and at the year's end, and triple for five days at the launch. For one
// week, the outage, fewer accounts finish setting up, the ones that have use the product less, and
// more paying accounts leave.

package dev.polymorph.examples.tidemark

import java.util.BitSet
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/** An event's type, as an index the stream holds. */
object EventType {
    const val SIGNUP = 0
    const val ACTIVATE = 1
    const val FEATURE = 2
    const val UPGRADE = 3
    const val DOWNGRADE = 4
    const val CHURN = 5
}

/** One thing an account did. */
data class Event(
    /** The minute it happened, in UTC, since 1 January 1970. */
    val t: Int,
    /** The account's index. */
    val a: Int,
    /** An `EventType`. */
    val type: Int,
    /** The account's plan once the event has happened. */
    val plan: Int,
    val device: Int,
    /** The feature used, or -1 when the event is not a feature use. */
    val feature: Int,
    /** What the event did to the account's monthly revenue, in US cents. */
    val amount: Int,
    /** The plan before the event, for an event that moves revenue from one plan to another. */
    val fromPlan: Int,
    /** The account's monthly revenue before the event, in US cents. */
    val prev: Int,
)

/**
 * Every event, oldest first, as one array a field. The queries read the arrays, so a pass over
 * every event makes no object.
 */
class Events internal constructor(
    val t: IntArray,
    val a: IntArray,
    val type: IntArray,
    val plan: IntArray,
    val device: IntArray,
    val feature: IntArray,
    val amount: IntArray,
    val fromPlan: IntArray,
    val prev: IntArray,
) {
    val size: Int get() = t.size

    operator fun get(index: Int): Event =
        Event(t[index], a[index], type[index], plan[index], device[index], feature[index], amount[index], fromPlan[index], prev[index])

    /** The index of the first event at or after a minute. */
    fun firstAt(minute: Int): Int {
        var low = 0
        var high = t.size
        while (low < high) {
            val middle = (low + high) ushr 1
            if (t[middle] < minute) low = middle + 1 else high = middle
        }
        return low
    }
}

/** One of Ferrule's customers, as it stands on the last day of data. */
data class Account(
    val index: Int,
    /** The id an address names, `a-1042`. */
    val id: String,
    val name: String,
    val country: Int,
    val channel: Int,
    /** The device most of its use comes from. */
    val device: Int,
    val seats: Int,
    val signupMinute: Int,
    /** The minute it first finished setting up, or null when it never has. */
    val activatedMinute: Int?,
    val plan: Int,
    /** Monthly revenue, in US cents. */
    val mrr: Int,
    val churned: Boolean,
)

class Dataset internal constructor(
    val accounts: List<Account>,
    /** Every event, oldest first. */
    val events: Events,
    /** Each account's events, oldest first, as indexes into `events`. */
    val byAccount: Array<IntArray>,
    /** The first and the last day that have data, in UTC. */
    val firstDay: Int,
    val lastDay: Int,
    /** The first day of the launch and of the bad week. */
    val launchDay: Int,
    val outageDay: Int,
) {
    /** An account's events, oldest first. */
    fun eventsOf(account: Int): List<Event> = byAccount[account].map { events[it] }

    /** The account an id names, or null. */
    fun account(id: String): Account? = byId[id]

    private val byId: Map<String, Account> by lazy { accounts.associateBy { it.id } }

    /** The accounts that have used each feature, by the feature's index. */
    val usedFeature: List<BitSet> by lazy {
        val used = Catalog.FEATURES.map { BitSet(accounts.size) }
        for (index in 0 until events.size) {
            val feature = events.feature[index]
            if (feature >= 0) used[feature].set(events.a[index])
        }
        used
    }

    /** Segments' accounts by their rules, so a segment is read once a dataset. */
    internal val segmentCache = ConcurrentHashMap<String, BitSet>()
}

private const val DAYS = 730
private const val LAUNCH_AGO = 150
private const val LAUNCH_DAYS = 5
private const val OUTAGE_AGO = 60
private const val OUTAGE_DAYS = 7

private val WEEKDAY_WEIGHT = doubleArrayOf(0.45, 1.15, 1.25, 1.2, 1.1, 0.95, 0.5)
private val CHANNEL_ACTIVATION = doubleArrayOf(0.66, 0.5, 0.74, 0.68, 0.62, 0.44, 0.52)
private val CHANNEL_WEIGHTS = Catalog.CHANNELS.map { it.weight }.toDoubleArray()
private val COUNTRY_WEIGHTS = Catalog.COUNTRIES.map { it.weight }.toDoubleArray()
private val DEVICE_WEIGHTS = Catalog.DEVICES.map { it.weight }.toDoubleArray()
private val SIGNUP_PLAN_WEIGHTS = doubleArrayOf(72.0, 19.0, 7.0, 2.0)
private val SEAT_STEPS = intArrayOf(1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 40, 60, 90, 140, 220)

/** How a plan uses the features: the larger plans lean on automations, integrations and the API. */
private val FEATURE_WEIGHTS = arrayOf(
    doubleArrayOf(44.0, 34.0, 6.0, 8.0, 6.0, 2.0),
    doubleArrayOf(36.0, 28.0, 12.0, 12.0, 9.0, 3.0),
    doubleArrayOf(28.0, 20.0, 18.0, 14.0, 13.0, 7.0),
    doubleArrayOf(22.0, 14.0, 20.0, 16.0, 16.0, 12.0),
)

private fun square(value: Double) = value * value

/** The share of the year's mean a day of the year has: lower in high summer and at its end. */
private fun season(dayOfYear: Int): Double {
    val summer = StrictMath.exp(-square((dayOfYear - 215) / 26.0)) * 0.22
    val yearEnd = StrictMath.exp(-square((dayOfYear - 358) / 9.0)) * 0.4
    val newYear = StrictMath.exp(-square((dayOfYear - 14) / 12.0)) * 0.18
    return 1 - summer - yearEnd + newYear
}

private fun priceOf(plan: Int, seats: Int): Int = Catalog.PLANS[plan].seatPrice * seats

private class Building(
    val index: Int,
    val name: String,
    val country: Int,
    val channel: Int,
    val device: Int,
    var seats: Int,
    val signupMinute: Int,
    var plan: Int,
) {
    var activatedMinute: Int? = null
    var mrr = 0
    var churned = false
}

/** A growable array of Ints. */
private class Ints {
    var data = IntArray(1 shl 16)
    var size = 0

    fun add(value: Int) {
        if (size == data.size) data = data.copyOf(size * 2)
        data[size++] = value
    }
}

/** Builds the stream that ends the day before `seedDay`. */
fun generate(seedDay: Int): Dataset {
    val draw = Random("tidemark")
    val lastDay = seedDay - 1
    val firstDay = lastDay - DAYS + 1
    val launchDay = seedDay - LAUNCH_AGO
    val outageDay = seedDay - OUTAGE_AGO
    fun inOutage(day: Int) = day >= outageDay && day < outageDay + OUTAGE_DAYS
    fun inLaunch(day: Int) = day >= launchDay && day < launchDay + LAUNCH_DAYS

    val accounts = ArrayList<Building>()
    val names = HashSet<String>()
    val t = Ints()
    val a = Ints()
    val type = Ints()
    val plan = Ints()
    val device = Ints()
    val feature = Ints()
    val amount = Ints()
    val fromPlan = Ints()
    val prev = Ints()

    fun push(
        account: Building,
        minute: Int,
        kind: Int,
        used: Int,
        on: Int,
        cents: Int = 0,
        from: Int = account.plan,
        before: Int = account.mrr,
    ) {
        t.add(minute)
        a.add(account.index)
        type.add(kind)
        plan.add(account.plan)
        device.add(on)
        feature.add(used)
        amount.add(cents)
        fromPlan.add(from)
        prev.add(before)
    }

    /** A minute of a day, mostly in working hours. */
    fun minuteIn(day: Int): Int {
        val hour = if (draw.chance(0.8)) draw.between(7, 19) else draw.between(0, 23)
        return day * DAY_MINUTES + hour * 60 + draw.between(0, 59)
    }

    fun companyName(): String {
        for (attempt in 0 until 40) {
            val first = Catalog.NAME_FIRST[draw.between(0, Catalog.NAME_FIRST.size - 1)]
            val second = Catalog.NAME_SECOND[draw.between(0, Catalog.NAME_SECOND.size - 1)]
            val name = if (attempt < 8) {
                "$first $second"
            } else {
                "$first & ${Catalog.NAME_FIRST[draw.between(0, Catalog.NAME_FIRST.size - 1)]} $second"
            }
            if (names.add(name)) return name
        }
        val name = "Ferrule customer ${names.size + 1}"
        names.add(name)
        return name
    }

    /** Everything an account does after it signs up. */
    fun live(account: Building, signupDay: Int) {
        val activation = CHANNEL_ACTIVATION[account.channel] *
            (if (account.plan > 0) 1.25 else 1.0) *
            (if (inOutage(signupDay)) 0.45 else 1.0)
        if (!draw.chance(min(0.97, activation))) return
        val activatedDay = signupDay + floor(square(draw.next()) * 7).toInt()
        if (activatedDay > lastDay) return
        val activated = max(account.signupMinute + 9, minuteIn(activatedDay))
        account.activatedMinute = activated
        push(account, activated, EventType.ACTIVATE, -1, account.device)

        // How keen the account is: the share of days it opens the product. Most are light users.
        val keen = 0.03 + StrictMath.pow(draw.next(), 2.8) * 0.6
        // A free account drifts away after a while. A paying one stays until it cancels.
        var quietAfter = if (account.plan == 0) {
            activatedDay + 20 + floor(StrictMath.pow(draw.next(), 1.6) * 420).toInt()
        } else {
            Int.MAX_VALUE
        }
        var upgradeDay = if (account.plan < 3 && draw.chance(if (account.plan == 0) 0.2 + keen * 0.4 else 0.3)) {
            activatedDay + draw.between(5, 80)
        } else {
            Int.MAX_VALUE
        }

        for (day in activatedDay..lastDay) {
            if (day > quietAfter) return
            val outage = inOutage(day)

            if (day == upgradeDay) {
                val before = account.mrr
                val from = account.plan
                account.plan = min(3, account.plan + if (draw.chance(0.25)) 2 else 1)
                if (draw.chance(0.4)) account.seats += draw.between(1, 6)
                account.mrr = priceOf(account.plan, account.seats)
                push(account, minuteIn(day), EventType.UPGRADE, -1, account.device, account.mrr - before, from, before)
                quietAfter = Int.MAX_VALUE
                upgradeDay = if (account.plan < 3 && draw.chance(0.35)) day + draw.between(40, 200) else Int.MAX_VALUE
            }

            if (account.plan > 0) {
                // A paying account leaves at a few percent a month, and four times that in the outage.
                val leave = (0.045 / 30) * (if (outage) 5.0 else 1.0) * (1.4 - keen)
                if (draw.chance(leave)) {
                    val before = account.mrr
                    val from = account.plan
                    account.mrr = 0
                    account.churned = true
                    push(account, minuteIn(day), EventType.CHURN, -1, account.device, -before, from, before)
                    return
                }
                if (account.plan > 1 && draw.chance(0.0006)) {
                    val before = account.mrr
                    val from = account.plan
                    account.plan -= 1
                    account.mrr = priceOf(account.plan, account.seats)
                    push(account, minuteIn(day), EventType.DOWNGRADE, -1, account.device, account.mrr - before, from, before)
                }
            }

            val weekday = WEEKDAY_WEIGHT[Time.weekdayOf(day)]
            if (!draw.chance(min(0.95, keen * weekday * (if (outage) 0.4 else 1.0)))) continue
            val uses = 1 + (if (draw.chance(keen)) 1 else 0) + (if (draw.chance(keen * 0.5)) 1 else 0)
            for (nth in 0 until uses) {
                val on = if (draw.chance(0.78)) account.device else draw.weighted(DEVICE_WEIGHTS)
                val used = draw.weighted(FEATURE_WEIGHTS[account.plan])
                // A use on the day an account signs up comes after the sign-up.
                push(account, max(minuteIn(day), account.signupMinute + 1), EventType.FEATURE, used, on)
            }
        }
    }

    for (day in firstDay..lastDay) {
        val age = (day - firstDay).toDouble() / DAYS
        val growth = 1.6 + age * age * 5.4 + age * 1.4
        val mean = growth * WEEKDAY_WEIGHT[Time.weekdayOf(day)] * season(Time.dayOfYear(day)) *
            (if (inLaunch(day)) 3.1 else 1.0)
        val count = draw.around(mean)

        for (nth in 0 until count) {
            val fromLaunch = inLaunch(day) && draw.chance(0.6)
            val channel = if (fromLaunch) Catalog.LAUNCH_CHANNEL else draw.weighted(CHANNEL_WEIGHTS)
            val on = draw.weighted(DEVICE_WEIGHTS)
            val signupPlan = draw.weighted(SIGNUP_PLAN_WEIGHTS)
            val seats = SEAT_STEPS[min(SEAT_STEPS.size - 1, floor(StrictMath.pow(draw.next(), 2.4) * SEAT_STEPS.size).toInt())]
            val name = companyName()
            val country = draw.weighted(COUNTRY_WEIGHTS)
            val account = Building(
                index = accounts.size,
                name = name,
                country = country,
                channel = channel,
                device = on,
                seats = if (signupPlan == 0) min(seats, 10) else max(seats, 2),
                signupMinute = minuteIn(day),
                plan = signupPlan,
            )
            accounts.add(account)
            account.mrr = priceOf(signupPlan, account.seats)
            push(account, account.signupMinute, EventType.SIGNUP, -1, on, account.mrr, 0, 0)
            live(account, day)
        }
    }

    // Oldest first, and by type within a minute, keeping the order of making for the rest. The key
    // packs the minute, the type and the place made into one number, which sorts without a comparator.
    val count = t.size
    val keys = LongArray(count) { index ->
        ((t.data[index].toLong() * 8 + type.data[index]) shl 24) or index.toLong()
    }
    keys.sort()
    val order = IntArray(count) { (keys[it] and 0xffffff).toInt() }
    fun sorted(from: Ints) = IntArray(count) { from.data[order[it]] }
    val events = Events(
        sorted(t), sorted(a), sorted(type), sorted(plan), sorted(device), sorted(feature),
        sorted(amount), sorted(fromPlan), sorted(prev),
    )

    val perAccount = IntArray(accounts.size)
    for (index in 0 until count) perAccount[events.a[index]] += 1
    val byAccount = Array(accounts.size) { IntArray(perAccount[it]) }
    val filled = IntArray(accounts.size)
    for (index in 0 until count) {
        val account = events.a[index]
        byAccount[account][filled[account]++] = index
    }

    val built = accounts.map {
        Account(
            index = it.index,
            id = "a-${1001 + it.index}",
            name = it.name,
            country = it.country,
            channel = it.channel,
            device = it.device,
            seats = it.seats,
            signupMinute = it.signupMinute,
            activatedMinute = it.activatedMinute,
            plan = it.plan,
            mrr = it.mrr,
            churned = it.churned,
        )
    }
    return Dataset(built, events, byAccount, firstDay, lastDay, launchDay, outageDay)
}
