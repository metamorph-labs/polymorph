// Every word a person reads in Brindle, in one place: the web app's `words/`,
// with the words for what a phone does differently. The emitted screens'
// fixed words are in their specs, and are the same words as these.

import Foundation

enum Words {
  static let product = "Brindle"
  static let company = "Marlow Transit"
  static let someoneWhoLeft = "Someone who left"
  static let justNow = "just now"
  static let failure = "Brindle could not load this. That is usually a moment’s trouble, so try once more."

  /// A count with its noun: "1 page", "12 pages".
  static func plural(_ count: Int, _ one: String, _ many: String? = nil) -> String {
    "\(count.formatted()) \(count == 1 ? one : (many ?? one + "s"))"
  }

  enum Tabs {
    static let home = "Home"
    static let spaces = "Spaces"
    static let search = "Search"
    static let changes = "Changes"
    static let more = "More"
  }

  enum Toasts {
    static let undo = "Undo"
    static let undone = "Put back"
  }

  enum SignIn {
    static let title = "Open the Marlow wiki"
    static let description =
      "Brindle is where Marlow Transit writes things down. This is a demo, so pick who to be."
    static func full(_ role: String) -> String {
      "\(role). Follows pages, has drafts and open comment threads."
    }
    static func lead(_ role: String) -> String {
      "\(role). Owns the support notes and has a draft in progress."
    }
    static func fresh(_ role: String) -> String { "\(role). Joined this week, follows nothing yet." }
  }

  enum Home {
    static func greeting(_ hour: Int, _ name: String) -> String {
      if hour < 12 { return "Good morning, \(name)" }
      return hour < 18 ? "Good afternoon, \(name)" : "Good evening, \(name)"
    }
    static let description = "What changed while you were away, and the pages you keep close."
    static let upToDate = "You are up to date"
    static let pages = "Pages"
    static func pagesNote(_ spaces: Int) -> String { "across \(plural(spaces, "space"))" }
    static let week = "Changes this week"
    static let weekNote = "Edits and new pages, day by day"
    static func weekSpark(_ label: String) -> String { "\(label), the last fourteen days" }
    static let comments = "Open threads"
    static func commentsNote(_ mine: Int) -> String {
      mine == 0 ? "None on pages you follow" : "\(mine) on pages you follow"
    }
    static let review = "Pages to check"
    static func reviewNote(_ months: Int) -> String {
      months == 12 ? "Not confirmed in a year" : "Not confirmed in \(plural(months, "month"))"
    }
    static let loading = "Loading"
    static func created(_ name: String) -> String { "\(name) wrote this page" }
    static func edited(_ name: String, _ note: String) -> String { "\(name): \(note)" }
    static func commented(_ name: String, _ words: String) -> String { "\(name) commented: \(words)" }
    static func resolved(_ name: String) -> String { "\(name) resolved a comment thread" }
    static let untitled = "Untitled page"
    static let newDraft = "A new page"
    static let saved = "Draft"
    static let emptyFollowingTitle = "You follow nothing yet"
    static let emptyFollowingBody =
      "Follow a page and its changes are listed here. Start with the page you would be lost without."
    static let emptyStarredTitle = "No starred pages"
    static let emptyStarredBody = "Star a page to keep it one tap away."
  }

  enum Space {
    static func pages(_ count: Int) -> String { count == 0 ? "No pages yet" : plural(count, "page") }
    static func treeLabel(_ space: String) -> String { "The pages of \(space)" }
    static let back = "Back to the tree"
    static let pageBack = "Spaces"
    static let newPage = "New page"
    static let noneTitle = "Pick a page"
    static let noneBody = "Choose a page in the tree to see what it holds, move it or open it."
    static let emptyTitle = "This space has no pages yet"
    static let emptyBody = "A space starts with one page. Write the first, or begin from a template."
    static let emptyAction = "Write the first page"
    static let templates = "Start from a template"
    static let missingTitle = "No space here"
    static let missingBody = "This space does not exist. The link may be wrong."
    static let open = "Open the page"
    static let up = "Move up"
    static let down = "Move down"
    static let more = "More actions"
    static let updated = "Updated"
    static let by = "By"
    static let length = "Length"
    static func wordCount(_ count: Int, _ minutes: Int) -> String {
      "\(plural(count, "word")), \(minutes) min read"
    }
    static let versions = "Versions"
    static let comments = "Open comments"
    static let under = "Pages under it"
    static let outline = "What it covers"
    static let noOutline = "This page has no headings."
    static let opening = "How it starts"
    static func movedUp(_ title: String) -> String { "“\(title)” moved up" }
    static func movedDown(_ title: String) -> String { "“\(title)” moved down" }
  }

  enum Move {
    static func title(_ name: String) -> String { "Move “\(name)”" }
    static let description = "Every page under it moves with it."
    static let space = "Space"
    static let parent = "Under"
    static let parentHelp = "Pick the page it should sit under, or leave it at the top of the space."
    static let top = "The top of the space"
    static let same = "That is where it sits now."
    static let confirm = "Move the page"
    static let cancel = "Cancel"
    static func topOf(_ space: String) -> String { "the top of \(space)" }
  }

  enum Page {
    static let back = "Back"
    static let contents = "On this page"
    static func copyLink(_ heading: String) -> String { "Copy a link to “\(heading)”" }
    static let copied = "Link copied"
    static func tableCaption(_ columns: String) -> String { "Table: \(columns)" }
    static let sources = "Sources"
    static let breadcrumbs = "Where this page sits"
    static func updated(_ name: String, _ when: String) -> String { "Updated \(when) by \(name)" }
    static func readingTime(_ minutes: Int) -> String { "\(minutes) min read" }
    static func version(_ number: Int) -> String { "Version \(number)" }
    static let archived = "Archived"
    static let draft = "Your draft"
    static let edit = "Edit"
    static let continueDraft = "Continue your draft"
    static let star = "Star"
    static let starred = "Starred"
    static let follow = "Follow"
    static let following = "Following"
    static func comments(_ count: Int) -> String { count == 0 ? "Comments" : "Comments (\(count))" }
    static let share = "Share"
    static let more = "More actions"
    static let history = "History"
    static let move = "Move…"
    static let addChild = "Add a page under this one"
    static let showInTree = "Show in its space"
    static let archive = "Move to the archive"
    static let restore = "Restore from the archive"
    static let remove = "Delete for good…"
    static let shareTitle = "Anyone at Marlow can open this link."
    static let shareField = "Link to this page"
    static let shareCopy = "Copy the link"
    static func link(_ id: String) -> String { "https://wiki.marlow.example/pages/\(id)" }
    static let deleteBody =
      "Its versions and comments go with it, and so does every page under it. You can undo this for a few seconds after."
    static func deleteTitle(_ name: String) -> String { "Delete “\(name)” for good?" }
    static let deleteConfirm = "Delete the page"
    static let deleteCancel = "Keep it"
    static let failed = "This page did not load. That is usually a moment’s trouble, so try once more."
    static let emptyTitle = "This page has no words yet"
    static let emptyBody = "Someone made the page and has not written it. You could."
    static let emptyAction = "Write it"
    static let children = "Pages under this one"
    static let missingTitle = "No page here"
    static let missingBody =
      "This page does not exist. It may have been deleted for good, or the link may be wrong."
    static let missingAction = "Go to the home page"
    static let sourcesLabel = "The sources of this page"

    enum Toasts {
      static let starred = "Starred. It is on your home page."
      static let unstarred = "Removed from your starred pages"
      static let followed = "Following. You will see its changes on your home page."
      static let unfollowed = "No longer following"
      static func archived(_ title: String) -> String { "“\(title)” is in the archive" }
      static func archivedWith(_ title: String, _ count: Int) -> String {
        "“\(title)” and \(plural(count, "page")) under it are in the archive"
      }
      static func restored(_ title: String) -> String { "“\(title)” is back in its space" }
      static func deleted(_ title: String) -> String { "“\(title)” is deleted" }
      static func moved(_ title: String, _ place: String) -> String { "“\(title)” now sits under \(place)" }
    }
  }

  enum Banner {
    static func archived(_ when: String) -> String {
      "This page was moved to the archive on \(when). It is kept for the record and may be out of date."
    }
    static let restore = "Restore it"
    static func oldVersion(_ number: Int, _ latest: Int, _ when: String) -> String {
      "You are reading version \(number) of \(latest), from \(when)."
    }
    static let current = "Read the current version"
    static func stale(_ when: String) -> String {
      "Nobody has confirmed this page since \(when). Check it before you rely on it."
    }
    static let confirm = "It is still right"
    static let confirmed = "Thanks. The page is marked as checked today."
  }

  static let callouts = ["Note": "Note", "Tip": "Tip", "Warning": "Warning", "Important": "Important"]

  enum Comments {
    static let title = "Comments"
    static func description(_ count: Int) -> String {
      count == 0 ? "Nothing is open on this page." : "\(plural(count, "open thread")) on this page."
    }
    static let close = "Close the comments"
    static func threadLabel(_ quote: String) -> String { "Comments on “\(quote)”" }
    static let lost = "The words this was about have been rewritten since."
    static let newTitle = "New comment"
    static let start = "Start a thread"
    static let sentence = "On the words"
    static let sentenceHelp = "Pick the sentence your comment is about."
    static let sentencePlaceholder = "Pick a sentence"
    static let sentenceMissing = "Pick the sentence first."
    static let textMissing = "Write your comment first."
    static let placeholder = "Say what you think. Type @ and a name to mention someone."
    static let replyPlaceholder = "Reply. Type @ and a name to mention someone."
    static let field = "Your comment"
    static let replyField = "Your reply"
    static let post = "Comment"
    static let send = "Send reply"
    static let cancel = "Cancel"
    static let resolve = "Resolve"
    static let reopen = "Reopen"
    static func resolvedBy(_ name: String) -> String { "Resolved by \(name)" }
    static let edit = "Edit"
    static let save = "Save"
    static let remove = "Delete"
    static let edited = "edited"
    static let replies = "Replies"
    static func showResolved(_ count: Int) -> String { "Resolved threads (\(count))" }
    static let emptyTitle = "No comments yet"
    static let emptyBody = "Start a thread on a sentence of the page, and anyone can reply to it."
    static func actions(_ name: String) -> String { "Actions for \(name)’s comment" }

    enum Toasts {
      static let posted = "Comment added"
      static let replied = "Reply added"
      static func mentioned(_ names: String) -> String { "Reply added. \(names) will see it." }
      static let resolved = "Thread resolved"
      static let reopened = "Thread reopened"
      static let deleted = "Comment deleted"
      static let saved = "Comment saved"
    }
  }

  enum Edit {
    static func editTitle(_ name: String) -> String { "Edit “\(name)”" }
    static let editDescription = "Your draft is kept as you type. Nobody else sees it until you publish."
    static let newTitle = "New page"
    static let newDescription = "Write the page. Your draft is kept as you type."
    static let title = "Title"
    static let titlePlaceholder = "What is this page about?"
    static let titleMissing = "Give the page a title before you publish."
    static let body = "The page"
    static let bodyPlaceholder = "Write the page. Type @ and a name to mention someone, and [1] to cite the first source."
    static let bodyMissing = "Write something before you publish."
    static let write = "Write"
    static let preview = "Preview"
    static let previewEmpty = "Nothing to preview yet."
    static let clean = "No changes yet"
    static let kept = "Draft kept"
    static func words(_ count: Int, _ minutes: Int) -> String {
      "\(plural(count, "word")), about \(minutes) min to read"
    }
    static let publish = "Publish…"
    static let publishNew = "Publish the page"
    static let discard = "Discard the draft"
    static let close = "Close"
    static let createdNote = "Created the page."
    static let sources = "Sources"
    static let sourcesNote = "What the page rests on. Add a source here, then type its number in brackets, [1], to cite it."
    static let sourcesNone = "This page cites nothing yet."
    static let addSource = "Add a source"
    static func removeSource(_ title: String) -> String { "Remove the source “\(title)”" }
    static let sourceDescription = "A document, a page or a conversation the page rests on."
    static let sourceName = "What it is called"
    static let sourceOrigin = "Where it is kept"
    static let sourceOriginHelp = "A few words: “Finance drive”, “Ops handbook”."
    static let sourceSnippet = "The passage the page rests on"
    static let sourceSave = "Add the source"
    static let cancel = "Cancel"
    static let helpLabel = "How to format a page"
    static let helpIntro = "A page is written as text. These are the marks it reads."
    static let helpCaption = "What to type"
    static let helpFor = "For"
    static let helpType = "Type"
    static let helpRows: [(String, String)] = [
      ("A heading", "# , ## or ### and a space at the start of a line"),
      ("A list", "- or 1. and a space at the start of a line"),
      ("Bold, italic, code", "**bold**, *italic*, `code`"),
      ("A link", "[the words](/pages/hb-welcome)"),
      ("A callout", "> and Note:, Tip:, Warning: or Important:"),
      ("A table", "```table, then one row a line with | between cells, then ```"),
      ("A mention", "@ and a name"),
      ("A citation", "The source’s number in brackets: [1]"),
    ]
    static let publishTitle = "Publish this version"
    static let publishDescription = "Say what you changed, so the next reader of the history knows why."
    static let note = "What changed"
    static let notePlaceholder = "Raised the expense limit to match the new policy"
    static let noteMissing = "Say what changed, in a few words."
    static func summary(_ added: Int, _ removed: Int) -> String {
      added == 0 && removed == 0
        ? "The words are the same as the published page."
        : "\(plural(added, "line")) added, \(plural(removed, "line")) removed."
    }
    static let confirm = "Publish"
    static let keepEditing = "Keep editing"
    static let changes = "What you changed"
    static let discardTitle = "Discard this draft?"
    static let discardBody = "Your unpublished changes go. The published page stays as it is."
    static let discardBodyNew = "The page you started goes. Nothing was published."
    static let keep = "Keep it"
    static let archivedTitle = "This page is in the archive"
    static let archivedBody = "An archived page is kept as it was. Restore it to edit it."

    enum Toasts {
      static func published(_ title: String) -> String { "“\(title)” is published" }
      static func created(_ title: String) -> String { "“\(title)” is in the wiki" }
      static let discarded = "Draft discarded"
      static let sourceAdded = "Source added. Type its number in brackets to cite it."
    }
  }

  enum NewPage {
    static let blank = "A blank page"
    static let blankSummary = "Start with nothing but a title."
    static let top = "The top of the space"
  }

  enum History {
    static func title(_ name: String) -> String { "History of “\(name)”" }
    static func description(_ count: Int) -> String {
      "\(plural(count, "version")). Pick one to see what it changed, compare any two, or put an old one back."
    }
    static let pageBack = "Back to the page"
    static let back = "Back to the versions"
    static let listLabel = "Versions, newest first"
    static func version(_ number: Int) -> String { "Version \(number)" }
    static let current = "Current"
    static let noneTitle = "Pick a version"
    static let noneBody = "Choose a version to see what changed in it."
    static func by(_ name: String, _ when: String) -> String { "\(name), \(when)" }
    static let compare = "Compare with"
    static func compareOption(_ number: Int, _ note: String) -> String { "Version \(number): \(note)" }
    static let nothingBefore = "Nothing (the whole page)"
    static func lines(_ added: Int, _ removed: Int) -> String {
      "\(plural(added, "line")) added, \(plural(removed, "line")) removed"
    }
    static let same = "These two versions read the same."
    static func diffLabel(_ from: String, _ to: String) -> String { "Changes from \(from) to \(to)" }
    static let read = "Read this version"
    static let restore = "Restore this version"
    static let isCurrent = "This is what the page shows now."
    static func confirmTitle(_ number: Int) -> String { "Restore version \(number)?" }
    static let confirmBody =
      "The page will read as it did then. This is published as a new version, so nothing is lost."
    static let confirm = "Restore it"
    static let cancel = "Cancel"
    static func restoredNote(_ number: Int) -> String { "Restored version \(number)." }
    static func restored(_ number: Int) -> String { "Version \(number) is the page again" }
    static let diffFrom = "Before"
    static let diffTo = "After"
    static let diffAdded = "Added"
    static let diffRemoved = "Removed"
    static func diffUnchanged(_ count: Int) -> String { "\(plural(count, "unchanged line")) hidden" }
  }

  enum Search {
    static let title = "Search"
    static let description = "Every word of every page, in every space."
    static let label = "Search the wiki"
    static let placeholder = "Words in a page or its title"
    static let clear = "Clear the search"
    static let space = "Space"
    static let anySpace = "Every space"
    static let author = "Written by"
    static let anyAuthor = "Anyone"
    static let within = "Changed"
    static func withinLabel(_ within: Within) -> String {
      switch within {
      case .any: "At any time"
      case .week: "In the last week"
      case .month: "In the last month"
      case .quarter: "In the last three months"
      case .year: "In the last year"
      }
    }
    static let sort = "Order"
    static func sortLabel(_ sort: SortBy) -> String {
      switch sort {
      case .relevance: "Best match first"
      case .updated: "Newest first"
      case .title: "By title"
      }
    }
    static let reset = "Clear the filters"
    static func found(_ count: Int, _ text: String) -> String {
      text.isEmpty ? plural(count, "page") : "\(plural(count, "page")) for “\(text)”"
    }
    static func open(_ title: String) -> String { "Open “\(title)”" }
    static func line(_ name: String, _ when: String) -> String { "Last changed by \(name), \(when)" }
    static let pages = "Pages of results"
    static let noneTitle = "No page says that"
    static let noneBody =
      "Try fewer words, another spelling, or clear the filters. Search reads titles and the words of pages."
    static let startTitle = "What are you looking for?"
    static let startBody = "Type a word or two. Results appear as you type and mark the words they found."
    static let recent = "Your recent searches"
    static let tryTitle = "Things people look for"
    static let tries = ["expenses", "on-call", "holiday timetable", "incident", "release", "accessibility"]
  }

  enum Activity {
    static let title = "Recent changes"
    static let description = "Every page written, edited and commented on, newest first."
    static let label = "What changed in the wiki"
    static func kind(_ kind: WikiEvent.Kind) -> String {
      switch kind {
      case .created: "wrote"
      case .edited: "edited"
      case .commented: "commented on"
      case .resolved: "resolved a thread on"
      }
    }
    static func line(_ name: String, _ kind: WikiEvent.Kind) -> String { "\(name) \(Activity.kind(kind))" }
    static let kindFilter = "Kind of change"
    static let allKinds = "Every kind"
    static func kindOption(_ kind: WikiEvent.Kind) -> String {
      switch kind {
      case .created: "New pages"
      case .edited: "Edits"
      case .commented: "Comments"
      case .resolved: "Resolved threads"
      }
    }
    static let space = "Space"
    static let anySpace = "Every space"
    static let person = "Person"
    static let anyone = "Anyone"
    static func count(_ shown: Int, _ total: Int) -> String {
      shown == total ? plural(total, "change") : "\(shown) of \(plural(total, "change"))"
    }
    static let emptyTitle = "Nothing matches"
    static let emptyBody = "No change fits those filters. Clear them to see everything."
  }

  enum Archive {
    static let title = "Archive"
    static let description =
      "Pages taken out of their spaces. They are kept as they were, out of search, until someone restores or deletes them."
    static let label = "Archived pages"
    static func line(_ space: String, _ when: String) -> String { "\(space) · archived \(when)" }
    static let restore = "Restore"
    static let remove = "Delete for good…"
    static func actions(_ title: String) -> String { "Actions for “\(title)”" }
    static let emptyTitle = "The archive is empty"
    static let emptyBody = "A page moved to the archive waits here. Nothing is waiting."
  }

  enum People {
    static let title = "People"
    static let description = "Everyone at Marlow Transit, and what they have written."
    static let search = "Find a person"
    static let searchPlaceholder = "Name, role or team"
    static let team = "Team"
    static let anyTeam = "Every team"
    static func wrote(_ count: Int) -> String {
      count == 0 ? "Has not written a page yet" : "Wrote in \(plural(count, "page"))"
    }
    static let emptyTitle = "Nobody by that name"
    static let emptyBody = "Try a first name, a role or a team."
    static let missingTitle = "Nobody here"
    static let missingBody = "This person is not in the wiki. The link may be wrong."
    static let you = "This is you"
    static let role = "Role"
    static let teamFact = "Team"
    static let place = "Based in"
    static let joined = "Joined"
    static let pagesTab = "Pages"
    static let activityTab = "Recent activity"
    static func pagesLabel(_ name: String) -> String { "Pages \(name) wrote in" }
    static func activityLabel(_ name: String) -> String { "What \(name) did lately" }
    static let noPagesTitle = "No pages yet"
    static func noPagesBody(_ name: String) -> String { "\(name) has not written in a page yet." }
    static let noActivity = "Nothing lately."
    static let statPages = "Pages written in"
    static let statEdits = "Versions published"
    static let statComments = "Comments"
    static let settings = "Your settings"
    static let searchTheirs = "Search their pages"
  }

  enum Templates {
    static let title = "Templates"
    static let description =
      "A page that starts with the right headings gets finished. Pick one and write over it."
    static let use = "Use this template"
    static func startsWith(_ headings: [String]) -> String {
      "It starts with " + ListFormatter.localizedString(byJoining: headings) + "."
    }
  }

  enum More {
    static let title = "More"
    static let profile = "Your profile"
    static let people = "People"
    static let templates = "Templates"
    static let archive = "Archive"
    static let help = "Help"
    static let settings = "Settings"
    static let signOut = "Sign out"
  }

  enum Help {
    static let title = "Help"
    static let description = "How Brindle works, in the order you will need it."
    static let questions = "Questions"
    static let items: [(String, String, String)] = [
      (
        "comment", "How do I comment on a page?",
        "Open the page’s comments and press New comment. Pick the sentence you mean, write, and press Comment. Your comment opens a thread that anyone can reply to and resolve. Tap highlighted words in a page to read their thread."
      ),
      (
        "history", "Can I see what a page used to say?",
        "Every publish is kept. Open a page’s menu and choose History to see each version, who published it and the note they left. Compare any two, and restore an old one if the new one was a mistake. Restoring publishes a new version, so nothing is lost."
      ),
      (
        "follow", "What is the difference between starring and following?",
        "A star keeps a page one tap away on your home page. Following lists the page’s changes on your home page. Many people star the pages they read and follow the ones they own."
      ),
      (
        "archive", "What happens to an archived page?",
        "It leaves its space and search, with every page under it, and waits in the Archive exactly as it was. Anyone can restore it. Deleting for good is a separate step and asks first."
      ),
      (
        "draft", "Where do my drafts go?",
        "A draft is kept a moment after each change, and only you see it. Your drafts are listed on your home page until you publish or discard them."
      ),
      (
        "move", "How do I reorder pages?",
        "Open the space, pick the page in the tree, and use Move up and Move down, or Move… to put it under another page or in another space. Every page under it moves with it."
      ),
    ]
    static let writing = "Writing a page"
    static let writingIntro = "A page is written as text with a few marks. Three of them are worth knowing."
    static let tableTitle = "A table"
    static let tableBody =
      "Write a fence of three backticks and the word table, then one row a line with a bar between cells, then close the fence. The first row is the header."
    static let tableLabel = "A table, as typed"
    static let tableExample = "```table\nPlan | Seats | Price\nDepot | 10 | £240\nNetwork | 50 | £900\n```"
    static let copy = "Copy the example"
    static let copied = "Copied"
    static let calloutTitle = "A callout"
    static let calloutBody =
      "Start a quote with one of these words and a colon, and it is drawn as a notice: Note:, Tip:, Warning: or Important:."
    static let calloutExample = "A quote that starts with Tip: is drawn like this."
    static let citeTitle = "A citation"
    static let citeBody =
      "Add the source under the editor, then type its number in brackets where the page leans on it. Readers see a numbered mark that opens the source."
    static let demo = "About this demo"
    static let demoBody =
      "Brindle is a demonstration. The company, the people and the pages are made up, and everything you change stays on this phone. Settings has a button that puts the demo back as it started."
    static let demoAction = "Open settings"
  }

  enum Settings {
    static let title = "Settings"
    static let resetDone = "The demo is as it started"
    static let searchesCleared = "Recent searches cleared"
    static func searchesHelp(_ count: Int) -> String {
      count == 0 ? "You have none." : "\(plural(count, "search", "searches")) kept for the search page."
    }
    static func signOutHelp(_ name: String) -> String { "You are signed in as \(name)." }
    static func months(_ count: Int) -> String { plural(count, "month") }
    static func density(_ value: String) -> String {
      switch value {
      case "compact": "Tight"
      case "standard": "Medium"
      case "comfortable": "Roomy"
      default: "Device"
      }
    }
    static func start(_ value: StartPage) -> String {
      switch value {
      case .home: "Home"
      case .activity: "Recent changes"
      case .space: "Your space"
      }
    }
    static func size(_ value: String) -> String { value == "sm" ? "Smaller" : "Regular" }
    static func mode(_ mode: Mode) -> String {
      switch mode {
      case .system: "System"
      case .light: "Light"
      case .dark: "Dark"
      }
    }
    static func theme(_ system: String) -> String { system.prefix(1).uppercased() + system.dropFirst() }
  }
}
