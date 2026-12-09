// Every word the app shows, in one place. They are the web app's words
// (`apps/wiki/src/words/`), with the ones about a keyboard, a mouse or a
// browser said the way a phone does it.

package dev.polymorph.examples.brindle

import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

object Words {
    private val locale: Locale = Locale.UK

    fun count(n: Int): String = String.format(locale, "%,d", n)

    /** A count with its noun: `1 page`, `12 pages`. */
    fun plural(n: Int, one: String, many: String = "${one}s"): String = "${count(n)} ${if (n == 1) one else many}"

    private val dayFormat = DateTimeFormatter.ofPattern("d MMM yyyy", locale)
    private val fullFormat = DateTimeFormatter.ofPattern("EEE d MMM yyyy, HH:mm", locale)
    private val monthFormat = DateTimeFormatter.ofPattern("MMMM yyyy", locale)

    /** `3 Dec 2026`. */
    fun day(at: Instant, zone: ZoneId = ZoneId.systemDefault()): String = dayFormat.format(at.atZone(zone))

    fun day(at: LocalDate): String = dayFormat.format(at)

    /** `Thu 3 Dec 2026, 14:05`. */
    fun full(at: Instant, zone: ZoneId = ZoneId.systemDefault()): String = fullFormat.format(at.atZone(zone))

    /** `March 2025`. */
    fun month(at: LocalDate): String = monthFormat.format(at)

    /** An instant said from now: `just now`, `5 minutes ago`, `3 hours ago`, `yesterday`, `4 days ago`, then the day. */
    fun ago(at: Instant, now: Instant): String {
        val minutes = Duration.between(at, now).toMinutes().coerceAtLeast(0)
        return when {
            minutes < 1 -> "just now"
            minutes < 60 -> "${plural(minutes.toInt(), "minute")} ago"
            minutes < 60 * 24 -> "${plural((minutes / 60).toInt(), "hour")} ago"
            minutes < 60 * 48 -> "yesterday"
            minutes < 60 * 24 * 14 -> "${minutes / (60 * 24)} days ago"
            else -> day(at)
        }
    }

    object Shell {
        const val PRODUCT = "Brindle"
        const val COMPANY = "Marlow Transit"
        const val HOME = "Home"
        const val SPACES = "Spaces"
        const val SEARCH = "Search"
        const val CHANGES = "Changes"
        const val MORE = "More"
        const val UNDO = "Undo"
        fun undone(label: String) = "Put back: $label"
        const val SIGNED_OUT = "Signed out"
        const val SOMEONE = "Someone who left"
    }

    /** The words of every filter bar: its clear control and the control its filters fold behind. */
    object Filters {
        const val CLEAR = "Clear the filters"
        const val FILTERS = "Filters"
    }

    object Load {
        const val FAILED = "This did not load. That is usually a moment’s trouble, so try once more."
        const val RETRY = "Try again"
    }

    object SignIn {
        const val TITLE = "Open the Marlow wiki"
        const val DESCRIPTION = "Brindle is where Marlow Transit writes things down. This is a demo, so pick who to be."
        const val CHOOSE = "Who are you today?"
        const val CONTINUE = "Open the wiki"
        fun full(role: String) = "$role. Follows pages, has drafts and open comment threads."
        fun lead(role: String) = "$role. Owns the support notes and has a draft in progress."
        fun fresh(role: String) = "$role. Joined this week, follows nothing yet."
        const val FOOTER = "Nothing here leaves your phone. Reset the demo data in Settings whenever you like."
        const val ART = "A drawing of pages in a tree, one of them open with lines of writing on it."
    }

    object Home {
        fun greeting(name: String, hour: Int) = when {
            hour < 12 -> "Good morning, $name"
            hour < 18 -> "Good afternoon, $name"
            else -> "Good evening, $name"
        }
        const val DESCRIPTION = "What changed while you were away, and the pages you keep close."
        const val NEW_PAGE = "New page"
        const val PAGES = "Pages"
        fun pagesNote(spaces: Int) = "across ${plural(spaces, "space")}"
        const val WEEK = "Changes this week"
        const val WEEK_NOTE = "Edits and new pages"
        const val COMMENTS = "Open comment threads"
        fun commentsNote(mine: Int) = if (mine == 0) "None on pages you follow" else "$mine on pages you follow"
        const val REVIEW = "Pages to check"
        fun reviewNote(months: Int) = "Not confirmed in ${Settings.months(months)}"
        const val CHANGED = "Recently changed"
        const val ALL_CHANGES = "See every change"
        const val CHANGED_EMPTY = "Nothing has changed in the wiki lately."
        fun created(name: String) = "$name wrote this page"
        fun edited(name: String, note: String) = "$name: $note"
        fun commented(name: String, words: String) = "$name commented: $words"
        fun resolved(name: String) = "$name resolved a comment thread"
        const val DRAFTS = "Your drafts"
        const val NEW_DRAFT = "A new page"
        const val UNTITLED = "Untitled page"
        fun saved(when_: String) = "Saved $when_"
        const val FOLLOWING = "Following"
        const val FOLLOWING_EMPTY_TITLE = "You follow nothing yet"
        const val FOLLOWING_EMPTY_BODY = "Follow a page and its changes are listed here. Start with the page you would be lost without."
        const val FOLLOWING_EMPTY_ACTION = "Browse the handbook"
        const val STARRED = "Starred"
        const val STARRED_EMPTY_TITLE = "No starred pages"
        const val STARRED_EMPTY_BODY = "Star a page to keep it one press away."
        const val SPACES = "Spaces"
        fun spacePages(count: Int) = if (count == 0) "No pages yet" else plural(count, "page")
        const val WELCOME = "New here? Start with these"
        const val WELCOME_BODY = "Three pages most people read in their first week."
        const val WELCOME_HIDE = "Hide these"
        fun updated(when_: String) = "Updated $when_"
    }

    object Spaces {
        const val TITLE = "Spaces"
        const val DESCRIPTION = "Each space is one subject with its own tree of pages."
        const val EMPTY_TITLE = "No spaces yet"
        const val EMPTY_BODY = "A space holds the pages about one subject."
        fun pages(count: Int) = if (count == 0) "No pages yet" else plural(count, "page")
    }

    object Space {
        const val BACK = "Back to the tree"
        fun treeLabel(space: String) = "The pages of $space"
        const val NEW_PAGE = "New page"
        const val NONE_TITLE = "Pick a page"
        const val NONE_BODY = "Choose a page in the tree to see what it holds, move it or open it."
        const val EMPTY_TITLE = "This space has no pages yet"
        const val EMPTY_BODY = "A space starts with one page. Write the first, or begin from a template."
        const val EMPTY_ACTION = "Write the first page"
        const val EMPTY_TEMPLATES = "Start from a template"
        const val MISSING_TITLE = "No space here"
        const val MISSING_BODY = "This space does not exist. The link may be wrong."
        const val OPEN = "Open the page"
        const val EDIT = "Edit"
        const val UP = "Move up"
        const val DOWN = "Move down"
        const val MORE = "More actions"
        const val ORDER = "Place among its siblings"
        const val UPDATED = "Updated"
        const val BY = "By"
        const val WORDS = "Length"
        fun wordCount(count: Int, minutes: Int) = "${plural(count, "word")}, $minutes min read"
        const val VERSIONS = "Versions"
        const val COMMENTS = "Open comments"
        const val UNDER = "Pages under it"
        const val OUTLINE = "What it covers"
        const val NO_OUTLINE = "This page has no headings."
        const val OPENING = "How it starts"
        fun movedUp(title: String) = "“$title” moved up"
        fun movedDown(title: String) = "“$title” moved down"
        fun summary(title: String) = "About “$title”"
    }

    object Move {
        fun title(name: String) = "Move “$name”"
        const val DESCRIPTION = "Every page under it moves with it."
        const val SPACE = "Space"
        const val PARENT = "Under"
        const val PARENT_HELP = "Pick the page it should sit under, or leave it at the top of the space."
        const val TOP = "The top of the space"
        const val SAME = "That is where it sits now."
        const val CONFIRM = "Move the page"
        const val CANCEL = "Cancel"
        fun done(title: String, where: String) = "“$title” now sits under $where"
        fun page(title: String) = "“$title”"
    }

    object Page {
        const val BACK = "Back"
        const val CONTENTS = "On this page"
        const val CONTENTS_OPEN = "Jump to a section"
        fun copyLink(heading: String) = "Copy a link to “$heading”"
        const val COPIED = "Link copied"
        fun tableCaption(columns: String) = "Table: $columns"
        const val SOURCES = "Sources"
        const val SOURCES_NOTE = "What this page rests on. A numbered mark in the text opens its source."
        const val BREADCRUMBS = "Where this page sits"
        fun updated(name: String, when_: String) = "Updated $when_ by $name"
        fun readingTime(minutes: Int) = "$minutes min read"
        fun version(number: Int) = "Version $number"
        const val ARCHIVED = "Archived"
        const val DRAFT = "You have an unpublished draft"
        const val EDIT = "Edit"
        const val CONTINUE_DRAFT = "Continue your draft"
        const val STAR = "Star"
        const val STARRED = "Starred"
        const val FOLLOW = "Follow"
        const val FOLLOWING = "Following"
        fun comments(count: Int) = if (count == 0) "Comments" else "Comments, $count open"
        const val SHARE = "Share"
        const val MORE = "More actions"
        const val HISTORY = "History"
        const val MOVE = "Move…"
        const val ADD_CHILD = "Add a page under this one"
        const val SHOW_IN_TREE = "Show in its space"
        const val ARCHIVE = "Move to the archive"
        const val RESTORE = "Restore from the archive"
        const val DELETE = "Delete for good…"
        const val SHARE_LABEL = "Share this page"
        const val SHARE_TITLE = "Anyone at Marlow can open this link."
        const val SHARE_FIELD = "Link to this page"
        const val SHARE_COPY = "Copy the link"
        fun link(pageId: String) = "https://wiki.marlow.example/pages/$pageId"
        fun headingLink(pageId: String, heading: String) = "${link(pageId)}#$heading"
        const val TOAST_STARRED = "Starred. It is on your home page."
        const val TOAST_UNSTARRED = "Removed from your starred pages"
        const val TOAST_FOLLOWED = "Following. You will see its changes on your home page."
        const val TOAST_UNFOLLOWED = "No longer following"
        fun archived(title: String) = "“$title” is in the archive"
        fun archivedWith(title: String, count: Int) = "“$title” and ${plural(count, "page")} under it are in the archive"
        fun restored(title: String) = "“$title” is back in its space"
        fun deleted(title: String) = "“$title” is deleted"
        fun deleteTitle(name: String) = "Delete “$name” for good?"
        const val DELETE_BODY = "Its versions and comments go with it, and so does every page under it. You can undo this for a few seconds after."
        const val DELETE_CONFIRM = "Delete the page"
        const val DELETE_CANCEL = "Keep it"
        const val FAILED_TITLE = "This page did not load"
        const val FAILED_BODY = "The wiki could not fetch it. That is usually a moment’s trouble, so try once more."
        const val EMPTY_TITLE = "This page has no words yet"
        const val EMPTY_BODY = "Someone made the page and has not written it. You could."
        const val EMPTY_ACTION = "Write it"
        const val CHILDREN = "Pages under this one"
        fun callout(title: String) = title
        const val MISSING_TITLE = "No page here"
        const val MISSING_BODY = "This page does not exist. It may have been deleted for good, or the link may be wrong."
        const val MISSING_ACTION = "Go to the home page"
        fun bannerArchived(when_: String) = "This page was moved to the archive on $when_. It is kept for the record and may be out of date."
        const val BANNER_RESTORE = "Restore it"
        fun bannerOld(number: Int, latest: Int, when_: String) = "You are reading version $number of $latest, from $when_."
        const val BANNER_CURRENT = "Read the current version"
        fun bannerStale(when_: String) = "Nobody has confirmed this page since $when_. Check it before you rely on it."
        const val BANNER_CONFIRM = "It is still right"
        const val BANNER_CONFIRMED = "Thanks. The page is marked as checked today."
        const val BANNER_DISMISS = "Hide this notice"
        fun sourceOrigin(origin: String) = origin
    }

    object Comments {
        const val TITLE = "Comments"
        fun description(count: Int) = if (count == 0) "Nothing is open on this page." else "${plural(count, "open thread")} on this page."
        const val CLOSE = "Close the comments"
        fun threadLabel(quote: String) = "Comments on “$quote”"
        fun quote(words: String) = "“$words”"
        const val LOST = "The words this was about have been rewritten since."
        const val NEW = "New comment"
        const val ON = "On the words"
        const val ON_PLACEHOLDER = "Pick a sentence"
        const val ON_HELP = "Pick the sentence your comment is about. It is marked in the page."
        const val PLACEHOLDER = "Say what you think. Type @ and a name to mention someone."
        const val REPLY_PLACEHOLDER = "Reply. Type @ and a name to mention someone."
        const val FIELD = "Your comment"
        const val REPLY_FIELD = "Your reply"
        const val POST = "Comment"
        const val SEND = "Send reply"
        const val CANCEL = "Cancel"
        const val RESOLVE = "Resolve"
        const val REOPEN = "Reopen"
        fun resolvedBy(name: String) = "Resolved by $name"
        const val EDIT = "Edit"
        const val SAVE = "Save"
        const val DELETE = "Delete"
        fun showResolved(count: Int) = "Resolved threads ($count)"
        const val EMPTY_TITLE = "No comments yet"
        const val EMPTY_BODY = "Press New comment, pick the sentence you mean and say what you think."
        const val POSTED = "Comment added"
        const val REPLIED = "Reply added"
        const val RESOLVED = "Thread resolved"
        const val REOPENED = "Thread reopened"
        const val DELETED = "Comment deleted"
        const val SAVED = "Comment saved"
        const val EDITED = "edited"
        const val REPLIES = "Replies"
        const val MISSING_TEXT = "Write a few words first."
        const val MISSING_QUOTE = "Pick the sentence your comment is about."
        const val EDIT_TITLE = "Edit your comment"
        const val REPLY_TITLE = "Reply"
    }

    object Edit {
        const val BACK = "Back"
        fun title(name: String) = "Edit “$name”"
        const val DESCRIPTION = "Your draft is kept as you type. Nobody else sees it until you publish."
        const val NEW_TITLE = "Write the new page"
        fun newDescription(where: String) = "It goes in $where. Your draft is kept as you type."
        const val TITLE_FIELD = "Title"
        const val TITLE_PLACEHOLDER = "What is this page about?"
        const val TITLE_MISSING = "Give the page a title before you publish."
        const val BODY = "The page"
        const val BODY_HELP = "Type # for a heading, - for a list, @ and a name to mention someone, [1] to cite the first source."
        const val BODY_PLACEHOLDER = "Write the page."
        const val BODY_MISSING = "Write something before you publish."
        const val WRITE = "Write"
        const val PREVIEW = "Preview"
        const val PREVIEW_EMPTY = "Nothing to preview yet."
        const val CLEAN = "No changes yet"
        const val SAVED = "Draft kept"
        fun words(count: Int, minutes: Int) = "${plural(count, "word")}, about $minutes min to read"
        const val PUBLISH = "Publish…"
        const val PUBLISH_NEW = "Publish the page"
        const val DISCARD = "Discard the draft"
        const val SOURCES = "Sources"
        const val SOURCES_NOTE = "What the page rests on. Add a source here, then type its number in brackets, such as [1], where the page leans on it."
        const val SOURCES_NONE = "This page cites nothing yet."
        const val SOURCE_ADD = "Add a source"
        fun sourceRow(number: Int, title: String) = "[$number] $title"
        fun under(page: String, space: String) = "“$page”, $space"
        fun sourceRemove(title: String) = "Remove the source “$title”"
        const val SOURCE_TITLE = "Add a source"
        const val SOURCE_DESCRIPTION = "A document, a page or a conversation the page rests on."
        const val SOURCE_NAME = "What it is called"
        const val SOURCE_ORIGIN = "Where it is kept"
        const val SOURCE_ORIGIN_HELP = "A few words: “Finance drive”, “Ops handbook”."
        const val SOURCE_SNIPPET = "The passage the page rests on"
        const val SOURCE_SAVE = "Add the source"
        const val SOURCE_MISSING = "Say what the source is called."
        fun sourceAdded(number: Int) = "Source added. Type [$number] in the page to cite it."
        const val CANCEL = "Cancel"
        const val HELP = "How to format a page"
        const val HELP_INTRO = "A page is written as text. These are the marks that shape it."
        const val HELP_CAPTION = "What to type"
        const val HELP_FOR = "For"
        const val HELP_TYPE = "Type"
        val HELP_ROWS = listOf(
            "A heading" to "# , ## or ### and a space at the start of a line",
            "A list" to "- or 1. and a space at the start of a line",
            "Bold, italic, code" to "**bold**, *italic*, `code`",
            "A link" to "[words](/pages/hb-first-week)",
            "A callout" to "A line that starts with > Note:, > Tip:, > Warning: or > Important:",
            "A table" to "```table on its own line, then one row a line with | between cells, then ```",
            "A mention" to "@ and a name, such as @Tomás",
            "A citation" to "The source’s number in brackets, such as [1]",
        )
        const val PUBLISH_TITLE = "Publish this version"
        const val PUBLISH_DESCRIPTION = "Say what you changed, so the next reader of the history knows why."
        const val NOTE = "What changed"
        const val NOTE_PLACEHOLDER = "Raised the expense limit to match the new policy"
        const val NOTE_MISSING = "Say what changed, in a few words."
        fun summary(added: Int, removed: Int) =
            if (added == 0 && removed == 0) "The words are the same as the published page." else "${plural(added, "line")} added, ${plural(removed, "line")} removed."
        const val PUBLISH_CONFIRM = "Publish"
        const val PUBLISH_CANCEL = "Keep editing"
        const val DISCARD_TITLE = "Discard this draft?"
        const val DISCARD_BODY = "Your unpublished changes go. The published page stays as it is."
        const val DISCARD_BODY_NEW = "The page you started goes. Nothing was published."
        const val DISCARD_CONFIRM = "Discard the draft"
        const val DISCARD_CANCEL = "Keep it"
        fun published(title: String) = "“$title” is published"
        fun created(title: String) = "“$title” is in the wiki"
        const val DISCARDED = "Draft discarded"
        const val ARCHIVED_TITLE = "This page is in the archive"
        const val ARCHIVED_BODY = "An archived page is kept as it was. Restore it to edit it."
        const val ARCHIVED_ACTION = "Open the page"
        const val NOTHING_NEW_TITLE = "No new page is being written"
        const val NOTHING_NEW_BODY = "Start a new page to pick where it goes and how it begins."
        const val NOTHING_NEW_ACTION = "Start a new page"
    }

    object New {
        const val TITLE = "New page"
        const val DESCRIPTION = "Pick where it lives and how it starts. You write it next."
        const val TEMPLATE = "Start from"
        const val BLANK = "A blank page"
        const val BLANK_DESCRIPTION = "Nothing but a title."
        const val SPACE = "Space"
        const val PARENT = "Under"
        const val PARENT_HELP = "The page it sits under, or the top of the space."
        const val TOP = "The top of the space"
        const val TITLE_FIELD = "Title"
        const val TITLE_PLACEHOLDER = "What is this page about?"
        const val TITLE_MISSING = "Give the page a title."
        const val SUBMIT = "Start writing"
        const val CANCEL = "Cancel"
        const val BACK = "Back"
        const val RESUME = "You have a new page in progress. Starting again replaces it."
    }

    object History {
        fun title(name: String) = "History of “$name”"
        fun description(count: Int) = "${plural(count, "version")}. Pick one to see what it changed, compare it with any other, or put it back."
        const val PAGE_BACK = "Back to the page"
        const val BACK = "Back to the versions"
        const val LIST = "Versions, newest first"
        fun version(number: Int) = "Version $number"
        const val CURRENT = "Current"
        const val FIRST = "First version"
        const val NONE_TITLE = "Pick a version"
        const val NONE_BODY = "Choose a version to see what changed in it."
        fun by(name: String, when_: String) = "$name, $when_"
        fun line(name: String, note: String) = "$name: $note"
        const val COMPARE = "Compare with"
        fun compareOption(number: Int, note: String) = "Version $number: $note"
        const val NOTHING_BEFORE = "Nothing (the whole page)"
        fun added(count: Int) = "${plural(count, "line")} added"
        fun removed(count: Int) = "${plural(count, "line")} removed"
        const val SAME = "These two versions read the same."
        fun diffLabel(from: String, to: String) = "Changes from $from to $to"
        const val DIFF_FROM = "Was"
        const val DIFF_TO = "now"
        const val DIFF_ADDED = "Added"
        const val DIFF_REMOVED = "Removed"
        fun unchanged(count: Int) = plural(count, "unchanged line")
        const val READ = "Read this version"
        const val RESTORE = "Restore this version"
        const val IS_CURRENT = "This is what the page shows now."
        fun confirmTitle(number: Int) = "Restore version $number?"
        const val CONFIRM_BODY = "The page will read as it did then. This is published as a new version, so nothing is lost."
        const val CONFIRM = "Restore it"
        const val CANCEL = "Cancel"
        fun restoredNote(number: Int) = "Restored version $number."
        fun restored(number: Int) = "Version $number is the page again"
    }

    object Search {
        const val TITLE = "Search"
        const val DESCRIPTION = "Every word of every page, in every space."
        const val LABEL = "Search the wiki"
        const val PLACEHOLDER = "Words in a page or its title"
        const val CLEAR = "Clear the search"
        const val SPACE = "Space"
        const val ANY_SPACE = "Every space"
        const val AUTHOR = "Written by"
        const val ANYONE = "Anyone"
        const val WITHIN = "Changed"
        fun within(within: Within) = when (within) {
            Within.Any -> "At any time"
            Within.Week -> "In the last week"
            Within.Month -> "In the last month"
            Within.Quarter -> "In the last three months"
            Within.Year -> "In the last year"
        }
        const val SORT = "Order"
        fun sort(sort: SortBy) = when (sort) {
            SortBy.Relevance -> "Best match first"
            SortBy.Updated -> "Newest first"
            SortBy.Title -> "By title"
        }
        const val RESET = "Clear the filters"
        const val FILTERS = "Filters"
        fun found(count: Int, text: String) = if (text.isEmpty()) plural(count, "page") else "${plural(count, "page")} for “$text”"
        fun line(name: String, when_: String, space: String) = "$space · Last changed by $name, $when_"
        const val PAGES = "Pages of results"
        const val RESULTS = "Results"
        const val NONE_TITLE = "No page says that"
        const val NONE_BODY = "Try fewer words, another spelling, or clear the filters. Search reads titles and the words of pages."
        const val START_TITLE = "What are you looking for?"
        const val START_BODY = "Type a word or two. Results appear as you type and mark the words they found."
        const val RECENT = "Your recent searches"
        const val TRY = "Things people look for"
        val TRIES = listOf("expenses", "on-call", "holiday timetable", "incident", "release", "accessibility")
    }

    object Changes {
        const val TITLE = "Recent changes"
        const val DESCRIPTION = "Every page written, edited and commented on, newest first."
        fun kind(kind: EventKind) = when (kind) {
            EventKind.Created -> "Wrote"
            EventKind.Edited -> "Edited"
            EventKind.Commented -> "Commented on"
            EventKind.Resolved -> "Resolved a thread on"
        }
        const val KIND = "Kind of change"
        const val ALL = "Every kind"
        fun kindOption(kind: EventKind) = when (kind) {
            EventKind.Created -> "New pages"
            EventKind.Edited -> "Edits"
            EventKind.Commented -> "Comments"
            EventKind.Resolved -> "Resolved threads"
        }
        const val SPACE = "Space"
        const val ANY_SPACE = "Every space"
        const val PERSON = "Person"
        const val ANYONE = "Anyone"
        const val RESET = "Clear the filters"
        const val LIST = "What changed in the wiki"
        fun shown(shown: Int, total: Int) = if (shown == total) plural(total, "change") else "$shown of ${plural(total, "change")}"
        const val PAGES = "Pages of changes"
        fun line(name: String, kind: EventKind, title: String) = "$name · ${kind(kind).lowercase()} “$title”"
        const val EMPTY_TITLE = "Nothing matches"
        const val EMPTY_BODY = "No change fits those filters. Clear them to see everything."
    }

    object Archive {
        const val TITLE = "Archive"
        const val DESCRIPTION = "Pages taken out of their spaces. They are kept as they were, out of search, until someone restores or deletes them."
        const val LIST = "Archived pages"
        const val RESTORE = "Restore"
        fun restoreNamed(title: String) = "Restore “$title”"
        const val DELETE = "Delete for good…"
        fun actions(title: String) = "Actions for “$title”"
        fun line(space: String, when_: String, name: String) = "$space · archived $when_ · last written by $name"
        const val EMPTY_TITLE = "The archive is empty"
        const val EMPTY_BODY = "A page moved to the archive waits here. Nothing is waiting."
    }

    object People {
        const val TITLE = "People"
        const val DESCRIPTION = "Everyone at Marlow Transit, and what they have written."
        const val SEARCH = "Find a person"
        const val SEARCH_PLACEHOLDER = "Name, role or team"
        const val TEAM = "Team"
        const val ANY_TEAM = "Every team"
        const val LIST = "Everyone"
        fun wrote(count: Int) = if (count == 0) "Has not written a page yet" else "Wrote in ${plural(count, "page")}"
        fun about(role: String, team: String) = "$role · $team"
        fun shown(shown: Int, total: Int) = if (shown == total) plural(total, "person", "people") else "$shown of ${plural(total, "person", "people")}"
        const val EMPTY_TITLE = "Nobody by that name"
        const val EMPTY_BODY = "Try a first name, a role or a team."
        const val MISSING_TITLE = "Nobody here"
        const val MISSING_BODY = "This person is not in the wiki. The link may be wrong."
        const val MISSING_ACTION = "See everyone"
        const val BACK = "Back"
        const val YOU = "This is you"
        const val ROLE = "Role"
        const val TEAM_FACT = "Team"
        const val PLACE = "Based in"
        const val JOINED = "Joined"
        const val PAGES_TAB = "Pages"
        const val ACTIVITY_TAB = "Recent activity"
        fun pagesLabel(name: String) = "Pages $name wrote in"
        fun activityLabel(name: String) = "What $name did lately"
        const val NO_PAGES_TITLE = "No pages yet"
        fun noPages(name: String) = "$name has not written in a page yet."
        const val NO_ACTIVITY = "Nothing lately."
        const val STAT_PAGES = "Pages written in"
        const val STAT_EDITS = "Versions published"
        const val STAT_COMMENTS = "Comments"
        const val SETTINGS = "Your settings"
        const val SEARCH_THEIRS = "Search their pages"
        const val FACTS = "About"
    }

    object Templates {
        const val TITLE = "Templates"
        const val DESCRIPTION = "A page that starts with the right headings gets finished. Pick one and write over it."
        const val USE = "Use this template"
        fun use(name: String) = "Use the template “$name”"
        const val STARTS_WITH = "It starts with"
        const val BLANK = "Start from a blank page"
        const val EMPTY_TITLE = "No templates"
        const val EMPTY_BODY = "A template is a page to start from."
    }

    object Help {
        const val TITLE = "Help"
        const val DESCRIPTION = "How Brindle works, in the order you will need it."
        const val QUESTIONS = "Questions"
        val ITEMS = listOf(
            Triple(
                "comment",
                "How do I comment on a page?",
                "Open the page’s comments and press New comment. Pick the sentence you mean, write what you think and press Comment. The sentence is marked in the page, and anyone can reply to the thread and resolve it.",
            ),
            Triple(
                "history",
                "Can I see what a page used to say?",
                "Every publish is kept. Open a page’s menu and choose History to see each version, who published it and the note they left. Compare any two, and restore an old one if the new one was a mistake. Restoring publishes a new version, so nothing is lost.",
            ),
            Triple(
                "follow",
                "What is the difference between starring and following?",
                "A star keeps a page one press away on your home page. Following lists the page’s changes on your home page. Many people star the pages they read and follow the ones they own.",
            ),
            Triple(
                "archive",
                "What happens to an archived page?",
                "It leaves its space and search, with every page under it, and waits in the Archive exactly as it was. Anyone can restore it. Deleting for good is a separate step and asks first.",
            ),
            Triple(
                "draft",
                "Where do my drafts go?",
                "A draft is kept a moment after each change, and only you see it. Your drafts are listed on your home page until you publish or discard them.",
            ),
            Triple(
                "move",
                "How do I reorder pages?",
                "Open the space, pick the page in the tree, and use Move up and Move down, or Move… to put it under another page or in another space. Every page under it moves with it.",
            ),
        )
        const val WRITING = "Writing a page"
        const val WRITING_INTRO = "A page is written as text. Three things are typed in a way of their own."
        const val TABLE_TITLE = "A table"
        const val TABLE_BODY = "Write ```table on a line of its own, then one row a line with a bar between cells, then ``` to end it. The first row is the header."
        const val TABLE_LABEL = "A table, as typed"
        const val TABLE_EXAMPLE = "```table\nPlan | Seats | Price\nDepot | 10 | £240\nNetwork | 50 | £900\n```"
        const val COPY = "Copy the example"
        const val COPIED = "Copied"
        const val CALLOUT_TITLE = "A callout"
        const val CALLOUT_BODY = "Start a quote with one of these words and a colon, and it is drawn as a notice: > Note:, > Tip:, > Warning:, > Important:."
        const val CITE_TITLE = "A citation"
        const val CITE_BODY = "Add the source under the editor, then type its number in brackets where the page leans on it. Readers see a numbered mark that opens the source."
        const val DEMO = "About this demo"
        const val DEMO_BODY = "Brindle is a demonstration. The company, the people and the pages are made up, and everything you change stays on this phone. Settings has a button that puts the demo back as it started."
        const val DEMO_ACTION = "Open settings"
    }

    object More {
        const val TITLE = "More"
        const val DESCRIPTION = "Everyone, the templates, the archive, help and your settings."
        const val PROFILE = "Your profile"
        const val PEOPLE = "People"
        const val TEMPLATES = "Templates"
        const val ARCHIVE = "Archive"
        const val HELP = "Help"
        const val SETTINGS = "Settings"
        const val SIGN_OUT = "Sign out"
        fun signedInAs(name: String) = "Signed in as $name"
        const val LIST = "More of Brindle"
        const val PEOPLE_NOTE = "Everyone at Marlow Transit"
        const val TEMPLATES_NOTE = "Pages to start from"
        fun archiveNote(count: Int) = if (count == 0) "Nothing is waiting" else "${plural(count, "page")} waiting"
        const val HELP_NOTE = "How Brindle works"
        const val SETTINGS_NOTE = "Theme, reading and your data"
        const val SIGN_OUT_TITLE = "Sign out of Brindle?"
        const val SIGN_OUT_BODY = "Your pages, drafts and settings stay on this phone for the next time."
        const val SIGN_OUT_CANCEL = "Stay signed in"
    }

    object Settings {
        const val TITLE = "Settings"
        const val DESCRIPTION = "How Brindle looks, how pages read and what this phone keeps. Each change applies as you make it."
        const val BACK = "Back"
        fun months(count: Int) = plural(count, "month")
        const val APPEARANCE = "Appearance"
        const val THEME = "Theme"
        const val THEME_HELP = "The typeface, the shapes and the colour of the whole wiki."
        const val MODE = "Mode"
        const val LIGHT = "Light"
        const val DARK = "Dark"
        const val SYSTEM = "System"
        const val DENSITY = "Density"
        const val DENSITY_HELP = "How much room each row and control takes."
        fun density(density: Density?) = when (density) {
            null -> "The theme’s own"
            Density.Compact -> "Tight"
            Density.Standard -> "Medium"
            Density.Comfortable -> "Roomy"
        }
        const val START = "Where Brindle opens"
        const val START_PAGE = "After you sign in"
        const val START_HELP = "The tab you land on."
        fun start(page: StartPage) = when (page) {
            StartPage.Home -> "Home"
            StartPage.Changes -> "Recent changes"
            StartPage.Space -> "Your space"
        }
        const val HOME_SPACE = "Your space"
        const val HOME_SPACE_HELP = "The space new pages start in, and the one Brindle can open on."
        const val READING = "Reading"
        const val TEXT_SIZE = "Text size"
        const val TEXT_SIZE_HELP = "The size of a page’s words."
        fun size(size: TextSize) = when (size) {
            TextSize.Regular -> "Regular"
            TextSize.Smaller -> "Smaller"
        }
        const val CONTENTS = "Show the table of contents"
        const val CONTENTS_HELP = "Above a page with two headings or more."
        const val REVIEW = "Ask whether a page is still right after"
        const val REVIEW_HELP = "A page nobody has confirmed for this long shows a notice."
        const val COMMENTS = "Comments"
        const val RESOLVED = "Show resolved threads"
        const val RESOLVED_HELP = "List resolved threads open in a page’s comments."
        const val FOLLOWING = "Following"
        const val FOLLOW_EDIT = "Follow pages you edit"
        const val FOLLOW_EDIT_HELP = "Publishing a page adds it to the pages you follow."
        const val FOLLOW_COMMENT = "Follow pages you comment on"
        const val FOLLOW_COMMENT_HELP = "Commenting on a page adds it to the pages you follow."
        const val DATA = "Your data"
        const val SEARCHES = "Recent searches"
        fun searchesHelp(count: Int) = if (count == 0) "You have none." else "${plural(count, "search", "searches")} kept for the search page."
        const val CLEAR_SEARCHES = "Clear them"
        const val SEARCHES_CLEARED = "Recent searches cleared"
        const val RESET = "Reset the demo data"
        const val RESET_HELP = "Puts every page, comment, draft and setting back as the demo started. The theme and the mode stay, and you stay signed in."
        const val RESET_TITLE = "Reset the demo data?"
        const val RESET_BODY = "Everything you wrote, moved, archived or changed here is replaced by the pages the demo started with."
        const val RESET_CONFIRM = "Reset everything"
        const val RESET_CANCEL = "Cancel"
        const val RESET_DONE = "The demo is as it started"
        const val ACCOUNT = "Account"
        const val SIGN_OUT = "Sign out"
        fun signOutHelp(name: String) = "You are signed in as $name."
        const val KEPT = "What is kept here"
        fun kept(pages: Int, versions: Int, threads: Int, drafts: Int) =
            "${plural(pages, "page")}, ${plural(versions, "version")}, ${plural(threads, "comment thread")} and ${plural(drafts, "draft")} of yours."
    }
}
