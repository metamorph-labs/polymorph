// Every word a person reads in Cairn, in one place: the web app's
// `words.ts` and `data/labels.ts`, with the words for what a phone does
// differently. The emitted screens' fixed words are in their specs, and are
// the same words as these.

import Foundation

enum Words {
  static func issues(_ count: Int) -> String { count == 1 ? "1 issue" : "\(count) issues" }

  /// One issue by its key, or several by their count.
  static func which(_ ids: [String]) -> String { ids.count == 1 ? ids[0] : issues(ids.count) }

  static let product = "Cairn"
  static let workspace = "Fernhill Labs"
  static let tagline = "Issue tracking for teams who would rather be building."

  static func status(_ status: Status) -> String {
    switch status {
    case .backlog: "Backlog"
    case .todo: "Todo"
    case .inProgress: "In progress"
    case .inReview: "In review"
    case .done: "Done"
    case .cancelled: "Cancelled"
    }
  }

  static func priority(_ priority: Priority) -> String {
    switch priority {
    case .urgent: "Urgent"
    case .high: "High"
    case .medium: "Medium"
    case .low: "Low"
    case .none: "None"
    }
  }

  /// A field's name in the history.
  static func field(_ field: String) -> String {
    switch field {
    case "due": "due date"
    case "parent": "parent issue"
    default: field
    }
  }

  enum Tabs {
    static let myWork = "My work"
    static let issues = "Issues"
    static let inbox = "Inbox"
    static let projects = "Projects"
    static let settings = "Settings"
    static let board = "Board"
    static let cycles = "Cycles"
    static let team = "Team"
  }

  enum Undo {
    static let action = "Undo"
    static func undone(_ label: String) -> String { "Undone: \(label)" }
    static func changed(_ count: Int) -> String { "\(issues(count)) changed" }
    static func deleted(_ count: Int) -> String { "\(issues(count)) deleted" }
  }

  enum Said {
    static func status(_ ids: [String], _ status: Status) -> String {
      "\(which(ids)) moved to \(Words.status(status))"
    }
    static func priority(_ ids: [String], _ priority: Priority) -> String {
      "\(which(ids)) set to \(Words.priority(priority))"
    }
    static func assigned(_ ids: [String], _ name: String) -> String {
      "\(which(ids)) assigned to \(name)"
    }
    static func unassigned(_ ids: [String]) -> String { "\(which(ids)) unassigned" }
    static func cycle(_ ids: [String], _ cycle: String) -> String {
      "\(which(ids)) moved to \(cycle)"
    }
    static func noCycle(_ ids: [String]) -> String { "\(which(ids)) taken out of its cycle" }
    static func labels(_ ids: [String]) -> String { "Labels added to \(which(ids))" }
    static func field(_ id: String, _ field: String) -> String { "\(id): \(field) changed" }
    static func created(_ id: String) -> String { "\(id) created" }
    static func viewSaved(_ name: String) -> String { "View \u{201C}\(name)\u{201D} saved" }
    static func viewUpdated(_ name: String) -> String { "View \u{201C}\(name)\u{201D} updated" }
    static func viewDeleted(_ name: String) -> String { "View \u{201C}\(name)\u{201D} deleted" }
    static let commentPosted = "Comment posted"
    static let commentDeleted = "Comment deleted"
    static func mentioned(_ names: String) -> String { "\(names) will be notified" }
    static func archived(_ count: Int) -> String {
      count == 1 ? "Notification archived" : "\(count) notifications archived"
    }
    static let reset = "The demo data is back to how it started"
    static let renamed = "Name changed"
    static let readAll = "Everything is marked read"
  }

  enum DeleteDialog {
    static func title(_ ids: [String]) -> String {
      ids.count == 1 ? "Delete \(ids[0])?" : "Delete \(issues(ids.count))?"
    }
    static func body(_ count: Int) -> String {
      count == 1
        ? "Its comments and history go with it. You can undo this until your next change."
        : "Their comments and history go with them. You can undo this until your next change."
    }
    static func confirm(_ count: Int) -> String {
      count == 1 ? "Delete issue" : "Delete \(issues(count))"
    }
    static let cancel = "Keep"
  }

  enum LabelsDialog {
    static func title(_ ids: [String]) -> String { "Add labels to \(which(ids))" }
    static let body = "The labels are added to what each issue already has."
    static let field = "Labels"
    static let confirm = "Add labels"
    static let cancel = "Cancel"
  }

  enum Person {
    static func openIssues(_ count: Int) -> String {
      count == 1 ? "1 open issue" : "\(count) open issues"
    }
    static let unassigned = "Unassigned"
    static let noOne = "No one"
    static let me = "Me"
  }

  enum Create {
    static let button = "New issue"
    static let menuLabel = "More ways to start an issue"
    static let bug = "Bug report"
    static let feature = "Feature request"
    static let title = "New issue"
    static let bugTitle = "New bug report"
    static let featureTitle = "New feature request"
    static let description = "Describe the work, then say who, when and where it belongs."
    static let titleField = "Title"
    static let titlePlaceholder = "What needs doing?"
    static let project = "Project"
    static let projectPlaceholder = "Choose a project"
    static let status = "Status"
    static let priority = "Priority"
    static let assignee = "Assignee"
    static let assigneePlaceholder = "No one yet"
    static let descriptionField = "Description"
    static let descriptionPlaceholder =
      "Add detail, steps or a goal. Type @ and a first name to mention someone."
    static let descriptionHelp =
      "A blank line starts a paragraph. Start a line with - for a list, # for a heading."
    static let labels = "Labels"
    static let estimate = "Estimate"
    static let estimateSuffix = "points"
    static let due = "Due date"
    static let cycle = "Cycle"
    static let component = "Component"
    static let none = "None"
    static let noCycle = "No cycle"
    static let noComponent = "No component"
    static let errorsSummary = "The issue cannot be created yet"
    static let errorTitle = "Give the issue a title"
    static let errorTitleLong = "Keep the title under 140 characters"
    static let errorProject = "Choose a project"
    static let errorDue = "The due date has already passed"
    static let submit = "Create issue"
    static let cancel = "Cancel"
    static let discardTitle = "Discard this issue?"
    static let discardBody = "What you have written will be lost."
    static let discardConfirm = "Discard"
    static let discardCancel = "Keep writing"
    static let restored = "This is the draft you left earlier."

    /// A bug report's description to start from.
    static let bugTemplate = """
      # What happens

      Say what you saw.

      # What should happen

      Say what you expected instead.

      # Steps to reproduce

      - First step
      - Second step
      """

    /// A feature request's description to start from.
    static let featureTemplate = """
      # Why

      Who needs this, and what can they not do today?

      # Scope

      - The first thing it must do

      # Done when

      - How we will know it works
      """
  }

  enum SignIn {
    static let title = "Welcome to Cairn"
    static let description =
      "Choose who to be. These are stand-in accounts: nothing is sent anywhere."
    static let accounts = "Account"
    static let submit = "Sign in"
    static let footer = "Fernhill Labs is a made-up company. Its issues are not."
    static let art = "A cairn of five flat stones beside a path that climbs a hill"
  }

  enum MyWork {
    static func title(_ name: String) -> String { "Good to see you, \(name)" }
    static func description(_ cycle: String, _ days: Int) -> String {
      days == 0
        ? "\(cycle) ends today."
        : days == 1 ? "\(cycle) ends tomorrow." : "\(cycle) has \(days) days left."
    }
    static let noCycle = "No cycle is running."
    static let open = "Assigned to you"
    static func openDetail(_ points: Int) -> String { "\(points) points open" }
    static let due = "Due this week"
    static func overdue(_ count: Int) -> String {
      count == 0 ? "Nothing overdue" : "\(count) overdue"
    }
    static let review = "In review"
    static let reviewDetail = "Waiting on a reviewer"
    static let done = "Done this cycle"
    static func doneDetail(_ points: Int) -> String { "\(points) points" }
    static let loading = "Loading your numbers"
    static let mine = "Your open issues"
    static let mineTable = "Your open issues, most pressing first"
    static let mineEmptyTitle = "Nothing is assigned to you"
    static let mineEmptyBody = "Pick something up from the backlog, or enjoy it while it lasts."
    static let mineEmptyAction = "Browse the backlog"
    static let seeAll = "See all in Issues"
    static let cycle = "This cycle"
    static func cycleProgress(_ done: Int, _ total: Int) -> String {
      "\(done) of \(total) issues done"
    }
    static let cycleLink = "Open the cycle"
    static let activity = "Recent activity on your issues"
    static let activityEmpty = "Nothing has happened on your issues yet."
    static func activityLine(_ id: String, _ what: String) -> String { "\(id): \(what)" }
  }

  enum IssueList {
    static let title = "Issues"
    static func description(_ project: String?) -> String {
      project.map { "Every issue in \($0)." } ?? "Every issue in every project."
    }
    static let table = "Issues"
    static let search = "Search by key, title or label"
    static let searchLabel = "Search issues"
    static let project = "Project"
    static let anyProject = "Any project"
    static let status = "Status"
    static let anyStatus = "Any status"
    static let open = "Open"
    static let priority = "Priority"
    static let anyPriority = "Any priority"
    static let assignee = "Assignee"
    static let anyone = "Anyone"
    static let me = "Me"
    static let unassigned = "Unassigned"
    static let label = "Label"
    static let anyLabel = "Any label"
    static let cycle = "Cycle"
    static let anyCycle = "Any cycle"
    static let due = "Due"
    static let anyDue = "Any due date"
    static let overdue = "Overdue"
    static let week = "In the next 7 days"
    static let noDue = "No due date"
    static let sort = "Sort"
    static let clear = "Clear filters"
    static func count(shown: Int, total: Int?) -> String {
      guard let total, total != shown else { return issues(shown) }
      return "\(shown) of \(issues(total))"
    }
    static let keyColumn = "Key"
    static let titleColumn = "Title"
    static let statusColumn = "Status"
    static let priorityColumn = "Priority"
    static let assigneeColumn = "Assignee"
    static let estimateColumn = "Points"
    static let dueColumn = "Due"
    static let updatedColumn = "Updated"
    static func selectRow(_ id: String) -> String { "Select \(id)" }
    static func selected(_ count: Int) -> String { "\(count) selected" }
    static let bulkStatus = "Status"
    static let bulkAssign = "Assign"
    static let bulkPriority = "Priority"
    static let bulkCycle = "Cycle"
    static let bulkLabels = "Labels"
    static let bulkDelete = "Delete"
    static let emptyTitle = "No issue matches these filters"
    static let emptyBody = "Loosen a filter, or clear them all to see every issue."
    static let emptyAction = "Clear filters"
    static let noneTitle = "No issues yet"
    static let noneBody = "Write the first one. It takes a title and nothing else."
    static let pagination = "Pages of issues"
    static let sortKeys: [(SortKey, String)] = [
      (.updated, "Last updated"), (.priority, "Priority"), (.status, "Status"),
      (.due, "Due date"), (.id, "Key"), (.title, "Title"), (.assignee, "Assignee"),
      (.estimate, "Points"),
    ]
    static let ascending = "Ascending"
    static let descending = "Descending"
  }

  enum Views {
    static let menu = "View"
    static func current(_ name: String) -> String { "View: \(name)" }
    static let changed = "Filters not saved"
    static let save = "Save as a view…"
    static func update(_ name: String) -> String { "Update \u{201C}\(name)\u{201D}" }
    static let rename = "Rename…"
    static let delete = "Delete view"
    static let saveTitle = "Save these filters as a view"
    static let saveBody = "A view keeps the filters and the sort. It shows in this menu."
    static let renameTitle = "Rename this view"
    static let name = "Name"
    static let namePlaceholder = "Bugs waiting on me"
    static let nameRequired = "Give the view a name"
    static let nameTaken = "Another view has this name"
    static let saveAction = "Save view"
    static let renameAction = "Rename"
    static let cancel = "Cancel"
    static func deleteTitle(_ name: String) -> String { "Delete the view \u{201C}\(name)\u{201D}?" }
    static let deleteBody = "The issues stay. Only the saved filters go."
    static let deleteConfirm = "Delete view"
    static let saved = "Saved views"
  }

  enum IssuePage {
    static let notFoundTitle = "No issue at this address"
    static let notFoundBody = "It may have been deleted, or the key may be mistyped."
    static let notFoundAction = "See all issues"
    static func failed(_ id: String) -> String { "\(id) could not be loaded" }
    static let failedBody = "The request timed out. Nothing was lost."
    static let titleLabel = "Title"
    static let more = "More actions"
    static let description = "Description"
    static let noDescription = "No description yet."
    static let addDescription = "Add a description"
    static let editDescription = "Edit description"
    static let save = "Save"
    static let cancel = "Cancel"
    static let subIssues = "Sub-issues"
    static func subProgress(_ done: Int, _ total: Int) -> String { "\(done) of \(total) done" }
    static func subDone(_ id: String, _ title: String) -> String { "\(id) is done: \(title)" }
    static let addSub = "Add a sub-issue"
    static let addSubPlaceholder = "Title of the sub-issue"
    static let addSubAction = "Add"
    static let subOf = "Sub-issue of"
    static let comments = "Comments"
    static let activity = "Activity"
    static let details = "Details"
    static let fieldsNote = "Each change saves at once."
    static let status = "Status"
    static let priority = "Priority"
    static let assignee = "Assignee"
    static let labels = "Labels"
    static let labelsPlaceholder = "Add a label"
    static let labelsHint = "Press return after each label. Labels are lower case, with dashes for spaces."
    static let estimate = "Estimate"
    static let due = "Due date"
    static let cycle = "Cycle"
    static let component = "Component"
    static let parent = "Parent issue"
    static let project = "Project"
    static let reporter = "Reporter"
    static let created = "Created"
    static let updated = "Updated"
    static let completed = "Completed"
    static func copyOf(_ title: String) -> String { "\(title) (copy)" }
    static func duplicated(_ id: String) -> String { "Duplicated as \(id)" }
    static func subAdded(_ id: String) -> String { "\(id) added as a sub-issue" }
    static let duplicate = "Duplicate"
    static let delete = "Delete…"
    static let openParent = "Open the parent issue"
  }

  enum Comments {
    static func label(_ id: String) -> String { "Comments on \(id)" }
    static let none = "No comments yet. Start the thread."
    static let field = "Add a comment"
    static let placeholder = "Write a comment. Type @ and a first name to mention a teammate."
    static let submit = "Comment"
    static let reply = "Reply"
    static func replyTo(_ name: String) -> String { "Reply to \(name)" }
    static let replyPlaceholder = "Write a reply"
    static let cancel = "Cancel"
    static let edit = "Edit"
    static let editTitle = "Edit your comment"
    static let saveEdit = "Save"
    static let delete = "Delete"
    static func actions(_ name: String) -> String { "Actions for the comment by \(name)" }
    static let deleteTitle = "Delete this comment?"
    static let deleteBody = "Its replies go with it."
    static let deleteConfirm = "Delete comment"
    static let deleteCancel = "Keep"
  }

  enum History {
    static func label(_ id: String) -> String { "History of \(id)" }
    static func created(_ name: String) -> String { "\(name) created the issue" }
    static func commented(_ name: String) -> String { "\(name) commented" }
    static func changed(_ name: String, _ field: String) -> String {
      "\(name) changed the \(field)"
    }
    static func set(_ name: String, _ field: String) -> String { "\(name) set the \(field)" }
    static func cleared(_ name: String, _ field: String) -> String {
      "\(name) cleared the \(field)"
    }
    static func edited(_ name: String, _ field: String) -> String {
      "\(name) edited the \(field)"
    }
    static func fromTo(_ from: String, _ to: String) -> String { "\(from) → \(to)" }
    static let someone = "Someone"
  }

  enum Board {
    static let title = "Board"
    static let description = "One project’s issues by status. Move a card from its menu."
    static let project = "Project"
    static let column = "Column"
    static func columnLabel(_ status: Status, _ count: Int) -> String {
      "\(Words.status(status)), \(issues(count))"
    }
    static let emptyColumnTitle = "Nothing here"
    static let emptyColumnBody = "Move a card here from its menu, or write a new issue."
    static let emptyTitle = "This project has no issues yet"
    static let emptyBody = "The board fills in as soon as the first issue is written."
    static let emptyAction = "Write the first issue"
    static func cardLabel(_ id: String, _ title: String) -> String { "\(id): \(title)" }
    static func actionsFor(_ id: String) -> String { "Actions for \(id)" }
    static let moveTo = "Move to"
    static func moreDone(_ count: Int) -> String { "\(count) older finished issues are in Issues" }
    static func more(_ count: Int) -> String { "\(count) more in Issues" }
    static func addTo(_ status: Status) -> String { "New issue in \(Words.status(status))" }
    static func title(_ project: String) -> String { "\(project): Board" }
    static let empty = "Nothing here yet."
  }

  enum Cycles {
    static let title = "Cycles"
    static let description = "Two weeks at a time, across every project."
    static let list = "Cycles"
    static func phase(_ phase: CyclePhase) -> String {
      switch phase {
      case .past: "Finished"
      case .current: "Current"
      case .next: "Next"
      }
    }
    static func summary(_ done: Int, _ total: Int) -> String { "\(done) of \(total) done" }
    static func progress(_ name: String) -> String { "Progress of \(name)" }
    static let dates = "Dates"
    static let scope = "Scope"
    static func scopeValue(_ count: Int, _ points: Int) -> String {
      "\(issues(count)), \(points) points"
    }
    static let done = "Done"
    static let left = "Time left"
    static func leftValue(_ days: Int) -> String { days == 1 ? "1 day" : "\(days) days" }
    static let ended = "Ended"
    static let starts = "Not started"
    static let burn = "Issues done, day by day"
    static let burnDone = "Done"
    static let burnIdeal = "Even pace"
    static let burnAxis = "Issues"
    static let issuesTitle = "Issues in this cycle"
    static let noIssuesTitle = "Nothing is planned for this cycle"
    static let noIssuesBody =
      "Move issues here from their Cycle field, or from the issue list’s bulk actions."
    static let openInIssues = "Open in Issues"
    static func moveOpen(_ name: String) -> String { "Move unfinished to \(name)" }
    static func moved(_ count: Int, _ name: String) -> String {
      "\(issues(count)) moved to \(name)"
    }
    static func table(_ name: String) -> String { "Issues in \(name)" }
    static let notFound = "No cycle at this address."
  }

  enum Projects {
    static let title = "Projects"
    static let description = "What Fernhill is building."
    static func lead(_ name: String) -> String { "Led by \(name)" }
    static func members(_ name: String) -> String { "People in \(name)" }
    static func progress(_ name: String) -> String { "\(name): share of issues done" }
    static func open(_ count: Int) -> String { "\(count) open" }
    static func done(_ count: Int) -> String { "\(count) done" }
    static let none = "No issues yet"
    static let team = "Team"
    static let cycles = "Cycles"
  }

  enum ProjectPage {
    static let notFoundTitle = "No project at this address"
    static let notFoundBody = "It may have been renamed."
    static let notFoundAction = "See all projects"
    static let board = "Board"
    static let issues = "Issues"
    static let open = "Open issues"
    static func openDetail(_ points: Int) -> String { "\(points) points" }
    static let done = "Done in 30 days"
    static func doneDelta(_ count: Int) -> String { "\(count) in the 30 days before" }
    static let lead = "Median time to done"
    static func leadValue(_ days: Double) -> String {
      let rounded = days.rounded() == days ? String(Int(days)) : String(format: "%.1f", days)
      return days == 1 ? "1 day" : "\(rounded) days"
    }
    static let leadNone = "No data"
    static let leadDetail = "Issues finished in 90 days"
    static let overdue = "Overdue"
    static let overdueDetail = "Open and past their due date"
    static let loading = "Loading the project’s numbers"
    static let flow = "Written and finished, by week"
    static let flowCreated = "Written"
    static let flowCompleted = "Finished"
    static let flowAxis = "Issues"
    static let status = "Open work by status"
    static let statusCentre = "open"
    static let load = "Open points by person"
    static let loadSeries = "Points"
    static let recent = "Latest changes"
    static func recentLabel(_ name: String) -> String { "Latest changes in \(name)" }
    static let recentEmpty = "Nothing has changed yet."
    static let emptyTitle = "This project is just starting"
    static let emptyBody = "Its charts fill in when the first issues are written."
    static let emptyAction = "Write the first issue"
    static let people = "People"
    static let about = "About"
    static let started = "Started"
    static let leadTerm = "Lead"
    static let key = "Key"
  }

  enum Team {
    static let title = "Team"
    static let description = "Twelve people in four teams, and what each is carrying."
    static func load(_ name: String) -> String { "\(name)’s open points" }
    static func loadText(_ points: Int, _ open: Int) -> String {
      "\(points) points across \(issues(open))"
    }
    static func named(_ name: String) -> String { "\(name) (you)" }
    static let role = "Role"
    static let team = "Team"
    static let place = "Based in"
    static let email = "Email"
    static let projects = "Projects"
    static let open = "Open issues"
    static let review = "In review"
    static let overdue = "Overdue"
    static let theirIssues = "Their open issues"
    static func seeIssues(_ name: String) -> String { "See \(name)’s issues" }
    static let nothing = "Nothing is assigned right now."
    static let filter = "Team"
    static let everyone = "Everyone"
    static func profile(_ name: String) -> String { "Profile of \(name)" }
    static let close = "Close profile"
  }

  enum Inbox {
    static let title = "Inbox"
    static func description(_ unread: Int) -> String {
      unread == 0 ? "You are all caught up." : "\(unread) unread."
    }
    static let list = "Notifications"
    static let zeroTitle = "Inbox zero"
    static let zeroBody = "New mentions, assignments and replies will land here."
    static let markAllRead = "Mark all read"
    static let markRead = "Mark read"
    static let markUnread = "Mark unread"
    static let archive = "Archive"
    static let openIssue = "Open the issue"
    static let filter = "Show"
    static let all = "All"
    static let unreadOnly = "Unread"
    static let noUnreadTitle = "Nothing unread"
    static let noUnreadBody = "Everything here has been read. Show all to see it again."
    static let showAll = "Show all"
    static func kind(_ kind: Notice.Kind) -> String {
      switch kind {
      case .assigned: "Assigned"
      case .mentioned: "Mention"
      case .commented: "Comment"
      case .status: "Status"
      }
    }
    static func line(_ actor: String, _ summary: String) -> String { "\(actor) \(summary)" }
    static let unread = "Unread"
    static let kindColumn = "Kind"
    static let whenColumn = "When"
  }

  enum Settings {
    static let title = "Settings"
    static let description = "Each change applies at once."
    static let profile = "Profile"
    static let name = "Name"
    static let role = "Role"
    static let email = "Email"
    static let appearance = "Appearance"
    static let theme = "Theme"
    static let themeHelp = "Each theme brings its own colour, type and shape."
    static let mode = "Mode"
    static let modes = ["System", "Light", "Dark"]
    static let density = "Density"
    static let densityHelp = "How much room rows and controls take."
    static let densities = ["Theme’s own", "Compact", "Standard", "Comfortable"]
    static let preferences = "Preferences"
    static let startPage = "Start page"
    static let startPageHelp = "Where Cairn opens after you sign in."
    static let perPage = "Rows on a page"
    static let perPageHelp = "How many issues a page of a list holds."
    static let notifications = "Notifications"
    static let notifyAssigned = "When an issue is assigned to me"
    static let notifyMentions = "When someone mentions me"
    static let notifyStatus = "When one of my issues changes status"
    static let data = "Demo data"
    static let reset = "Reset the demo data"
    static let resetHelp = "Puts every issue, view and notification back to how it started."
    static let resetAction = "Reset"
    static let resetTitle = "Reset the demo data?"
    static let resetBody =
      "Everything you created, changed or deleted goes back to the seeded state."
    static let resetConfirm = "Reset everything"
    static let resetCancel = "Keep my changes"
    static let account = "Account"
    static let signOut = "Sign out"
    static func signOutHelp(_ name: String) -> String { "Signed in as \(name)." }
    static let signOutTitle = "Sign out of Cairn?"
    static let signOutBody = "Your changes stay on this phone."
    static let signOutConfirm = "Sign out"
    static let signOutCancel = "Stay"
  }

  /// The failed state's words when a launch holds every screen failed.
  static let failure = "This did not load. Nothing was lost."
}
