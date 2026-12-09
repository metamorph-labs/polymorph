// Every word a person reads in Plumbline, in one place
// (`apps/sales/src/words.ts`). The words are the web's; where a phone says
// something the web does not, the words sit beside the web's and say so.

import Foundation

private func plural(_ count: Int, _ one: String, _ many: String) -> String {
  "\(count) \(count == 1 ? one : many)"
}

enum Words {
  static func stage(_ stage: Stage) -> String {
    switch stage {
    case .lead: "Lead"
    case .qualified: "Qualified"
    case .proposal: "Proposal"
    case .negotiation: "Negotiation"
    case .won: "Won"
    case .lost: "Lost"
    }
  }

  static func forecast(_ forecast: Forecast) -> String {
    switch forecast {
    case .commit: "Commit"
    case .best: "Best case"
    case .pipeline: "Pipeline"
    }
  }

  static func region(_ region: Region) -> String {
    switch region {
    case .na: "North America"
    case .emea: "EMEA"
    case .apac: "APAC"
    case .latam: "Latin America"
    }
  }

  static func source(_ source: Source) -> String {
    switch source {
    case .inbound: "Inbound"
    case .outbound: "Outbound"
    case .referral: "Referral"
    case .event: "Event"
    case .partner: "Partner"
    }
  }

  static func reason(_ reason: LostReason) -> String {
    switch reason {
    case .price: "Price"
    case .competitor: "Chose a competitor"
    case .timing: "Timing"
    case .noDecision: "No decision"
    case .fit: "Not a fit"
    }
  }

  static func kind(_ kind: ActivityKind) -> String {
    switch kind {
    case .call: "Call"
    case .email: "Email"
    case .meeting: "Meeting"
    case .note: "Note"
    }
  }

  static let months = [
    "January", "February", "March", "April", "May", "June", "July", "August", "September",
    "October", "November", "December",
  ]

  enum Common {
    static let undo = "Undo"
    static let cancel = "Cancel"
    static let close = "Close"
    static let save = "Save"
    static let loading = "Loading"
    static let failed = "This page didn’t load. Check the connection and try again."

    /// A day set against today: `today`, `in 3 days`, `2 days ago`.
    static func fromToday(_ days: Int) -> String {
      switch days {
      case 0: "today"
      case 1: "tomorrow"
      case -1: "yesterday"
      case let days where days > 0: "in \(days) days"
      default: "\(-days) days ago"
      }
    }

    static func quarter(_ quarter: Int, _ year: Int, fiscal: Bool) -> String {
      fiscal ? "Q\(quarter) FY\(String(String(year).suffix(2)))" : "Q\(quarter) \(year)"
    }

    static func dealId(_ id: String) -> String { id.uppercased() }
  }

  enum Period {
    static let label = "Period"
    static func preset(_ preset: Preset) -> String {
      switch preset {
      case .month: "Month"
      case .quarter: "Quarter"
      case .year: "Year"
      case .custom: "Custom"
      }
    }

    static func before(_ preset: Preset) -> String {
      switch preset {
      case .month: "last month"
      case .quarter: "last quarter"
      case .year: "last year"
      case .custom: "the days before"
      }
    }

    static let range = "Dates"
    static let compare = "Compare with the period before"
  }

  enum Shell {
    static let brand = "Plumbline"
    static let company = "Corvane"
    static let overview = "Overview"
    static let pipeline = "Pipeline"
    static let forecast = "Forecast"
    static let accounts = "Accounts"
    static let team = "Team"
    static let settings = "Settings"
    static let newDeal = "New deal"
    static let search = "Search"
    static let account = "Account menu"
    static let signOut = "Sign out"
  }

  enum Search {
    static let title = "Search"
    static let description = "Deals, accounts and pages, by name."
    static let label = "Search Plumbline"
    static let placeholder = "Find a deal, an account or a page"
    static let empty = "Nothing matches that."
    static let emptyBody = "Try a deal’s name, an account or a city."
    static let pages = "Pages"
    static let deals = "Open deals"
    static let accounts = "Accounts"
    static let actions = "Start something"
    /// What the screen says before anything is typed; the web's palette lists its pages.
    static let start = "Type to find a deal or an account."
    static let startBody = "Open deals by name or account, and accounts by name or city."
  }

  enum SignIn {
    static let title = "Sign in to Plumbline"
    /// The web says "this browser".
    static let description = "Pick one of Corvane’s sales team. Nothing leaves this phone."
    static let accounts = "Who are you today?"
    static func submit(_ first: String) -> String { "Continue as \(first)" }
    static let footer = "A demo with made-up people, companies and numbers."
    static let art = "A rising line of revenue against a dashed target, drawn over a grid"
  }

  enum Overview {
    static func title(_ first: String) -> String { "Good to see you, \(first)" }
    static func description(_ range: String) -> String { "Corvane sales, \(range)" }

    static let noCompare = "Nothing to compare with"
    static func compared(_ before: String) -> String { "Against \(before)" }
    static func against(_ value: String, up: Bool, _ before: String) -> String {
      "\(up ? "Up" : "Down") \(value) on \(before)"
    }
    static let revenue = "Revenue"
    static func revenueOf(_ share: String, _ target: String) -> String {
      "\(share) of the \(target) target"
    }
    static let pipeline = "Open pipeline"
    static func pipelineOf(_ deals: Int) -> String { plural(deals, "open deal", "open deals") }
    static let winRate = "Win rate"
    static func winRateOf(_ won: Int, _ lost: Int) -> String { "\(won) won, \(lost) lost" }
    static let average = "Average deal"
    static func averageOf(_ won: Int) -> String { "Across \(plural(won, "won deal", "won deals"))" }

    static let trendTitle = "Revenue against target"
    static let trendLabel = "Won revenue adding up over the period"
    static let trendSeries = "This period"
    static let trendBefore = "Period before"
    static let trendTarget = "Target"
    static let trendMeasure = "Revenue"
    static let trendX = "Date"
    static func trendNote(_ revenue: String, _ target: String, _ gap: String, ahead: Bool) -> String {
      ahead
        ? "\(revenue) closed. That is \(gap) past the \(target) target."
        : "\(revenue) closed, with \(gap) to go to the \(target) target."
    }

    static let stagesTitle = "Open pipeline by stage"
    static let stagesLabel = "The value of open deals in each stage"
    static let stagesOpen = "Open the pipeline"
    static let stagesSeries = "Open value"
    static let stagesX = "Stage"

    static let funnelTitle = "Stage conversion"
    static let funnelLabel = "How far the deals closed in the period came"
    static func funnelNote(_ range: String) -> String {
      "Deals closed \(range), won or lost, by the furthest stage each reached."
    }

    static let repsTitle = "Wins by rep"
    static let repsLabel = "Won revenue for each rep over the period, against quota"
    static let repsSeries = "Won"
    static let repsQuota = "Quota"
    static let repsX = "Rep"
    static let repsAll = "See the leaderboard"

    static let regionsTitle = "Revenue by region"
    static let regionsLabel = "Won revenue by the region of the account"
    static let regionsCenter = "Won"
    static let regionsEmpty = "Nothing was won in these dates."

    static let attentionTitle = "Needs attention today"
    static let attentionLabel = "Deals that need attention"
    static let attentionNone = "Nothing is overdue or stalled. A good morning."
    static func attentionAll(_ count: Int) -> String { "All \(count) in the pipeline" }
    static func reason(_ reason: Metrics.Reason, _ days: Int) -> String {
      switch reason {
      case .overdue: "Close date passed \(plural(days, "day", "days")) ago"
      case .nextStep: days == 0 ? "Next step is due today" : "Next step \(plural(days, "day", "days")) late"
      case .stalled: "No activity for \(days) days"
      }
    }
    static func badge(_ reason: Metrics.Reason) -> String {
      switch reason {
      case .overdue: "Overdue"
      case .nextStep: "Next step"
      case .stalled: "Stalled"
      }
    }

    static let quotaTitle = "Team quota"
    static let quotaLabel = "Team quota attainment"
    static func quotaOf(_ revenue: String, _ quota: String) -> String { "\(revenue) of \(quota)" }
    static func pace(_ share: String) -> String { "\(share) of the period has passed." }

    static let winsTitle = "Latest wins"
    static let winsLabel = "The latest won deals"
    static let winsNone = "No wins in these dates yet."
    static func winBy(_ owner: String, _ value: String) -> String { "\(value) · \(owner)" }

    static let emptyTitle = "Nothing happened in these dates"
    static let emptyBody =
      "No deal was created or closed in the period. Pick other dates to see the figures."
    static let emptyAction = "Show this quarter"
  }

  enum Pipeline {
    static let title = "Pipeline"
    static func description(_ count: Int, _ value: String) -> String {
      "\(plural(count, "open deal", "open deals")) worth \(value)"
    }
    static let layout = "Layout"
    static let board = "Board"
    /// The web's "Table": a phone draws the table as a list of rows.
    static let table = "List"
    static let stage = "Stage shown"
    static let search = "Search deals"
    static let searchPlaceholder = "Deal or account"
    static let owner = "Owner"
    static let anyOwner = "Every owner"
    static let region = "Region"
    static let anyRegion = "Every region"
    static let closing = "Closing"
    static func closing(_ closing: Closing) -> String {
      switch closing {
      case .any: "Closing any time"
      case .period: "Closing in the period"
      case .overdue: "Past close date"
      }
    }
    static let health = "Health"
    static func health(_ health: Health) -> String {
      switch health {
      case .any: "Every deal"
      case .attention: "Needs attention"
      }
    }
    static let filters = "Filters"
    static let clear = "Clear filters"
    static func results(_ shown: Int, _ total: Int) -> String {
      "\(shown) of \(plural(total, "deal", "deals"))"
    }
    static let emptyTitle = "No deal matches these filters"
    static let emptyBody = "Try another owner or region, or clear the filters to see every open deal."
    static let noneTitle = "The pipeline is empty"
    static let noneBody = "Every deal is closed. Start a new one to fill the board."
    static func column(_ stage: String, _ count: Int, _ value: String) -> String {
      "\(stage), \(plural(count, "deal", "deals")), \(value)"
    }
    static func columnEmpty(_ stage: String) -> String { "No deals in \(stage) match." }
    static func addTo(_ stage: String) -> String { "New deal in \(stage)" }
    static func actionsFor(_ name: String) -> String { "Actions for \(name)" }
    static let move = "Move to stage"
    static func moveTo(_ stage: String) -> String { "Move to \(stage)" }
    static let open = "Open deal"
    static let edit = "Edit"
    static let win = "Mark won"
    static let lose = "Mark lost"
    static let delete = "Delete"
    static func closes(_ day: String) -> String { "Closes \(day)" }
    static func overdue(_ days: Int) -> String { "\(plural(days, "day", "days")) overdue" }
    static let tableLabel = "Open deals"
    static let colDeal = "Deal"
    static let colAccount = "Account"
    static let colStage = "Stage"
    static let colOwner = "Owner"
    static let colValue = "Value"
    static let colClose = "Close date"
    static func selectRow(_ name: String) -> String { "Select \(name)" }
    static func selected(_ count: Int) -> String { "\(count) selected" }
    static let selectAll = "Select all deals"
    static let pages = "Pages of deals"
    static let moveSelected = "Move selected"
    static let deleteSelected = "Delete selected"
  }

  enum Deal {
    static let notFoundTitle = "This deal isn’t here"
    static let notFoundBody =
      "It may have been deleted. Deleted deals can be brought back with Undo right after."
    static let notFoundAction = "Back to the pipeline"
    static let win = "Mark won"
    static let lose = "Mark lost"
    static let reopen = "Reopen"
    static let edit = "Edit"
    static let more = "More actions"
    static let delete = "Delete deal"
    static let progress = "Stage"
    static let closedStep = "Closed"
    /// The hint under the stage steps: a done step moves the deal back, the menu moves it on.
    static let stepsHint = "Press an earlier stage to move the deal back. More actions moves it on."

    static let nextStepTitle = "Next step"
    static let nextStepLabel = "Next step"
    static let nextStepPlaceholder = "What happens next?"
    static func due(_ day: String) -> String { "Due \(day)" }
    static let dueLabel = "Due date"
    static let nextStepClosed = "The deal is closed, so nothing is next."

    static let activityTitle = "Activity"
    static func activityLabel(_ name: String) -> String { "Activity on \(name)" }
    static let activityKind = "Kind of activity"
    static let activityText = "What happened"
    static let activityPlaceholder = "Called Astrid about the rollout dates…"
    static let activityAdd = "Log activity"
    static let activityAdded = "Activity logged"
    static let activityRequired = "Write what happened first."
    static func activityBy(_ kind: String, _ who: String) -> String { "\(kind) · \(who)" }
    static let activityCreated = "Deal created"
    static func activityMoved(_ stage: String) -> String { "Moved to \(stage)" }
    static let activityWon = "Deal won"
    static func activityLost(_ reason: String) -> String { "Deal lost: \(reason)" }
    static func older(_ count: Int) -> String { "Show \(count) older" }
    static let activityFailedTitle = "The activity didn’t load"
    static let activityFailedBody = "The connection dropped while fetching this deal’s history."
    static let retry = "Try again"

    static let contactsTitle = "Contacts"
    static let contactsLabel = "Contacts on this deal"
    static let contactsNone = "No contact is linked to this deal yet."

    static let factsTitle = "Details"
    static let account = "Account"
    static let owner = "Owner"
    static let value = "Value"
    static let category = "Forecast category"
    static let close = "Close date"
    static let closedOn = "Closed on"
    static let created = "Created"
    static let source = "Source"
    static let reason = "Lost because"
    static let id = "Deal ID"

    static let ageTitle = "Time in stage"
    static let ageLabel = "Days in the current stage"
    static func age(_ days: Int, _ stage: String) -> String { "\(plural(days, "day", "days")) in \(stage)" }
    static func cycle(_ days: Int) -> String { "\(plural(days, "day", "days")) from created to closed" }

    static func moved(_ name: String, _ stage: String) -> String { "\(name) moved to \(stage)" }
    static func movedMany(_ count: Int, _ stage: String) -> String { "\(count) deals moved to \(stage)" }
    static func won(_ name: String, _ value: String) -> String { "\(name) won for \(value)" }
    static func lost(_ name: String) -> String { "\(name) marked lost" }
    static func reopened(_ name: String) -> String { "\(name) reopened" }
    static func deleted(_ name: String) -> String { "\(name) deleted" }
    static func deletedMany(_ count: Int) -> String { "\(count) deals deleted" }
    static func created(_ name: String) -> String { "\(name) created" }
    static func saved(_ name: String) -> String { "\(name) saved" }
    static func forecastSaid(_ name: String, _ category: String) -> String { "\(name) is now \(category)" }
    static let nextStepSaved = "Next step saved"
  }

  enum Form {
    static let createTitle = "New deal"
    static let editTitle = "Edit deal"
    static let description = "A deal belongs to one account and one owner."
    static let name = "Deal name"
    static let namePlaceholder = "Halvorsen Freight: Route planner"
    static let account = "Account"
    static let accountPlaceholder = "Search accounts"
    static let accountEmpty = "No account matches."
    static let owner = "Owner"
    static let value = "Value"
    static let stage = "Stage"
    static let forecast = "Forecast category"
    static let close = "Expected close date"
    static let source = "Source"
    static let nextStep = "Next step"
    static let nextStepDay = "Next step due"
    static let create = "Create deal"
    static let save = "Save changes"
    static let errorsTitle = "The deal can’t be saved yet"
    static let errorName = "Give the deal a name."
    static let errorAccount = "Choose the account."
    static let errorValue = "Enter a value above zero."
    static let errorClose = "Choose the expected close date."
  }

  enum Win {
    static func title(_ name: String) -> String { "Mark \(name) won?" }
    static let description =
      "Confirm the final value and the day it closed. It counts toward revenue at once."
    static let value = "Final value"
    static let day = "Closed on"
    static let confirm = "Mark won"
    static let valueError = "Enter a value above zero."
  }

  enum Lose {
    static func title(_ name: String) -> String { "Mark \(name) lost?" }
    static let description = "The reason is kept with the deal and shows on the account’s history."
    static let reason = "Reason"
    static let reasonPlaceholder = "Choose a reason"
    static let reasonError = "Choose why the deal was lost."
    static let note = "Note"
    static let notePlaceholder = "Anything the next person should know"
    static let confirm = "Mark lost"
  }

  enum Remove {
    static func title(_ count: Int, _ name: String) -> String {
      count == 1 ? "Delete \(name)?" : "Delete \(count) deals?"
    }
    static let body = "The deal and its activity leave every figure. You can undo it right after."
    static let confirm = "Delete"
  }

  enum ForecastPage {
    static let title = "Forecast"
    static func description(_ quarter: String, _ range: String) -> String { "\(quarter), \(range)" }
    static let quarter = "Quarter"
    static func quarter(_ quarter: ForecastQuarter) -> String {
      switch quarter {
      case .this: "This quarter"
      case .next: "Next quarter"
      }
    }
    static let closed = "Closed"
    static func closedOf(_ share: String) -> String { "\(share) of quota" }
    static let commit = "Commit"
    static let commitHelp = "Closed plus commit deals"
    static let best = "Best case"
    static let bestHelp = "Commit plus best-case deals"
    static let pipeline = "Total pipeline"
    static let pipelineHelp = "Everything that could close"

    static let quotaTitle = "Against quota"
    static let quotaLabel = "The forecast against the team quota"
    static func quotaOf(_ value: String, _ quota: String) -> String { "\(value) of \(quota)" }
    static func gap(_ value: String) -> String { "Commit is \(value) short of quota." }
    static func over(_ value: String) -> String { "Commit is \(value) over quota." }
    static func coverage(_ ratio: String) -> String {
      "Pipeline coverage is \(ratio) of what is left to close."
    }
    static let covered = "Quota is already met."

    static let monthsTitle = "By month"
    static let monthsLabel = "The forecast for each month of the quarter"
    static let monthsMeasure = "Value"
    static let monthsX = "Month"
    static let monthsQuota = "Monthly quota"
    static func monthsNote(_ quota: String) -> String {
      "The dashed line is a month’s share of quota, \(quota)."
    }

    static let historyTitle = "Open pipeline, last 12 weeks"
    static let historyLabel = "The value open in each stage at the end of each week"
    static let historyMeasure = "Open value"
    static let historyX = "Week"

    static let repsTitle = "By rep"
    static let repsLabel = "Each rep’s forecast against quota"
    static let rep = "Rep"
    static let quota = "Quota"
    static let attainment = "Commit against quota"
    static func repLine(_ commit: String, _ quota: String) -> String { "\(commit) committed of \(quota)" }
    static func attainmentLabel(_ name: String) -> String { "\(name), commit against quota" }

    static let dealsTitle = "Deals closing in the quarter"
    static let dealsLabel = "Open deals closing in the quarter"
    static let deal = "Deal"
    static let owner = "Owner"
    static let stage = "Stage"
    static let close = "Close date"
    static let value = "Value"
    static let category = "Category"
    static func categoryFor(_ name: String) -> String { "Change the forecast category of \(name)" }
    static let dealsEmptyTitle = "No open deal closes in this quarter"
    static let dealsEmptyBody = "Deals appear here when their close date falls inside the quarter."
    static let pages = "Pages of forecast deals"
  }

  enum Accounts {
    static let title = "Accounts"
    static func description(_ count: Int) -> String { "\(count) carriers Corvane sells to" }
    static let search = "Search accounts"
    static let searchPlaceholder = "Name or city"
    static let region = "Region"
    static let anyRegion = "Every region"
    static let industry = "Industry"
    static let anyIndustry = "Every industry"
    static let owner = "Owner"
    static let anyOwner = "Every owner"
    static let filters = "Filters"
    static let clear = "Clear filters"
    static let list = "Accounts"
    static let sort = "Order"
    static func sort(_ sort: AccountSort) -> String {
      switch sort {
      case .pipeline: "Most open pipeline"
      case .won: "Most won"
      case .last: "Latest activity"
      case .name: "Name"
      }
    }
    static func results(_ shown: Int, _ total: Int) -> String {
      "\(shown) of \(plural(total, "account", "accounts"))"
    }
    static let never = "No deals yet"
    static func row(_ region: String, _ owner: String, _ open: Int) -> String {
      "\(region) · \(owner) · \(plural(open, "open deal", "open deals"))"
    }
    static let emptyTitle = "No account matches"
    static let emptyBody = "Check the spelling, or clear the filters to see every account."
    static let pages = "Pages of accounts"
  }

  enum Account {
    static let newDeal = "New deal"
    static func meta(_ industry: String, _ city: String) -> String { "\(industry) · \(city)" }
    static let won = "Won to date"
    static let pipeline = "Open pipeline"
    static let winRate = "Win rate"
    static func deals(_ won: Int, _ lost: Int) -> String { "\(won) won, \(lost) lost" }
    static func open(_ count: Int) -> String { plural(count, "open deal", "open deals") }
    static let revenueTitle = "Won revenue by quarter"
    static let revenueLabel = "Won revenue in each of the last eight quarters"
    static let revenueMeasure = "Revenue"
    static let revenueX = "Quarter"
    static let revenueSeries = "Won"
    static let dealsTitle = "Deals"
    static let dealsLabel = "Every deal with this account"
    static let dealsEmptyTitle = "No deals yet"
    static let dealsEmptyBody = "Start the first deal with this account."
    static let historyTitle = "History"
    static func historyLabel(_ name: String) -> String { "History of \(name)" }
    static let historyNone = "Nothing has happened with this account yet."
    static func older(_ count: Int) -> String { "Show \(count) older" }
    static let contactsTitle = "Contacts"
    static let contactsLabel = "People at this account"
    static let about = "About"
    static let owner = "Owner"
    static let region = "Region"
    static let industry = "Industry"
    static let city = "City"
    static let employees = "Employees"
    static let since = "Working together since"
    static let notFoundTitle = "This account isn’t here"
    static let notFoundBody = "No account has this name any more."
    static let notFoundAction = "Back to accounts"
  }

  enum Team {
    static let title = "Team"
    static func description(_ range: String) -> String { "The leaderboard, \(range)" }
    static let editQuotas = "Edit quotas"
    static let attainment = "Team attainment"
    static func attainmentOf(_ revenue: String, _ quota: String) -> String { "\(revenue) of \(quota)" }
    static let won = "Deals won"
    static func wonOf(_ lost: Int) -> String { "\(lost) lost" }
    static let winRate = "Win rate"
    static func winRateOf(_ closed: Int) -> String { "Of \(closed) closed deals" }
    static let cycle = "Sales cycle"
    static let cycleHelp = "Created to won, on average"
    static func cycleDays(_ days: Int) -> String { "\(days) days" }
    static let table = "Leaderboard"
    static let rank = "Rank"
    static let rep = "Rep"
    static let revenue = "Won"
    static let quota = "Quota"
    static let attainmentColumn = "Attainment"
    static let winRateColumn = "Win rate"
    static let average = "Average deal"
    static let trend = "Six months"
    static func attainmentLabel(_ name: String) -> String { "\(name), quota attainment" }
    static func trendLabel(_ name: String) -> String {
      "\(name), won revenue in each of the last six months"
    }
    static func detailsFor(_ name: String) -> String { "Details for \(name)" }
    static func attainment(_ share: String, _ quota: String) -> String { "\(share) of \(quota)" }
    static let openPipeline = "Open pipeline"
    static let openDeals = "Open deals"
    static let lost = "Deals lost"
    static let biggest = "Largest open deals"
    static func biggestLabel(_ name: String) -> String { "\(name)’s largest open deals" }
    static let noOpen = "No open deals."
    static let see = "See in the pipeline"
    static let cycleTitle = "Deal size against sales cycle"
    static let cycleLabel = "Each closed deal: days from created to closed against its value"
    static let cycleWon = "Won"
    static let cycleLost = "Lost"
    static let cycleX = "Days to close"
    static let cycleY = "Deal value"
    static let cycleNote =
      "Every deal closed in the period. Larger deals take longer, and the lost ones end early."
    static let cycleEmpty = "No deal closed in these dates."
    static let quotasTitle = "Quarterly quotas"
    static let quotasDescription =
      "What each rep is asked to close in a quarter. Attainment follows at once."
    static let quotaError = "Enter a quota above zero."
    static let saveQuotas = "Save quotas"
    static let quotasSaved = "Quotas saved"
    static func total(_ value: String) -> String { "Team quota: \(value) a quarter" }
    static let emptyTitle = "No rep carries a quota"
    static let emptyBody = "Quotas set on the team show here with their attainment."
  }

  enum SettingsPage {
    static let title = "Settings"
    static let description = "Each change applies at once."
    static let look = "Appearance"
    static let mode = "Mode"
    static let modeHelp = "Light, dark, or whatever this phone uses."
    static func mode(_ mode: Mode) -> String {
      switch mode {
      case .system: "System"
      case .light: "Light"
      case .dark: "Dark"
      }
    }
    /// The web chooses the system and the palette apart; iOS carries fixed pairings.
    static let theme = "Theme"
    static let themeHelp = "The shape, depth, type and colours of every page."
    /// A pairing by its system and palette: "Harbor, ember".
    static func pairing(system: String, palette: String) -> String {
      "\(system.prefix(1).uppercased())\(system.dropFirst()), \(palette)"
    }
    static let density = "Density"
    static let densityHelp = "How much room rows and controls take."
    static func density(_ density: Density) -> String {
      switch density {
      case .system: "The system’s own"
      case .compact: "Compact"
      case .standard: "Standard"
      case .comfortable: "Comfortable"
      }
    }
    static let selling = "Selling"
    static let fiscal = "Fiscal year starts"
    static func fiscalHelp(_ quarter: String) -> String {
      "Quarters and years follow it. Today is in \(quarter)."
    }
    static let stalled = "A deal is stalled after"
    static let stalledHelp = "Days with no activity before an open deal needs attention."
    static func stalledDays(_ days: Int) -> String { "\(days) days" }
    static let demo = "Demo"
    static let load = "Page loading"
    static let loadHelp = "How long a page pretends to load the first time it opens."
    static func load(_ speed: LoadSpeed) -> String {
      switch speed {
      case .off: "Instant"
      case .normal: "Normal"
      case .slow: "Slow"
      }
    }
    static let reset = "Reset the demo data"
    static let resetHelp = "Brings back the seeded deals and quotas, dated from today."
    static let resetAction = "Reset"
    static let resetTitle = "Reset the demo data?"
    static let resetBody =
      "Every deal you created, moved or closed goes back to how the demo began."
    static let resetConfirm = "Reset the data"
    static let resetDone = "The demo data is back to the start"
    static let account = "Account"
    static let signedInAs = "Signed in as"
    static let signOut = "Sign out"
    /// The web says "in this browser".
    static let signOutHelp = "Back to the sign-in screen. Your changes stay on this phone."
    static let signOutTitle = "Sign out of Plumbline?"
    static let signOutBody = "Your changes stay on this phone for the next time you sign in."
  }
}
