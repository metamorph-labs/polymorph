// Every word the app shows, in one place. They are the web app's
// (`apps/research/src/words/`), written for a phone where the web speaks of a
// browser, a sidebar, a panel or a keyboard. Fern's own replies are its
// script's, in `Core/Library.swift`.

import Foundation

enum Words {
  static let product = "Understory"
  static let assistant = "Fern"

  /// "1 source", "3 sources".
  static func plural(_ count: Int, _ one: String, _ many: String? = nil) -> String {
    "\(count) \(count == 1 ? one : many ?? "\(one)s")"
  }

  /// When something happened, as a person says it: "just now", "5 minutes
  /// ago", "yesterday", "12 Nov".
  static func ago(_ at: Date, _ now: Date, calendar: Calendar = .current) -> String {
    let minutes = Int(now.timeIntervalSince(at) / 60)
    let days =
      calendar.dateComponents(
        [.day], from: calendar.startOfDay(for: at), to: calendar.startOfDay(for: now)
      ).day
      ?? 0
    if minutes < 1 { return "just now" }
    if minutes < 60 { return "\(plural(minutes, "minute")) ago" }
    if days == 0 { return "\(plural(minutes / 60, "hour")) ago" }
    if days == 1 { return "yesterday" }
    if days < 7 { return "\(plural(days, "day")) ago" }
    let sameYear = calendar.component(.year, from: at) == calendar.component(.year, from: now)
    return format(at, sameYear ? "d MMM" : "d MMM yyyy", calendar: calendar)
  }

  /// A day in full: "9 December 2026".
  static func day(_ at: Date, calendar: Calendar = .current) -> String {
    format(at, "d MMMM yyyy", calendar: calendar)
  }

  private static func format(_ at: Date, _ pattern: String, calendar: Calendar) -> String {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en_GB")
    formatter.calendar = calendar
    formatter.timeZone = calendar.timeZone
    formatter.dateFormat = pattern
    return formatter.string(from: at)
  }

  enum Shell {
    static let projects = "Projects"
    static let artifacts = "Artifacts"
    static let history = "History"
    static let settings = "Settings"
    static let undo = "Undo"
    static func undone(_ label: String) -> String { "Put back: \(label)" }
    static let signedOut = "Signed out"
  }

  enum SignIn {
    static let title = "Sign in to Understory"
    static let description =
      "A research workspace: keep a project’s sources in one place and work through them with Fern."
    static let choose = "Who are you today?"
    static let `continue` = "Continue"
    static let scriptedTitle = "Fern follows a script"
    static let scripted =
      "No model is called and nothing leaves this phone. Fern matches your words to prepared turns and answers from the sources in each project."
    static let about: [String: String] = [
      "imani": "Plain answers of ordinary length.",
      "rafael": "Formal, thorough answers, with instructions of his own.",
      "noor": "Warm, brief answers.",
    ]
    static let footer =
      "A demo built from Polymorph’s members. The accounts are stand-ins and need no password."
    static let artAlt =
      "Tall trunks with ferns and sheets of paper on the forest floor between them."
  }

  enum Load {
    static let failed =
      "This did not load. Nothing was lost: it is kept on this phone, and reading it failed this once."
    static let back = "Back"
    static let refresh = "Refresh"
  }

  enum Filters {
    static let clear = "Clear filters"
    static let filters = "Filters"
  }

  enum Missing {
    static let title = "Nothing lives here any more"
    static let body = "It may have been deleted. Your projects are where you left them."
    static let projects = "Go to your projects"
    static let history = "Search your conversations"
  }

  enum Projects {
    static let title = "Projects"
    static func description(_ name: String) -> String {
      "Good to see you, \(name). Each project keeps its sources, its conversations and what was written from them."
    }
    static let create = "New project"
    static let list = "Your projects"
    static let emptyTitle = "No projects yet"
    static let emptyBody =
      "A project holds the sources for one question and the conversations about them. Make one, then add a source or attach a text file to your first message."
    static let quiet = "No conversations yet"
    static let quietShort = "New"
    static func active(_ day: String) -> String { "Last conversation \(day)" }
    static func counts(_ sources: Int, _ conversations: Int, _ artifacts: Int) -> String {
      "\(plural(sources, "source")) · \(plural(conversations, "conversation")) · \(plural(artifacts, "artifact"))"
    }
    static func more(_ name: String) -> String { "Actions for \(name)" }
    static let open = "Open the project"
    static let newChat = "New conversation"
    static let edit = "Edit name and summary"
    static let remove = "Delete project"
    static let noSummary = "No summary yet."
  }

  enum ProjectForm {
    static let newTitle = "New project"
    static let newHelp =
      "It starts with an empty library. Fern answers from whatever you add to it."
    static let editTitle = "Edit the project"
    static let editHelp = "The name and summary show on its card and at the top of its page."
    static let name = "Name"
    static let namePlaceholder = "What is being looked into"
    static let nameRequired = "A project needs a name."
    static let nameTaken = "Another project has this name."
    static let summary = "Summary"
    static let summaryHelp = "One or two sentences on what the project is trying to find out."
    static let create = "Create project"
    static let save = "Save"
    static let cancel = "Cancel"
    static let back = "Back"
    static func created(_ name: String) -> String { "\"\(name)\" created" }
    static let saved = "Project saved"
  }

  enum Project {
    static let rename = "Project name"
    static let newChat = "New conversation"
    static let more = "Project actions"
    static let back = "All projects"
    static let tabs = "Project"
    static let conversations = "Conversations"
    static let sources = "Sources"
    static let artifacts = "Artifacts"
    static func conversationRow(_ messages: Int, _ day: String, _ state: String) -> String {
      (state.isEmpty ? "" : "\(state) · ") + "\(plural(messages, "message")) · \(day)"
    }
    static let pinned = "Pinned"
    static let archived = "Archived"
    static func showArchived(_ count: Int) -> String {
      "Show \(plural(count, "archived conversation"))"
    }
    static let hideArchived = "Hide archived conversations"
    static let noConversations = "No conversations yet"
    static let noConversationsBody =
      "Ask Fern about the sources in this project. Fern follows a script, and no model is called."
    static let noConversationsNoSources =
      "This project has no sources yet. Add a few text files to its library first, and then ask Fern about them."
    static func artifactRow(_ kind: String, _ versions: Int, _ day: String) -> String {
      "\(kind) · \(plural(versions, "version")) · \(day)"
    }
    static let noArtifacts = "Nothing written yet"
    static let noArtifactsBody =
      "Ask Fern for a brief, a table, a chart, a script or a form, and it is kept here with every version."
    static let created = "Created"
    static let library = "Library"
    static let words = "Words in the library"
    static let facts = "About the project"
    static func deleted(_ name: String) -> String { "\"\(name)\" deleted" }
    static let deleteBody =
      "Its sources, conversations and artifacts are removed with it. You can undo this for a few seconds afterwards."
    static let deleteConfirm = "Delete project"
    static let keep = "Keep it"
    static func deleteTitle(_ name: String) -> String { "Delete \"\(name)\"?" }
    static let goneTitle = "This project is gone"
    static let goneBody = "It may have been deleted. Your other projects are where you left them."
    static let save = "Save"
    static let cancel = "Cancel"
  }

  enum Library {
    static let list = "Sources"
    static let search = "Filter the sources"
    static let clear = "Clear the filter"
    static let kind = "Kind"
    static let anyKind = "Every kind"
    static func noMatch(_ query: String) -> String { "No source holds \"\(query)\"." }
    static let noMatchBody = "Try fewer words, or another kind."
    static let add = "Add sources"
    static let kinds: [SourceKind: String] = [
      .report: "Report", .interview: "Interview", .dataset: "Data notes", .paper: "Paper",
      .memo: "Memo", .upload: "Your file",
    ]
    static let emptyTitle = "The library is empty"
    static let emptyBody =
      "Add text files and Fern answers from them. Each file is read on this phone, and nothing is uploaded."
    static func row(_ kind: String, _ author: String, _ paragraphs: Int) -> String {
      "\(kind) · \(author) · \(plural(paragraphs, "paragraph"))"
    }
    static func cited(_ count: Int) -> String { "Cited in \(plural(count, "conversation"))" }
  }

  enum Add {
    static let title = "Add sources"
    static let help =
      "Text files up to 500 KB: .txt, .md, .csv, .json or .log. They are read on this phone and nothing is uploaded."
    static let drop = "Choose text files"
    static let hint = "Up to 500 KB each"
    static let cancel = "Cancel"
    static let confirmNone = "Add to the library"
    static func confirm(_ count: Int) -> String { "Add \(plural(count, "source"))" }
    static func added(_ count: Int) -> String {
      count == 1 ? "Source added to the library" : "\(count) sources added to the library"
    }
    static let unreadable = "This file has no text that can be read."
    static let tooBig = "Over 500 KB. Understory reads small text files."
    static let wrongType = "Not a text file. Understory reads .txt, .md, .csv, .json and .log."
    static let ready = "Ready to add"
    static let uploading = "Reading"
    static let nothing = "Choose at least one text file that can be read."
    static let retry = "Read it again"
    static func remove(_ name: String) -> String { "Remove \(name)" }
    static func progress(_ name: String) -> String { "Reading \(name)" }
    static func announce(_ name: String, _ state: String) -> String { "\(name): \(state)" }
    static let failedState = "could not be added"
    static let back = "Back"
  }

  enum Reader {
    static let more = "Source actions"
    static let ask = "Start a conversation"
    static let remove = "Remove from the library"
    static let kind = "Kind"
    static let author = "Author"
    static let published = "Written"
    static let origin = "From"
    static let added = "Added"
    static let length = "Length"
    static let facts = "About the source"
    static func paragraph(_ number: Int) -> String { "Paragraph \(number)" }
    static func citedPassage(_ number: Int) -> String { "The cited passage: paragraph \(number)" }
    static let cited = "Cited"
    static func citedIn(_ count: Int) -> String { "Cited in \(plural(count, "conversation"))" }
    static func length(_ words: Int, _ paragraphs: Int) -> String {
      "\(plural(words, "word")) in \(plural(paragraphs, "paragraph"))"
    }
    static let failed =
      "This source could not be read. The text did not arrive. Nothing was lost, and the rest of the library still reads."
    static func deleteTitle(_ name: String) -> String { "Remove \"\(name)\"?" }
    static let deleteBody =
      "Fern stops answering from it. You can undo this for a few seconds afterwards."
    static func deleteBodyCited(_ count: Int) -> String {
      "Fern stops answering from it. \(plural(count, "conversation")) cite it, and those citations will say the source was removed. You can undo this for a few seconds afterwards."
    }
    static let deleteConfirm = "Remove source"
    static let keep = "Keep it"
    static func removed(_ name: String) -> String { "\"\(name)\" removed" }
    static let goneTitle = "This source is gone"
    static let goneBody =
      "It was removed from the library. The answers that cited it keep their numbers."
  }

  enum Chat {
    static let newTitle = "New conversation"
    static func description(_ project: String, _ sources: Int) -> String {
      sources == 0
        ? "\(project) · Fern has no sources to answer from yet"
        : "\(project) · Fern answers from \(plural(sources, "source"))"
    }
    static let thread = "Conversation"
    static let jump = "Jump to the latest"
    static let you = "You"
    static func emptyTitle(_ project: String) -> String { "Ask Fern about \(project)" }

    static func emptyBody(_ sources: Int) -> String {
      "Fern follows a script and answers from the \(plural(sources, "source")) here. Nothing leaves this phone."
    }
    static let emptyBodyNone =
      "Fern follows a script. Add a source to the library, or attach a text file to your first message."
    static let more = "Conversation actions"
    static let rename = "Rename"
    static let pin = "Pin"
    static let unpin = "Unpin"
    static let archive = "Archive"
    static let restore = "Restore"
    static let remove = "Delete"
    static let composer = "Message Fern"
    static let placeholder =
      "Ask about the sources, or ask for a brief, a table, a chart, code or a form…"
    static let archivedPlaceholder = "This conversation is archived"
    static let send = "Send"
    static let stop = "Stop the answer"
    static let attach = "Attach text files"
    static func removeFile(_ name: String) -> String { "Remove \(name)" }
    static func reading(_ name: String) -> String { "Reading \(name)" }
    static let suggested = "Suggested prompts"
    static let style = "Reply style"
    static let styleTitle = "How Fern replies"
    static let styleHelp =
      "These are scripted variants of the same answers. They apply from your next message."
    static let hint = "Fern is scripted, and no model is called"
    static let genericPrompts = [
      "Summarise what the sources say", "Draft a brief from these sources",
      "Compare the sources in a table", "What can you do?",
    ]
    static let followUps: [ArtifactKind: [String]] = [
      .document: [
        "Make it shorter", "Add the open questions at the end", "Add a short summary at the top",
      ],
      .code: ["Add a test", "Add a header that says how to run it"],
      .table: ["Sort it by the first number", "Add a total row"],
      .chart: ["Switch it to lines", "Add a total"],
      .screen: ["Add a consent checkbox", "Add a rating", "Add a notes field"],
    ]
    static let tooBig = "Over 500 KB. Understory reads small text files."
    static let wrongType = "Not a text file. Understory reads .txt, .md, .csv, .json and .log."
    static let unreadable = "This file could not be read as text."
    static let emptyFile = "This file has no text in it."
    static func archived(_ day: String) -> String {
      "This conversation was archived on \(day). Fern does not answer in an archived conversation."
    }
    static let restoreIt = "Restore it"
    static let restored = "Conversation restored"
    static let goneTitle = "This conversation is gone"
    static let goneBody =
      "It may have been deleted. The project and its other conversations are still here."
    static let goneAction = "Back to the project"
  }

  enum Turn {
    static let reasoning = "Thinking…"
    static func reasoned(_ seconds: Int) -> String { "Thought for \(plural(seconds, "second"))" }
    static let plan = "Plan for this answer"
    static let sources = "Sources"
    static let stopped = "You stopped this answer."
    static let failed = "Fern lost the thread before the answer was finished. Nothing was changed."
    static let retry = "Try again"
    static let copy = "Copy the answer"
    static let copied = "Answer copied"
    static let regenerate = "Write another answer"
    static let helpful = "Helpful"
    static let unhelpful = "Not helpful"
    static let thanks = "Thanks. Noted on this answer."
    static let viewSources = "Read the cited passages"
    static let edit = "Edit and send again"
    static let previous = "Show the version before"
    static let next = "Show the version after"
    static func place(_ place: Int, _ count: Int) -> String { "\(place) / \(count)" }
    static func placeSpoken(_ place: Int, _ count: Int) -> String { "Version \(place) of \(count)" }
    static let editTitle = "Edit your message"
    static let editLabel = "Your message"
    static let editSend = "Send as a new branch"
    static let editCancel = "Cancel"
    static let editHelp =
      "The conversation branches here. The answers below stay on the old branch."
    static let removedSource = "A source that was removed"
    static func openArtifact(_ title: String) -> String { "Open \(title)" }
    static let artifactGone = "This artifact was deleted."
    static func artifactMeta(_ kind: String, _ version: Int) -> String {
      "\(kind) · version \(version)"
    }
    static let writing = "Being written…"
    static let partial = "Stopped before it was finished"
    static let approved = "Allowed"
    static let denied = "Not allowed"
    static let more = "More for this answer"
  }

  enum Passages {
    static let title = "Cited passages"
    static func description(_ count: Int) -> String {
      "\(plural(count, "passage")) this answer rests on."
    }
    static let close = "Close"
    static let open = "Open in the library"
    static func paragraph(_ number: Int) -> String { "Paragraph \(number)" }
    static let removed = "This source was removed from the library, so its text is gone."
  }

  enum Rename {
    static let conversation = "Rename the conversation"
    static let artifact = "Rename the artifact"
    static let label = "Name"
    static let save = "Save"
    static let cancel = "Cancel"
    static let conversationRequired = "A conversation needs a name."
    static let artifactRequired = "An artifact needs a name."
  }

  enum Conversations {
    static func deleteTitle(_ name: String) -> String { "Delete \"\(name)\"?" }
    static let deleteBody =
      "The conversation and everything Fern wrote in it are removed. You can undo this for a few seconds afterwards."
    static let deleteConfirm = "Delete conversation"
    static let keep = "Keep it"
    static let renamed = "Conversation renamed"
    static let pinned = "Pinned"
    static let unpinned = "Unpinned"
    static func archived(_ name: String) -> String { "\"\(name)\" archived" }
    static let restored = "Conversation restored"
    static func deleted(_ name: String) -> String { "\"\(name)\" deleted" }
  }

  enum Artifact {
    static let kinds: [ArtifactKind: String] = [
      .document: "Document", .code: "Code", .table: "Table", .chart: "Chart", .screen: "Form",
    ]
    static func by(_ by: String) -> String { by == "person" ? "You" : assistant }
    static func meta(_ number: Int, _ count: Int, _ note: String) -> String {
      "Version \(number) of \(count) · \(note)"
    }
    static let writing = "Fern is still writing it"
    static let views = "View"
    static let read = "Read"
    static let code = "Code"
    static let table = "Table"
    static let chart = "Chart"
    static let data = "Data"
    static let screen = "Form"
    static let spec = "Spec"
    static let compare = "Compare"
    static let version = "Version"
    static func version(_ number: Int, _ by: String, _ note: String) -> String {
      "Version \(number) · \(by) · \(note)"
    }
    static let copy = "Copy as text"
    static let copied = "Copied"
    static let more = "Artifact actions"
    static let conversation = "Open its conversation"
    static let edit = "Edit"
    static func restore(_ number: Int) -> String { "Restore version \(number)" }
    static func restoredNote(_ number: Int) -> String { "Restored version \(number)" }
    static func restored(_ number: Int, _ next: Int) -> String {
      "Version \(number) is back as version \(next)"
    }
    static let rename = "Rename"
    static let remove = "Delete"
    static let askLabel = "Ask Fern for a change"
    static let askPlaceholder = "What should change?"
    static let asked = "Sent to Fern"
    static let editTitle = "Edit by hand"
    static let editLabel = "The text"
    static func save(_ number: Int) -> String { "Save as version \(number)" }
    static let discard = "Discard changes"
    static func saved(_ number: Int) -> String { "Saved as version \(number)" }
    static let editNote = "Edited by hand"
    static let editHelp = "Your edit becomes a new version. Nothing is overwritten."
    static let compareFrom = "From"
    static let compareTo = "To"
    static func compareLabel(_ title: String) -> String { "Changes to \(title)" }
    static let same = "These two versions have the same text."
    static let oneTitle = "One version so far"
    static let oneBody =
      "Ask Fern for a change, or edit it yourself, and the two versions can be compared here."
    static func drawnAs(_ form: String) -> String { "Drawn as: \(form)" }
    static let formBar = "bars"
    static let formLine = "lines"
    static let tableWaiting = "The first row has not arrived yet."
    static func rows(_ title: String) -> String { "Rows of \(title)" }
    static let live =
      "This form is drawn from the spec Fern wrote, with the same members as the rest of Understory."
    static let sent = "What the form sent"
    static let sentHelp =
      "A press on its button handed these values back. Nothing has gone to Fern yet."
    static let send = "Send these to Fern"
    static let sendDiscard = "Discard"
    static let specLabel = "Form spec"
    static let values = "Values"
    static func faults(_ count: Int) -> String {
      count == 1
        ? "One part of the spec could not be drawn."
        : "\(count) parts of the spec could not be drawn."
    }
    static let goneTitle = "This artifact is gone"
    static let goneBody = "It was deleted, or the conversation that wrote it was."
    static let partial = "This version was stopped before it was finished."
    static func deleteTitle(_ name: String) -> String { "Delete \"\(name)\"?" }
    static let deleteBody =
      "Every version is removed. The conversation keeps a note that it was here. You can undo this for a few seconds afterwards."
    static let deleteConfirm = "Delete artifact"
    static let keep = "Keep it"
    static let renamed = "Artifact renamed"
    static func deleted(_ name: String) -> String { "\"\(name)\" deleted" }
    static func writtenIn(_ title: String) -> String { "Written in \"\(title)\"" }
    static func answers(_ title: String) -> String { "Form answers from \"\(title)\"" }
    static let unreadableSpec =
      "This version's spec could not be read, so the form cannot be drawn. The Spec view shows its text."
    static func notAllowed(_ member: String) -> String {
      "\(member) is not one of the members a form here may use"
    }
    static let previous = "Show the version before"
    static let next = "Show the version after"
    static func heading(_ number: Int, _ count: Int) -> String { "Version \(number) of \(count)" }
    static func note(_ by: String, _ note: String) -> String { "\(by) · \(note)" }
    static let askHint = "Fern writes the change as a new version in the conversation it came from."
  }

  enum Artifacts {
    static let title = "Artifacts"
    static let description =
      "Everything written in a conversation, from every project, with every version kept."
    static let list = "Artifacts"
    static let kind = "Kind"
    static let anyKind = "Every kind"
    static let project = "Project"
    static let anyProject = "Every project"
    static let sort = "Order"
    static let newest = "Changed lately"
    static let titleOrder = "By title"
    static let mostVersions = "Most versions"
    static let noMatchTitle = "No artifact matches"
    static let noMatchBody = "Try another kind or project."
    static let clear = "Clear the filters"
    static let emptyTitle = "Nothing written yet"
    static let emptyBody =
      "Ask Fern for a brief, a table, a chart, a script or a form in any conversation, and it is kept here."
    static func row(_ kind: String, _ project: String) -> String { "\(kind) · \(project)" }
    static func meta(_ versions: Int, _ day: String) -> String {
      "\(plural(versions, "version")) · \(day)"
    }
    static func count(_ shown: Int, _ total: Int) -> String {
      shown == total ? plural(total, "artifact") : "\(shown) of \(total) artifacts"
    }
  }

  enum History {
    static let title = "History"
    static let description =
      "Every conversation, newest first. The search reads titles and everything that was said."
    static let list = "Conversations"
    static let search = "Search conversations"
    static let searchPlaceholder = "Words from a title or a reply"
    static let show = "Show"
    static let active = "Active"
    static let pinned = "Pinned"
    static let archived = "Archived"
    static let project = "Project"
    static let anyProject = "Every project"
    static func row(_ project: String, _ messages: Int) -> String {
      "\(project) · \(plural(messages, "message"))"
    }
    static func more(_ title: String) -> String { "Actions for \(title)" }
    static func count(_ shown: Int, _ total: Int) -> String {
      shown == total ? plural(total, "conversation") : "\(shown) of \(total) conversations"
    }
    static func noMatch(_ query: String) -> String { "Nothing said matches \"\(query)\"" }
    static let noMatchScope = "No conversation here"
    static let noMatchBody =
      "Try fewer words, or look in another project or among the archived ones."
    static let clear = "Clear the filters"
    static let emptyTitle = "No conversations yet"
    static let emptyBody = "Open a project and ask Fern about its sources."
    static let goProjects = "Go to your projects"
  }

  enum Settings {
    static let title = "Settings"
    static let description = "How Understory looks, how Fern replies, and what this phone keeps."
    static let appearance = "Appearance"
    static let theme = "Theme"
    static let themeHelp = "Each theme is a whole design: its type, its shapes and its colours."
    static let mode = "Mode"
    static let light = "Light"
    static let dark = "Dark"
    static let device = "Device"
    static let density = "Density"
    static let densityHelp = "How closely rows and controls sit. Auto follows the theme."
    static let densities: [Density: String] = [
      .system: "Auto", .compact: "Tight", .standard: "Normal", .comfortable: "Roomy",
    ]
    static let fern = "Fern"
    static let tone = "Tone"
    static let toneHelp = "A scripted variant of the same answers. No model is called."
    static let tones: [Tone: String] = [.plain: "Plain", .warm: "Warm", .formal: "Formal"]
    static let length = "Length"
    static let lengthHelp =
      "Brief gives the lead and two points. Thorough adds what the sources leave open."
    static let lengths: [Length: String] = [
      .brief: "Brief", .standard: "Standard", .thorough: "Thorough",
    ]
    static let reasoning = "Show reasoning"
    static let reasoningHelp = "Each reply keeps the steps Fern took, folded above the answer."
    static let instructions = "Custom instructions"
    static let instructionsLabel = "What should Fern keep in mind?"
    static let instructionsHelp =
      "Fern notes them in its reasoning on every reply. Up to 400 characters."
    static let instructionsEmpty = "None yet"
    static let save = "Save instructions"
    static let discard = "Discard"
    static let edit = "Edit"
    static let editInstructions = "Edit the custom instructions"
    static let saved = "Instructions saved"
    static let demo = "The demo"
    static let reset = "Reset the demo data"
    static let resetHelp =
      "Puts back the three seeded projects and removes everything you added or changed."
    static let resetButton = "Reset"
    static let resetTitle = "Reset the demo data?"
    static let resetBody =
      "Your projects, conversations, sources and artifacts are replaced by the seeded ones. How Fern replies goes back to its defaults. The theme and mode stay as they are. This cannot be undone."
    static let resetConfirm = "Reset everything"
    static let resetCancel = "Keep my data"
    static let resetDone = "The demo data is back as it started"
    static let account = "Account"
    static let signOut = "Sign out"
    static func signOutHelp(_ name: String) -> String {
      "Signed in as \(name). The workspace stays on this phone."
    }
    static let kept = "Kept on this phone"
    static func keptHelp(_ projects: Int, _ sources: Int, _ conversations: Int, _ artifacts: Int)
      -> String
    {
      "\(plural(projects, "project")), \(plural(sources, "source")), \(plural(conversations, "conversation")) and \(plural(artifacts, "artifact"))."
    }
  }
}
