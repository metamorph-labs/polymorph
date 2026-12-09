// Every word a person reads in Plumbline, in one place (`apps/sales/src/words.ts`). The words are
// the web's; where a phone says something the web does not, the words are beside the web's in the
// same object and say so.

package dev.polymorph.examples.plumbline

private fun plural(count: Int, one: String, many: String): String = "$count ${if (count == 1) one else many}"

object Words {
    fun stage(stage: Stage): String = when (stage) {
        Stage.Lead -> "Lead"
        Stage.Qualified -> "Qualified"
        Stage.Proposal -> "Proposal"
        Stage.Negotiation -> "Negotiation"
        Stage.Won -> "Won"
        Stage.Lost -> "Lost"
    }

    fun forecast(forecast: Forecast): String = when (forecast) {
        Forecast.Commit -> "Commit"
        Forecast.Best -> "Best case"
        Forecast.Pipeline -> "Pipeline"
    }

    fun region(region: Region): String = when (region) {
        Region.NA -> "North America"
        Region.EMEA -> "EMEA"
        Region.APAC -> "APAC"
        Region.LATAM -> "Latin America"
    }

    fun source(source: Source): String = when (source) {
        Source.Inbound -> "Inbound"
        Source.Outbound -> "Outbound"
        Source.Referral -> "Referral"
        Source.Event -> "Event"
        Source.Partner -> "Partner"
    }

    fun reason(reason: LostReason): String = when (reason) {
        LostReason.Price -> "Price"
        LostReason.Competitor -> "Chose a competitor"
        LostReason.Timing -> "Timing"
        LostReason.NoDecision -> "No decision"
        LostReason.Fit -> "Not a fit"
    }

    fun kind(kind: ActivityKind): String = when (kind) {
        ActivityKind.Call -> "Call"
        ActivityKind.Email -> "Email"
        ActivityKind.Meeting -> "Meeting"
        ActivityKind.Note -> "Note"
    }

    val MONTHS = listOf(
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    )

    object Common {
        const val UNDO = "Undo"
        const val CANCEL = "Cancel"
        const val CLOSE = "Close"
        const val SAVE = "Save"
        const val NONE = "None"
        const val LOADING = "Loading"
        const val REFRESH = "Refresh"

        /** A day set against today: `today`, `in 3 days`, `2 days ago`. */
        fun fromToday(days: Int): String = when {
            days == 0 -> "today"
            days == 1 -> "tomorrow"
            days == -1 -> "yesterday"
            days > 0 -> "in $days days"
            else -> "${-days} days ago"
        }

        fun quarter(quarter: Int, year: Int, fiscal: Boolean): String =
            if (fiscal) "Q$quarter FY${year.toString().takeLast(2)}" else "Q$quarter $year"

        fun dealId(id: String): String = id.uppercase()
    }

    object Period {
        const val LABEL = "Period"
        fun preset(preset: Preset): String = when (preset) {
            Preset.Month -> "Month"
            Preset.Quarter -> "Quarter"
            Preset.Year -> "Year"
            Preset.Custom -> "Custom"
        }

        fun named(preset: Preset): String = when (preset) {
            Preset.Month -> "this month"
            Preset.Quarter -> "this quarter"
            Preset.Year -> "this year"
            Preset.Custom -> "the chosen dates"
        }

        fun before(preset: Preset): String = when (preset) {
            Preset.Month -> "last month"
            Preset.Quarter -> "last quarter"
            Preset.Year -> "last year"
            Preset.Custom -> "the days before"
        }

        const val RANGE = "Dates"
        const val COMPARE = "Compare with the period before"
    }

    object Shell {
        const val BRAND = "Plumbline"
        const val COMPANY = "Corvane"
        const val OVERVIEW = "Overview"
        const val PIPELINE = "Pipeline"
        const val FORECAST = "Forecast"
        const val ACCOUNTS = "Accounts"
        const val TEAM = "Team"
        const val SETTINGS = "Settings"
        const val NEW_DEAL = "New deal"
        const val SEARCH = "Search"
        const val ACCOUNT = "Account menu"
        const val SIGN_OUT = "Sign out"

        /** The phone's sign-out question; the web signs out at once from its menu. */
        const val SIGN_OUT_TITLE = "Sign out of Plumbline?"
        const val SIGN_OUT_BODY = "Your changes stay on this phone for the next time you sign in."

        /** What the screen says while the data is read at launch. */
        const val STARTING = "Opening Plumbline"
    }

    object Command {
        const val TITLE = "Search"
        const val DESCRIPTION = "Deals, accounts and pages, by name."
        const val LABEL = "Search Plumbline"
        const val PLACEHOLDER = "Find a deal, an account or a page"
        const val EMPTY = "Nothing matches that."
        const val EMPTY_BODY = "Try a deal's name, an account or a city."
        const val PAGES = "Pages"
        const val ACTIONS = "Actions"
        const val DEALS = "Open deals"
        const val ACCOUNTS = "Accounts"
        const val BACK = "Back"
    }

    object SignIn {
        const val TITLE = "Sign in to Plumbline"

        /** The web says "this browser". */
        const val DESCRIPTION = "Pick one of Corvane’s sales team. Nothing leaves this phone."
        const val ACCOUNTS = "Who are you today?"
        fun submit(first: String) = "Continue as $first"
        const val FOOTER = "A demo with made-up people, companies and numbers."
        const val ART = "A rising line of revenue against a dashed target, drawn over a grid"
    }

    object Overview {
        fun title(first: String) = "Good to see you, $first"
        fun description(range: String) = "Corvane sales, $range"

        object Stats {
            const val NO_COMPARE = "Nothing to compare with"
            fun compared(before: String) = "Against $before"
            const val REVENUE = "Revenue"
            fun revenueOf(share: String, target: String) = "$share of the $target target"
            const val PIPELINE = "Open pipeline"
            fun pipelineOf(deals: Int) = plural(deals, "open deal", "open deals")
            const val WIN_RATE = "Win rate"
            fun winRateOf(won: Int, lost: Int) = "$won won, $lost lost"
            const val AVERAGE = "Average deal"
            fun averageOf(won: Int) = "Across ${plural(won, "won deal", "won deals")}"
            fun against(value: String, up: Boolean, before: String) = "${if (up) "Up" else "Down"} $value on $before"
            const val LOADING = "Loading the figure"
        }

        object Trend {
            const val TITLE = "Revenue against target"
            const val LABEL = "Won revenue adding up over the period"
            const val SERIES = "This period"
            const val BEFORE = "Period before"
            const val TARGET = "Target"
            const val MEASURE = "Revenue"
            const val X = "Date"
            fun note(revenue: String, target: String, gap: String, ahead: Boolean) =
                if (ahead) "$revenue closed. That is $gap past the $target target." else "$revenue closed, with $gap to go to the $target target."
        }

        object Stages {
            const val TITLE = "Open pipeline by stage"
            const val LABEL = "The value of open deals in each stage"
            const val OPEN = "Open the pipeline"
            const val SERIES = "Open value"
        }

        object Funnel {
            const val TITLE = "Stage conversion"
            const val LABEL = "How far the deals closed in the period came"
            fun note(range: String) = "Deals closed $range, won or lost, by the furthest stage each reached."
        }

        object Reps {
            const val TITLE = "Wins by rep"
            const val LABEL = "Won revenue for each rep over the period"
            const val SERIES = "Won"
            const val ALL = "See the leaderboard"
        }

        object Regions {
            const val TITLE = "Revenue by region"
            const val LABEL = "Won revenue by the region of the account"
            const val CENTER = "Won"
            const val EMPTY = "Nothing was won in these dates."
        }

        object Attention {
            const val TITLE = "Needs attention today"
            const val LABEL = "Deals that need attention"
            const val NONE = "Nothing is overdue or stalled. A good morning."
            fun all(count: Int) = "All $count in the pipeline"
            fun reason(reason: Metrics.Reason, days: Int) = when (reason) {
                Metrics.Reason.Overdue -> "Close date passed ${plural(days, "day", "days")} ago"
                Metrics.Reason.NextStep -> if (days == 0) "Next step is due today" else "Next step ${plural(days, "day", "days")} late"
                Metrics.Reason.Stalled -> "No activity for $days days"
            }

            fun badge(reason: Metrics.Reason) = when (reason) {
                Metrics.Reason.Overdue -> "Overdue"
                Metrics.Reason.NextStep -> "Next step"
                Metrics.Reason.Stalled -> "Stalled"
            }
        }

        object Quota {
            const val TITLE = "Team quota"
            const val LABEL = "Team quota attainment"
            fun of(revenue: String, quota: String) = "$revenue of $quota"
            fun pace(share: String) = "$share of the period has passed."
        }

        object Wins {
            const val TITLE = "Latest wins"
            const val LABEL = "The latest won deals"
            const val NONE = "No wins in these dates yet."
            fun by(owner: String, value: String) = "$value · $owner"
        }

        object EmptyPeriod {
            const val TITLE = "Nothing happened in these dates"
            const val BODY = "No deal was created or closed in the period. Pick other dates to see the figures."
            const val ACTION = "Show this quarter"
        }
    }

    object Pipeline {
        const val TITLE = "Pipeline"
        fun description(count: Int, value: String) = "${plural(count, "open deal", "open deals")} worth $value"
        const val VIEW = "Layout"
        const val BOARD = "Board"

        /** The web's "Table": a phone draws the table as a list of rows. */
        const val TABLE = "List"
        const val STAGE = "Stage shown"
        fun stageTab(stage: String, count: Int) = "$stage $count"
        const val SEARCH = "Search deals"
        const val SEARCH_PLACEHOLDER = "Deal or account"
        const val OWNER = "Owner"
        const val ANY_OWNER = "Every owner"
        const val REGION = "Region"
        const val ANY_REGION = "Every region"
        const val CLOSING = "Closing"
        fun closing(closing: Closing) = when (closing) {
            Closing.Any -> "Closing any time"
            Closing.Period -> "Closing in the period"
            Closing.Overdue -> "Past close date"
        }

        const val HEALTH = "Health"
        fun health(health: Health) = when (health) {
            Health.Any -> "Every deal"
            Health.Attention -> "Needs attention"
        }

        const val FILTERS = "Filters"
        const val CLEAR = "Clear filters"
        fun results(shown: Int, total: Int) = "$shown of ${plural(total, "deal", "deals")}"
        const val EMPTY_TITLE = "No deal matches these filters"
        const val EMPTY_BODY = "Try another owner or region, or clear the filters to see every open deal."
        const val NONE_TITLE = "The pipeline is empty"
        const val NONE_BODY = "Every deal is closed. Start a new one to fill the board."
        fun column(stage: String, count: Int, value: String) = "$stage, ${plural(count, "deal", "deals")}, $value"
        const val COLUMN_EMPTY = "No deals in this stage."
        fun addTo(stage: String) = "New deal in $stage"
        fun actionsFor(name: String) = "Actions for $name"
        const val MOVE = "Move to stage"
        fun moveTo(stage: String) = "Move to $stage"
        const val OPEN = "Open deal"
        const val EDIT = "Edit"
        const val WIN = "Mark won"
        const val LOSE = "Mark lost"
        const val DELETE = "Delete"
        fun closes(day: String) = "Closes $day"
        fun overdue(days: Int) = "${plural(days, "day", "days")} overdue"
        const val TABLE_LABEL = "Open deals"
        const val COL_DEAL = "Deal"
        const val COL_ACCOUNT = "Account"
        const val COL_STAGE = "Stage"
        const val COL_OWNER = "Owner"
        const val COL_VALUE = "Value"
        const val COL_CLOSE = "Close date"
        const val COL_FORECAST = "Forecast"
        fun selectRow(name: String) = "Select $name"
        fun selected(count: Int) = "$count selected"
        const val SELECT_ALL = "Select all deals"
        const val PAGES = "Pages of deals"
    }

    object Deal {
        const val BACK = "Pipeline"
        const val NOT_FOUND_TITLE = "This deal isn’t here"
        const val NOT_FOUND_BODY = "It may have been deleted. Deleted deals can be brought back with Undo right after."
        const val NOT_FOUND_ACTION = "Back to the pipeline"
        const val WIN = "Mark won"
        const val LOSE = "Mark lost"
        const val REOPEN = "Reopen"
        const val EDIT = "Edit"
        const val MORE = "More actions"
        const val DELETE = "Delete deal"
        const val PROGRESS = "Stage"
        const val CLOSED_STEP = "Closed"

        /** The hint under the stage steps: a done step moves the deal back, the menu moves it on. */
        const val STEPS_HINT = "Press an earlier stage to move the deal back. More actions moves it on."

        object NextStep {
            const val TITLE = "Next step"
            const val LABEL = "Next step"
            const val PLACEHOLDER = "What happens next?"
            fun due(day: String) = "Due $day"
            const val DUE_LABEL = "Due date"
            const val CLOSED = "The deal is closed, so nothing is next."
        }

        object Activity {
            const val TITLE = "Activity"
            fun label(name: String) = "Activity on $name"
            const val KIND = "Kind of activity"
            const val TEXT = "What happened"
            const val PLACEHOLDER = "Called Astrid about the rollout dates…"
            const val ADD = "Log activity"
            const val ADDED = "Activity logged"
            const val REQUIRED = "Write what happened first."
            fun by(kind: String, who: String) = "$kind · $who"
            const val CREATED = "Deal created"
            fun moved(stage: String) = "Moved to $stage"
            const val WON = "Deal won"
            fun lost(reason: String) = "Deal lost: $reason"
            fun older(count: Int) = "Show $count older"
            const val FAILED_TITLE = "The activity didn’t load"
            const val FAILED_BODY = "The connection dropped while fetching this deal’s history."
            const val RETRY = "Try again"
        }

        object Contacts {
            const val TITLE = "Contacts"
            const val LABEL = "Contacts on this deal"
            const val NONE = "No contact is linked to this deal yet."
        }

        object Facts {
            const val TITLE = "Details"
            const val ACCOUNT = "Account"
            const val OWNER = "Owner"
            const val VALUE = "Value"
            const val CATEGORY = "Forecast category"
            const val CLOSE = "Close date"
            const val CLOSED_ON = "Closed on"
            const val CREATED = "Created"
            const val SOURCE = "Source"
            const val REASON = "Lost because"
            const val ID = "Deal ID"
        }

        object Age {
            const val TITLE = "Time in stage"
            const val LABEL = "Days in the current stage"
            fun text(days: Int, stage: String) = "${plural(days, "day", "days")} in $stage"
            const val HIGH = "Longer than usual"
            const val OVER = "Stalled"
            fun cycle(days: Int) = "${plural(days, "day", "days")} from created to closed"
        }

        object Said {
            fun moved(name: String, stage: String) = "$name moved to $stage"
            fun movedMany(count: Int, stage: String) = "$count deals moved to $stage"
            fun won(name: String, value: String) = "$name won for $value"
            fun lost(name: String) = "$name marked lost"
            fun reopened(name: String) = "$name reopened"
            fun deleted(name: String) = "$name deleted"
            fun deletedMany(count: Int) = "$count deals deleted"
            fun created(name: String) = "$name created"
            fun saved(name: String) = "$name saved"
            fun forecast(name: String, category: String) = "$name is now $category"
            const val NEXT_STEP = "Next step saved"
        }
    }

    object Form {
        const val CREATE_TITLE = "New deal"
        const val EDIT_TITLE = "Edit deal"
        const val DESCRIPTION = "A deal belongs to one account and one owner."
        const val NAME = "Deal name"
        const val NAME_PLACEHOLDER = "Halvorsen Freight: Route planner"
        const val ACCOUNT = "Account"
        const val ACCOUNT_PLACEHOLDER = "Search accounts"
        const val ACCOUNT_EMPTY = "No account matches."
        const val OWNER = "Owner"
        const val VALUE = "Value"
        const val STAGE = "Stage"
        const val FORECAST = "Forecast category"
        const val CLOSE = "Expected close date"
        const val SOURCE = "Source"
        const val NEXT_STEP = "Next step"
        const val NEXT_STEP_DAY = "Next step due"
        const val CREATE = "Create deal"
        const val SAVE = "Save changes"
        const val ERRORS_TITLE = "The deal can’t be saved yet"
        const val ERROR_NAME = "Give the deal a name."
        const val ERROR_ACCOUNT = "Choose the account."
        const val ERROR_VALUE = "Enter a value above zero."
        const val ERROR_CLOSE = "Choose the expected close date."
    }

    object Win {
        fun title(name: String) = "Mark $name won?"
        const val DESCRIPTION = "Confirm the final value and the day it closed. It counts toward revenue at once."
        const val VALUE = "Final value"
        const val DAY = "Closed on"
        const val CONFIRM = "Mark won"
        const val VALUE_ERROR = "Enter a value above zero."
        const val DAY_ERROR = "Choose the day it closed."
    }

    object Lose {
        fun title(name: String) = "Mark $name lost?"
        const val DESCRIPTION = "The reason is kept with the deal and shows on the account’s history."
        const val REASON = "Reason"
        const val REASON_PLACEHOLDER = "Choose a reason"
        const val REASON_ERROR = "Choose why the deal was lost."
        const val NOTE = "Note"
        const val NOTE_PLACEHOLDER = "Anything the next person should know"
        const val CONFIRM = "Mark lost"
    }

    object Remove {
        fun title(count: Int, name: String) = if (count == 1) "Delete $name?" else "Delete $count deals?"
        const val BODY = "The deal and its activity leave every figure. You can undo it right after."
        const val CONFIRM = "Delete"
    }

    object ForecastPage {
        const val TITLE = "Forecast"
        fun description(quarter: String, range: String) = "$quarter, $range"
        const val QUARTER = "Quarter"
        fun quarter(quarter: ForecastQuarter) = when (quarter) {
            ForecastQuarter.This -> "This quarter"
            ForecastQuarter.Next -> "Next quarter"
        }

        const val CLOSED = "Closed"
        fun closedOf(share: String) = "$share of quota"
        const val COMMIT = "Commit"
        const val COMMIT_HELP = "Closed plus commit deals"
        const val BEST = "Best case"
        const val BEST_HELP = "Commit plus best-case deals"
        const val PIPELINE = "Total pipeline"
        const val PIPELINE_HELP = "Everything that could close"
        const val LOADING = "Loading the figure"

        const val QUOTA_TITLE = "Against quota"
        const val QUOTA_LABEL = "The forecast against the team quota"
        fun quotaOf(value: String, quota: String) = "$value of $quota"
        fun gap(value: String) = "Commit is $value short of quota."
        fun over(value: String) = "Commit is $value over quota."
        fun coverage(ratio: String) = "Pipeline coverage is $ratio of what is left to close."
        const val COVERED = "Quota is already met."

        const val MONTHS_TITLE = "By month"
        const val MONTHS_LABEL = "The forecast for each month of the quarter"
        const val MONTHS_MEASURE = "Value"
        const val MONTHS_X = "Month"
        const val MONTHS_QUOTA = "Monthly quota"
        fun monthsNote(quota: String) = "The dashed line is a month’s share of quota, $quota."
        const val MONTHS_EMPTY = "Nothing closes in this quarter yet."

        const val HISTORY_TITLE = "Open pipeline, last 12 weeks"
        const val HISTORY_LABEL = "The value open in each stage at the end of each week"
        const val HISTORY_MEASURE = "Open value"
        const val HISTORY_X = "Week"

        const val REPS_TITLE = "By rep"
        const val REPS_LABEL = "Each rep’s forecast against quota"
        const val REP = "Rep"
        const val QUOTA = "Quota"
        const val ATTAINMENT = "To quota"
        fun attainmentLabel(name: String) = "$name, commit against quota"

        const val DEALS_TITLE = "Deals closing in the quarter"
        const val DEALS_LABEL = "Open deals closing in the quarter"
        const val DEAL = "Deal"
        const val OWNER = "Owner"
        const val STAGE = "Stage"
        const val CLOSE = "Close date"
        const val VALUE = "Value"
        const val CATEGORY = "Category"
        fun categoryFor(name: String) = "Change the forecast category of $name"
        const val DEALS_EMPTY_TITLE = "No open deal closes in this quarter"
        const val DEALS_EMPTY_BODY = "Deals appear here when their close date falls inside the quarter."
        const val PAGES = "Pages of forecast deals"
    }

    object Accounts {
        const val TITLE = "Accounts"
        fun description(count: Int) = "$count carriers Corvane sells to"
        const val SEARCH = "Search accounts"
        const val SEARCH_PLACEHOLDER = "Name or city"
        const val REGION = "Region"
        const val ANY_REGION = "Every region"
        const val INDUSTRY = "Industry"
        const val ANY_INDUSTRY = "Every industry"
        const val OWNER = "Owner"
        const val ANY_OWNER = "Every owner"
        const val FILTERS = "Filters"
        const val CLEAR = "Clear filters"
        const val LIST = "Accounts"
        const val SORT = "Order"
        fun sort(sort: AccountSort) = when (sort) {
            AccountSort.Pipeline -> "Most open pipeline"
            AccountSort.Won -> "Most won"
            AccountSort.Last -> "Latest activity"
            AccountSort.Name -> "Name"
        }

        fun results(shown: Int, total: Int) = "$shown of ${plural(total, "account", "accounts")}"
        const val NEVER = "No deals yet"
        fun row(region: String, owner: String, open: Int) = "$region · $owner · ${plural(open, "open deal", "open deals")}"
        const val EMPTY_TITLE = "No account matches"
        const val EMPTY_BODY = "Check the spelling, or clear the filters to see every account."
        const val PAGES = "Pages of accounts"
    }

    object Account {
        const val BACK = "Accounts"
        const val NEW_DEAL = "New deal"
        fun meta(industry: String, city: String) = "$industry · $city"
        const val WON = "Won to date"
        const val PIPELINE = "Open pipeline"
        const val WIN_RATE = "Win rate"
        fun deals(won: Int, lost: Int, rate: String) = "$won won, $lost lost · $rate win rate"
        fun open(count: Int) = plural(count, "open deal", "open deals")
        const val REVENUE_TITLE = "Won revenue by quarter"
        const val REVENUE_LABEL = "Won revenue in each of the last eight quarters"
        const val REVENUE_MEASURE = "Revenue"
        const val REVENUE_X = "Quarter"
        const val REVENUE_SERIES = "Won"
        const val DEALS_TITLE = "Deals"
        const val DEALS_LABEL = "Every deal with this account"
        const val DEALS_EMPTY_TITLE = "No deals yet"
        const val DEALS_EMPTY_BODY = "Start the first deal with this account."
        const val HISTORY_TITLE = "History"
        fun historyLabel(name: String) = "History of $name"
        const val HISTORY_NONE = "Nothing has happened with this account yet."
        fun older(count: Int) = "Show $count older"
        const val CONTACTS_TITLE = "Contacts"
        const val CONTACTS_LABEL = "People at this account"
        const val ABOUT = "About"
        const val OWNER = "Owner"
        const val REGION = "Region"
        const val INDUSTRY = "Industry"
        const val CITY = "City"
        const val EMPLOYEES = "Employees"
        const val SINCE = "Working together since"
        const val NOT_FOUND_TITLE = "This account isn’t here"
        const val NOT_FOUND_BODY = "No account has this name any more."
        const val NOT_FOUND_ACTION = "Back to accounts"
    }

    object Team {
        const val TITLE = "Team"
        fun description(range: String) = "The leaderboard, $range"
        const val EDIT_QUOTAS = "Edit quotas"
        const val ATTAINMENT = "Team attainment"
        fun attainmentOf(revenue: String, quota: String) = "$revenue of $quota"
        const val WON = "Deals won"
        fun wonOf(lost: Int) = "$lost lost"
        const val WIN_RATE = "Win rate"
        fun winRateOf(closed: Int) = "Of $closed closed deals"
        const val CYCLE = "Sales cycle"
        const val CYCLE_HELP = "Created to won, on average"
        fun cycleDays(days: Int) = "$days days"
        const val TABLE = "Leaderboard"
        const val RANK = "Rank"
        const val REP = "Rep"
        const val REVENUE = "Won"
        const val QUOTA = "Quota"
        const val ATTAINMENT_COL = "Attainment"
        const val WIN_RATE_COL = "Win rate"
        const val AVERAGE = "Average deal"
        const val TREND = "Six months"
        fun attainmentLabel(name: String) = "$name, quota attainment"
        fun trendLabel(name: String) = "$name, won revenue in each of the last six months"
        fun detailsFor(name: String?) = if (name == null) "Details" else "Details for $name"
        fun attainment(share: String, quota: String) = "$share of $quota"
        const val OPEN_PIPELINE = "Open pipeline"
        const val OPEN_DEALS = "Open deals"
        const val LOST = "Deals lost"
        const val BIGGEST = "Largest open deals"
        fun biggestLabel(name: String) = "$name’s largest open deals"
        const val NO_OPEN = "No open deals."
        const val SEE = "See in the pipeline"
        const val CYCLE_TITLE = "Deal size against sales cycle"
        const val CYCLE_LABEL = "Each closed deal: days from created to closed against its value"
        const val CYCLE_WON = "Won"
        const val CYCLE_LOST = "Lost"
        const val CYCLE_X = "Days to close"
        const val CYCLE_Y = "Deal value"
        const val CYCLE_NOTE = "Every deal closed in the period. Larger deals take longer, and the lost ones end early."
        const val CYCLE_EMPTY = "No deal closed in these dates."
        const val QUOTAS_TITLE = "Quarterly quotas"
        const val QUOTAS_DESCRIPTION = "What each rep is asked to close in a quarter. Attainment follows at once."
        const val QUOTA_ERROR = "Enter a quota above zero."
        const val SAVE_QUOTAS = "Save quotas"
        const val QUOTAS_SAVED = "Quotas saved"
        fun total(value: String) = "Team quota: $value a quarter"
    }

    object SettingsPage {
        const val TITLE = "Settings"
        const val DESCRIPTION = "Each change applies at once."
        const val BACK = "Back"
        const val LOOK = "Appearance"
        const val MODE = "Mode"
        const val MODE_HELP = "Light, dark, or whatever this phone uses."
        const val LIGHT = "Light"
        const val DARK = "Dark"
        const val SYSTEM_MODE = "System"

        /** The web chooses the system and the palette apart; Android carries fixed pairings. */
        const val THEME = "Theme"
        const val THEME_HELP = "The shape, depth, type and colours of every page."
        const val DENSITY = "Density"
        const val DENSITY_HELP = "How much room rows and controls take."
        fun density(density: Density) = when (density) {
            Density.System -> "The system’s own"
            Density.Compact -> "Compact"
            Density.Standard -> "Standard"
            Density.Comfortable -> "Comfortable"
        }

        const val SELLING = "Selling"
        const val FISCAL = "Fiscal year starts"
        fun fiscalHelp(quarter: String) = "Quarters and years follow it. Today is in $quarter."
        const val STALLED = "A deal is stalled after"
        const val STALLED_HELP = "Days with no activity before an open deal needs attention."
        val MONTHS = listOf(
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December",
        )
        fun stalledDays(days: Int) = "$days days"
        const val DEMO = "Demo"
        const val LOAD = "Page loading"
        const val LOAD_HELP = "How long a page pretends to load the first time it opens."
        fun load(speed: LoadSpeed) = when (speed) {
            LoadSpeed.Off -> "Instant"
            LoadSpeed.Normal -> "Normal"
            LoadSpeed.Slow -> "Slow"
        }

        const val RESET = "Reset the demo data"
        const val RESET_HELP = "Brings back the seeded deals and quotas, dated from today."
        const val RESET_ACTION = "Reset"
        const val RESET_TITLE = "Reset the demo data?"
        const val RESET_BODY = "Every deal you created, moved or closed goes back to how the demo began."
        const val RESET_CONFIRM = "Reset the data"
        const val RESET_DONE = "The demo data is back to the start"
        const val ACCOUNT = "Account"
        const val SIGNED_IN_AS = "Signed in as"
        const val SIGN_OUT = "Sign out"

        /** The web says "in this browser". */
        const val SIGN_OUT_HELP = "Back to the sign-in screen. Your changes stay on this phone."
        const val CANCEL = "Cancel"
    }

    object Load {
        const val FAILED = "This page didn’t load. Check the connection and try again."
    }
}
