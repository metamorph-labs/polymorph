// The closed sets the data, the queries, the reports and the state name. Each case keeps the key
// the web app writes, so a stored definition reads the same on both.

package dev.polymorph.examples.tidemark

/** A set whose cases each have the key the web writes. */
interface Keyed {
    val value: String
}

inline fun <reified T> keyOf(value: String?): T? where T : Enum<T>, T : Keyed =
    enumValues<T>().firstOrNull { it.value == value }

/** What a measure can be split or filtered by. */
enum class Dim(override val value: String) : Keyed {
    Plan("plan"), Country("country"), Channel("channel"), Device("device"), Feature("feature"),
}

enum class Grain(override val value: String) : Keyed { Day("day"), Week("week"), Month("month") }

/** A range that follows the last day of data. */
enum class Preset(override val value: String) : Keyed {
    D7("7d"), D30("30d"), D90("90d"), D180("180d"), M12("12m"), Ytd("ytd"),
}

enum class MeasureKey(override val value: String) : Keyed {
    Signups("signups"),
    Activations("activations"),
    ActivationRate("activationRate"),
    ActiveAccounts("activeAccounts"),
    FeatureUses("featureUses"),
    UsesPerActive("usesPerActive"),
    Upgrades("upgrades"),
    Churned("churned"),
    NetMrr("netMrr"),
    Mrr("mrr"),
}

/** One number about one account. */
enum class MetricKey(override val value: String) : Keyed {
    Uses("uses"),
    ActiveDays("activeDays"),
    Features("features"),
    Seats("seats"),
    Mrr("mrr"),
    Tenure("tenure"),
    DaysToActivate("daysToActivate"),
}

/** How a value is written. `Text` is a table column of words. */
enum class ValueUnit(override val value: String) : Keyed {
    Count("count"), Percent("percent"), Decimal("decimal"), Money("money"), Text("text"),
}

enum class RuleField(override val value: String) : Keyed {
    Plan("plan"),
    Country("country"),
    Channel("channel"),
    Device("device"),
    Feature("feature"),
    Seats("seats"),
    Mrr("mrr"),
    Tenure("tenure"),
    Activated("activated"),
    Churned("churned"),
}

enum class RuleOp(override val value: String) : Keyed {
    Is("is"), IsNot("isNot"), AtLeast("atLeast"), AtMost("atMost"),
}

enum class ReportKind(override val value: String) : Keyed {
    Trend("trend"),
    Funnel("funnel"),
    Retention("retention"),
    Breakdown("breakdown"),
    Distribution("distribution"),
    Scatter("scatter"),
    Profile("profile"),
}

enum class StepType(override val value: String) : Keyed {
    Signup("signup"), Activate("activate"), Feature("feature"), Upgrade("upgrade"),
}

enum class TrendDisplay(override val value: String) : Keyed { Line("line"), Area("area"), Bar("bar") }

enum class BreakdownDisplay(override val value: String) : Keyed { Bars("bars"), Treemap("treemap") }

enum class Every(override val value: String) : Keyed { Week("week"), Month("month") }

enum class ScatterGroup(override val value: String) : Keyed { None("none"), Device("device"), Paying("paying") }

enum class AxisKey(override val value: String) : Keyed {
    Activated("activated"),
    Paying("paying"),
    MultiFeature("multiFeature"),
    Retained("retained"),
    WeeklyActive("weeklyActive"),
    Handheld("handheld"),
}

enum class Match(override val value: String) : Keyed { All("all"), Any("any") }

enum class AnnotationKind(override val value: String) : Keyed {
    Launch("launch"), Incident("incident"), Campaign("campaign"), Note("note"),
}

enum class Density(override val value: String) : Keyed {
    System("system"), Compact("compact"), Standard("standard"), Comfortable("comfortable"),
}

/** How long a page waits on its first visit. */
enum class LoadSpeed(override val value: String, val millis: Long) : Keyed {
    Off("off", 0), Normal("normal", 550), Slow("slow", 2600),
}

/** Light, dark, or the device's. */
enum class ModeChoice(override val value: String) : Keyed { System("system"), Light("light"), Dark("dark") }

enum class Currency(override val value: String) : Keyed { USD("USD"), EUR("EUR"), GBP("GBP"), JPY("JPY") }

enum class NumberLocale(override val value: String) : Keyed {
    EnUS("en-US"), EnGB("en-GB"), DeDE("de-DE"), FrFR("fr-FR"), EnIN("en-IN"),
}

/** The day a week starts on, as `Date` counts: 0 is Sunday. */
enum class WeekStart(val day: Int) : Keyed {
    Monday(1), Sunday(0), Saturday(6);

    override val value: String get() = day.toString()

    companion object {
        fun of(day: Int): WeekStart? = entries.firstOrNull { it.day == day }
    }
}
