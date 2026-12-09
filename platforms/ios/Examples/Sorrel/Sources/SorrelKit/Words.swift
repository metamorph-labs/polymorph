// Every word a person reads in Sorrel, in one file, by area, as the web app's
// `src/words/` holds them. A screen writes none of its own: a hand-written
// screen reads them here, and an emitted one is handed its area's words in its
// model, so the product's voice is changed in one place. A sentence that
// counts is a method.

import Foundation

public struct Words: Sendable {
  public static let shared = Words()

  public let product = "Sorrel"
  public let shell = ShellWords()
  public let mail = MailWords()
  public let compose = ComposeWords()
  public let search = SearchWords()
  public let contacts = ContactsWords()
  public let settings = SettingsWords()
  public let labels = LabelsWords()
  public let replies = RepliesWords()
  public let filters = FiltersWords()
  public let signIn = SignInWords()
}

public struct ShellWords: Sendable {
  public let mail = "Mail"
  public let search = "Search"
  public let contacts = "Contacts"
  public let settings = "Settings"
  public let failure = "Sorrel could not load this. Nothing you changed is lost."

  public func awayOn(_ until: String) -> String { "Your out-of-office reply is on until \(until)." }
  public func awayPlanned(_ from: String) -> String { "Your out-of-office reply starts on \(from)." }
  public let awayOff = "Turn it off"
  public let awayTurnedOff = "Out-of-office reply turned off"
  public let sent = "Message sent"
  public func arrived(_ from: String) -> String { "New mail from \(from)" }
  public let open = "Open"
  public let nothingNew = "No new mail"
  public func checked(_ count: Int) -> String { count == 1 ? "1 new message" : "\(count) new messages" }
}

public struct SignInWords: Sendable {
  public let title = "Sign in to Sorrel"
  public let description =
    "This is a demo, so there is no password. Choose a mailbox to look around in. Nothing you send leaves this phone."
  public let choose = "Mailbox"
  public let open = "Open the mailbox"
  public let footer = "Sorrel is a made-up product, built to show Polymorph at work."
  public let tagline = "Work and home mail, in one calm place."
  public func full(_ role: String) -> String { "\(role). A busy mailbox, five months deep." }
  public func empty(_ role: String) -> String {
    "\(role). A nearly empty mailbox, to see Sorrel on day one."
  }
}

public struct MailWords: Sendable {
  public let mailboxes = "Mailboxes"
  public let mailboxesDescription = "Both of your addresses, in one place."
  public let folderList = "Folders"
  public let labelList = "Labels"
  public let noLabels = "No labels yet. Make one in Settings."
  public let compose = "Compose"
  public let listLabel = "Conversations"
  public let refresh = "Check for mail"
  public let account = "Show mail for"
  public let accounts: [AccountFilter: String] = [
    .all: "Both", .work: "Work", .personal: "Personal",
  ]
  public let folders: [Folder: String] = [
    .inbox: "Inbox", .starred: "Starred", .snoozed: "Snoozed", .drafts: "Drafts",
    .scheduled: "Scheduled", .sent: "Sent", .archive: "Archive", .trash: "Trash",
    .all: "All mail",
  ]
  public func folder(_ folder: Folder) -> String { folders[folder] ?? folder.rawValue }

  public func unread(_ count: Int) -> String { count == 1 ? "1 unread" : "\(count) unread" }
  public func draftsCount(_ count: Int) -> String { count == 1 ? "1 draft" : "\(count) drafts" }
  public func waiting(_ count: Int) -> String { "\(count) waiting" }

  public func inboxDescription(unread: Int, total: Int) -> String {
    if total == 0 { return "Nothing waiting." }
    if unread == 0 { return "\(total) conversations, all read." }
    return "\(unread) unread of \(total) conversations."
  }
  public func count(_ total: Int) -> String {
    total == 0 ? "Nothing here." : total == 1 ? "1 conversation." : "\(total) conversations."
  }
  public func draftsDescription(_ total: Int) -> String {
    total == 0 ? "Nothing half written." : total == 1 ? "1 draft." : "\(total) drafts."
  }

  public let me = "me"
  public let unreadMark = "Unread"
  public let draftMark = "Draft"
  public let scheduledMark = "Scheduled"
  public let returnedMark = "Back from snooze"
  public let attachmentMark = "Has attachments"
  public let starredMark = "Starred"
  public let noSubject = "(no subject)"
  public let toNobody = "No recipient yet"
  public func select(_ subject: String) -> String { "Select “\(subject)”" }
  public func messagesCount(_ people: String, _ count: Int) -> String {
    count > 1 ? "\(people) (\(count))" : people
  }

  public func line(_ head: String, _ text: String) -> String { text.isEmpty ? head : "\(head) · \(text)" }
  public func draftLine(_ to: String, _ text: String) -> String { text.isEmpty ? to : "\(to) · \(text)" }
  public func toNames(_ names: String) -> String { "To \(names)" }
  public let loading = "Loading your mail"
  public let writeOne = "Write a message"
  public let moreEnd = "That is everything."
  public let clearSelection = "Clear the selection"
  public let more = "Show more"
  public let moreLabel = "More conversations"
  public func position(_ shown: Int, _ total: Int) -> String { "Showing \(shown) of \(total)" }

  public struct Empty: Sendable {
    public let title: String
    public let description: String
  }
  public let empty: [Folder: Empty] = [
    .inbox: Empty(title: "Inbox zero", description: "Nothing is waiting for you. Enjoy it."),
    .starred: Empty(
      title: "No starred mail", description: "Star a conversation to keep it one tap away."),
    .snoozed: Empty(
      title: "Nothing snoozed",
      description: "Snooze a conversation and it comes back to the inbox when you asked."),
    .drafts: Empty(
      title: "No drafts", description: "A message you start is saved here until you send it."),
    .scheduled: Empty(
      title: "Nothing scheduled",
      description: "Choose “Send later” when you write, and the message waits here."),
    .sent: Empty(title: "Nothing sent yet", description: "Messages you send are kept here."),
    .archive: Empty(
      title: "The archive is empty",
      description: "Archive a conversation to clear it from the inbox without deleting it."),
    .trash: Empty(title: "The trash is empty", description: "Deleted conversations wait here."),
    .all: Empty(title: "No mail at all", description: "This mailbox has nothing in it yet."),
  ]
  public let emptyLabel = Empty(
    title: "Nothing under this label", description: "Label a conversation and it shows up here.")
  public let otherAccount = "Show both addresses"

  public let selectMode = "Select"
  public let doneSelecting = "Done"
  public func selected(_ count: Int) -> String { count == 1 ? "1 selected" : "\(count) selected" }
  public let selectAll = "Select all"
  public let selectNone = "Select none"
  public let bulkActions = "Act on the selected conversations"

  public let archive = "Archive"
  public let toInbox = "Move to inbox"
  public let remove = "Delete"
  public let forever = "Delete forever"
  public let read = "Mark as read"
  public let markUnread = "Mark as unread"
  public let star = "Star"
  public let unstar = "Remove star"
  public let snooze = "Snooze"
  public let unsnooze = "End snooze"
  public let label = "Label"
  public let moveTo = "Move to"
  public let moreActions = "More"
  public let reply = "Reply"
  public let replyAll = "Reply to all"
  public let forward = "Forward"
  public let emptyTrash = "Empty the trash"
  public let places: [Place: String] = [.inbox: "Inbox", .archive: "Archive", .trash: "Trash"]

  public let undo = "Undo"
  public let undone = "Undone"
  public func archived(_ count: Int) -> String {
    count == 1 ? "Archived" : "\(count) conversations archived"
  }
  public func movedToInbox(_ count: Int) -> String {
    count == 1 ? "Moved to the inbox" : "\(count) conversations moved to the inbox"
  }
  public func trashed(_ count: Int) -> String {
    count == 1 ? "Moved to the trash" : "\(count) conversations moved to the trash"
  }
  public func markedRead(_ count: Int) -> String {
    count == 1 ? "Marked as read" : "\(count) marked as read"
  }
  public func markedUnread(_ count: Int) -> String {
    count == 1 ? "Marked as unread" : "\(count) marked as unread"
  }
  public func starred(_ count: Int) -> String { count == 1 ? "Starred" : "\(count) starred" }
  public func unstarred(_ count: Int) -> String {
    count == 1 ? "Star removed" : "\(count) stars removed"
  }
  public func snoozed(_ count: Int, _ until: String) -> String {
    count == 1 ? "Snoozed until \(until)" : "\(count) snoozed until \(until)"
  }
  public let unsnoozed = "Back in the inbox"
  public func labelled(_ count: Int, _ label: String) -> String {
    count == 1 ? "Labelled \(label)" : "\(count) labelled \(label)"
  }
  public func unlabelled(_ count: Int, _ label: String) -> String {
    count == 1 ? "\(label) removed" : "\(label) removed from \(count)"
  }
  public func purged(_ count: Int) -> String {
    count == 1 ? "Deleted for good" : "\(count) conversations deleted for good"
  }

  public func foreverTitle(_ count: Int) -> String {
    count == 1 ? "Delete this conversation for good?" : "Delete \(count) conversations for good?"
  }
  public let foreverDescription = "It cannot be brought back after this."
  public let foreverCancel = "Keep it"
  public let emptyTitle = "Empty the trash?"
  public func emptyDescription(_ count: Int) -> String {
    count == 1
      ? "The 1 conversation in the trash is deleted for good."
      : "All \(count) conversations in the trash are deleted for good."
  }

  public let snoozeTitle = "Snooze until"
  public let presets: [Preset.Kind: String] = [
    .laterToday: "Later today", .tomorrow: "Tomorrow morning", .weekend: "This weekend",
    .nextWeek: "Next week",
  ]
  public let custom = "Pick a date and time"
  public let date = "Date"
  public let time = "Time"
  public let applySnooze = "Snooze"
  public let past = "Choose a moment that is still to come."
  public let cancel = "Cancel"

  public let labelsTitle = "Labels"
  public func labelsOf(_ subject: String) -> String { "Labels on “\(subject)”" }
  public let labelsDone = "Done"

  public func messages(_ count: Int) -> String { count == 1 ? "1 message" : "\(count) messages" }
  public func earlier(_ count: Int) -> String {
    count == 1 ? "Show 1 earlier message" : "Show \(count) earlier messages"
  }
  public func to(_ names: String) -> String { "to \(names)" }
  public func cc(_ names: String) -> String { "cc \(names)" }
  public let quoted = "Quoted text"
  public func wrote(_ name: String, _ when: String) -> String { "\(name) wrote on \(when):" }
  public func attachments(_ count: Int) -> String {
    count == 1 ? "1 attachment" : "\(count) attachments"
  }
  public let pictures = "Pictures"
  public func openPicture(_ name: String) -> String { "Open \(name)" }
  public let lightboxLabel = "Pictures in this message"
  public let sending = "Sending"
  public func scheduledFor(_ when: String) -> String { "Scheduled for \(when)" }
  public let sendNow = "Send now"
  public let cancelSend = "Cancel and edit"
  public let autoReply = "Out-of-office reply"
  public func messageMore(_ name: String) -> String { "More for the message from \(name)" }
  public let writeTo = "Write a message"
  public let notContact = "Not in your contacts"
  public let retry = "Try again"
  public let retrying = "Loading the conversation"
  public let missingLabelTitle = "This label is not here"
  public let missingLabelBody = "It may have been deleted. Your mail is where you left it."
  public let threadActions = "Act on this conversation"
  public let failTitle = "This conversation did not load"
  public let failBody = "The connection dropped while the messages were on their way. Nothing is lost."
  public let missingTitle = "This conversation is not here"
  public let missingBody = "It may have been deleted for good, or it was never here."
  public let backToInbox = "Go to the inbox"
  public let trashNotice = "This conversation is in the trash."
  public func snoozeNotice(_ when: String) -> String { "Snoozed until \(when)." }
  public let draftNotice = "You have a draft in this conversation."
  public let openDraft = "Open the draft"
  public let kinds: [AttachmentKind: String] = [
    .picture: "Picture", .pdf: "PDF", .sheet: "Spreadsheet", .document: "Document",
    .archive: "Archive", .calendar: "Calendar invite",
  ]
}

public struct ComposeWords: Sendable {
  public let title = "New message"
  public let titleDraft = "Draft"
  public let description = "It saves itself as you write."
  public let close = "Close"
  public let from = "From"
  public let to = "To"
  public let cc = "Cc"
  public let addCc = "Add Cc"
  public let subject = "Subject"
  public let subjectPlaceholder = "What is it about?"
  public let body = "Message"
  public let bodyPlaceholder = "Write your message"
  public let recipientPlaceholder = "Type a name or an address"
  public let noMatch = "No contact matches. Type a full address to add it."
  public func invalidAddress(_ text: String) -> String { "“\(text)” is not an address" }
  public let attachments = "Attachments"
  public func remove(_ name: String) -> String { "Remove \(name)" }
  public let send = "Send"
  public let sendLater = "Send later"
  public let sendMenu = "More ways to send"
  public let discard = "Discard"
  public let discardTitle = "Discard this draft?"
  public let discardBody = "What you have written is deleted."
  public let discardConfirm = "Discard draft"
  public let discardCancel = "Keep writing"
  public let discarded = "Draft discarded"
  public let problemsTitle = "Before it can go"
  public let noRecipient = "Add at least one person to send it to."
  public let noSubject = "Give the message a subject."
  public let scheduleTitle = "Send later"
  public let schedulePresets: [Preset.Kind: String] = [
    .laterToday: "Later today", .tomorrow: "Tomorrow morning", .weekend: "This weekend",
    .nextWeek: "Monday morning",
  ]
  public let custom = "Pick a date and time"
  public let date = "Date"
  public let time = "Time"
  public let schedule = "Schedule"
  public let past = "Choose a moment that is still to come."
  public let cancel = "Cancel"
  public let sendingTitle = "Sending…"
  public let undo = "Undo"
  public let undone = "Sending stopped. Your draft is back."
  public func scheduled(_ when: String) -> String { "Scheduled for \(when)" }
  public let cancelScheduled = "Cancel"
  public let cancelled = "Send cancelled. Your draft is back."
  public func replyTo(_ subject: String) -> String { "In reply to “\(subject)”" }
  public func forwardOf(_ subject: String) -> String { "Forwarding “\(subject)”" }
  public let modes: [DraftMode: String] = [
    .new: "New message", .reply: "Reply", .replyAll: "Reply to all", .forward: "Forward",
  ]
  public let kept = "Draft saved"
}

public struct SearchWords: Sendable {
  public let title = "Search"
  public let description = "Every conversation but the ones in the trash."
  public let label = "Search mail"
  public let placeholder = "Subjects, people and messages"
  public let clear = "Clear the search"
  public let hasAttachment = "Has attachments"
  public let more = "More results"
  public func open(_ subject: String) -> String { "Open “\(subject)”" }
  public let from = "From"
  public let fromPlaceholder = "Anyone"
  public let fromEmpty = "No contact matches."
  public let label_ = "Label"
  public let anyLabel = "Any label"
  public let attachment = "Has an attachment"
  public let dates = "Dates"
  public let reset = "Clear filters"
  public func found(_ count: Int) -> String {
    count == 1 ? "1 conversation found" : "\(count) conversations found"
  }
  public let results = "Results"
  public func line(_ people: String, _ when: String, _ count: Int) -> String {
    count > 1 ? "\(people) · \(count) messages · \(when)" : "\(people) · \(when)"
  }
  public let startTitle = "Search your mail"
  public let startDescription = "Type a word, a name or an address. The filters narrow what is found."
  public let noneTitle = "Nothing found"
  public let noneDescription = "Try fewer words, or clear a filter."
  public let recent = "Recent searches"
  public let clearRecent = "Clear recent searches"
}

public struct ContactsWords: Sendable {
  public let title = "Contacts"
  public func description(_ count: Int) -> String {
    count == 0
      ? "Nobody here yet."
      : "\(people(count)) you write to, from both of your addresses."
  }
  public func people(_ count: Int) -> String { count == 1 ? "1 person" : "\(count) people" }
  public let add = "New contact"
  public let search = "Search contacts"
  public let company = "Company"
  public let anyCompany = "Any company"
  public let noCompanyMatch = "No company by that name"
  public let show = "Show"
  public let everyone = "Everyone"
  public let favourites = "Favourites"
  public let clear = "Clear filters"
  public let table = "Contacts"
  public let name = "Name"
  public let role = "Role"
  public let email = "Address"
  public let lastHeard = "Last heard from"
  public let never = "Not yet"
  public let noneTitle = "No contacts yet"
  public let noneDescription =
    "Add the people you write to. Sorrel suggests them as you type and keeps your mail with each of them in one place."
  public let filteredTitle = "No one matches"
  public let filteredDescription = "Try another name or company, or clear the filters to see everyone."
  public let kinds: [ContactKind: String] = [.work: "Work", .personal: "Personal"]

  public let newTitle = "New contact"
  public let newDescription = "Sorrel suggests them when you write, and gathers the mail you share."
  public func editTitle(_ name: String) -> String { "Edit \(name)" }
  public let editDescription = "Changes show everywhere their name does."
  public let fieldName = "Name"
  public let namePlaceholder = "Their full name"
  public let fieldEmail = "Email address"
  public let emailPlaceholder = "name@example.com"
  public let fieldCompany = "Company"
  public let companyPlaceholder = "Where they work"
  public let fieldRole = "Role"
  public let rolePlaceholder = "What they do there"
  public let fieldPhone = "Phone"
  public let phonePlaceholder = "+44 20 7946 0000"
  public let kind = "Kind"
  public let create = "Add contact"
  public let save = "Save changes"
  public let cancel = "Cancel"
  public let errorsTitle = "Two things to fix"
  public let errorName = "Give them a name."
  public let errorEmail = "Enter their email address, such as name@example.com."
  public func errorInvalid(_ text: String) -> String {
    "“\(text)” is not an email address. Check it for a typo."
  }
  public func errorTaken(_ name: String) -> String { "\(name) already has this address." }
  public func created(_ name: String) -> String { "\(name) is in your contacts" }
  public func saved(_ name: String) -> String { "Changes to \(name) saved" }

  public let write = "Write a message"
  public let favourite = "Favourite"
  public let unfavourite = "Remove from favourites"
  public func favourited(_ name: String) -> String { "\(name) is a favourite now" }
  public func unfavourited(_ name: String) -> String { "\(name) is no longer a favourite" }
  public let edit = "Edit"
  public func actions(_ name: String) -> String { "More for \(name)" }
  public let delete = "Delete contact"
  public func roleAt(_ role: String, _ company: String) -> String {
    role.isEmpty ? company : company.isEmpty ? role : "\(role) at \(company)"
  }
  public let details = "Details"
  public let termEmail = "Email"
  public let termPhone = "Phone"
  public let termCompany = "Company"
  public let termRole = "Role"
  public let termKind = "Kind"
  public let termLastHeard = "Last heard from"
  public let noPhone = "No number yet"
  public let notGiven = "Not given"
  public let notes = "Notes"
  public func notesLabel(_ name: String) -> String { "Notes about \(name)" }
  public let notesPlaceholder =
    "Anything worth remembering: how they like to be reached, who they work with."
  public let notesSaved = "Notes saved"
  public let saveNotes = "Save notes"
  public func mailWith(_ first: String) -> String { "Mail with \(first)" }
  public func noMail(_ first: String) -> String {
    "You and \(first) have not written to each other yet. Write a message to start."
  }
  public func deleteTitle(_ name: String) -> String { "Delete \(name)?" }
  public let deleteBody =
    "They leave your contacts. The mail you share stays where it is, and you can undo this straight after."
  public let deleteCancel = "Keep them"
  public func deleted(_ name: String) -> String { "\(name) deleted" }
  public let undo = "Undo"
  public func restored(_ name: String) -> String { "\(name) is back in your contacts" }
  public let missingTitle = "There is no one here"
  public let missingBody =
    "They may have been deleted. Everyone else is where you left them."
  public let missingAction = "See all contacts"
}

public struct SettingsWords: Sendable {
  public let title = "Settings"
  public let description = "Every change applies the moment you make it."
  public let profile = "Profile"
  public let name = "Display name"
  public let nameHelp = "The name people see on the mail you send."
  public let renamed = "Display name saved"
  public let workAddress = "Work address"
  public let personalAddress = "Personal address"
  public let copyWork = "Copy your work address"
  public let copyPersonal = "Copy your personal address"
  public let copied = "Copied"
  public let appearance = "Appearance"
  public let theme = "Theme"
  public let themeHelp = "Type, shape and colour, chosen together."
  public let mode = "Mode"
  public let modes: [Mode: String] = [.system: "System", .light: "Light", .dark: "Dark"]
  public let density = "Density"
  public let densityHelp =
    "How much fits on the screen. Default uses the spacing the theme was made with."
  public let densities: [DensityChoice: String] = [
    .system: "Default", .compact: "Compact", .standard: "Standard", .comfortable: "Comfortable",
  ]
  public let mail = "Mail"
  public let undo = "Undo send"
  public let undoHelp = "How long a message waits after you tap Send, so you can take it back."
  public func seconds(_ count: Int) -> String { "\(count) seconds" }
  public let markRead = "Mark as read when opened"
  public let markReadHelp = "Turn this off to keep a conversation unread until you mark it yourself."
  public let afterArchive = "After archiving or deleting, open"
  public let afterArchiveHelp = "Where you land when a conversation leaves the list."
  public let afterOptions: [AfterArchive: String] = [
    .next: "The next conversation", .previous: "The previous conversation", .list: "The list",
  ]
  public let liveReplies = "Correspondents answer"
  public let liveRepliesHelp =
    "Sorrel is a demo, so a few of the people in it reply to what you send them, a few seconds later. Turn this off for a quiet mailbox."
  public let more = "Organise"
  public let labels = "Labels"
  public let labelsHelp = "Make, rename, recolour and delete labels."
  public let replies = "Signatures and replies"
  public let repliesHelp = "What Sorrel adds to your mail, and the out-of-office reply."
  public let filters = "Filters"
  public let filtersHelp = "Rules that sort new mail as it arrives."
  public let open = "Open"
  public let openLabels = "Open labels"
  public let openReplies = "Open signatures and replies"
  public let openFilters = "Open filters"
  public let demo = "Demo"
  public let reset = "Start again"
  public let resetHelp =
    "Puts every conversation, contact, label, filter and setting back as it was when you first signed in."
  public let resetAction = "Reset the mailbox"
  public let resetTitle = "Reset the mailbox?"
  public let resetBody =
    "Everything you sent, moved, wrote or changed goes back to how it started. This cannot be undone."
  public let resetCancel = "Keep my changes"
  public let resetDone = "Your mailbox is back as it started"
  public let session = "Session"
  public func signedInAs(_ name: String) -> String { "Signed in as \(name)" }
  public let signOutHelp = "Your mailbox stays on this phone, just as you leave it."
  public let signOut = "Sign out"
  public let signOutTitle = "Sign out of Sorrel?"
  public let signOutBody = "You can come back to your mailbox from the sign-in screen whenever you like."
  public let stay = "Stay signed in"
}

public struct LabelsWords: Sendable {
  public let title = "Labels"
  public let description =
    "Labels sort conversations across both of your addresses. A conversation can carry several."
  public let list = "Your labels"
  public func count(_ count: Int) -> String {
    count == 1 ? "1 conversation" : "\(count) conversations"
  }
  public func menu(_ name: String) -> String { "Manage the \(name) label" }
  public let rename = "Rename"
  public let recolour = "Change colour"
  public let remove = "Delete label"
  public let add = "New label"
  public let tones: [LabelTone: String] = [
    .neutral: "Grey", .accent: "Theme colour", .info: "Blue", .success: "Green", .warning: "Amber",
    .danger: "Red",
  ]
  public let newTitle = "New label"
  public let newDescription = "A short name reads best in a busy list."
  public func renameTitle(_ name: String) -> String { "Rename \(name)" }
  public let renameDescription = "Every conversation with the label shows the new name."
  public let name = "Name"
  public let namePlaceholder = "Travel, Receipts, Planning…"
  public let tone = "Colour"
  public let preview = "How it looks"
  public let previewFallback = "Your label"
  public let create = "Create label"
  public let save = "Save label"
  public let cancel = "Cancel"
  public let errorEmpty = "Give the label a name."
  public func errorTaken(_ name: String) -> String { "You already have a label called \(name)." }
  public func deleteTitle(_ name: String) -> String { "Delete the \(name) label?" }
  public func deleteBody(_ count: Int, filters: Int) -> String {
    let first =
      count == 0
      ? "No conversation carries it, so no mail changes."
      : "\(self.count(count)) lose the label. The mail itself stays where it is."
    let second =
      filters == 0
      ? ""
      : filters == 1
        ? " The filter that applies it is deleted too."
        : " The \(filters) filters that apply it are deleted too."
    return first + second
  }
  public let deleteCancel = "Keep it"
  public func created(_ name: String) -> String { "Label \(name) created" }
  public func renamed(_ name: String) -> String { "Saved \(name)" }
  public func deleted(_ name: String) -> String { "Label \(name) deleted" }
  public let emptyTitle = "No labels yet"
  public let emptyDescription =
    "Make a label for anything you want to find again: a project, a trip, the receipts."
}

public struct RepliesWords: Sendable {
  public let title = "Signatures and replies"
  public let description = "What Sorrel adds to the mail you send, and what it says while you are away."
  public let signatures = "Signatures"
  public let workSignature = "Work signature"
  public let personalSignature = "Personal signature"
  public let signatureNone = "No signature yet. New messages from this address end with your words alone."
  public let edit = "Edit"
  public let editWork = "Edit work signature"
  public let editPersonal = "Edit personal signature"
  public func signatureDescription(_ email: String) -> String {
    "Added under every new message you send from \(email)."
  }
  public let signaturePlaceholder = "Your name, your role, a number people can call"
  public let signatureSave = "Save signature"
  public func signatureSaved(_ account: String) -> String { "\(account) signature saved" }
  public let cancel = "Cancel"
  public let away = "Out-of-office reply"
  public let awaySwitch = "Reply while I am away"
  public func awayOn(_ start: String, _ end: String) -> String { "On from \(start) to \(end)." }
  public let awayOff = "Off. Turn it on and Sorrel answers new mail for you once per conversation."
  public func awayTurnedOn(_ end: String) -> String { "Out-of-office reply on until \(end)" }
  public let awayTurnedOff = "Out-of-office reply off"
  public let dates = "Dates"
  public let datesHelp = "The first and last day you are away. The reply goes out on these days only."
  public func datesChanged(_ start: String, _ end: String) -> String { "Away from \(start) to \(end)" }
  public let reply = "The reply"
  public let replyEdit = "Edit reply"
  public let replyTitle = "Out-of-office reply"
  public let replyDescription = "Everyone who writes to you while you are away gets this, once."
  public let subject = "Subject"
  public let subjectPlaceholder = "Away until Monday"
  public let message = "Message"
  public let messagePlaceholder = "Say when you are back and who can help in the meantime."
  public let replySave = "Save reply"
  public let replySaved = "Reply saved"
  public let errorSubject = "Give the reply a subject."
  public let errorMessage = "Write what the reply says."
}

public struct FiltersWords: Sendable {
  public let title = "Filters"
  public let description =
    "Filters sort new mail as it arrives: they label it, star it, archive it or mark it read."
  public let fields: [FilterField: String] = [.from: "From", .subject: "Subject", .body: "Message"]
  public func when(_ field: String, _ text: String) -> String { "\(field) contains “\(text)”" }
  public let actions: [FilterAction: String] = [
    .label: "Apply a label", .star: "Star it", .archive: "Archive it", .read: "Mark it as read",
  ]
  public func thenLabel(_ name: String) -> String { "Label \(name)" }
  public let thenNoLabel = "Label (deleted)"
  public let then: [FilterAction: String] = [
    .label: "Label", .star: "Star", .archive: "Archive", .read: "Mark as read",
  ]
  public func menu(_ name: String) -> String { "Manage \(name)" }
  public let edit = "Edit"
  public let remove = "Delete filter"
  public let add = "New filter"
  public let run = "Run on the inbox now"
  public let stateOn = "On"
  public let stateOff = "Off"
  public let enabled = "Sorts new mail"
  public let runHelp = "Sort the conversations already in the inbox by every filter that is on."
  public let list = "Your filters"
  public let newTitle = "New filter"
  public let newDescription = "It acts on each new message that matches, as it arrives."
  public func editTitle(_ name: String) -> String { "Edit \(name)" }
  public let editDescription = "Changes apply to mail that arrives from now on."
  public let name = "Name"
  public let namePlaceholder = "Receipts to Finance"
  public let field = "Look in"
  public let text = "Contains"
  public let textPlaceholder = "payroll"
  public let textHelp = "Matched without regard to capitals."
  public let action = "Then"
  public let label = "Label"
  public let labelPlaceholder = "Choose a label"
  public let create = "Create filter"
  public let save = "Save filter"
  public let cancel = "Cancel"
  public let errorName = "Give the filter a name."
  public let errorText = "Say what the message should contain."
  public let errorLabel = "Choose the label to apply."
  public func deleteTitle(_ name: String) -> String { "Delete \(name)?" }
  public let deleteBody = "New mail is no longer sorted by it. Mail it already sorted stays as it is."
  public let deleteCancel = "Keep it"
  public func created(_ name: String) -> String { "Filter \(name) created" }
  public func saved(_ name: String) -> String { "Filter \(name) saved" }
  public func deleted(_ name: String) -> String { "Filter \(name) deleted" }
  public func on(_ name: String) -> String { "\(name) is on" }
  public func off(_ name: String) -> String { "\(name) is off. It no longer sorts new mail." }
  public func ran(_ count: Int) -> String {
    count == 1 ? "1 conversation in the inbox sorted" : "\(count) conversations in the inbox sorted"
  }
  public let nothing = "No conversation in the inbox matched a filter"
  public let undo = "Undo"
  public let undone = "The inbox is as it was"
  public let emptyTitle = "No filters yet"
  public let emptyDescription =
    "A filter sorts mail for you: send every receipt to a label, or star whatever your manager writes."
}
