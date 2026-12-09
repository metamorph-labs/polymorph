// Every word the app shows, in one place. They are the web app's
// (`apps/research/src/words/`), written for a phone where the web speaks of a
// browser, a sidebar, a panel or a keyboard. Fern's own replies are its script's,
// in `Library.kt`.

package dev.polymorph.examples.understory

import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

object Words {
    const val PRODUCT = "Understory"
    const val ASSISTANT = "Fern"

    /** "1 source", "3 sources". */
    fun plural(count: Int, one: String, many: String = "${one}s"): String = "$count ${if (count == 1) one else many}"

    /** When something happened, as a person says it: "just now", "5 minutes ago", "yesterday", "12 Nov". */
    fun ago(at: Instant, now: Instant, zone: ZoneId = ZoneId.systemDefault()): String {
        val minutes = Duration.between(at, now).toMinutes()
        val day = at.atZone(zone).toLocalDate()
        val today = now.atZone(zone).toLocalDate()
        val days = ChronoUnit.DAYS.between(day, today)
        return when {
            minutes < 1 -> "just now"
            minutes < 60 -> "${plural(minutes.toInt(), "minute")} ago"
            days == 0L -> "${plural((minutes / 60).toInt(), "hour")} ago"
            days == 1L -> "yesterday"
            days < 7 -> "${plural(days.toInt(), "day")} ago"
            day.year == today.year -> DateTimeFormatter.ofPattern("d MMM", Locale.UK).format(day)
            else -> DateTimeFormatter.ofPattern("d MMM yyyy", Locale.UK).format(day)
        }
    }

    fun day(at: Instant, zone: ZoneId = ZoneId.systemDefault()): String =
        DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.UK).format(LocalDate.ofInstant(at, zone))

    object Shell {
        const val PROJECTS = "Projects"
        const val ARTIFACTS = "Artifacts"
        const val HISTORY = "History"
        const val SETTINGS = "Settings"
        const val UNDO = "Undo"
        fun undone(label: String) = "Put back: $label"
        const val SIGNED_OUT = "Signed out"
    }

    object SignIn {
        const val TITLE = "Sign in to Understory"
        const val DESCRIPTION = "A research workspace: keep a project’s sources in one place and work through them with Fern."
        const val CHOOSE = "Who are you today?"
        const val CONTINUE = "Continue"
        const val SCRIPTED_TITLE = "Fern follows a script"
        const val SCRIPTED = "No model is called and nothing leaves this phone. Fern matches your words to prepared turns and answers from the sources in each project."
        val ABOUT = mapOf(
            "imani" to "Plain answers of ordinary length.",
            "rafael" to "Formal, thorough answers, with instructions of his own.",
            "noor" to "Warm, brief answers.",
        )
        const val FOOTER = "A demo built from Polymorph’s members. The accounts are stand-ins and need no password."
        const val ART_ALT = "Tall trunks with ferns and sheets of paper on the forest floor between them."
    }

    object Load {
        const val FAILED = "This did not load. Nothing was lost: it is kept on this phone, and reading it failed this once."
        const val BACK = "Back"
        const val REFRESH = "Refresh"
    }

    object Filters {
        const val CLEAR = "Clear filters"
        const val FILTERS = "Filters"
    }

    object Missing {
        const val TITLE = "Nothing lives here any more"
        const val BODY = "It may have been deleted. Your projects are where you left them."
        const val PROJECTS = "Go to your projects"
        const val HISTORY = "Search your conversations"
    }

    object Projects {
        const val TITLE = "Projects"
        fun description(name: String) = "Good to see you, $name. Each project keeps its sources, its conversations and what was written from them."
        const val CREATE = "New project"
        const val LIST = "Your projects"
        const val EMPTY_TITLE = "No projects yet"
        const val EMPTY_BODY = "A project holds the sources for one question and the conversations about them. Make one, then add a source or attach a text file to your first message."
        const val QUIET = "No conversations yet"
        const val QUIET_SHORT = "New"
        fun active(day: String) = "Last conversation $day"
        fun counts(sources: Int, conversations: Int, artifacts: Int) =
            "${plural(sources, "source")} · ${plural(conversations, "conversation")} · ${plural(artifacts, "artifact")}"
        fun more(name: String) = "Actions for $name"
        const val OPEN = "Open the project"
        const val NEW_CHAT = "New conversation"
        const val EDIT = "Edit name and summary"
        const val REMOVE = "Delete project"
        const val NO_SUMMARY = "No summary yet."
    }

    object ProjectForm {
        const val NEW_TITLE = "New project"
        const val NEW_HELP = "It starts with an empty library. Fern answers from whatever you add to it."
        const val EDIT_TITLE = "Edit the project"
        const val EDIT_HELP = "The name and summary show on its card and at the top of its page."
        const val NAME = "Name"
        const val NAME_PLACEHOLDER = "What is being looked into"
        const val NAME_REQUIRED = "A project needs a name."
        const val NAME_TAKEN = "Another project has this name."
        const val SUMMARY = "Summary"
        const val SUMMARY_HELP = "One or two sentences on what the project is trying to find out."
        const val CREATE = "Create project"
        const val SAVE = "Save"
        const val CANCEL = "Cancel"
        const val BACK = "Back"
        fun created(name: String) = "\"$name\" created"
        const val SAVED = "Project saved"
    }

    object Project {
        const val RENAME = "Project name"
        const val NEW_CHAT = "New conversation"
        const val MORE = "Project actions"
        const val BACK = "All projects"
        const val TABS = "Project"
        const val CONVERSATIONS = "Conversations"
        const val SOURCES = "Sources"
        const val ARTIFACTS = "Artifacts"
        fun conversationRow(messages: Int, day: String, state: String) = (if (state.isEmpty()) "" else "$state · ") + "${plural(messages, "message")} · $day"
        const val PINNED = "Pinned"
        const val ARCHIVED = "Archived"
        fun showArchived(count: Int) = "Show ${plural(count, "archived conversation")}"
        const val HIDE_ARCHIVED = "Hide archived conversations"
        const val NO_CONVERSATIONS = "No conversations yet"
        const val NO_CONVERSATIONS_BODY = "Ask Fern about the sources in this project. Fern follows a script, and no model is called."
        const val NO_CONVERSATIONS_NO_SOURCES = "This project has no sources yet. Add a few text files to its library first, and then ask Fern about them."
        fun artifactRow(kind: String, versions: Int, day: String) = "$kind · ${plural(versions, "version")} · $day"
        const val NO_ARTIFACTS = "Nothing written yet"
        const val NO_ARTIFACTS_BODY = "Ask Fern for a brief, a table, a chart, a script or a form, and it is kept here with every version."
        const val CREATED = "Created"
        const val LIBRARY = "Library"
        const val WORDS = "Words in the library"
        const val FACTS = "About the project"
        fun deleted(name: String) = "\"$name\" deleted"
        const val DELETE_BODY = "Its sources, conversations and artifacts are removed with it. You can undo this for a few seconds afterwards."
        const val DELETE_CONFIRM = "Delete project"
        const val KEEP = "Keep it"
        fun deleteTitle(name: String) = "Delete \"$name\"?"
        const val GONE_TITLE = "This project is gone"
        const val GONE_BODY = "It may have been deleted. Your other projects are where you left them."
        const val SAVE = "Save"
        const val CANCEL = "Cancel"
    }

    object Library {
        const val LIST = "Sources"
        const val SEARCH = "Filter the sources"
        const val CLEAR = "Clear the filter"
        const val KIND = "Kind"
        const val ANY_KIND = "Every kind"
        fun noMatch(query: String) = "No source holds \"$query\"."
        const val NO_MATCH_BODY = "Try fewer words, or another kind."
        const val ADD = "Add sources"
        val KINDS = mapOf(
            SourceKind.Report to "Report",
            SourceKind.Interview to "Interview",
            SourceKind.Dataset to "Data notes",
            SourceKind.Paper to "Paper",
            SourceKind.Memo to "Memo",
            SourceKind.Upload to "Your file",
        )
        const val EMPTY_TITLE = "The library is empty"
        const val EMPTY_BODY = "Add text files and Fern answers from them. Each file is read on this phone, and nothing is uploaded."
        fun row(kind: String, author: String, paragraphs: Int) = "$kind · $author · ${plural(paragraphs, "paragraph")}"
        fun cited(count: Int) = "Cited in ${plural(count, "conversation")}"
    }

    object Add {
        const val TITLE = "Add sources"
        const val HELP = "Text files up to 500 KB: .txt, .md, .csv, .json or .log. They are read on this phone and nothing is uploaded."
        const val DROP = "Choose text files"
        const val HINT = "Up to 500 KB each"
        const val CANCEL = "Cancel"
        const val CONFIRM_NONE = "Add to the library"
        fun confirm(count: Int) = "Add ${plural(count, "source")}"
        fun added(count: Int) = if (count == 1) "Source added to the library" else "$count sources added to the library"
        const val UNREADABLE = "This file has no text that can be read."
        const val TOO_BIG = "Over 500 KB. Understory reads small text files."
        const val WRONG_TYPE = "Not a text file. Understory reads .txt, .md, .csv, .json and .log."
        const val READY = "Ready to add"
        const val UPLOADING = "Reading"
        const val NOTHING = "Choose at least one text file that can be read."
        const val RETRY = "Read it again"
        fun remove(name: String) = "Remove $name"
        fun progress(name: String) = "Reading $name"
        fun announce(name: String, state: String) = "$name: $state"
        const val FAILED_STATE = "could not be added"
        const val BACK = "Back"
    }

    object Reader {
        const val MORE = "Source actions"
        const val ASK = "Start a conversation"
        const val REMOVE = "Remove from the library"
        const val KIND = "Kind"
        const val AUTHOR = "Author"
        const val PUBLISHED = "Written"
        const val ORIGIN = "From"
        const val ADDED = "Added"
        const val LENGTH = "Length"
        const val FACTS = "About the source"
        fun paragraph(number: Int) = "Paragraph $number"
        fun citedPassage(number: Int) = "The cited passage: paragraph $number"
        const val CITED = "Cited"
        fun citedIn(count: Int) = "Cited in ${plural(count, "conversation")}"
        fun length(words: Int, paragraphs: Int) = "${plural(words, "word")} in ${plural(paragraphs, "paragraph")}"
        const val FAILED = "This source could not be read. The text did not arrive. Nothing was lost, and the rest of the library still reads."
        fun deleteTitle(name: String) = "Remove \"$name\"?"
        const val DELETE_BODY = "Fern stops answering from it. You can undo this for a few seconds afterwards."
        fun deleteBodyCited(count: Int) =
            "Fern stops answering from it. ${plural(count, "conversation")} cite it, and those citations will say the source was removed. You can undo this for a few seconds afterwards."
        const val DELETE_CONFIRM = "Remove source"
        const val KEEP = "Keep it"
        fun removed(name: String) = "\"$name\" removed"
        const val GONE_TITLE = "This source is gone"
        const val GONE_BODY = "It was removed from the library. The answers that cited it keep their numbers."
    }

    object Chat {
        const val NEW_TITLE = "New conversation"
        fun description(project: String, sources: Int) =
            if (sources == 0) "$project · Fern has no sources to answer from yet" else "$project · Fern answers from ${plural(sources, "source")}"
        const val THREAD = "Conversation"
        const val JUMP = "Jump to the latest"
        const val YOU = "You"
        fun emptyTitle(project: String) = "Ask Fern about $project"
        fun emptyBody(sources: Int) =
            "Fern follows a script. No model is called and nothing leaves this phone. It answers from the ${plural(sources, "source")} in this project, and says so when they do not cover a question."
        const val EMPTY_BODY_NONE =
            "Fern follows a script. No model is called and nothing leaves this phone. This project has no sources yet, so add one to the library or attach a text file to your first message."
        const val MORE = "Conversation actions"
        const val RENAME = "Rename"
        const val PIN = "Pin"
        const val UNPIN = "Unpin"
        const val ARCHIVE = "Archive"
        const val RESTORE = "Restore"
        const val REMOVE = "Delete"
        const val COMPOSER = "Message Fern"
        const val PLACEHOLDER = "Ask about the sources, or ask for a brief, a table, a chart, code or a form…"
        const val ARCHIVED_PLACEHOLDER = "This conversation is archived"
        const val SEND = "Send"
        const val STOP = "Stop the answer"
        const val ATTACH = "Attach text files"
        fun removeFile(name: String) = "Remove $name"
        fun reading(name: String) = "Reading $name"
        const val SUGGESTED = "Suggested prompts"
        const val HINT = "Fern is scripted, and no model is called"
        val GENERIC_PROMPTS = listOf("Summarise what the sources say", "Draft a brief from these sources", "Compare the sources in a table", "What can you do?")
        val FOLLOW_UPS = mapOf(
            ArtifactKind.Document to listOf("Make it shorter", "Add the open questions at the end", "Add a short summary at the top"),
            ArtifactKind.Code to listOf("Add a test", "Add a header that says how to run it"),
            ArtifactKind.Table to listOf("Sort it by the first number", "Add a total row"),
            ArtifactKind.Chart to listOf("Switch it to lines", "Add a total"),
            ArtifactKind.Screen to listOf("Add a consent checkbox", "Add a rating", "Add a notes field"),
        )
        const val TOO_BIG = "Over 500 KB. Understory reads small text files."
        const val WRONG_TYPE = "Not a text file. Understory reads .txt, .md, .csv, .json and .log."
        const val UNREADABLE = "This file could not be read as text."
        const val EMPTY_FILE = "This file has no text in it."
        fun archived(day: String) = "This conversation was archived on $day. Fern does not answer in an archived conversation."
        const val RESTORE_IT = "Restore it"
        const val RESTORED = "Conversation restored"
        const val GONE_TITLE = "This conversation is gone"
        const val GONE_BODY = "It may have been deleted. The project and its other conversations are still here."
        const val GONE_ACTION = "Back to the project"
    }

    object Turn {
        const val REASONING = "Thinking…"
        fun reasoned(seconds: Int) = "Thought for ${plural(seconds, "second")}"
        const val PLAN = "Plan for this answer"
        const val SOURCES = "Sources"
        const val STOPPED = "You stopped this answer."
        const val FAILED = "Fern lost the thread before the answer was finished. Nothing was changed."
        const val RETRY = "Try again"
        const val COPY = "Copy the answer"
        const val COPIED = "Answer copied"
        const val REGENERATE = "Write another answer"
        const val HELPFUL = "Helpful"
        const val UNHELPFUL = "Not helpful"
        const val THANKS = "Thanks. Noted on this answer."
        const val VIEW_SOURCES = "Read the cited passages"
        const val EDIT = "Edit and send again"
        const val PREVIOUS = "Show the version before"
        const val NEXT = "Show the version after"
        fun place(place: Int, count: Int) = "$place / $count"
        fun placeSpoken(place: Int, count: Int) = "Version $place of $count"
        const val EDIT_TITLE = "Edit your message"
        const val EDIT_LABEL = "Your message"
        const val EDIT_SEND = "Send as a new branch"
        const val EDIT_CANCEL = "Cancel"
        const val EDIT_HELP = "The conversation branches here. The answers below stay on the old branch."
        const val REMOVED_SOURCE = "A source that was removed"
        fun openArtifact(title: String) = "Open $title"
        const val ARTIFACT_GONE = "This artifact was deleted."
        fun artifactMeta(kind: String, version: Int) = "$kind · version $version"
        const val WRITING = "Being written…"
        const val PARTIAL = "Stopped before it was finished"
        const val APPROVED = "Allowed"
        const val DENIED = "Not allowed"
        const val MORE = "More for this answer"
    }

    object Passages {
        const val TITLE = "Cited passages"
        fun description(count: Int) = "${plural(count, "passage")} this answer rests on."
        const val CLOSE = "Close"
        const val OPEN = "Open in the library"
        fun paragraph(number: Int) = "Paragraph $number"
        const val REMOVED = "This source was removed from the library, so its text is gone."
    }

    object Rename {
        const val CONVERSATION = "Rename the conversation"
        const val ARTIFACT = "Rename the artifact"
        const val LABEL = "Name"
        const val SAVE = "Save"
        const val CANCEL = "Cancel"
        const val CONVERSATION_REQUIRED = "A conversation needs a name."
        const val ARTIFACT_REQUIRED = "An artifact needs a name."
    }

    object Conversations {
        fun deleteTitle(name: String) = "Delete \"$name\"?"
        const val DELETE_BODY = "The conversation and everything Fern wrote in it are removed. You can undo this for a few seconds afterwards."
        const val DELETE_CONFIRM = "Delete conversation"
        const val KEEP = "Keep it"
        const val RENAMED = "Conversation renamed"
        const val PINNED = "Pinned"
        const val UNPINNED = "Unpinned"
        fun archived(name: String) = "\"$name\" archived"
        const val RESTORED = "Conversation restored"
        fun deleted(name: String) = "\"$name\" deleted"
    }

    object Artifact {
        val KINDS = mapOf(
            ArtifactKind.Document to "Document",
            ArtifactKind.Code to "Code",
            ArtifactKind.Table to "Table",
            ArtifactKind.Chart to "Chart",
            ArtifactKind.Screen to "Form",
        )
        fun by(by: String) = if (by == "person") "You" else ASSISTANT
        fun meta(number: Int, count: Int, note: String) = "Version $number of $count · $note"
        const val WRITING = "Fern is still writing it"
        const val VIEWS = "View"
        const val READ = "Read"
        const val CODE = "Code"
        const val TABLE = "Table"
        const val CHART = "Chart"
        const val DATA = "Data"
        const val SCREEN = "Form"
        const val SPEC = "Spec"
        const val COMPARE = "Compare"
        const val VERSION = "Version"
        fun version(number: Int, by: String, note: String) = "Version $number · $by · $note"
        const val COPY = "Copy as text"
        const val COPIED = "Copied"
        const val MORE = "Artifact actions"
        const val CONVERSATION = "Open its conversation"
        const val EDIT = "Edit"
        fun restore(number: Int) = "Restore version $number"
        fun restoredNote(number: Int) = "Restored version $number"
        fun restored(number: Int, next: Int) = "Version $number is back as version $next"
        const val RENAME = "Rename"
        const val REMOVE = "Delete"
        const val ASK_LABEL = "Ask Fern for a change"
        const val ASK_PLACEHOLDER = "What should change?"
        const val ASKED = "Sent to Fern"
        const val EDIT_TITLE = "Edit by hand"
        const val EDIT_LABEL = "The text"
        fun save(number: Int) = "Save as version $number"
        const val DISCARD = "Discard changes"
        fun saved(number: Int) = "Saved as version $number"
        const val EDIT_NOTE = "Edited by hand"
        const val EDIT_HELP = "Your edit becomes a new version. Nothing is overwritten."
        const val COMPARE_FROM = "From"
        const val COMPARE_TO = "To"
        fun compareLabel(title: String) = "Changes to $title"
        const val SAME = "These two versions have the same text."
        const val ONE_TITLE = "One version so far"
        const val ONE_BODY = "Ask Fern for a change, or edit it yourself, and the two versions can be compared here."
        fun drawnAs(form: String) = "Drawn as: $form"
        const val FORM_BAR = "bars"
        const val FORM_LINE = "lines"
        const val TABLE_WAITING = "The first row has not arrived yet."
        fun rows(title: String) = "Rows of $title"
        const val LIVE = "This form is drawn from the spec Fern wrote, with the same members as the rest of Understory."
        const val SENT = "What the form sent"
        const val SENT_HELP = "A press on its button handed these values back. Nothing has gone to Fern yet."
        const val SEND = "Send these to Fern"
        const val SEND_DISCARD = "Discard"
        const val SPEC_LABEL = "Form spec"
        const val VALUES = "Values"
        fun faults(count: Int) = if (count == 1) "One part of the spec could not be drawn." else "$count parts of the spec could not be drawn."
        const val GONE_TITLE = "This artifact is gone"
        const val GONE_BODY = "It was deleted, or the conversation that wrote it was."
        const val PARTIAL = "This version was stopped before it was finished."
        fun deleteTitle(name: String) = "Delete \"$name\"?"
        const val DELETE_BODY = "Every version is removed. The conversation keeps a note that it was here. You can undo this for a few seconds afterwards."
        const val DELETE_CONFIRM = "Delete artifact"
        const val KEEP = "Keep it"
        const val RENAMED = "Artifact renamed"
        fun deleted(name: String) = "\"$name\" deleted"
        fun writtenIn(title: String) = "Written in \"$title\""
        fun answers(title: String) = "Form answers from \"$title\""
        const val UNREADABLE_SPEC = "This version's spec could not be read, so the form cannot be drawn. The Spec view shows its text."
        fun notAllowed(member: String) = "$member is not one of the members a form here may use"
        const val PREVIOUS = "Show the version before"
        const val NEXT = "Show the version after"
        fun heading(number: Int, count: Int) = "Version $number of $count"
        fun note(by: String, note: String) = "$by · $note"
        const val ASK_HINT = "Fern writes the change as a new version in the conversation it came from."
    }

    object Artifacts {
        const val TITLE = "Artifacts"
        const val DESCRIPTION = "Everything written in a conversation, from every project, with every version kept."
        const val LIST = "Artifacts"
        const val KIND = "Kind"
        const val ANY_KIND = "Every kind"
        const val PROJECT = "Project"
        const val ANY_PROJECT = "Every project"
        const val SORT = "Order"
        const val NEWEST = "Changed lately"
        const val TITLE_ORDER = "By title"
        const val MOST_VERSIONS = "Most versions"
        const val NO_MATCH_TITLE = "No artifact matches"
        const val NO_MATCH_BODY = "Try another kind or project."
        const val CLEAR = "Clear the filters"
        const val EMPTY_TITLE = "Nothing written yet"
        const val EMPTY_BODY = "Ask Fern for a brief, a table, a chart, a script or a form in any conversation, and it is kept here."
        fun row(kind: String, project: String) = "$kind · $project"
        fun meta(versions: Int, day: String) = "${plural(versions, "version")} · $day"
        fun count(shown: Int, total: Int) = if (shown == total) plural(total, "artifact") else "$shown of $total artifacts"
    }

    object History {
        const val TITLE = "History"
        const val DESCRIPTION = "Every conversation, newest first. The search reads titles and everything that was said."
        const val LIST = "Conversations"
        const val SEARCH = "Search conversations"
        const val SEARCH_PLACEHOLDER = "Words from a title or a reply"
        const val SHOW = "Show"
        const val ACTIVE = "Active"
        const val PINNED = "Pinned"
        const val ARCHIVED = "Archived"
        const val PROJECT = "Project"
        const val ANY_PROJECT = "Every project"
        fun row(project: String, messages: Int) = "$project · ${plural(messages, "message")}"
        fun more(title: String) = "Actions for $title"
        fun count(shown: Int, total: Int) = if (shown == total) plural(total, "conversation") else "$shown of $total conversations"
        fun noMatch(query: String) = "Nothing said matches \"$query\""
        const val NO_MATCH_SCOPE = "No conversation here"
        const val NO_MATCH_BODY = "Try fewer words, or look in another project or among the archived ones."
        const val CLEAR = "Clear the filters"
        const val EMPTY_TITLE = "No conversations yet"
        const val EMPTY_BODY = "Open a project and ask Fern about its sources."
        const val GO_PROJECTS = "Go to your projects"
    }

    object Settings {
        const val TITLE = "Settings"
        const val DESCRIPTION = "How Understory looks, how Fern replies, and what this phone keeps."
        const val APPEARANCE = "Appearance"
        const val THEME = "Theme"
        const val THEME_HELP = "Each theme is a whole design: its type, its shapes and its colours."
        const val MODE = "Mode"
        const val LIGHT = "Light"
        const val DARK = "Dark"
        const val DEVICE = "Device"
        const val DENSITY = "Density"
        const val DENSITY_HELP = "How closely rows and controls sit. Auto follows the theme."
        val DENSITIES = mapOf(Density.System to "Auto", Density.Compact to "Tight", Density.Standard to "Normal", Density.Comfortable to "Roomy")
        const val FERN = "Fern"
        const val TONE = "Tone"
        const val TONE_HELP = "A scripted variant of the same answers. No model is called."
        val TONES = mapOf(Tone.Plain to "Plain", Tone.Warm to "Warm", Tone.Formal to "Formal")
        const val LENGTH = "Length"
        const val LENGTH_HELP = "Brief gives the lead and two points. Thorough adds what the sources leave open."
        val LENGTHS = mapOf(Length.Brief to "Brief", Length.Standard to "Standard", Length.Thorough to "Thorough")
        const val REASONING = "Show reasoning"
        const val REASONING_HELP = "Each reply keeps the steps Fern took, folded above the answer."
        const val INSTRUCTIONS = "Custom instructions"
        const val INSTRUCTIONS_LABEL = "What should Fern keep in mind?"
        const val INSTRUCTIONS_HELP = "Fern notes them in its reasoning on every reply. Up to 400 characters."
        const val INSTRUCTIONS_EMPTY = "None yet"
        const val SAVE = "Save instructions"
        const val DISCARD = "Discard"
        const val EDIT = "Edit"
        const val EDIT_INSTRUCTIONS = "Edit the custom instructions"
        const val SAVED = "Instructions saved"
        const val DEMO = "The demo"
        const val RESET = "Reset the demo data"
        const val RESET_HELP = "Puts back the three seeded projects and removes everything you added or changed."
        const val RESET_BUTTON = "Reset"
        const val RESET_TITLE = "Reset the demo data?"
        const val RESET_BODY =
            "Your projects, conversations, sources and artifacts are replaced by the seeded ones. How Fern replies goes back to its defaults. The theme and mode stay as they are. This cannot be undone."
        const val RESET_CONFIRM = "Reset everything"
        const val RESET_CANCEL = "Keep my data"
        const val RESET_DONE = "The demo data is back as it started"
        const val ACCOUNT = "Account"
        const val SIGN_OUT = "Sign out"
        fun signOutHelp(name: String) = "Signed in as $name. The workspace stays on this phone."
        const val KEPT = "Kept on this phone"
        fun keptHelp(projects: Int, sources: Int, conversations: Int, artifacts: Int) =
            "${plural(projects, "project")}, ${plural(sources, "source")}, ${plural(conversations, "conversation")} and ${plural(artifacts, "artifact")}."
    }
}
