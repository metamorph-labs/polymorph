// Every word a person reads in Tidemark (`apps/analytics/src/words.ts`). The screens bind these and
// write none of their own, so the product's voice is in one file.

import Foundation

enum Words {
  /// A whole number with the en-US grouping: `1,204`.
  static func grouped(_ n: Int) -> String {
    let digits = String(n.magnitude)
    var text = ""
    for (index, digit) in digits.enumerated() {
      if index > 0 && (digits.count - index) % 3 == 0 { text += "," }
      text.append(digit)
    }
    return n < 0 ? "-" + text : text
  }

  /// A count and its noun: `1 report`, `12 reports`.
  static func count(_ n: Int, _ one: String, _ many: String) -> String { "\(grouped(n)) \(n == 1 ? one : many)" }

  static func measureLabel(_ key: MeasureKey) -> String {
    switch key {
    case .signups: "Sign-ups"
    case .activations: "Activations"
    case .activationRate: "Activation rate"
    case .activeAccounts: "Active accounts"
    case .featureUses: "Feature uses"
    case .usesPerActive: "Uses per active account"
    case .upgrades: "Upgrades"
    case .churned: "Churned accounts"
    case .netMrr: "Net new MRR"
    case .mrr: "MRR"
    }
  }

  static func measureHelp(_ key: MeasureKey) -> String {
    switch key {
    case .signups: "Accounts created in the period."
    case .activations: "Accounts that finished setting up in the period."
    case .activationRate: "Activations in the period, as a share of its sign-ups."
    case .activeAccounts: "Accounts that used at least one feature in the period. An account counts once."
    case .featureUses: "Every time an account used a feature."
    case .usesPerActive: "Feature uses divided by the accounts that made them."
    case .upgrades: "Moves to a larger plan."
    case .churned: "Paying accounts that cancelled."
    case .netMrr: "Monthly revenue added by new plans and upgrades, less downgrades and cancellations."
    case .mrr: "Monthly recurring revenue at the end of the period."
    }
  }

  static func dimLabel(_ dim: Dim) -> String {
    switch dim {
    case .plan: "Plan"
    case .country: "Country"
    case .channel: "Channel"
    case .device: "Device"
    case .feature: "Feature"
    }
  }

  static func grainLabel(_ grain: Grain) -> String {
    switch grain {
    case .day: "Day"
    case .week: "Week"
    case .month: "Month"
    }
  }

  static func presetLabel(_ preset: Preset) -> String {
    switch preset {
    case .d7: "Last 7 days"
    case .d30: "Last 30 days"
    case .d90: "Last 90 days"
    case .d180: "Last 6 months"
    case .m12: "Last 12 months"
    case .ytd: "This year so far"
    }
  }

  static func metricLabel(_ key: MetricKey) -> String {
    switch key {
    case .uses: "Feature uses"
    case .activeDays: "Active days"
    case .features: "Features used"
    case .seats: "Seats"
    case .mrr: "MRR"
    case .tenure: "Days since sign-up"
    case .daysToActivate: "Days to activate"
    }
  }

  static func fieldLabel(_ field: RuleField) -> String {
    switch field {
    case .plan: "Plan"
    case .country: "Country"
    case .channel: "Channel"
    case .device: "Main device"
    case .feature: "Feature"
    case .seats: "Seats"
    case .mrr: "MRR in US dollars"
    case .tenure: "Days since sign-up"
    case .activated: "Activated"
    case .churned: "Cancelled"
    }
  }

  static func opLabel(_ op: RuleOp) -> String {
    switch op {
    case .is: "is"
    case .isNot: "is not"
    case .atLeast: "is at least"
    case .atMost: "is at most"
    }
  }

  /// How a feature rule reads: an account has used a feature, or has not.
  static func featureOpLabel(_ op: RuleOp) -> String { op == .isNot ? "has never been used" : "has been used" }

  static let yes = "Yes"
  static let no = "No"

  static func kindLabel(_ kind: ReportKind) -> String {
    switch kind {
    case .trend: "Trend"
    case .funnel: "Funnel"
    case .retention: "Retention"
    case .breakdown: "Breakdown"
    case .distribution: "Distribution"
    case .scatter: "Scatter"
    case .profile: "Profile"
    }
  }

  static func kindHelp(_ kind: ReportKind) -> String {
    switch kind {
    case .trend: "A measure over time, split or against the period before."
    case .funnel: "How many accounts get from one step to the next."
    case .retention: "Which sign-up cohorts keep coming back."
    case .breakdown: "A measure by plan, country, channel, device or feature."
    case .distribution: "How one number is spread across accounts."
    case .scatter: "Two numbers an account, to see whether they move together."
    case .profile: "A few groups compared on the same measures."
    }
  }

  static func annotationKind(_ kind: AnnotationKind) -> String {
    switch kind {
    case .launch: "Launch"
    case .incident: "Incident"
    case .campaign: "Campaign"
    case .note: "Note"
    }
  }

  /// The words a report's result is written in (`REPORT_WORDS`).
  enum Report {
    static let other = "Other"
    static let all = "All accounts"
    static let current = "This period"
    static let previous = "Previous period"
    static func weekOf(_ date: String) -> String { "Week of \(date)" }
    static let date = "Date"
    static let total = "Total"
    static let change = "Change"
    static let share = "Share"
    static let accounts = "Accounts"
    static let account = "Account"
    static let group = "Group"
    static let step = "Step"
    static let ofFirst = "Of the first step"
    static let ofPrevious = "Of the step before"
    static let medianTime = "Median time from the step before"
    static let conversion = "Conversion"
    static let cohort = "Cohort"
    static let cohortSize = "Accounts"
    static func period(_ every: Every, _ nth: Int) -> String { "\(every == .week ? "Week" : "Month") \(nth)" }
    static let periodHeader = "Since sign-up"
    static let statistic = "Statistic"
    static let value = "Value"

    enum Stats {
      static let count = "Accounts"
      static let mean = "Mean"
      static let min = "Smallest"
      static let p10 = "10th percentile"
      static let p25 = "25th percentile"
      static let median = "Median"
      static let p75 = "75th percentile"
      static let p90 = "90th percentile"
      static let max = "Largest"
    }

    static let axis = "Measure"
    static let paying = "Paying"
    static let free = "Free"

    static func minutes(_ n: Double) -> String {
      if n < 90 { return "\(Int(jsRound(n))) min" }
      if n < 2880 { return "\(jsFixed(n / 60, 1)) hours" }
      return "\(jsFixed(n / 1440, 1)) days"
    }

    enum Steps {
      static let signup = "Signed up"
      static let activate = "Activated"
      static func feature(_ name: String) -> String { "Used \(name)" }
      static let anyFeature = "Used any feature"
      static let upgrade = "Upgraded"
    }

    static func axis(_ key: AxisKey) -> String {
      switch key {
      case .activated: "Activated"
      case .paying: "Paying"
      case .multiFeature: "Uses 3+ features"
      case .retained: "Active in week 5"
      case .weeklyActive: "Active last week"
      case .handheld: "Mainly on mobile or tablet"
      }
    }

    static func axisHelp(_ key: AxisKey) -> String {
      switch key {
      case .activated: "The share that finished setting up."
      case .paying: "The share on a paid plan today."
      case .multiFeature: "The share that has used three or more features."
      case .retained: "Of accounts at least five weeks old, the share that used a feature in their fifth week."
      case .weeklyActive: "The share that used a feature in the last seven days of data."
      case .handheld: "The share whose main device is a phone or a tablet."
      }
    }

    static func sampled(_ shown: Int, _ total: Int) -> String { "The chart draws \(grouped(shown)) of \(grouped(total)) accounts, evenly sampled. The table and the correlation use them all." }

    static func incomplete(_ grain: Grain, _ days: Int, _ of: Int) -> String { "The last \(grain.rawValue) is not over: it has \(days) of its \(of) days." }

    static let correlation = "Correlation"
    static let shareActive = "Share still active"
    static let shareOfAccounts = "Share of accounts"

    enum Errors {
      static func measure(_ key: String) -> String { "This report measures \"\(key)\", which Tidemark no longer has." }
      static let steps = "A funnel needs at least two steps."
      static let axes = "A profile needs three to six measures."
      static let groups = "Pick at least one group to profile."
    }
  }

  enum Chart {
    static let date = "Date"
    static let sinceSignUp = "Since sign-up"
    static let cohort = "Cohort"
    static let accounts = "Accounts"
  }

  enum Shell {
    static let brand = "Tidemark"
    static let workspace = "Ferrule"
    static let location = "You are here"

    enum Nav {
      static let home = "Overview"
      static let reports = "Reports"
      static let accounts = "Accounts"
      static let segments = "Segments"
      static let annotations = "Annotations"
      static let settings = "Settings"
    }

    enum Groups {
      static let read = "Read"
      static let define = "Define"
      static let workspace = "Workspace"
    }

    static let search = "Search and commands"
    static let newReport = "New report"
    static func newReportOf(_ kind: String) -> String { "New \(kind.lowercased())" }
    static let shortcuts = "Keyboard shortcuts"

    enum Look {
      static let label = "Appearance"
      static let system = "Design system"
      static let palette = "Palette"
      static let mode = "Mode"
      static let light = "Light"
      static let dark = "Dark"
      static let modeSystem = "System"
    }

    static let account = "Account"
    static let signOut = "Sign out"
    static let signedOut = "You are signed out."

    enum Command {
      static let label = "Search and commands"
      static let placeholder = "Find a report, an account or a page"
      static let empty = "Nothing by that name. Try a report, an account or a page."
      static let escape = "to close"
      static let pages = "Pages"
      static let create = "Create"
      static let reports = "Reports"
      static let accounts = "Accounts"
      static let segments = "Segments"
      static let newSegment = "New segment"
      static let newAnnotation = "Annotate a date"
    }

    enum Keys {
      static let title = "Keyboard shortcuts"
      static let description = "Tidemark works without a mouse. These work from any page."
      static let close = "Close"
      static let palette = "Search and commands"
      static let help = "This list"
      static let search = "Jump to the page’s search"
      static let chart = "In a chart"
      static let chartHelp = "Move along the marks"
      static let chartSelect = "Open the accounts behind the mark"
      static let chartBrush = "Brush a date range on a trend"
      static let chartCommit = "Apply the brushed range"
      static let chartClear = "Leave the chart’s reading"
      static let or = "or"
      static let then = "then"
    }

    enum NotFound {
      static let title = "Nothing at this address"
      static let body = "The page may have moved, or the link was mistyped. Your reports are safe."
      static let action = "Back to the overview"
    }
  }

  enum SignIn {
    static let title = "Sign in to Tidemark"
    static let description = "Pick who you are today. Nothing leaves this browser, and nothing here is a real account."
    static let accounts = "Stand-in accounts"
    static func submit(_ first: String) -> String { "Continue as \(first)" }
    static let footer = "Tidemark is a demo built from Polymorph’s members. The product it measures, Ferrule, is made up too."
    static let art = "A tide table drawn as a chart: a line of readings over bands of water, with one reading marked."
  }

  enum Home {
    static func title(_ first: String) -> String { "Good to see you, \(first)" }
    static func description(_ range: String) -> String { "\(range), against the same number of days before." }
    static let range = "Period"

    /// The overview's periods, by preset.
    static func range(_ preset: Preset) -> String {
      switch preset {
      case .d7: "7 days"
      case .d30: "30 days"
      case .d90: "90 days"
      case .m12: "1 year"
      default: presetLabel(preset)
      }
    }

    static let ranges: [Preset] = [.d7, .d30, .d90, .m12]
    static let segment = "Accounts"
    static let everyone = "All accounts"
    static let arrange = "Arrange"
    static let refresh = "Refresh"
    static let refreshed = "The numbers are up to date."

    enum Stats {
      static let active = "Active accounts"
      static let signups = "Sign-ups"
      static let activation = "Activation rate"
      static let mrr = "MRR"
      static func against(_ value: String, _ up: Bool) -> String { "\(up ? "Up" : "Down") \(value) on the period before" }
      static let loading = "Loading the number"
    }

    enum Pins {
      static let open = "Open report"
      static func more(_ name: String) -> String { "More for \(name)" }
      static let up = "Move up"
      static let down = "Move down"
      static let wide = "Full width"
      static let half = "Half width"
      static let unpin = "Unpin"
      static func unpinned(_ name: String) -> String { "Unpinned \"\(name)\"." }
      static let undo = "Undo"
      static let broken = "This report cannot run as it is saved."
      static let fix = "Open it to fix it"
      static let emptyTitle = "Nothing is pinned yet"
      static let emptyBody = "Pin the reports you read every morning, and they will be here with their latest numbers."
      static let emptyAction = "Browse reports"
    }

    enum ArrangeDrawer {
      static let title = "Arrange the overview"
      static let description = "Pinned reports are drawn in this order. A full-width report takes a row of its own."
      static let list = "Pinned reports"
      static let done = "Done"
      static func width(_ name: String) -> String { "Width of \(name)" }
      static func upOf(_ name: String) -> String { "Move \(name) up" }
      static func downOf(_ name: String) -> String { "Move \(name) down" }
      static func unpinOf(_ name: String) -> String { "Unpin \(name)" }
      static let add = "Pin another report"
      static let addPlaceholder = "Find a report to pin"
      static let none = "Every report is already pinned."
      static let empty = "Nothing is pinned. Pick a report below to start."
    }

    enum Goals {
      static let title = "Goals this month"
      static let signups = "Sign-ups"
      static func signupsOf(_ value: String, _ goal: String) -> String { "\(value) of \(goal)" }
      static let activation = "Activation rate"
      static func activationOf(_ value: String, _ goal: String) -> String { "\(value) against a goal of \(goal)" }
      static let edit = "Change goals"
      static let editTitle = "Goals for the month"
      static let signupsField = "Sign-ups this month"
      static let activationField = "Activation rate, percent"
      static let save = "Save goals"
      static let cancel = "Cancel"
      static let saved = "Goals saved."
      static let signupsError = "Enter a goal of at least one sign-up."
      static let activationError = "Enter a rate from 1 to 100."
    }

    enum Usage {
      static let title = "Plan usage"
      static let events = "Events tracked this month"
      static func eventsOf(_ used: String, _ quota: String) -> String { "\(used) of \(quota) events this month" }
      static let seats = "Seats"
      static func seatsOf(_ used: Int, _ quota: Int) -> String { "\(used) of \(quota) seats" }
      static let high = "Nearly full"
      static let over = "Over the plan"
    }

    enum Annotations {
      static let title = "Annotated dates"
      static let label = "Annotated dates, newest first"
      static let all = "All annotations"
      static let none = "No dates are annotated."
    }

    enum Recent {
      static let title = "Recently changed"
      static let label = "Reports changed lately"
      static func by(_ name: String) -> String { "by \(name)" }
    }
  }

  enum Common {
    static let undo = "Undo"
    static let cancel = "Cancel"
    static let close = "Close"
    static let save = "Save"
    static let delete = "Delete"
    static let back = "Back"
    static let refresh = "Refresh"
    static let copied = "Copied"
    static let none = "None"
    static let loading = "Loading"
  }

  enum Details {
    static let saveTitle = "Save this report"
    static let editTitle = "Report details"
    static let copyTitle = "Save a copy"
    static let description = "A name and a line about what it answers, so the next person finds it."
    static let name = "Name"
    static let namePlaceholder = "Sign-ups by channel, last quarter"
    static let nameError = "Give the report a name."
    static let nameTaken = "Another report already has this name."
    static let about = "What it answers"
    static let aboutPlaceholder = "One line for the library"
    static let folder = "Folder"
    static let noFolder = "No folder"
    static let newFolder = "New folder"
    static let newFolderName = "Folder name"
    static func newFolderIn(_ path: String) -> String { "It goes inside \(path)." }
    static let newFolderTop = "It goes at the top level."
    static let addFolder = "Add folder"
    static func folderAdded(_ name: String) -> String { "Added the folder \"\(name)\"." }
    static let tags = "Tags"
    static let tagsHelp = "Press Enter after each one."
    static func removeTag(_ tag: String) -> String { "Remove \(tag)" }
    static let save = "Save report"
    static let saveChanges = "Save details"
    static let cancel = "Cancel"
  }

  enum Library {
    static let title = "Reports"
    static let description = "Every question the team has saved. Open one to change it, or start a new one."
    static let new = "New report"
    static let search = "Search reports"
    static let searchPlaceholder = "Search reports"
    static let kind = "Kind"
    static let anyKind = "Any kind"
    static let folder = "Folder"
    static let folderLabel = "Folder"
    static let anyFolder = "Any folder"
    static let tags = "Tags"
    static let anyTag = "Any tag"
    static let owner = "Made by"
    static let anyone = "Anyone"
    static let pinnedOnly = "Pinned"
    static let table = "Saved reports"

    enum Columns {
      static let name = "Name"
      static let kind = "Kind"
      static let folder = "Folder"
      static let tags = "Tags"
      static let owner = "Made by"
      static let updated = "Changed"
      static let actions = "Actions"
    }

    static let pinned = "Pinned to the overview"
    static let unsaved = "Unsaved changes"
    static func results(_ shown: Int, _ total: Int) -> String { shown == total ? count(total, "report", "reports") : "\(shown) of \(count(total, "report", "reports"))" }
    static let clear = "Clear filters"
    static let filters = "Filters"
    static func actionsFor(_ name: String) -> String { "Actions for \(name)" }
    static let open = "Open"
    static let details = "Rename or move"
    static let duplicate = "Duplicate"
    static func copyOf(_ name: String) -> String { "\(name) (copy)" }
    static func duplicated(_ name: String) -> String { "Made \"\(name)\"." }
    static let pin = "Pin to the overview"
    static let unpin = "Unpin from the overview"
    static func pinnedToast(_ name: String) -> String { "Pinned \"\(name)\" to the overview." }
    static func unpinnedToast(_ name: String) -> String { "Unpinned \"\(name)\"." }
    static let delete = "Delete"
    static func deleteTitle(_ name: String) -> String { "Delete \"\(name)\"?" }
    static func deleteMany(_ n: Int) -> String { "Delete \(count(n, "report", "reports"))?" }
    static let deleteBody = "It leaves the library and the overview. You can undo this for a few seconds afterwards."
    static let deleteConfirm = "Delete"
    static func deleted(_ n: Int, _ name: String) -> String { n == 1 ? "Deleted \"\(name)\"." : "Deleted \(count(n, "report", "reports"))." }
    static let detailsSaved = "Details saved."
    static func selected(_ n: Int) -> String { "\(n) selected" }
    static let selectAll = "Select every report on this page"
    static let selectRow = "Select report"
    static let deleteSelected = "Delete"
    static let pinSelected = "Pin"
    static let moveSelected = "Move to"
    static func moved(_ n: Int, _ folder: String) -> String { "Moved \(count(n, "report", "reports")) to \(folder)." }
    static let pages = "Pages of reports"

    enum Empty {
      static let title = "No report matches"
      static let body = "Nothing saved fits these filters. Clear them, or start the report you were looking for."
      static let none = "No reports yet"
      static let noneBody = "Start with a trend, a funnel or a retention grid. A saved report keeps its filters and its range."
    }

    static let loading = "Loading reports"
  }

  enum Annotate {
    static let newTitle = "Annotate a date"
    static let editTitle = "Change the annotation"
    static let description = "It shows on every trend that covers the date."
    static let date = "Date"
    static let dateError = "Pick the day it happened."
    static let label = "What happened"
    static let labelPlaceholder = "Pricing page redesign"
    static let labelError = "Say what happened, in a few words."
    static let labelHelp = "Keep it short: it is drawn on the chart."
    static let kind = "Kind"
    static let save = "Save annotation"
    static let add = "Add annotation"
    static let cancel = "Cancel"
    static func saved(_ label: String) -> String { "\"\(label)\" is on every trend now." }
    static let changed = "Annotation changed."
  }

  /// The report page (`REPORT`).
  enum ReportPage {
    static func newTitle(_ kind: String) -> String { "New \(kind.lowercased())" }
    static let rename = "Report name"
    static let renameError = "A report needs a name."
    static let renameTaken = "Another report already has this name."
    static let unsaved = "Unsaved changes"
    static let notSaved = "Not saved yet"
    static func madeBy(_ name: String) -> String { "Made by \(name)" }
    static let changed = "Changed"
    static let save = "Save report"
    static let saveChanges = "Save changes"
    static let discard = "Discard changes"
    static let discarded = "Back to the saved report."
    static func saved(_ name: String) -> String { "Saved \"\(name)\"." }
    static let changesSaved = "Changes saved."
    static let pin = "Pin"
    static let unpin = "Unpin"
    static let pinned = "Pinned to the overview."
    static let unpinned = "Unpinned from the overview."
    static let more = "More"
    static let saveCopy = "Save a copy"
    static let details = "Rename or move"
    static let copyTable = "Copy the table"
    static let tableCopied = "Table copied"
    static let download = "Download as CSV"
    static func downloaded(_ file: String) -> String { "Downloaded \(file)." }
    static let delete = "Delete report"
    static func deleteTitle(_ name: String) -> String { "Delete \"\(name)\"?" }
    static let deleteBody = "It leaves the library and the overview. You can undo this for a few seconds afterwards."
    static func deleted(_ name: String) -> String { "Deleted \"\(name)\"." }
    static let back = "Reports"
    static let refresh = "Run again"

    enum Missing {
      static let title = "This report is gone"
      static let body = "It may have been deleted, or the link is from another workspace."
      static let action = "Back to reports"
    }

    enum Broken {
      static let title = "This report cannot run"
      static let fix = "Measure sign-ups instead"
      static let fixed = "The report measures sign-ups now. Save it to keep the change."
      static let delete = "Delete it"
      static let chart = "Nothing to draw yet"
      static let chartBody = "Fix the definition above, and the chart and the table come back."
    }

    enum Define {
      static let title = "Definition"
      static let measure = "Measure"
      static let measureHelp = "How is this measured?"
      static let breakdown = "Split by"
      static let none = "No split"
      static let grain = "Each point is a"
      static let auto = "Auto"
      static let display = "Draw as"
      static func display(_ display: TrendDisplay) -> String {
        switch display {
        case .line: "Lines"
        case .area: "Area"
        case .bar: "Bars"
        }
      }
      static let compare = "Compare with the period before"
      static let compareOff = "A split trend has no period before. Remove the split to compare."
      static let annotations = "Show annotated dates"
      static let annotate = "Annotate a date"
      static let range = "Dates"
      static let custom = "Custom dates"
      static let customLabel = "From and to"
      static let steps = "Steps"
      static let stepsHelp = "An account counts at a step once it has done every step before it, in order."
      static func step(_ n: Int) -> String { "Step \(n)" }
      static func stepType(_ n: Int) -> String { "What step \(n) is" }
      static func stepFeature(_ n: Int) -> String { "Feature for step \(n)" }
      static let anyFeature = "Any feature"
      static func up(_ n: Int) -> String { "Move step \(n) up" }
      static func down(_ n: Int) -> String { "Move step \(n) down" }
      static func remove(_ n: Int) -> String { "Remove step \(n)" }
      static let addStep = "Add a step"
      static func stepTypeLabel(_ type: StepType) -> String {
        switch type {
        case .signup: "Signed up"
        case .activate: "Activated"
        case .feature: "Used a feature"
        case .upgrade: "Upgraded"
        }
      }
      static let window = "Finish within"
      static let windowSuffix = "days"
      static let windowHelp = "Counted from the first step."
      static let compareBy = "Compare by"
      static let noCompare = "No comparison"
      static let every = "Cohorts by"
      static func every(_ every: Every) -> String { every == .month ? "Month" : "Week" }
      static let from = "First cohort"
      static let fromHelp = "The month the first cohort signed up in."
      static let cohorts = "How many cohorts"
      static func cohortCount(_ n: Int) -> String { "\(n) cohorts" }
      static let comingBack = "Coming back means using"
      static let by = "Break down by"
      static let then = "Then by"
      static let noThen = "One level"
      static let shape = "Draw as"
      static func shape(_ display: BreakdownDisplay) -> String { display == .bars ? "Bars" : "Treemap" }
      static let metric = "Measure, per account"
      static let bins = "Bars"
      static let autoBins = "Auto"
      static func binCount(_ n: Int) -> String { "About \(n)" }
      static let x = "Across"
      static let y = "Up"
      static let size = "Point size"
      static let noSize = "Same size"
      static let group = "Colour by"
      static func group(_ group: ScatterGroup) -> String {
        switch group {
        case .none: "No groups"
        case .device: "Main device"
        case .paying: "Paying or free"
        }
      }
      static let profileBy = "Compare"
      static let segments = "Segments"
      static let profileGroups = "Which ones"
      static let profileGroupsHelp = "Up to three. More would not be told apart on the chart."
      static let axes = "On these measures"
      static let axesError = "Pick three to six measures."
      static let advanced = "More options"
    }

    enum Filters {
      static let title = "Filters"
      static let segment = "Segment"
      static let everyone = "All accounts"
      static let add = "Add a filter"
      static func edit(_ dim: String) -> String { "Change the \(dim.lowercased()) filter" }
      static func remove(_ dim: String) -> String { "Remove the \(dim.lowercased()) filter" }
      static let dim = "Filter by"
      static let values = "Keep"
      static let apply = "Apply filter"
      static func isText(_ dim: String, _ values: String) -> String { "\(dim): \(values)" }
      static let none = "No filters. Every event counts."
      static let featureNote = "A feature filter keeps only feature uses, so sign-ups and revenue have nothing to count."
      static let pickOne = "Tick at least one value."
    }

    enum Result {
      static let chart = "Chart"
      static let brushHint = "to brush a range of dates, then"
      static let brushHintEnd = "to zoom to it."
      // A phone shows a mark's readout on the first tap and drills on the second.
      static let drillHint = "Tap a mark to read it, and again to see the accounts behind it."
      static let pointHint = "Tap a point to read it, and again to open its account."
      static let table = "The same numbers as a table"
      static func rows(_ n: Int) -> String { count(n, "row", "rows") }
      static let viewAccounts = "Accounts"
      static func viewAccountsFor(_ row: String) -> String { "See the accounts behind \(row)" }
      static let rowActions = "Behind the number"
      static let pages = "Pages of the table"
      static let emptyTitle = "No events match"
      static let emptyBody = "Nothing fits these filters in these dates. Widen the dates or remove a filter."
      static let clearFilters = "Remove every filter"
      static let loading = "Running the report"
      static func zoomed(_ range: String) -> String { "Showing \(range)." }
    }

    enum About {
      static let title = "About this report"
      static let folder = "Folder"
      static let tags = "Tags"
      static let owner = "Made by"
      static let created = "Made"
      static let changed = "Changed"
      static let covers = "Covers"
      static let noTags = "None"
      static let noFolder = "No folder"
      static let notSavedBody = "Save this report to give it a name, a folder and tags, and to pin it to the overview."
    }

    enum Reading {
      static let definition = "Definition as text"
      static let definitionLabel = "The report’s definition"
      static let copy = "Copy definition"
      static let copied = "Definition copied"
      static let method = "How this is computed"
      static let annotations = "Annotated dates in range"
      static let noAnnotations = "No annotated dates fall in these dates."
    }

    static func method(_ kind: ReportKind) -> String {
      switch kind {
      case .trend: "Each point counts the events of its day, week or month in the workspace’s time zone. Weeks start on the day Settings names. A rate is the events of the period divided by the sign-ups of the same period, and a period with no sign-ups has no rate."
      case .funnel: "An account enters when it does the first step inside the dates. It reaches a later step when it does it after the step before and inside the window. An account counts once however often it repeats a step."
      case .retention: "A cohort is the accounts that signed up in one week or month. Each cell is the share of the cohort that used the product in that period after signing up. A period that has not started yet is blank."
      case .breakdown: "The measure is computed once for each value. Revenue follows the plan an account is on: an upgrade takes its old amount from the old plan and gives the new amount to the new one."
      case .distribution: "One number is computed for each account the filters keep, and the bars count how many accounts fall in each range. An account with no value is left out: one that never activated has no days to activate, and one that used nothing in these dates has no uses."
      case .scatter: "Each point is one account that has both numbers, so an account that used nothing in these dates is left out of a chart of use. The correlation is Pearson’s r over every account the filters keep: 1 means the two measures rise together, 0 means they are unrelated."
      case .profile: "Each measure is a share of the group’s accounts, from 0% to 100%, so every axis has the same scale. The filters and dates decide which accounts are in each group."
      }
    }
  }

  enum Accounts {
    static let title = "Accounts"
    static func description(_ n: Int) -> String { "\(count(n, "account", "accounts")) of Ferrule’s, as they stand on the last day of data." }
    static let list = "Accounts"
    static let search = "Search accounts"
    static let searchPlaceholder = "Search by name or id"
    static let segment = "Segment"
    static let everyone = "All accounts"
    static let plan = "Plan"
    static let anyPlan = "Any plan"
    static let sort = "Sort by"
    static let sortMrr = "Largest MRR first"
    static let sortNewest = "Newest first"
    static let sortName = "Name"
    static func results(_ shown: Int, _ total: Int) -> String { shown == total ? count(total, "account", "accounts") : "\(grouped(shown)) of \(count(total, "account", "accounts"))" }
    static let clear = "Clear filters"
    static let filters = "Filters"
    static let pages = "Pages of accounts"
    static func drillTitle(_ n: Int) -> String { "\(count(n, "account", "accounts")) behind a number" }
    static func drillBody(_ label: String) -> String { "From \(label)." }
    static let drillClear = "Show every account"
    static func row(_ plan: String, _ country: String) -> String { "\(plan) · \(country)" }

    enum None {
      static let title = "No account matches"
      static let body = "Nothing fits this search and these filters. Clear them to see every account."
    }

    enum Pick {
      static let title = "Pick an account"
      static let body = "Its plan, its numbers and everything it has done show here."
    }

    enum Missing {
      static let title = "No account at this address"
      static func body(_ id: String) -> String { "Nothing has the id \"\(id)\". The link may be from before the demo data was reset." }
      static let action = "Back to every account"
    }

    static let back = "Accounts"
    static let loading = "Loading accounts"

    enum Detail {
      static let id = "Id"
      static let plan = "Plan"
      static let mrr = "MRR"
      static let seats = "Seats"
      static let country = "Country"
      static let channel = "Came from"
      static let device = "Main device"
      static let signedUp = "Signed up"
      static let activated = "Finished setting up"
      static let never = "Not yet"
      static let cancelled = "Cancelled"
      static let active = "Active"
      static let notActivated = "Not set up"
      static let uses = "Feature uses"
      static let usesSpark = "Feature uses a week, last 26 weeks"
      static func usesTotal(_ n: Int) -> String { "\(count(n, "use", "uses")) in all" }
      static let features = "Features used"
      static let noFeatures = "None yet"
      static let timeline = "What it has done"
      static func timelineLabel(_ name: String) -> String { "What \(name) has done, newest first" }
      static func older(_ n: Int) -> String { "Show \(count(n, "older event", "older events"))" }
    }

    enum Events {
      static func signup(_ plan: String) -> String { "Signed up on \(plan)" }
      static let activate = "Finished setting up"
      static func firstUse(_ feature: String) -> String { "Used \(feature) for the first time" }
      static func upgrade(_ from: String, _ to: String) -> String { "Upgraded from \(from) to \(to)" }
      static func downgrade(_ from: String, _ to: String) -> String { "Moved down from \(from) to \(to)" }
      static func churn(_ from: String) -> String { "Cancelled \(from)" }
      static func revenue(_ amount: String) -> String { "\(amount) a month" }
    }
  }

  /// The segments page (`SEGMENTS_WORDS`).
  enum Segments {
    static let title = "Segments"
    static let description = "A segment is a set of accounts picked by rules. Use one as a filter on any report, on the overview and in Accounts."
    static let new = "New segment"
    static let table = "Segments"

    enum Columns {
      static let name = "Name"
      static let rules = "Rules"
      static let accounts = "Accounts"
      static let share = "Share of all"
      static let actions = "Actions"
    }

    static func rules(_ n: Int, _ match: Match) -> String { n == 1 ? "1 rule" : "\(n) rules, \(match == .all ? "all must hold" : "any may hold")" }
    static func rulesFor(_ name: String) -> String { "The rules of \(name)" }
    static func share(_ name: String) -> String { "Share of all accounts in \(name)" }
    static func shareText(_ percent: String, _ n: Int) -> String { "\(percent), \(count(n, "account", "accounts"))" }
    static let nobody = "Matches nobody"
    static func members(_ n: Int) -> String { count(n, "account", "accounts") }
    static func actionsFor(_ name: String) -> String { "Actions for \(name)" }
    static let edit = "Change the rules"
    static let accounts = "See its accounts"
    static let trend = "Start a trend with it"
    static func usedBy(_ n: Int) -> String { "Used by \(count(n, "report", "reports"))" }
    static let delete = "Delete"
    static func deleteTitle(_ name: String) -> String { "Delete the segment \"\(name)\"?" }
    static func deleteBody(_ n: Int) -> String { n == 0 ? "No saved report uses it. You can undo this for a few seconds afterwards." : "\(count(n, "saved report uses", "saved reports use")) it, and will count every account until you undo this or pick another segment." }
    static let deleteConfirm = "Delete"
    static func deleted(_ name: String) -> String { "Deleted the segment \"\(name)\"." }

    enum Empty {
      static let title = "No segments yet"
      static let body = "Describe a set of accounts once, by plan, country, feature or size, and reuse it everywhere."
    }
  }

  /// The segment form (`SEGMENT`).
  enum Segment {
    static let newTitle = "New segment"
    static func editTitle(_ name: String) -> String { "Change \"\(name)\"" }
    static let description = "Rules read each account as it stands on the last day of data."
    static let back = "Segments"
    static let name = "Name"
    static let namePlaceholder = "Large teams on Business"
    static let nameError = "Give the segment a name."
    static let nameTaken = "Another segment already has this name."
    static let about = "What it is for"
    static let aboutPlaceholder = "One line for the people who will reuse it"
    static let match = "An account is in when"
    static func matchLabel(_ match: Match) -> String { match == .all ? "Every rule holds" : "Any rule holds" }
    static let rules = "Rules"
    static func rule(_ n: Int) -> String { "Rule \(n)" }
    static func field(_ n: Int) -> String { "What rule \(n) reads" }
    static func op(_ n: Int) -> String { "How rule \(n) compares" }
    static func value(_ n: Int) -> String { "The value rule \(n) compares with" }
    static func valueError(_ n: Int) -> String { "Rule \(n) needs a value." }
    static func remove(_ n: Int) -> String { "Remove rule \(n)" }
    static let add = "Add a rule"
    static let size = "Who it holds now"
    static let sizeMeter = "Share of all accounts"
    static func sizeText(_ n: Int, _ total: Int) -> String { "\(count(n, "account", "accounts")) of \(grouped(total))" }
    static let nobody = "No account fits these rules yet. The segment can still be saved."
    static let sample = "For example"
    static let save = "Save segment"
    static let cancel = "Cancel"
    static let delete = "Delete segment"
    static func saved(_ name: String) -> String { "Saved the segment \"\(name)\"." }
    static let errors = "The segment cannot be saved yet"

    enum Missing {
      static let title = "This segment is gone"
      static let body = "It may have been deleted. Reports that used it count every account."
      static let action = "Back to segments"
    }
  }

  enum Annotations {
    static let title = "Annotations"
    static let description = "Dates worth remembering: a launch, an outage, a campaign. Each one shows on every trend that covers it."
    static let new = "Annotate a date"
    static let table = "Annotated dates"

    enum Columns {
      static let date = "Date"
      static let label = "What happened"
      static let kind = "Kind"
      static let actions = "Actions"
    }

    static let kind = "Kind"
    static let anyKind = "Any kind"
    static func actionsFor(_ label: String) -> String { "Actions for \(label)" }
    static let edit = "Change"
    static let see = "See sign-ups around it"
    static let delete = "Delete"
    static func deleteTitle(_ label: String) -> String { "Delete \"\(label)\"?" }
    static let deleteBody = "It leaves every trend. You can undo this for a few seconds afterwards."
    static let deleteConfirm = "Delete"
    static func deleted(_ label: String) -> String { "Deleted \"\(label)\"." }
    static func results(_ shown: Int, _ total: Int) -> String { shown == total ? count(total, "date", "dates") : "\(shown) of \(count(total, "date", "dates"))" }
    static let clear = "Clear filters"
    static let filters = "Filters"

    enum Empty {
      static let title = "No dates are annotated"
      static let body = "Mark the day something happened, and the next person reading a trend will know why it moved."
      static let filtered = "No date of this kind"
      static let filteredBody = "Pick another kind, or clear the filter."
    }
  }

  enum Settings {
    static let title = "Settings"
    static let description = "Every change applies at once and is kept in this browser."
    static let look = "Appearance"
    static let mode = "Mode"
    static let modeHelp = "Light, dark, or whatever this device is set to."
    static func mode(_ mode: ModeChoice) -> String {
      switch mode {
      case .system: "System"
      case .light: "Light"
      case .dark: "Dark"
      }
    }
    static let system = "Design system"
    static let systemHelp = "The shape, type and spacing everything is drawn with."
    static let palette = "Palette"
    static let paletteHelp = "The colour the system wears."
    static let density = "Density"
    static let densityHelp = "How much room rows and controls take."
    static func density(_ density: Density) -> String {
      switch density {
      case .system: "As the system sets it"
      case .compact: "Compact"
      case .standard: "Standard"
      case .comfortable: "Comfortable"
      }
    }
    static let numbers = "Numbers and dates"
    static let weekStart = "Weeks start on"
    static let weekStartHelp = "Weekly trends and cohorts follow this."
    static func weekStart(_ start: WeekStart) -> String {
      switch start {
      case .monday: "Monday"
      case .sunday: "Sunday"
      case .saturday: "Saturday"
      }
    }
    static let currency = "Currency"
    static let currencyHelp = "Revenue is converted at a fixed demo rate."
    static func currency(_ currency: Currency) -> String {
      switch currency {
      case .usd: "US dollar"
      case .eur: "Euro"
      case .gbp: "Pound sterling"
      case .jpy: "Japanese yen"
      }
    }
    static let locale = "Number format"
    static func localeHelp(_ sample: String) -> String { "One and a quarter million reads \(sample)." }
    static func locale(_ locale: NumberLocale) -> String {
      switch locale {
      case .enUS: "English (United States)"
      case .enGB: "English (United Kingdom)"
      case .deDE: "German (Germany)"
      case .frFR: "French (France)"
      case .enIN: "English (India)"
      }
    }
    static let zone = "Time zone"
    static let zoneHelp = "An event belongs to the day it happened in this zone."
    static let demo = "This demo"
    static let load = "Loading"
    static let loadHelp = "How long a page waits the first time it opens. Slow is for watching the loading states."
    static func load(_ speed: LoadSpeed) -> String {
      switch speed {
      case .off: "None"
      case .normal: "A moment"
      case .slow: "Slow"
      }
    }
    static let shortcuts = "Keyboard shortcuts"
    static let shortcutsHelp = "Opens the list from any page."
    static let reset = "Reset the demo data"
    static let resetHelp = "Puts back the seeded reports, segments, annotations and overview, and makes the events again from today."
    static let resetAction = "Reset"
    static let resetTitle = "Reset the demo data?"
    static let resetBody = "Reports, segments, annotations and the overview go back to how they started. Your settings stay. This cannot be undone."
    static let resetConfirm = "Reset the data"
    static let resetDone = "The demo data is fresh again."
    static let account = "Account"
    static let signedInAs = "Signed in as"
    static let signOut = "Sign out"
    static let signOutHelp = "Your reports stay in this browser."
    static let cancel = "Cancel"
  }
}
