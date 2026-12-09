// Every word a person reads in Tidemark. The screens bind these and write none of their own, so
// the product's voice is in one file. The words are the web app's (`apps/analytics/src/words.ts`).

package dev.polymorph.examples.tidemark

import java.util.Locale

/** A whole number with the en-US grouping: `1,204`. */
fun grouped(n: Int): String = String.format(Locale.US, "%,d", n)

/** A count and its noun: `1 report`, `12 reports`. */
fun count(n: Int, one: String, many: String): String = "${grouped(n)} ${if (n == 1) one else many}"

object Words {
    fun measureLabel(key: MeasureKey): String = when (key) {
        MeasureKey.Signups -> "Sign-ups"
        MeasureKey.Activations -> "Activations"
        MeasureKey.ActivationRate -> "Activation rate"
        MeasureKey.ActiveAccounts -> "Active accounts"
        MeasureKey.FeatureUses -> "Feature uses"
        MeasureKey.UsesPerActive -> "Uses per active account"
        MeasureKey.Upgrades -> "Upgrades"
        MeasureKey.Churned -> "Churned accounts"
        MeasureKey.NetMrr -> "Net new MRR"
        MeasureKey.Mrr -> "MRR"
    }

    fun measureHelp(key: MeasureKey): String = when (key) {
        MeasureKey.Signups -> "Accounts created in the period."
        MeasureKey.Activations -> "Accounts that finished setting up in the period."
        MeasureKey.ActivationRate -> "Activations in the period, as a share of its sign-ups."
        MeasureKey.ActiveAccounts -> "Accounts that used at least one feature in the period. An account counts once."
        MeasureKey.FeatureUses -> "Every time an account used a feature."
        MeasureKey.UsesPerActive -> "Feature uses divided by the accounts that made them."
        MeasureKey.Upgrades -> "Moves to a larger plan."
        MeasureKey.Churned -> "Paying accounts that cancelled."
        MeasureKey.NetMrr -> "Monthly revenue added by new plans and upgrades, less downgrades and cancellations."
        MeasureKey.Mrr -> "Monthly recurring revenue at the end of the period."
    }

    fun dimLabel(dim: Dim): String = when (dim) {
        Dim.Plan -> "Plan"
        Dim.Country -> "Country"
        Dim.Channel -> "Channel"
        Dim.Device -> "Device"
        Dim.Feature -> "Feature"
    }

    fun grainLabel(grain: Grain): String = when (grain) {
        Grain.Day -> "Day"
        Grain.Week -> "Week"
        Grain.Month -> "Month"
    }

    fun presetLabel(preset: Preset): String = when (preset) {
        Preset.D7 -> "Last 7 days"
        Preset.D30 -> "Last 30 days"
        Preset.D90 -> "Last 90 days"
        Preset.D180 -> "Last 6 months"
        Preset.M12 -> "Last 12 months"
        Preset.Ytd -> "This year so far"
    }

    fun metricLabel(key: MetricKey): String = when (key) {
        MetricKey.Uses -> "Feature uses"
        MetricKey.ActiveDays -> "Active days"
        MetricKey.Features -> "Features used"
        MetricKey.Seats -> "Seats"
        MetricKey.Mrr -> "MRR"
        MetricKey.Tenure -> "Days since sign-up"
        MetricKey.DaysToActivate -> "Days to activate"
    }

    fun fieldLabel(field: RuleField): String = when (field) {
        RuleField.Plan -> "Plan"
        RuleField.Country -> "Country"
        RuleField.Channel -> "Channel"
        RuleField.Device -> "Main device"
        RuleField.Feature -> "Feature"
        RuleField.Seats -> "Seats"
        RuleField.Mrr -> "MRR in US dollars"
        RuleField.Tenure -> "Days since sign-up"
        RuleField.Activated -> "Activated"
        RuleField.Churned -> "Cancelled"
    }

    fun opLabel(op: RuleOp): String = when (op) {
        RuleOp.Is -> "is"
        RuleOp.IsNot -> "is not"
        RuleOp.AtLeast -> "is at least"
        RuleOp.AtMost -> "is at most"
    }

    /** How a feature rule reads: an account has used a feature, or has not. */
    fun featureOpLabel(op: RuleOp): String = if (op == RuleOp.IsNot) "has never been used" else "has been used"

    const val YES = "Yes"
    const val NO = "No"

    fun kindLabel(kind: ReportKind): String = when (kind) {
        ReportKind.Trend -> "Trend"
        ReportKind.Funnel -> "Funnel"
        ReportKind.Retention -> "Retention"
        ReportKind.Breakdown -> "Breakdown"
        ReportKind.Distribution -> "Distribution"
        ReportKind.Scatter -> "Scatter"
        ReportKind.Profile -> "Profile"
    }

    fun kindHelp(kind: ReportKind): String = when (kind) {
        ReportKind.Trend -> "A measure over time, split or against the period before."
        ReportKind.Funnel -> "How many accounts get from one step to the next."
        ReportKind.Retention -> "Which sign-up cohorts keep coming back."
        ReportKind.Breakdown -> "A measure by plan, country, channel, device or feature."
        ReportKind.Distribution -> "How one number is spread across accounts."
        ReportKind.Scatter -> "Two numbers an account, to see whether they move together."
        ReportKind.Profile -> "A few groups compared on the same measures."
    }

    fun annotationKind(kind: AnnotationKind): String = when (kind) {
        AnnotationKind.Launch -> "Launch"
        AnnotationKind.Incident -> "Incident"
        AnnotationKind.Campaign -> "Campaign"
        AnnotationKind.Note -> "Note"
    }

    /** The words a report's result is written in (`REPORT_WORDS`). */
    object Report {
        const val OTHER = "Other"
        const val ALL = "All accounts"
        const val CURRENT = "This period"
        const val PREVIOUS = "Previous period"
        fun weekOf(date: String) = "Week of $date"
        const val DATE = "Date"
        const val TOTAL = "Total"
        const val CHANGE = "Change"
        const val SHARE = "Share"
        const val ACCOUNTS = "Accounts"
        const val ACCOUNT = "Account"
        const val GROUP = "Group"
        const val STEP = "Step"
        const val OF_FIRST = "Of the first step"
        const val OF_PREVIOUS = "Of the step before"
        const val MEDIAN_TIME = "Median time from the step before"
        const val CONVERSION = "Conversion"
        const val COHORT = "Cohort"
        const val COHORT_SIZE = "Accounts"
        fun period(every: Every, nth: Int) = "${if (every == Every.Week) "Week" else "Month"} $nth"
        const val PERIOD_HEADER = "Since sign-up"
        const val STATISTIC = "Statistic"
        const val VALUE = "Value"

        object Stats {
            const val COUNT = "Accounts"
            const val MEAN = "Mean"
            const val MIN = "Smallest"
            const val P10 = "10th percentile"
            const val P25 = "25th percentile"
            const val MEDIAN = "Median"
            const val P75 = "75th percentile"
            const val P90 = "90th percentile"
            const val MAX = "Largest"
        }

        const val AXIS = "Measure"
        const val PAYING = "Paying"
        const val FREE = "Free"

        fun minutes(n: Double): String = when {
            n < 90 -> "${Math.round(n)} min"
            n < 2880 -> "${String.format(Locale.US, "%.1f", n / 60)} hours"
            else -> "${String.format(Locale.US, "%.1f", n / 1440)} days"
        }

        object Steps {
            const val SIGNUP = "Signed up"
            const val ACTIVATE = "Activated"
            fun feature(name: String) = "Used $name"
            const val ANY_FEATURE = "Used any feature"
            const val UPGRADE = "Upgraded"
        }

        fun axis(key: AxisKey): String = when (key) {
            AxisKey.Activated -> "Activated"
            AxisKey.Paying -> "Paying"
            AxisKey.MultiFeature -> "Uses 3+ features"
            AxisKey.Retained -> "Active in week 5"
            AxisKey.WeeklyActive -> "Active last week"
            AxisKey.Handheld -> "Mainly on mobile or tablet"
        }

        fun axisHelp(key: AxisKey): String = when (key) {
            AxisKey.Activated -> "The share that finished setting up."
            AxisKey.Paying -> "The share on a paid plan today."
            AxisKey.MultiFeature -> "The share that has used three or more features."
            AxisKey.Retained -> "Of accounts at least five weeks old, the share that used a feature in their fifth week."
            AxisKey.WeeklyActive -> "The share that used a feature in the last seven days of data."
            AxisKey.Handheld -> "The share whose main device is a phone or a tablet."
        }

        fun sampled(shown: Int, total: Int) =
            "The chart draws ${grouped(shown)} of ${grouped(total)} accounts, evenly sampled. The table and the correlation use them all."

        fun incomplete(grain: Grain, days: Int, of: Int) =
            "The last ${grain.value} is not over: it has $days of its $of days."

        const val CORRELATION = "Correlation"
        const val SHARE_ACTIVE = "Share still active"
        const val SHARE_OF_ACCOUNTS = "Share of accounts"

        object Errors {
            fun measure(key: String) = "This report measures \"$key\", which Tidemark no longer has."
            const val STEPS = "A funnel needs at least two steps."
            const val AXES = "A profile needs three to six measures."
            const val GROUPS = "Pick at least one group to profile."
        }
    }

    object Chart {
        const val DATE = "Date"
        const val SINCE_SIGN_UP = "Since sign-up"
        const val COHORT = "Cohort"
        const val ACCOUNTS = "Accounts"
    }

    object Shell {
        const val BRAND = "Tidemark"
        const val WORKSPACE = "Ferrule"
        const val LOCATION = "You are here"

        object Nav {
            const val HOME = "Overview"
            const val REPORTS = "Reports"
            const val ACCOUNTS = "Accounts"
            const val SEGMENTS = "Segments"
            const val ANNOTATIONS = "Annotations"
            const val SETTINGS = "Settings"
        }

        object Groups {
            const val READ = "Read"
            const val DEFINE = "Define"
            const val WORKSPACE = "Workspace"
        }

        const val SEARCH = "Search and commands"
        const val NEW_REPORT = "New report"
        fun newReportOf(kind: String) = "New ${kind.lowercase()}"
        const val SHORTCUTS = "Keyboard shortcuts"

        object Look {
            const val LABEL = "Appearance"
            const val SYSTEM = "Design system"
            const val PALETTE = "Palette"
            const val MODE = "Mode"
            const val LIGHT = "Light"
            const val DARK = "Dark"
            const val MODE_SYSTEM = "System"
        }

        const val ACCOUNT = "Account"
        const val SIGN_OUT = "Sign out"
        const val SIGNED_OUT = "You are signed out."

        object Command {
            const val LABEL = "Search and commands"
            const val PLACEHOLDER = "Find a report, an account or a page"
            const val EMPTY = "Nothing by that name. Try a report, an account or a page."
            const val ESCAPE = "to close"
            const val PAGES = "Pages"
            const val CREATE = "Create"
            const val REPORTS = "Reports"
            const val ACCOUNTS = "Accounts"
            const val SEGMENTS = "Segments"
            const val NEW_SEGMENT = "New segment"
            const val NEW_ANNOTATION = "Annotate a date"
        }

        object Keys {
            const val TITLE = "Keyboard shortcuts"
            const val DESCRIPTION = "Tidemark works without a mouse. These work from any page."
            const val CLOSE = "Close"
            const val PALETTE = "Search and commands"
            const val HELP = "This list"
            const val SEARCH = "Jump to the page’s search"
            const val CHART = "In a chart"
            const val CHART_HELP = "Move along the marks"
            const val CHART_SELECT = "Open the accounts behind the mark"
            const val CHART_BRUSH = "Brush a date range on a trend"
            const val CHART_COMMIT = "Apply the brushed range"
            const val CHART_CLEAR = "Leave the chart’s reading"
            const val OR = "or"
            const val THEN = "then"
        }

        object NotFound {
            const val TITLE = "Nothing at this address"
            const val BODY = "The page may have moved, or the link was mistyped. Your reports are safe."
            const val ACTION = "Back to the overview"
        }
    }

    object SignIn {
        const val TITLE = "Sign in to Tidemark"
        const val DESCRIPTION =
            "Pick who you are today. Nothing leaves this browser, and nothing here is a real account."
        const val ACCOUNTS = "Stand-in accounts"
        fun submit(first: String) = "Continue as $first"
        const val FOOTER =
            "Tidemark is a demo built from Polymorph’s members. The product it measures, Ferrule, is made up too."
        const val ART =
            "A tide table drawn as a chart: a line of readings over bands of water, with one reading marked."
    }

    object Home {
        fun title(first: String) = "Good to see you, $first"
        fun description(range: String) = "$range, against the same number of days before."
        const val RANGE = "Period"

        /** The overview's periods, by preset. */
        fun range(preset: Preset): String = when (preset) {
            Preset.D7 -> "7 days"
            Preset.D30 -> "30 days"
            Preset.D90 -> "90 days"
            Preset.M12 -> "1 year"
            else -> presetLabel(preset)
        }

        val RANGES: List<Preset> = listOf(Preset.D7, Preset.D30, Preset.D90, Preset.M12)
        const val SEGMENT = "Accounts"
        const val EVERYONE = "All accounts"
        const val ARRANGE = "Arrange"
        const val REFRESH = "Refresh"
        const val REFRESHED = "The numbers are up to date."

        object Stats {
            const val ACTIVE = "Active accounts"
            const val SIGNUPS = "Sign-ups"
            const val ACTIVATION = "Activation rate"
            const val MRR = "MRR"
            fun against(value: String, up: Boolean) = "${if (up) "Up" else "Down"} $value on the period before"
            const val LOADING = "Loading the number"
        }

        object Pins {
            const val OPEN = "Open report"
            fun more(name: String) = "More for $name"
            const val UP = "Move up"
            const val DOWN = "Move down"
            const val WIDE = "Full width"
            const val HALF = "Half width"
            const val UNPIN = "Unpin"
            fun unpinned(name: String) = "Unpinned \"$name\"."
            const val UNDO = "Undo"
            const val BROKEN = "This report cannot run as it is saved."
            const val FIX = "Open it to fix it"
            const val EMPTY_TITLE = "Nothing is pinned yet"
            const val EMPTY_BODY =
                "Pin the reports you read every morning, and they will be here with their latest numbers."
            const val EMPTY_ACTION = "Browse reports"
        }

        object ArrangeDrawer {
            const val TITLE = "Arrange the overview"
            const val DESCRIPTION =
                "Pinned reports are drawn in this order. A full-width report takes a row of its own."
            const val LIST = "Pinned reports"
            const val DONE = "Done"
            fun width(name: String) = "Width of $name"
            fun upOf(name: String) = "Move $name up"
            fun downOf(name: String) = "Move $name down"
            fun unpinOf(name: String) = "Unpin $name"
            const val ADD = "Pin another report"
            const val ADD_PLACEHOLDER = "Find a report to pin"
            const val NONE = "Every report is already pinned."
            const val EMPTY = "Nothing is pinned. Pick a report below to start."
        }

        object Goals {
            const val TITLE = "Goals this month"
            const val SIGNUPS = "Sign-ups"
            fun signupsOf(value: String, goal: String) = "$value of $goal"
            const val ACTIVATION = "Activation rate"
            fun activationOf(value: String, goal: String) = "$value against a goal of $goal"
            const val EDIT = "Change goals"
            const val EDIT_TITLE = "Goals for the month"
            const val SIGNUPS_FIELD = "Sign-ups this month"
            const val ACTIVATION_FIELD = "Activation rate, percent"
            const val SAVE = "Save goals"
            const val CANCEL = "Cancel"
            const val SAVED = "Goals saved."
            const val SIGNUPS_ERROR = "Enter a goal of at least one sign-up."
            const val ACTIVATION_ERROR = "Enter a rate from 1 to 100."
        }

        object Usage {
            const val TITLE = "Plan usage"
            const val EVENTS = "Events tracked this month"
            fun eventsOf(used: String, quota: String) = "$used of $quota events this month"
            const val SEATS = "Seats"
            fun seatsOf(used: Int, quota: Int) = "$used of $quota seats"
            const val HIGH = "Nearly full"
            const val OVER = "Over the plan"
        }

        object Annotations {
            const val TITLE = "Annotated dates"
            const val LABEL = "Annotated dates, newest first"
            const val ALL = "All annotations"
            const val NONE = "No dates are annotated."
        }

        object Recent {
            const val TITLE = "Recently changed"
            const val LABEL = "Reports changed lately"
            fun by(name: String) = "by $name"
        }
    }

    object Common {
        const val UNDO = "Undo"
        const val CANCEL = "Cancel"
        const val CLOSE = "Close"
        const val SAVE = "Save"
        const val DELETE = "Delete"
        const val BACK = "Back"
        const val REFRESH = "Refresh"
        const val COPIED = "Copied"
        const val NONE = "None"
        const val LOADING = "Loading"
    }

    object Details {
        const val SAVE_TITLE = "Save this report"
        const val EDIT_TITLE = "Report details"
        const val COPY_TITLE = "Save a copy"
        const val DESCRIPTION = "A name and a line about what it answers, so the next person finds it."
        const val NAME = "Name"
        const val NAME_PLACEHOLDER = "Sign-ups by channel, last quarter"
        const val NAME_ERROR = "Give the report a name."
        const val NAME_TAKEN = "Another report already has this name."
        const val ABOUT = "What it answers"
        const val ABOUT_PLACEHOLDER = "One line for the library"
        const val FOLDER = "Folder"
        const val NO_FOLDER = "No folder"
        const val NEW_FOLDER = "New folder"
        const val NEW_FOLDER_NAME = "Folder name"
        fun newFolderIn(path: String) = "It goes inside $path."
        const val NEW_FOLDER_TOP = "It goes at the top level."
        const val ADD_FOLDER = "Add folder"
        fun folderAdded(name: String) = "Added the folder \"$name\"."
        const val TAGS = "Tags"
        const val TAGS_HELP = "Press Enter after each one."
        fun removeTag(tag: String) = "Remove $tag"
        const val SAVE = "Save report"
        const val SAVE_CHANGES = "Save details"
        const val CANCEL = "Cancel"
    }

    object Library {
        const val TITLE = "Reports"
        const val DESCRIPTION = "Every question the team has saved. Open one to change it, or start a new one."
        const val NEW = "New report"
        const val SEARCH = "Search reports"
        const val SEARCH_PLACEHOLDER = "Search reports"
        const val KIND = "Kind"
        const val ANY_KIND = "Any kind"
        const val FOLDER = "Folder"
        const val FOLDER_LABEL = "Folder"
        const val ANY_FOLDER = "Any folder"
        const val TAGS = "Tags"
        const val ANY_TAG = "Any tag"
        const val OWNER = "Made by"
        const val ANYONE = "Anyone"
        const val PINNED_ONLY = "Pinned"
        const val TABLE = "Saved reports"

        object Columns {
            const val NAME = "Name"
            const val KIND = "Kind"
            const val FOLDER = "Folder"
            const val TAGS = "Tags"
            const val OWNER = "Made by"
            const val UPDATED = "Changed"
            const val ACTIONS = "Actions"
        }

        const val PINNED = "Pinned to the overview"
        const val UNSAVED = "Unsaved changes"
        fun results(shown: Int, total: Int) =
            if (shown == total) count(total, "report", "reports") else "$shown of ${count(total, "report", "reports")}"
        const val CLEAR = "Clear filters"
        const val FILTERS = "Filters"
        fun actionsFor(name: String) = "Actions for $name"
        const val OPEN = "Open"
        const val DETAILS = "Rename or move"
        const val DUPLICATE = "Duplicate"
        fun copyOf(name: String) = "$name (copy)"
        fun duplicated(name: String) = "Made \"$name\"."
        const val PIN = "Pin to the overview"
        const val UNPIN = "Unpin from the overview"
        fun pinnedToast(name: String) = "Pinned \"$name\" to the overview."
        fun unpinnedToast(name: String) = "Unpinned \"$name\"."
        const val DELETE = "Delete"
        fun deleteTitle(name: String) = "Delete \"$name\"?"
        fun deleteMany(n: Int) = "Delete ${count(n, "report", "reports")}?"
        const val DELETE_BODY =
            "It leaves the library and the overview. You can undo this for a few seconds afterwards."
        const val DELETE_CONFIRM = "Delete"
        fun deleted(n: Int, name: String) =
            if (n == 1) "Deleted \"$name\"." else "Deleted ${count(n, "report", "reports")}."
        const val DETAILS_SAVED = "Details saved."
        fun selected(n: Int) = "$n selected"
        const val SELECT_ALL = "Select every report on this page"
        const val SELECT_ROW = "Select report"
        const val DELETE_SELECTED = "Delete"
        const val PIN_SELECTED = "Pin"
        const val MOVE_SELECTED = "Move to"
        fun moved(n: Int, folder: String) = "Moved ${count(n, "report", "reports")} to $folder."
        const val PAGES = "Pages of reports"

        object Empty {
            const val TITLE = "No report matches"
            const val BODY =
                "Nothing saved fits these filters. Clear them, or start the report you were looking for."
            const val NONE = "No reports yet"
            const val NONE_BODY =
                "Start with a trend, a funnel or a retention grid. A saved report keeps its filters and its range."
        }

        const val LOADING = "Loading reports"
    }

    object Annotate {
        const val NEW_TITLE = "Annotate a date"
        const val EDIT_TITLE = "Change the annotation"
        const val DESCRIPTION = "It shows on every trend that covers the date."
        const val DATE = "Date"
        const val DATE_ERROR = "Pick the day it happened."
        const val LABEL = "What happened"
        const val LABEL_PLACEHOLDER = "Pricing page redesign"
        const val LABEL_ERROR = "Say what happened, in a few words."
        const val LABEL_HELP = "Keep it short: it is drawn on the chart."
        const val KIND = "Kind"
        const val SAVE = "Save annotation"
        const val ADD = "Add annotation"
        const val CANCEL = "Cancel"
        fun saved(label: String) = "\"$label\" is on every trend now."
        const val CHANGED = "Annotation changed."
    }

    /** The report page (`REPORT`). */
    object ReportPage {
        fun newTitle(kind: String) = "New ${kind.lowercase()}"
        const val RENAME = "Report name"
        const val RENAME_ERROR = "A report needs a name."
        const val RENAME_TAKEN = "Another report already has this name."
        const val UNSAVED = "Unsaved changes"
        const val NOT_SAVED = "Not saved yet"
        fun madeBy(name: String) = "Made by $name"
        const val CHANGED = "Changed"
        const val SAVE = "Save report"
        const val SAVE_CHANGES = "Save changes"
        const val DISCARD = "Discard changes"
        const val DISCARDED = "Back to the saved report."
        fun saved(name: String) = "Saved \"$name\"."
        const val CHANGES_SAVED = "Changes saved."
        const val PIN = "Pin"
        const val UNPIN = "Unpin"
        const val PINNED = "Pinned to the overview."
        const val UNPINNED = "Unpinned from the overview."
        const val MORE = "More"
        const val SAVE_COPY = "Save a copy"
        const val DETAILS = "Rename or move"
        const val COPY_TABLE = "Copy the table"
        const val TABLE_COPIED = "Table copied"
        const val DOWNLOAD = "Download as CSV"
        fun downloaded(file: String) = "Downloaded $file."
        const val DELETE = "Delete report"
        fun deleteTitle(name: String) = "Delete \"$name\"?"
        const val DELETE_BODY =
            "It leaves the library and the overview. You can undo this for a few seconds afterwards."
        fun deleted(name: String) = "Deleted \"$name\"."
        const val BACK = "Reports"
        const val REFRESH = "Run again"

        object Missing {
            const val TITLE = "This report is gone"
            const val BODY = "It may have been deleted, or the link is from another workspace."
            const val ACTION = "Back to reports"
        }

        object Broken {
            const val TITLE = "This report cannot run"
            const val FIX = "Measure sign-ups instead"
            const val FIXED = "The report measures sign-ups now. Save it to keep the change."
            const val DELETE = "Delete it"
            const val CHART = "Nothing to draw yet"
            const val CHART_BODY = "Fix the definition above, and the chart and the table come back."
        }

        object Define {
            const val TITLE = "Definition"
            const val MEASURE = "Measure"
            const val MEASURE_HELP = "How is this measured?"
            const val BREAKDOWN = "Split by"
            const val NONE = "No split"
            const val GRAIN = "Each point is a"
            const val AUTO = "Auto"
            const val DISPLAY = "Draw as"
            fun display(display: TrendDisplay) = when (display) {
                TrendDisplay.Line -> "Lines"
                TrendDisplay.Area -> "Area"
                TrendDisplay.Bar -> "Bars"
            }
            const val COMPARE = "Compare with the period before"
            const val COMPARE_OFF = "A split trend has no period before. Remove the split to compare."
            const val ANNOTATIONS = "Show annotated dates"
            const val ANNOTATE = "Annotate a date"
            const val RANGE = "Dates"
            const val CUSTOM = "Custom dates"
            const val CUSTOM_LABEL = "From and to"
            const val STEPS = "Steps"
            const val STEPS_HELP = "An account counts at a step once it has done every step before it, in order."
            fun step(n: Int) = "Step $n"
            fun stepType(n: Int) = "What step $n is"
            fun stepFeature(n: Int) = "Feature for step $n"
            const val ANY_FEATURE = "Any feature"
            fun up(n: Int) = "Move step $n up"
            fun down(n: Int) = "Move step $n down"
            fun remove(n: Int) = "Remove step $n"
            const val ADD_STEP = "Add a step"
            fun stepTypeLabel(type: StepType) = when (type) {
                StepType.Signup -> "Signed up"
                StepType.Activate -> "Activated"
                StepType.Feature -> "Used a feature"
                StepType.Upgrade -> "Upgraded"
            }
            const val WINDOW = "Finish within"
            const val WINDOW_SUFFIX = "days"
            const val WINDOW_HELP = "Counted from the first step."
            const val COMPARE_BY = "Compare by"
            const val NO_COMPARE = "No comparison"
            const val EVERY = "Cohorts by"
            fun every(every: Every) = if (every == Every.Month) "Month" else "Week"
            const val FROM = "First cohort"
            const val FROM_HELP = "The month the first cohort signed up in."
            const val COHORTS = "How many cohorts"
            fun cohortCount(n: Int) = "$n cohorts"
            const val COMING_BACK = "Coming back means using"
            const val BY = "Break down by"
            const val THEN = "Then by"
            const val NO_THEN = "One level"
            const val SHAPE = "Draw as"
            fun shape(display: BreakdownDisplay) = if (display == BreakdownDisplay.Bars) "Bars" else "Treemap"
            const val METRIC = "Measure, per account"
            const val BINS = "Bars"
            const val AUTO_BINS = "Auto"
            fun binCount(n: Int) = "About $n"
            const val X = "Across"
            const val Y = "Up"
            const val SIZE = "Point size"
            const val NO_SIZE = "Same size"
            const val GROUP = "Colour by"
            fun group(group: ScatterGroup) = when (group) {
                ScatterGroup.None -> "No groups"
                ScatterGroup.Device -> "Main device"
                ScatterGroup.Paying -> "Paying or free"
            }
            const val PROFILE_BY = "Compare"
            const val SEGMENTS = "Segments"
            const val PROFILE_GROUPS = "Which ones"
            const val PROFILE_GROUPS_HELP = "Up to three. More would not be told apart on the chart."
            const val AXES = "On these measures"
            const val AXES_ERROR = "Pick three to six measures."
            const val ADVANCED = "More options"
        }

        object Filters {
            const val TITLE = "Filters"
            const val SEGMENT = "Segment"
            const val EVERYONE = "All accounts"
            const val ADD = "Add a filter"
            fun edit(dim: String) = "Change the ${dim.lowercase()} filter"
            fun remove(dim: String) = "Remove the ${dim.lowercase()} filter"
            const val DIM = "Filter by"
            const val VALUES = "Keep"
            const val APPLY = "Apply filter"
            fun isText(dim: String, values: String) = "$dim: $values"
            const val NONE = "No filters. Every event counts."
            const val FEATURE_NOTE =
                "A feature filter keeps only feature uses, so sign-ups and revenue have nothing to count."
            const val PICK_ONE = "Tick at least one value."
        }

        object Result {
            const val CHART = "Chart"
            const val BRUSH_HINT = "to brush a range of dates, then"
            const val BRUSH_HINT_END = "to zoom to it."
            // A phone shows a mark's readout on the first tap and drills on the second.
            const val DRILL_HINT = "Tap a mark to read it, and again to see the accounts behind it."
            const val POINT_HINT = "Tap a point to read it, and again to open its account."
            const val TABLE = "The same numbers as a table"
            fun rows(n: Int) = count(n, "row", "rows")
            const val VIEW_ACCOUNTS = "Accounts"
            fun viewAccountsFor(row: String) = "See the accounts behind $row"
            const val ROW_ACTIONS = "Behind the number"
            const val PAGES = "Pages of the table"
            const val EMPTY_TITLE = "No events match"
            const val EMPTY_BODY = "Nothing fits these filters in these dates. Widen the dates or remove a filter."
            const val CLEAR_FILTERS = "Remove every filter"
            const val LOADING = "Running the report"
            fun zoomed(range: String) = "Showing $range."
        }

        object About {
            const val TITLE = "About this report"
            const val FOLDER = "Folder"
            const val TAGS = "Tags"
            const val OWNER = "Made by"
            const val CREATED = "Made"
            const val CHANGED = "Changed"
            const val COVERS = "Covers"
            const val NO_TAGS = "None"
            const val NO_FOLDER = "No folder"
            const val NOT_SAVED_BODY =
                "Save this report to give it a name, a folder and tags, and to pin it to the overview."
        }

        object Reading {
            const val DEFINITION = "Definition as text"
            const val DEFINITION_LABEL = "The report’s definition"
            const val COPY = "Copy definition"
            const val COPIED = "Definition copied"
            const val METHOD = "How this is computed"
            const val ANNOTATIONS = "Annotated dates in range"
            const val NO_ANNOTATIONS = "No annotated dates fall in these dates."
        }

        fun method(kind: ReportKind): String = when (kind) {
            ReportKind.Trend ->
                "Each point counts the events of its day, week or month in the workspace’s time zone. Weeks start on the day Settings names. A rate is the events of the period divided by the sign-ups of the same period, and a period with no sign-ups has no rate."
            ReportKind.Funnel ->
                "An account enters when it does the first step inside the dates. It reaches a later step when it does it after the step before and inside the window. An account counts once however often it repeats a step."
            ReportKind.Retention ->
                "A cohort is the accounts that signed up in one week or month. Each cell is the share of the cohort that used the product in that period after signing up. A period that has not started yet is blank."
            ReportKind.Breakdown ->
                "The measure is computed once for each value. Revenue follows the plan an account is on: an upgrade takes its old amount from the old plan and gives the new amount to the new one."
            ReportKind.Distribution ->
                "One number is computed for each account the filters keep, and the bars count how many accounts fall in each range. An account with no value is left out: one that never activated has no days to activate, and one that used nothing in these dates has no uses."
            ReportKind.Scatter ->
                "Each point is one account that has both numbers, so an account that used nothing in these dates is left out of a chart of use. The correlation is Pearson’s r over every account the filters keep: 1 means the two measures rise together, 0 means they are unrelated."
            ReportKind.Profile ->
                "Each measure is a share of the group’s accounts, from 0% to 100%, so every axis has the same scale. The filters and dates decide which accounts are in each group."
        }
    }

    object Accounts {
        const val TITLE = "Accounts"
        fun description(n: Int) = "${count(n, "account", "accounts")} of Ferrule’s, as they stand on the last day of data."
        const val LIST = "Accounts"
        const val SEARCH = "Search accounts"
        const val SEARCH_PLACEHOLDER = "Search by name or id"
        const val SEGMENT = "Segment"
        const val EVERYONE = "All accounts"
        const val PLAN = "Plan"
        const val ANY_PLAN = "Any plan"
        const val SORT = "Sort by"
        const val SORT_MRR = "Largest MRR first"
        const val SORT_NEWEST = "Newest first"
        const val SORT_NAME = "Name"
        fun results(shown: Int, total: Int) =
            if (shown == total) count(total, "account", "accounts")
            else "${grouped(shown)} of ${count(total, "account", "accounts")}"
        const val CLEAR = "Clear filters"
        const val FILTERS = "Filters"
        const val PAGES = "Pages of accounts"
        fun drillTitle(n: Int) = "${count(n, "account", "accounts")} behind a number"
        fun drillBody(label: String) = "From $label."
        const val DRILL_CLEAR = "Show every account"
        fun row(plan: String, country: String) = "$plan · $country"

        object None {
            const val TITLE = "No account matches"
            const val BODY = "Nothing fits this search and these filters. Clear them to see every account."
        }

        object Pick {
            const val TITLE = "Pick an account"
            const val BODY = "Its plan, its numbers and everything it has done show here."
        }

        object Missing {
            const val TITLE = "No account at this address"
            fun body(id: String) = "Nothing has the id \"$id\". The link may be from before the demo data was reset."
            const val ACTION = "Back to every account"
        }

        const val BACK = "Accounts"
        const val LOADING = "Loading accounts"

        object Detail {
            const val ID = "Id"
            const val PLAN = "Plan"
            const val MRR = "MRR"
            const val SEATS = "Seats"
            const val COUNTRY = "Country"
            const val CHANNEL = "Came from"
            const val DEVICE = "Main device"
            const val SIGNED_UP = "Signed up"
            const val ACTIVATED = "Finished setting up"
            const val NEVER = "Not yet"
            const val CANCELLED = "Cancelled"
            const val ACTIVE = "Active"
            const val NOT_ACTIVATED = "Not set up"
            const val USES = "Feature uses"
            const val USES_SPARK = "Feature uses a week, last 26 weeks"
            fun usesTotal(n: Int) = "${count(n, "use", "uses")} in all"
            const val FEATURES = "Features used"
            const val NO_FEATURES = "None yet"
            const val TIMELINE = "What it has done"
            fun timelineLabel(name: String) = "What $name has done, newest first"
            fun older(n: Int) = "Show ${count(n, "older event", "older events")}"
        }

        object Events {
            fun signup(plan: String) = "Signed up on $plan"
            const val ACTIVATE = "Finished setting up"
            fun firstUse(feature: String) = "Used $feature for the first time"
            fun upgrade(from: String, to: String) = "Upgraded from $from to $to"
            fun downgrade(from: String, to: String) = "Moved down from $from to $to"
            fun churn(from: String) = "Cancelled $from"
            fun revenue(amount: String) = "$amount a month"
        }
    }

    /** The segments page (`SEGMENTS_WORDS`). */
    object Segments {
        const val TITLE = "Segments"
        const val DESCRIPTION =
            "A segment is a set of accounts picked by rules. Use one as a filter on any report, on the overview and in Accounts."
        const val NEW = "New segment"
        const val TABLE = "Segments"

        object Columns {
            const val NAME = "Name"
            const val RULES = "Rules"
            const val ACCOUNTS = "Accounts"
            const val SHARE = "Share of all"
            const val ACTIONS = "Actions"
        }

        fun rules(n: Int, match: Match) =
            if (n == 1) "1 rule" else "$n rules, ${if (match == Match.All) "all must hold" else "any may hold"}"
        fun rulesFor(name: String) = "The rules of $name"
        fun share(name: String) = "Share of all accounts in $name"
        fun shareText(percent: String, n: Int) = "$percent, ${count(n, "account", "accounts")}"
        const val NOBODY = "Matches nobody"
        fun members(n: Int) = count(n, "account", "accounts")
        fun actionsFor(name: String) = "Actions for $name"
        const val EDIT = "Change the rules"
        const val ACCOUNTS = "See its accounts"
        const val TREND = "Start a trend with it"
        fun usedBy(n: Int) = "Used by ${count(n, "report", "reports")}"
        const val DELETE = "Delete"
        fun deleteTitle(name: String) = "Delete the segment \"$name\"?"
        fun deleteBody(n: Int) =
            if (n == 0) "No saved report uses it. You can undo this for a few seconds afterwards."
            else "${count(n, "saved report uses", "saved reports use")} it, and will count every account until you undo this or pick another segment."
        const val DELETE_CONFIRM = "Delete"
        fun deleted(name: String) = "Deleted the segment \"$name\"."

        object Empty {
            const val TITLE = "No segments yet"
            const val BODY =
                "Describe a set of accounts once, by plan, country, feature or size, and reuse it everywhere."
        }
    }

    /** The segment form (`SEGMENT`). */
    object Segment {
        const val NEW_TITLE = "New segment"
        fun editTitle(name: String) = "Change \"$name\""
        const val DESCRIPTION = "Rules read each account as it stands on the last day of data."
        const val BACK = "Segments"
        const val NAME = "Name"
        const val NAME_PLACEHOLDER = "Large teams on Business"
        const val NAME_ERROR = "Give the segment a name."
        const val NAME_TAKEN = "Another segment already has this name."
        const val ABOUT = "What it is for"
        const val ABOUT_PLACEHOLDER = "One line for the people who will reuse it"
        const val MATCH = "An account is in when"
        fun matchLabel(match: Match) = if (match == Match.All) "Every rule holds" else "Any rule holds"
        const val RULES = "Rules"
        fun rule(n: Int) = "Rule $n"
        fun field(n: Int) = "What rule $n reads"
        fun op(n: Int) = "How rule $n compares"
        fun value(n: Int) = "The value rule $n compares with"
        fun valueError(n: Int) = "Rule $n needs a value."
        fun remove(n: Int) = "Remove rule $n"
        const val ADD = "Add a rule"
        const val SIZE = "Who it holds now"
        const val SIZE_METER = "Share of all accounts"
        fun sizeText(n: Int, total: Int) = "${count(n, "account", "accounts")} of ${grouped(total)}"
        const val NOBODY = "No account fits these rules yet. The segment can still be saved."
        const val SAMPLE = "For example"
        const val SAVE = "Save segment"
        const val CANCEL = "Cancel"
        const val DELETE = "Delete segment"
        fun saved(name: String) = "Saved the segment \"$name\"."
        const val ERRORS = "The segment cannot be saved yet"

        object Missing {
            const val TITLE = "This segment is gone"
            const val BODY = "It may have been deleted. Reports that used it count every account."
            const val ACTION = "Back to segments"
        }
    }

    object Annotations {
        const val TITLE = "Annotations"
        const val DESCRIPTION =
            "Dates worth remembering: a launch, an outage, a campaign. Each one shows on every trend that covers it."
        const val NEW = "Annotate a date"
        const val TABLE = "Annotated dates"

        object Columns {
            const val DATE = "Date"
            const val LABEL = "What happened"
            const val KIND = "Kind"
            const val ACTIONS = "Actions"
        }

        const val KIND = "Kind"
        const val ANY_KIND = "Any kind"
        fun actionsFor(label: String) = "Actions for $label"
        const val EDIT = "Change"
        const val SEE = "See sign-ups around it"
        const val DELETE = "Delete"
        fun deleteTitle(label: String) = "Delete \"$label\"?"
        const val DELETE_BODY = "It leaves every trend. You can undo this for a few seconds afterwards."
        const val DELETE_CONFIRM = "Delete"
        fun deleted(label: String) = "Deleted \"$label\"."
        fun results(shown: Int, total: Int) =
            if (shown == total) count(total, "date", "dates") else "$shown of ${count(total, "date", "dates")}"
        const val CLEAR = "Clear filters"
        const val FILTERS = "Filters"

        object Empty {
            const val TITLE = "No dates are annotated"
            const val BODY =
                "Mark the day something happened, and the next person reading a trend will know why it moved."
            const val FILTERED = "No date of this kind"
            const val FILTERED_BODY = "Pick another kind, or clear the filter."
        }
    }

    object Settings {
        const val TITLE = "Settings"
        const val DESCRIPTION = "Every change applies at once and is kept in this browser."
        const val LOOK = "Appearance"
        const val MODE = "Mode"
        const val MODE_HELP = "Light, dark, or whatever this device is set to."
        fun mode(mode: ModeChoice) = when (mode) {
            ModeChoice.System -> "System"
            ModeChoice.Light -> "Light"
            ModeChoice.Dark -> "Dark"
        }
        const val SYSTEM = "Design system"
        const val SYSTEM_HELP = "The shape, type and spacing everything is drawn with."
        const val PALETTE = "Palette"
        const val PALETTE_HELP = "The colour the system wears."
        const val DENSITY = "Density"
        const val DENSITY_HELP = "How much room rows and controls take."
        fun density(density: Density) = when (density) {
            Density.System -> "As the system sets it"
            Density.Compact -> "Compact"
            Density.Standard -> "Standard"
            Density.Comfortable -> "Comfortable"
        }
        const val NUMBERS = "Numbers and dates"
        const val WEEK_START = "Weeks start on"
        const val WEEK_START_HELP = "Weekly trends and cohorts follow this."
        fun weekStart(start: WeekStart) = when (start) {
            WeekStart.Monday -> "Monday"
            WeekStart.Sunday -> "Sunday"
            WeekStart.Saturday -> "Saturday"
        }
        const val CURRENCY = "Currency"
        const val CURRENCY_HELP = "Revenue is converted at a fixed demo rate."
        fun currency(currency: Currency) = when (currency) {
            Currency.USD -> "US dollar"
            Currency.EUR -> "Euro"
            Currency.GBP -> "Pound sterling"
            Currency.JPY -> "Japanese yen"
        }
        const val LOCALE = "Number format"
        fun localeHelp(sample: String) = "One and a quarter million reads $sample."
        fun locale(locale: NumberLocale) = when (locale) {
            NumberLocale.EnUS -> "English (United States)"
            NumberLocale.EnGB -> "English (United Kingdom)"
            NumberLocale.DeDE -> "German (Germany)"
            NumberLocale.FrFR -> "French (France)"
            NumberLocale.EnIN -> "English (India)"
        }
        const val ZONE = "Time zone"
        const val ZONE_HELP = "An event belongs to the day it happened in this zone."
        const val DEMO = "This demo"
        const val LOAD = "Loading"
        const val LOAD_HELP =
            "How long a page waits the first time it opens. Slow is for watching the loading states."
        fun load(speed: LoadSpeed) = when (speed) {
            LoadSpeed.Off -> "None"
            LoadSpeed.Normal -> "A moment"
            LoadSpeed.Slow -> "Slow"
        }
        const val SHORTCUTS = "Keyboard shortcuts"
        const val SHORTCUTS_HELP = "Opens the list from any page."
        const val RESET = "Reset the demo data"
        const val RESET_HELP =
            "Puts back the seeded reports, segments, annotations and overview, and makes the events again from today."
        const val RESET_ACTION = "Reset"
        const val RESET_TITLE = "Reset the demo data?"
        const val RESET_BODY =
            "Reports, segments, annotations and the overview go back to how they started. Your settings stay. This cannot be undone."
        const val RESET_CONFIRM = "Reset the data"
        const val RESET_DONE = "The demo data is fresh again."
        const val ACCOUNT = "Account"
        const val SIGNED_IN_AS = "Signed in as"
        const val SIGN_OUT = "Sign out"
        const val SIGN_OUT_HELP = "Your reports stay in this browser."
        const val CANCEL = "Cancel"
    }
}
