// Every word a person reads in Cairn on Android, in one place. They are the web
// app's words (`apps/tracker/src/words.ts`), with the ones a phone needs and the
// web does not, and without the keyboard's.

package dev.polymorph.examples.cairn

import java.time.LocalDate
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale

object Words {
    const val PRODUCT = "Cairn"
    const val TAGLINE = "Issue tracking for teams who would rather be building."
    const val WORKSPACE = "Fernhill Labs"

    fun issues(count: Int): String = if (count == 1) "1 issue" else "$count issues"

    /** One issue by its key, or several by their count. */
    fun which(ids: List<String>): String = if (ids.size == 1) ids.first() else issues(ids.size)

    fun status(status: Status): String = when (status) {
        Status.Backlog -> "Backlog"
        Status.Todo -> "Todo"
        Status.InProgress -> "In progress"
        Status.InReview -> "In review"
        Status.Done -> "Done"
        Status.Cancelled -> "Cancelled"
    }

    fun priority(priority: Priority): String = when (priority) {
        Priority.Urgent -> "Urgent"
        Priority.High -> "High"
        Priority.Medium -> "Medium"
        Priority.Low -> "Low"
        Priority.None -> "None"
    }

    /* Dates -------------------------------------------------------------------- */

    private val dayMonth = DateTimeFormatter.ofPattern("d MMM", Locale.UK)
    private val dayMonthYear = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.UK)
    private val weekday = DateTimeFormatter.ofPattern("EEE d MMM", Locale.UK)

    /** `9 Dec`, with the year when it is not this year's. */
    fun day(date: LocalDate, today: LocalDate): String =
        date.format(if (date.year == today.year) dayMonth else dayMonthYear)

    /** `Wed 9 Dec`. */
    fun weekday(date: LocalDate): String = date.format(weekday)

    fun moment(moment: LocalDateTime, today: LocalDate): String = day(moment.toLocalDate(), today)

    private val clock = DateTimeFormatter.ofPattern("HH:mm", Locale.UK)

    /** When something happened: "Today, 10:42", "Yesterday, 09:15", or the day. */
    fun whenAt(moment: LocalDateTime, today: LocalDate): String = when (moment.toLocalDate()) {
        today -> "Today, ${moment.format(clock)}"
        today.minusDays(1) -> "Yesterday, ${moment.format(clock)}"
        else -> day(moment.toLocalDate(), today)
    }

    /** A due day as a person reads it beside today. */
    fun due(date: LocalDate, today: LocalDate): String = when (date) {
        today -> "Due today"
        today.plusDays(1) -> "Due tomorrow"
        today.minusDays(1) -> "Due yesterday"
        else -> "Due ${day(date, today)}"
    }

    /** `1 Dec – 14 Dec`. */
    fun span(start: LocalDate, end: LocalDate, today: LocalDate): String = "${day(start, today)} – ${day(end, today)}"

    object Nav {
        const val MY_WORK = "My work"
        const val ISSUES = "Issues"
        const val INBOX = "Inbox"
        const val PROJECTS = "Projects"
        const val MORE = "More"
        const val BOARD = "Board"
        const val CYCLES = "Cycles"
        const val TEAM = "Team"
        const val SETTINGS = "Settings"
        fun unread(count: Int): String = if (count == 1) "1 unread" else "$count unread"
    }

    object Undo {
        const val ACTION = "Undo"
        fun undone(label: String): String = "Undone: $label"
    }

    object Said {
        fun status(ids: List<String>, status: String) = "${which(ids)} moved to $status"
        fun priority(ids: List<String>, priority: String) = "${which(ids)} set to $priority"
        fun assigned(ids: List<String>, name: String) = "${which(ids)} assigned to $name"
        fun unassigned(ids: List<String>) = "${which(ids)} unassigned"
        fun cycle(ids: List<String>, cycle: String) = "${which(ids)} moved to $cycle"
        fun noCycle(ids: List<String>) = "${which(ids)} taken out of its cycle"
        fun labels(ids: List<String>) = "Labels added to ${which(ids)}"
        fun field(id: String, field: String) = "$id: $field changed"
        fun deleted(ids: List<String>) = if (ids.size == 1) "${ids.first()} deleted" else "${issues(ids.size)} deleted"
        fun created(id: String) = "$id created"
        const val OPEN_CREATED = "Open"
        fun viewSaved(name: String) = "View \"$name\" saved"
        fun viewUpdated(name: String) = "View \"$name\" updated"
        fun viewRenamed(name: String) = "View renamed to \"$name\""
        fun viewDeleted(name: String) = "View \"$name\" deleted"
        const val COMMENT_POSTED = "Comment posted"
        const val REPLY_POSTED = "Reply posted"
        const val COMMENT_SAVED = "Comment saved"
        const val COMMENT_DELETED = "Comment deleted"
        fun mentioned(names: String) = "$names will be notified"
        fun archived(count: Int) = if (count == 1) "Notification archived" else "$count notifications archived"
        const val RESET = "The demo data is back to how it started"
        const val RENAMED = "Name changed"
        fun duplicated(id: String) = "Duplicated as $id"
        fun subAdded(id: String) = "$id added as a sub-issue"
        const val READ_ALL = "Everything is marked read"
        fun moved(count: Int, name: String) = "${issues(count)} moved to $name"
    }

    object IssueMenu {
        const val STATUS = "Status"
        const val PRIORITY = "Priority"
        const val ASSIGN = "Assign to"
        const val CYCLE = "Cycle"
        const val NO_ONE = "No one"
        const val ME = "Me"
        const val NO_CYCLE = "No cycle"
        const val ADD_LABELS = "Add labels…"
        const val DUPLICATE = "Duplicate"
        const val DELETE = "Delete…"
        fun actionsFor(id: String) = "Actions for $id"
        fun moveTo(status: String) = "Move to $status"
    }

    object DeleteDialog {
        fun title(ids: List<String>) = if (ids.size == 1) "Delete ${ids.first()}?" else "Delete ${issues(ids.size)}?"
        fun body(count: Int) = if (count == 1) {
            "Its comments and history go with it. You can undo this until your next change."
        } else {
            "Their comments and history go with them. You can undo this until your next change."
        }
        fun confirm(count: Int) = if (count == 1) "Delete issue" else "Delete ${issues(count)}"
        const val CANCEL = "Keep"
    }

    object LabelsDialog {
        fun title(ids: List<String>) = "Add labels to ${which(ids)}"
        const val BODY = "The labels are added to what each issue already has."
        const val FIELD = "Labels"
        const val CONFIRM = "Add labels"
        const val CANCEL = "Cancel"
    }

    object Person {
        const val UNASSIGNED = "Unassigned"
        fun openIssues(count: Int) = if (count == 1) "1 open issue" else "$count open issues"
    }

    object Create {
        const val BUTTON = "New issue"
        const val MENU_LABEL = "More ways to start an issue"
        const val BUG = "Bug report"
        const val FEATURE = "Feature request"
        const val TITLE = "New issue"
        const val BUG_TITLE = "New bug report"
        const val FEATURE_TITLE = "New feature request"
        const val DESCRIPTION = "Describe the work, then say who, when and where it belongs."
        const val F_TITLE = "Title"
        const val F_TITLE_PLACEHOLDER = "What needs doing?"
        const val F_PROJECT = "Project"
        const val F_PROJECT_PLACEHOLDER = "Choose a project"
        const val F_STATUS = "Status"
        const val F_PRIORITY = "Priority"
        const val F_ASSIGNEE = "Assignee"
        const val F_ASSIGNEE_PLACEHOLDER = "No one yet"
        const val F_DESCRIPTION = "Description"
        const val F_DESCRIPTION_HINT = "Type @ and a first name to mention someone, and an issue's key to link it."
        const val F_LABELS = "Labels"
        const val F_LABELS_HINT = "Type a label and press Enter."
        const val F_ESTIMATE = "Estimate"
        const val F_ESTIMATE_SUFFIX = "points"
        const val F_DUE = "Due date"
        const val F_CYCLE = "Cycle"
        const val F_COMPONENT = "Component"
        const val F_COMPONENT_TREE = "Components"
        const val NO_CYCLE = "No cycle"
        const val NO_COMPONENT = "No component"
        const val NO_PEOPLE = "No one matches"
        const val ERRORS = "The issue cannot be created yet"
        const val E_TITLE = "Give the issue a title"
        const val E_TITLE_LONG = "Keep the title under 140 characters"
        const val E_PROJECT = "Choose a project"
        const val E_DUE = "The due date has already passed"
        const val SUBMIT = "Create issue"
        const val DISCARD = "Discard"
        const val DISCARD_TITLE = "Discard this issue?"
        const val DISCARD_BODY = "What you have written will be lost."
        const val DISCARD_CONFIRM = "Discard"
        const val DISCARD_CANCEL = "Keep writing"
        const val BACK = "Back"
        const val RESTORED = "This is the draft you left earlier."
        const val CHOOSE_PROJECT_FIRST = "Choose a project to pick its components."

        object Bug {
            const val WHAT = "What happens"
            const val WHAT_BODY = "Say what you saw."
            const val EXPECTED = "What should happen"
            const val EXPECTED_BODY = "Say what you expected instead."
            const val STEPS = "Steps to reproduce"
            const val STEP_1 = "First step"
            const val STEP_2 = "Second step"
        }

        object Feature {
            const val WHY = "Why"
            const val WHY_BODY = "Who needs this, and what can they not do today?"
            const val SCOPE = "Scope"
            const val SCOPE_1 = "The first thing it must do"
            const val DONE = "Done when"
            const val DONE_1 = "How we will know it works"
        }
    }

    object SignIn {
        const val TITLE = "Welcome to Cairn"
        const val DESCRIPTION = "Choose who to be. These are stand-in accounts: nothing is sent anywhere."
        const val ACCOUNTS = "Account"
        fun continueAs(name: String) = "Continue as $name"
        const val FOOTER = "Fernhill Labs is a made-up company. Its issues are not."
        const val ART = "A cairn of five flat stones beside a path that climbs a hill"
    }

    object MyWork {
        fun title(name: String) = "Good to see you, $name"
        fun description(cycle: String, days: Int) = when (days) {
            0 -> "$cycle ends today."
            1 -> "$cycle ends tomorrow."
            else -> "$cycle has $days days left."
        }
        const val NO_CYCLE = "No cycle is running."
        const val OPEN = "Assigned to you"
        fun openDetail(points: Int) = "$points points open"
        const val DUE = "Due this week"
        fun overdue(count: Int) = if (count == 0) "Nothing overdue" else "$count overdue"
        const val REVIEW = "In review"
        const val REVIEW_DETAIL = "Waiting on a reviewer"
        const val DONE = "Done this cycle"
        fun doneDetail(points: Int) = "$points points"
        const val LOADING = "Loading your numbers"
        const val MINE = "Your open issues"
        const val MINE_EMPTY_TITLE = "Nothing is assigned to you"
        const val MINE_EMPTY_BODY = "Pick something up from the backlog, or enjoy it while it lasts."
        const val MINE_EMPTY_ACTION = "Browse the backlog"
        const val SEE_ALL = "See all in Issues"
        const val CYCLE = "This cycle"
        fun cycleProgress(done: Int, total: Int) = "$done of $total issues done"
        const val CYCLE_LINK = "Open the cycle"
        const val ACTIVITY = "Recent activity on your issues"
        const val ACTIVITY_EMPTY = "Nothing has happened on your issues yet."
        const val NEW_ISSUE = "New issue"
        fun more(count: Int) = "$count more in Issues"
    }

    object Issues {
        const val TITLE = "Issues"
        fun description(project: String?) = if (project == null) "Every issue in every project." else "Every issue in $project."
        const val TABLE = "Issues"
        const val SEARCH = "Search by key, title or label"
        const val PROJECT = "Project"
        const val ANY_PROJECT = "Any project"
        const val STATUS = "Status"
        const val ANY_STATUS = "Any status"
        const val OPEN = "Open"
        const val PRIORITY = "Priority"
        const val ANY_PRIORITY = "Any priority"
        const val ASSIGNEE = "Assignee"
        const val ANYONE = "Anyone"
        const val ME = "Me"
        const val UNASSIGNED = "Unassigned"
        const val LABEL = "Label"
        const val ANY_LABEL = "Any label"
        const val CYCLE = "Cycle"
        const val ANY_CYCLE = "Any cycle"
        const val DUE = "Due"
        const val ANY_DUE = "Any due date"
        const val OVERDUE = "Overdue"
        const val WEEK = "In the next 7 days"
        const val NO_DUE = "No due date"
        const val NO_DATE = "None"
        const val CLEAR = "Clear filters"
        const val FOLD = "Filters"
        fun count(shown: Int, total: Int) = if (total == shown) issues(shown) else "$shown of ${issues(total)}"
        const val SORT = "Sort"
        fun sortBy(key: SortKey) = when (key) {
            SortKey.Id -> "Key"
            SortKey.Title -> "Title"
            SortKey.Status -> "Status"
            SortKey.Priority -> "Priority"
            SortKey.Assignee -> "Assignee"
            SortKey.Estimate -> "Points"
            SortKey.Due -> "Due date"
            SortKey.Updated -> "Last updated"
        }
        const val ASCENDING = "Ascending"
        const val DESCENDING = "Descending"
        const val DIRECTION = "Order"
        const val COL_ID = "Key"
        const val COL_TITLE = "Title"
        const val COL_STATUS = "Status"
        const val COL_PRIORITY = "Priority"
        const val COL_ASSIGNEE = "Assignee"
        const val COL_DUE = "Due"
        fun selected(count: Int) = "$count selected"
        const val SELECT_ALL = "Select every issue on this page"
        const val SELECT_ONE = "Select this issue"
        fun selectRow(id: String) = "Select $id"
        const val BULK_STATUS = "Status"
        const val BULK_ASSIGN = "Assign"
        const val BULK_PRIORITY = "Priority"
        const val BULK_MORE = "More"
        const val BULK_CYCLE = "Move to cycle"
        const val BULK_LABELS = "Add labels"
        const val BULK_DELETE = "Delete"
        const val EMPTY_TITLE = "No issue matches these filters"
        const val EMPTY_BODY = "Loosen a filter, or clear them all to see every issue."
        const val NONE_TITLE = "No issues yet"
        const val NONE_BODY = "Write the first one. It takes a title and nothing else."
        const val PAGES = "Pages of issues"
        const val PREVIOUS = "Previous page"
        const val NEXT = "Next page"
        fun page(page: Int) = "Page $page"
        fun range(from: Int, to: Int, total: Int) = "$from to $to of $total"
        fun due(date: String) = "Due $date"
        fun subIssues(count: Int) = if (count == 1) "1 sub-issue" else "$count sub-issues"
    }

    object Views {
        const val LABEL = "View"
        const val NONE = "All issues"
        const val CHANGED = "Filters not saved"
        const val MENU = "View actions"
        const val SAVE = "Save as a view…"
        fun update(name: String) = "Update \"$name\""
        const val RENAME = "Rename view…"
        const val DELETE = "Delete view"
        const val SAVE_TITLE = "Save these filters as a view"
        const val SAVE_BODY = "A view keeps the filters and the sort. It shows in the View choice and under More."
        const val RENAME_TITLE = "Rename this view"
        const val NAME = "Name"
        const val NAME_PLACEHOLDER = "Bugs waiting on me"
        const val NAME_REQUIRED = "Give the view a name"
        const val NAME_TAKEN = "Another view has this name"
        const val SAVE_ACTION = "Save view"
        const val RENAME_ACTION = "Rename"
        const val CANCEL = "Cancel"
        fun deleteTitle(name: String) = "Delete the view \"$name\"?"
        const val DELETE_BODY = "The issues stay. Only the saved filters go."
        const val DELETE_CONFIRM = "Delete view"
        const val TITLE = "Saved views"
    }

    object Issue {
        const val BACK = "Back"
        const val NOT_FOUND_TITLE = "No issue with this key"
        const val NOT_FOUND_BODY = "It may have been deleted, or the key may be mistyped."
        const val NOT_FOUND_ACTION = "See all issues"
        fun failed(id: String) = "$id could not be loaded. The request timed out. Nothing was lost."
        const val TITLE_LABEL = "Title"
        const val PREVIOUS = "Previous issue"
        const val NEXT = "Next issue"
        fun position(at: Int, total: Int) = "$at of $total"
        const val MORE = "More actions"
        const val DESCRIPTION = "Description"
        const val NO_DESCRIPTION = "No description yet."
        const val ADD_DESCRIPTION = "Add a description"
        const val EDIT_DESCRIPTION = "Edit description"
        const val SAVE = "Save"
        const val CANCEL = "Cancel"
        const val SUB_ISSUES = "Sub-issues"
        fun subProgress(done: Int, total: Int) = "$done of $total done"
        fun subDone(id: String, title: String) = "$id $title"
        const val ADD_SUB = "Add a sub-issue"
        const val ADD_SUB_PLACEHOLDER = "Title of the sub-issue"
        const val ADD_SUB_ACTION = "Add"
        const val SUB_OF = "Sub-issue of"
        const val COMMENTS = "Comments"
        const val ACTIVITY = "Activity"
        const val DETAILS = "Details"
        const val OVERVIEW = "Overview"
        fun points(count: Int) = if (count == 1) "1 point" else "$count points"
        const val STATUS = "Status"
        const val PRIORITY = "Priority"
        const val ASSIGNEE = "Assignee"
        const val ASSIGNEE_PLACEHOLDER = "No one"
        const val LABELS = "Labels"
        const val LABELS_PLACEHOLDER = "Add a label"
        const val ESTIMATE = "Estimate"
        const val DUE = "Due date"
        const val CYCLE = "Cycle"
        const val COMPONENT = "Component"
        const val PARENT = "Parent issue"
        const val PROJECT = "Project"
        const val REPORTER = "Reporter"
        const val CREATED = "Created"
        const val UPDATED = "Updated"
        const val COMPLETED = "Completed"
        fun copyOf(title: String) = "$title (copy)"
        const val FIELDS_NOTE = "Each change saves at once."
        const val NO_PARENT = "None"
        fun labelsInUse(labels: String) = "In use: $labels"
        const val OPEN_PARENT = "Open the parent issue"
    }

    object Comments {
        fun label(id: String) = "Comments on $id"
        const val NONE = "No comments yet. Start the thread."
        const val FIELD = "Add a comment"
        const val PLACEHOLDER = "Write a comment. @ and a first name mentions a teammate, an issue's key links it."
        const val SUBMIT = "Comment"
        const val REPLY = "Reply"
        fun replyTo(name: String) = "Reply to $name"
        const val REPLY_PLACEHOLDER = "Write a reply"
        const val EDIT = "Edit"
        fun editTitle(name: String) = "Edit your comment"
        const val DELETE = "Delete"
        fun actions(name: String) = "Actions for the comment by $name"
        const val DELETE_TITLE = "Delete this comment?"
        const val DELETE_BODY = "Its replies go with it."
        const val DELETE_CONFIRM = "Delete comment"
        const val DELETE_CANCEL = "Keep"
        const val EDITED = "Edited"
        const val REPLIES = "Replies"
        const val WRITE_HINT = "Formatting: # heading, - list, **bold**, `code`."
    }

    object Activity {
        fun label(id: String) = "History of $id"
        fun created(name: String) = "$name created the issue"
        fun commented(name: String) = "$name commented"
        fun changed(name: String, field: String) = "$name changed the $field"
        fun set(name: String, field: String) = "$name set the $field"
        fun cleared(name: String, field: String) = "$name cleared the $field"
        fun edited(name: String, field: String) = "$name edited the $field"
        fun fromTo(from: String, to: String) = "$from → $to"
        const val SOMEONE = "Someone"
    }

    object Board {
        const val TITLE = "Board"
        const val DESCRIPTION = "One project's issues by status. Press and hold a card to move it."
        const val PROJECT = "Project"
        fun column(status: String, count: Int) = "$status, ${issues(count)}"
        const val EMPTY = "Nothing here"
        const val EMPTY_TITLE = "This project has no issues yet"
        const val EMPTY_BODY = "The board fills in as soon as the first issue is written."
        const val EMPTY_ACTION = "Write the first issue"
        fun addTo(status: String) = "New issue in $status"
        fun moreDone(count: Int) = "$count older finished issues are in Issues"
        fun actionsFor(id: String) = "Actions for $id"
        const val OPEN = "Open issue"
    }

    object Cycles {
        const val TITLE = "Cycles"
        const val DESCRIPTION = "Two weeks at a time, across every project."
        const val LIST = "Cycles"
        const val BACK = "Cycles"
        const val EMPTY_TITLE = "Choose a cycle"
        const val EMPTY_BODY = "Its progress, pace and issues show here."
        const val PAST = "Finished"
        const val CURRENT = "Current"
        const val NEXT = "Next"
        fun summary(done: Int, total: Int) = "$done of $total done"
        fun progress(name: String) = "Progress of $name"
        const val DATES = "Dates"
        const val SCOPE = "Scope"
        fun scopeValue(count: Int, points: Int) = "${issues(count)}, $points points"
        const val DONE = "Done"
        const val LEFT = "Time left"
        fun leftValue(days: Int) = if (days == 1) "1 day" else "$days days"
        const val ENDED = "Ended"
        const val STARTS = "Not started"
        const val BURN = "Issues done, day by day"
        const val BURN_DONE = "Done"
        const val BURN_IDEAL = "Even pace"
        const val ISSUES = "Issues in this cycle"
        const val NO_ISSUES_TITLE = "Nothing is planned for this cycle"
        const val NO_ISSUES_BODY = "Move issues here from their Cycle field, or from a list's bulk actions."
        const val OPEN_IN_ISSUES = "Open in Issues"
        fun moveOpen(name: String) = "Move unfinished to $name"
        const val DAY = "Day"
    }

    object Projects {
        const val TITLE = "Projects"
        const val DESCRIPTION = "What Fernhill is building."
        fun lead(name: String) = "Led by $name"
        fun progress(name: String) = "$name: share of issues done"
        fun open(count: Int) = "$count open"
        fun done(count: Int) = "$count done"
        const val NONE = "No issues yet"
        fun people(count: Int) = if (count == 1) "1 person" else "$count people"
        const val EMPTY_TITLE = "No projects yet"
        const val EMPTY_BODY = "Projects appear here when the workspace has them."
    }

    object Project {
        const val BACK = "Projects"
        const val NOT_FOUND_TITLE = "No project with this name"
        const val NOT_FOUND_BODY = "It may have been renamed."
        const val BOARD = "Board"
        const val ISSUES = "Issues"
        const val OPEN = "Open issues"
        fun openDetail(points: Int) = "$points points"
        const val DONE = "Done in 30 days"
        fun doneDelta(count: Int) = "$count in the 30 days before"
        const val LEAD = "Median time to done"
        fun leadValue(days: Double) = if (days == 1.0) "1 day" else "${trim(days)} days"
        const val LEAD_NONE = "No data"
        const val LEAD_DETAIL = "Issues finished in 90 days"
        const val OVERDUE = "Overdue"
        const val OVERDUE_DETAIL = "Open and past their due date"
        const val LOADING = "Loading the project's numbers"
        const val FLOW = "Written and finished, by week"
        const val FLOW_CREATED = "Written"
        const val FLOW_COMPLETED = "Finished"
        const val FLOW_AXIS = "Issues"
        const val WEEK = "Week of"
        const val PERSON = "Person"
        const val STATUS = "Open work by status"
        const val STATUS_CENTRE = "open"
        const val LOAD = "Open points by person"
        const val LOAD_SERIES = "Points"
        const val RECENT = "Latest changes"
        const val EMPTY_TITLE = "This project is just starting"
        const val EMPTY_BODY = "Its charts fill in when the first issues are written."
        const val EMPTY_ACTION = "Write the first issue"
        const val ABOUT = "About"
        const val STARTED = "Started"
        const val LEAD_TERM = "Lead"
        const val KEY = "Key"
        const val PEOPLE = "People"
        const val RECENT_EMPTY = "Nothing has changed yet."

        private fun trim(value: Double): String = if (value % 1.0 == 0.0) value.toInt().toString() else value.toString()
    }

    object Team {
        const val TITLE = "Team"
        const val DESCRIPTION = "Twelve people in four teams, and what each is carrying."
        fun load(name: String) = "$name's open points"
        fun loadText(points: Int, open: Int) = if (open == 0) "Nothing open" else "$points points across ${issues(open)}"
        fun named(name: String) = "$name (you)"
        const val CLOSE = "Close profile"
        const val ROLE = "Role"
        const val TEAM = "Team"
        const val PLACE = "Based in"
        const val EMAIL = "Email"
        const val PROJECTS = "Projects"
        const val OPEN = "Open issues"
        const val REVIEW = "In review"
        const val OVERDUE = "Overdue"
        const val THEIR_ISSUES = "Their open issues"
        fun seeIssues(name: String) = "See ${name.substringBefore(' ')}'s issues"
        const val NOTHING = "Nothing is assigned right now."
        const val TEAM_FILTER = "Team"
        const val EVERYONE = "Everyone"
        fun profileOf(name: String) = "Profile of $name"
        const val EMPTY_TITLE = "No one in this team"
        const val EMPTY_BODY = "Choose Everyone to see the whole of Fernhill."
    }

    object Inbox {
        const val TITLE = "Inbox"
        fun description(unread: Int) = if (unread == 0) "You are all caught up." else "$unread unread."
        const val LIST = "Notifications"
        const val BACK = "Inbox"
        const val EMPTY_TITLE = "Choose a notification"
        const val EMPTY_BODY = "The issue it is about opens here."
        const val ZERO_TITLE = "Inbox zero"
        const val ZERO_BODY = "New mentions, assignments and replies will land here."
        const val MARK_ALL_READ = "Mark all read"
        const val MARK_READ = "Mark read"
        const val MARK_UNREAD = "Mark unread"
        const val ARCHIVE = "Archive"
        const val OPEN_ISSUE = "Open the issue"
        const val UNREAD = "Unread"
        const val FILTER = "Show"
        const val ALL = "All"
        const val UNREAD_ONLY = "Unread"
        const val NO_UNREAD = "Nothing unread."
        const val LATEST = "Latest comment"
        const val NO_COMMENT = "No comments on this issue yet."
        const val GONE = "The issue this was about has been deleted."
        fun kind(kind: NotificationKind) = when (kind) {
            NotificationKind.Assigned -> "Assigned"
            NotificationKind.Mentioned -> "Mention"
            NotificationKind.Commented -> "Comment"
            NotificationKind.Status -> "Status"
        }
        fun line(actor: String, summary: String) = "$actor $summary"
        const val ABOUT = "About this issue"
        fun by(name: String) = "$name wrote"
    }

    object More {
        const val TITLE = "More"
        const val DESCRIPTION = "Everything else in Cairn."
        const val PLACES = "Places"
        const val CYCLES_DETAIL = "Two weeks at a time"
        const val TEAM_DETAIL = "Who is carrying what"
        const val SETTINGS_DETAIL = "Theme, preferences and the demo data"
        const val VIEWS = "Saved views"
        const val NO_VIEWS = "No saved views. Filter Issues and save the filters as a view."
    }

    object Settings {
        const val TITLE = "Settings"
        const val DESCRIPTION = "Each change applies at once."
        const val PROFILE = "Profile"
        const val NAME = "Name"
        const val ROLE = "Role"
        const val EMAIL = "Email"
        const val APPEARANCE = "Appearance"
        const val THEME = "Theme"
        const val THEME_HELP = "Each theme brings its own colour, type and shape."
        const val MODE = "Mode"
        const val MODE_SYSTEM = "System"
        const val MODE_LIGHT = "Light"
        const val MODE_DARK = "Dark"
        const val DENSITY = "Density"
        const val DENSITY_HELP = "How much room rows and controls take."
        const val DENSITY_THEME = "Theme's own"
        const val DENSITY_COMPACT = "Compact"
        const val DENSITY_STANDARD = "Standard"
        const val DENSITY_COMFORTABLE = "Comfortable"
        const val PREFERENCES = "Preferences"
        const val START_PAGE = "Start page"
        const val START_PAGE_HELP = "Where Cairn opens after you sign in."
        const val PER_PAGE = "Rows on a page"
        const val PER_PAGE_HELP = "How many issues a page of a list holds."
        const val NOTIFICATIONS = "Notifications"
        const val NOTIFY_ASSIGNED = "When an issue is assigned to me"
        const val NOTIFY_MENTIONS = "When someone mentions me"
        const val NOTIFY_STATUS = "When one of my issues changes status"
        const val DATA = "Demo data"
        const val RESET = "Reset the demo data"
        const val RESET_HELP = "Puts every issue, view and notification back to how it started."
        const val RESET_ACTION = "Reset"
        const val RESET_TITLE = "Reset the demo data?"
        const val RESET_BODY = "Everything you created, changed or deleted goes back to the seeded state."
        const val RESET_CONFIRM = "Reset everything"
        const val RESET_CANCEL = "Keep my changes"
        const val ACCOUNT = "Account"
        const val SIGN_OUT = "Sign out"
        fun signOutHelp(name: String) = "Signed in as $name."
        const val SIGN_OUT_TITLE = "Sign out of Cairn?"
        const val SIGN_OUT_BODY = "Your changes stay on this phone."
        const val SIGN_OUT_CONFIRM = "Sign out"
        const val SIGN_OUT_CANCEL = "Stay"
        const val NAME_LABEL = "Your name"
        const val NAME_REQUIRED = "Your name cannot be empty"
    }

    object Load {
        const val FAILED = "This did not load. Nothing was lost."
        const val NOT_FOUND = "Nothing at this address"
    }

    const val CLOSE = "Close"
}
