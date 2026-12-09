// Every word a person reads in the app, in one place: the web app's words
// (`apps/mail/src/words`), with the few a phone needs and the web does not.

package dev.polymorph.examples.sorrel

object Words {
    private fun conversations(count: Int) = if (count == 1) "1 conversation" else "$count conversations"
    private fun people(count: Int) = if (count == 1) "1 person" else "$count people"

    object Shell {
        const val PRODUCT = "Sorrel"
        const val MAIL = "Mail"
        const val LABELS = "Labels"
        const val CONTACTS = "Contacts"
        const val SEARCH = "Search mail"
        const val SETTINGS = "Settings"
        const val COMPOSE = "Compose"
        fun unread(count: Int) = if (count == 1) "1 unread" else "$count unread"
        fun drafts(count: Int) = if (count == 1) "1 draft" else "$count drafts"
        fun awayOn(until: String) = "Your out-of-office reply is on until $until."
        fun awayPlanned(from: String) = "Your out-of-office reply starts on $from."
        const val AWAY_TURN_OFF = "Turn it off"
        const val AWAY_TURNED_OFF = "Out-of-office reply turned off"
        const val LOAD_FAILED = "Your mail did not load. Nothing is lost."

        /** What did not load, by the screen's load key. */
        fun loadFailed(key: String) = when (key) {
            "contacts", "contact", "contact-form" -> "Your contacts did not load. Nothing is lost."
            "search" -> "The search did not run. Nothing is lost."
            "settings", "replies" -> "Your settings did not load. Nothing is lost."
            "labels" -> "Your labels did not load. Nothing is lost."
            "filters" -> "Your filters did not load. Nothing is lost."
            else -> LOAD_FAILED
        }
        fun arrived(from: String) = "New mail from $from"
        const val OPEN = "Open"
        const val SENT = "Message sent"
        const val VIEW = "View"
    }

    fun folder(folder: Folder): String = when (folder) {
        Folder.Inbox -> "Inbox"
        Folder.Starred -> "Starred"
        Folder.Snoozed -> "Snoozed"
        Folder.Drafts -> "Drafts"
        Folder.Scheduled -> "Scheduled"
        Folder.Sent -> "Sent"
        Folder.Archive -> "Archive"
        Folder.Trash -> "Trash"
        Folder.All -> "All mail"
    }

    object SignIn {
        const val TITLE = "Sign in to Sorrel"
        const val DESCRIPTION =
            "This is a demo, so there is no password. Choose a mailbox to look around in. Nothing you send leaves this phone."
        const val CHOOSE = "Mailbox"
        const val CONTINUE = "Open the mailbox"
        const val FOOTER = "Sorrel is a made-up product, built to show Polymorph at work."
        fun full(role: String) = "$role. A busy mailbox, five months deep."
        fun empty(role: String) = "$role. A nearly empty mailbox, to see Sorrel on day one."
    }

    object Rows {
        const val LABEL = "Conversations"
        const val REFRESH = "Check for mail"
        fun inbox(unread: Int, total: Int) = when {
            total == 0 -> "Nothing waiting."
            unread == 0 -> "$total conversations, all read."
            else -> "$unread unread of $total conversations."
        }
        fun count(total: Int) = when (total) {
            0 -> "Nothing here."
            1 -> "1 conversation."
            else -> "$total conversations."
        }
        fun drafts(total: Int) = when (total) {
            0 -> "Nothing half written."
            1 -> "1 draft."
            else -> "$total drafts."
        }
        const val ACCOUNT = "Show mail for"
        const val BOTH = "Both"
        const val UNREAD = "Unread"
        const val DRAFT = "Draft"
        const val SCHEDULED = "Scheduled"
        const val SNOOZED = "Snoozed"
        const val RETURNED = "Back from snooze"
        const val ATTACHMENT = "Has attachments"
        const val STARRED = "Starred"
        const val NO_SUBJECT = "(no subject)"
        const val TO_NOBODY = "No recipient yet"
        fun people(people: String, count: Int) = if (count > 1) "$people ($count)" else people
        fun select(subject: String) = "Select “$subject”"
        const val TICKED = "Selected"
        fun more(subject: String) = "More for “$subject”"
        const val MORE = "Show more"
        fun position(shown: Int, total: Int) = "Showing $shown of $total"
        const val MORE_LABEL = "More conversations"
        const val SELECT = "Select"
    }

    data class Empty(val title: String, val description: String)

    fun empty(folder: Folder): Empty = when (folder) {
        Folder.Inbox -> Empty("Inbox zero", "Nothing is waiting for you. Enjoy it.")
        Folder.Starred -> Empty("No starred mail", "Star a conversation to keep it one tap away.")
        Folder.Snoozed -> Empty("Nothing snoozed", "Snooze a conversation and it comes back to the inbox when you asked.")
        Folder.Drafts -> Empty("No drafts", "A message you start is saved here until you send it.")
        Folder.Scheduled -> Empty("Nothing scheduled", "Choose “Send later” when you write, and the message waits here.")
        Folder.Sent -> Empty("Nothing sent yet", "Messages you send are kept here.")
        Folder.Archive -> Empty("The archive is empty", "Archive a conversation to clear it from the inbox without deleting it.")
        Folder.Trash -> Empty("The trash is empty", "Deleted conversations wait here.")
        Folder.All -> Empty("No mail at all", "This mailbox has nothing in it yet.")
    }

    val EMPTY_LABEL = Empty("Nothing under this label", "Label a conversation and it shows up here.")
    const val OTHER_ACCOUNT = "Show both addresses"

    object Bar {
        fun selected(count: Int) = if (count == 1) "1 selected" else "$count selected"
        const val LABEL = "Selected conversations"
        const val CLEAR = "Clear the selection"
        const val ALL = "Select all"
    }

    object Act {
        const val ARCHIVE = "Archive"
        const val TO_INBOX = "Move to inbox"
        const val REMOVE = "Delete"
        const val RESTORE = "Restore"
        const val FOREVER = "Delete forever"
        const val READ = "Mark as read"
        const val UNREAD = "Mark as unread"
        const val STAR = "Star"
        const val UNSTAR = "Remove star"
        const val SNOOZE = "Snooze"
        const val UNSNOOZE = "End snooze"
        const val LABEL = "Label"
        const val MORE = "More"
        const val REPLY = "Reply"
        const val REPLY_ALL = "Reply to all"
        const val FORWARD = "Forward"
        const val EMPTY_TRASH = "Empty the trash"
        const val ACTIONS = "Conversation actions"
    }

    object Done {
        const val UNDO = "Undo"
        const val UNDONE = "Undone"
        fun archived(count: Int) = if (count == 1) "Archived" else "$count conversations archived"
        fun toInbox(count: Int) = if (count == 1) "Moved to the inbox" else "$count conversations moved to the inbox"
        fun trashed(count: Int) = if (count == 1) "Moved to the trash" else "$count conversations moved to the trash"
        fun read(count: Int) = if (count == 1) "Marked as read" else "$count marked as read"
        fun unread(count: Int) = if (count == 1) "Marked as unread" else "$count marked as unread"
        fun starred(count: Int) = if (count == 1) "Starred" else "$count starred"
        fun unstarred(count: Int) = if (count == 1) "Star removed" else "$count stars removed"
        fun snoozed(count: Int, until: String) = if (count == 1) "Snoozed until $until" else "$count snoozed until $until"
        const val UNSNOOZED = "Back in the inbox"
        fun labelled(count: Int, label: String) = if (count == 1) "Labelled $label" else "$count labelled $label"
        fun unlabelled(count: Int, label: String) = if (count == 1) "$label removed" else "$label removed from $count"
        fun purged(count: Int) = if (count == 1) "Deleted for good" else "$count conversations deleted for good"
        const val NOTHING_NEW = "No new mail"
        fun checked(count: Int) = if (count == 1) "1 new message" else "$count new messages"
    }

    object Forever {
        fun title(count: Int) = if (count == 1) "Delete this conversation for good?" else "Delete $count conversations for good?"
        const val DESCRIPTION = "It cannot be brought back after this."
        const val CONFIRM = "Delete forever"
        const val CANCEL = "Keep it"
        const val EMPTY_TITLE = "Empty the trash?"
        fun emptyDescription(count: Int) =
            if (count == 1) "The 1 conversation in the trash is deleted for good." else "All $count conversations in the trash are deleted for good."
        const val EMPTY_CONFIRM = "Empty the trash"
    }

    object Snooze {
        const val TITLE = "Snooze until"
        const val LATER_TODAY = "Later today"
        const val TOMORROW = "Tomorrow morning"
        const val WEEKEND = "This weekend"
        const val NEXT_WEEK = "Next week"
        const val CUSTOM = "Pick a date and time"
        const val DATE = "Date"
        const val TIME = "Time"
        const val APPLY = "Snooze"
        const val CANCEL = "Cancel"
        const val PAST = "Choose a moment that is still to come."
        fun preset(id: PresetId) = when (id) {
            PresetId.LaterToday -> LATER_TODAY
            PresetId.Tomorrow -> TOMORROW
            PresetId.Weekend -> WEEKEND
            PresetId.NextWeek -> NEXT_WEEK
        }
    }

    object Labelling {
        const val TITLE = "Labels"
        const val NONE = "No labels yet. Make one in Settings."
        fun of(subject: String) = "Labels on “$subject”"
        const val DONE = "Done"
    }

    object Thread {
        fun messages(count: Int) = if (count == 1) "1 message" else "$count messages"
        fun earlier(count: Int) = if (count == 1) "1 earlier message" else "$count earlier messages"
        fun to(names: String) = "to $names"
        fun cc(names: String) = "cc $names"
        const val ME = "me"
        const val QUOTED = "Quoted text"
        fun wrote(name: String, at: String) = "$name wrote on $at:"
        fun attachments(count: Int) = if (count == 1) "1 attachment" else "$count attachments"
        const val PICTURES = "Pictures"
        fun openPicture(name: String) = "Open $name"
        const val SENDING = "Sending"
        fun scheduledFor(at: String) = "Scheduled for $at"
        const val SEND_NOW = "Send now"
        const val CANCEL_SEND = "Cancel and edit"
        const val AUTO_REPLY = "Out-of-office reply"
        const val FAIL_TITLE = "This conversation did not load"
        const val FAIL_BODY = "The connection dropped while the messages were on their way. Nothing is lost."
        const val MISSING_PAGE = "Conversation"
        const val MISSING_TITLE = "This conversation is not here"
        const val MISSING_BODY = "It may have been deleted for good, or the link may be wrong."
        const val TO_INBOX = "Go to the inbox"
        const val TRASH_NOTICE = "This conversation is in the trash."
        fun snoozeNotice(at: String) = "Snoozed until $at."
        const val DRAFT_NOTICE = "You have a draft in this conversation."
        const val OPEN_DRAFT = "Open the draft"
        const val BACK = "Back"
        const val VIEW_CONTACT = "View contact"
        fun from(name: String) = "From $name"
        const val LABELS = "Labels"
    }

    fun kind(kind: AttachmentKind): String = when (kind) {
        AttachmentKind.Picture -> "Picture"
        AttachmentKind.Pdf -> "PDF"
        AttachmentKind.Sheet -> "Spreadsheet"
        AttachmentKind.Document -> "Document"
        AttachmentKind.Archive -> "Archive"
        AttachmentKind.Calendar -> "Calendar invite"
    }

    object Compose {
        const val TITLE = "New message"
        const val TITLE_DRAFT = "Draft"
        const val DESCRIPTION = "It saves itself as you write."
        const val BACK = "Back"
        const val FROM = "From"
        const val TO = "To"
        const val CC = "Cc"
        const val SUBJECT = "Subject"
        const val SUBJECT_PLACEHOLDER = "What is it about?"
        const val BODY = "Message"
        const val BODY_PLACEHOLDER = "Write your message"
        const val RECIPIENT_PLACEHOLDER = "Type a name or an address"
        const val NO_MATCH = "No contact matches. Type a full address to add it."
        fun invalidAddress(text: String) = "“$text” is not an address"
        const val ATTACHMENTS = "Attachments"
        const val ATTACH = "Attach files"
        const val ATTACH_HINT = "Up to 10 MB each."
        fun tooLarge(name: String) = "$name is over 10 MB and was not attached"
        const val SEND = "Send"
        const val SEND_LATER = "Send later"
        const val SEND_MENU = "More ways to send"
        const val DISCARD = "Discard"
        const val DISCARD_TITLE = "Discard this draft?"
        const val DISCARD_BODY = "What you have written is deleted."
        const val DISCARD_CONFIRM = "Discard draft"
        const val DISCARD_CANCEL = "Keep writing"
        const val DISCARDED = "Draft discarded"
        fun saved(at: String) = "Draft saved at $at"
        const val NO_RECIPIENT = "Add at least one person to send it to."
        const val NO_SUBJECT = "Give the message a subject."
        const val PROBLEMS = "Before it can go"
        const val SCHEDULE_TITLE = "Send later"
        const val SCHEDULE_LATER_TODAY = "Later today"
        const val SCHEDULE_TOMORROW = "Tomorrow morning"
        const val SCHEDULE_WEEKEND = "This weekend"
        const val SCHEDULE_NEXT_WEEK = "Monday morning"
        const val SCHEDULE_CUSTOM = "Pick a date and time"
        const val SCHEDULE_APPLY = "Schedule"
        const val SENDING = "Sending…"
        const val UNDONE = "Sending stopped. Your draft is back."
        fun scheduled(at: String) = "Scheduled for $at"
        const val CANCELLED = "Send cancelled. Your draft is back."
        fun replyTo(subject: String) = "In reply to “$subject”"
        fun forwardOf(subject: String) = "Forwarding “$subject”"
        fun mode(mode: DraftMode) = when (mode) {
            DraftMode.New -> "New message"
            DraftMode.Reply -> "Reply"
            DraftMode.ReplyAll -> "Reply to all"
            DraftMode.Forward -> "Forward"
        }
        const val MISSING_PAGE = "Draft"
        const val MISSING_TITLE = "This draft is gone"
        const val MISSING_BODY = "It was sent or discarded. Your other drafts are in Drafts."
        const val TO_DRAFTS = "Go to Drafts"
        fun schedulePreset(id: PresetId) = when (id) {
            PresetId.LaterToday -> SCHEDULE_LATER_TODAY
            PresetId.Tomorrow -> SCHEDULE_TOMORROW
            PresetId.Weekend -> SCHEDULE_WEEKEND
            PresetId.NextWeek -> SCHEDULE_NEXT_WEEK
        }
    }

    object Find {
        const val TITLE = "Search"
        const val BACK = "Back"
        const val DESCRIPTION = "Every conversation but the ones in the trash."
        const val LABEL = "Search mail"
        const val PLACEHOLDER = "Search subjects, people and messages"
        const val CLEAR = "Clear the search"
        const val FROM = "From"
        const val FROM_PLACEHOLDER = "Anyone"
        const val FROM_EMPTY = "No contact matches."
        const val LABEL_FILTER = "Label"
        const val ANY_LABEL = "Any label"
        const val ATTACHMENT = "Has an attachment"
        const val RESET = "Clear filters"
        fun found(count: Int) = if (count == 1) "1 conversation found" else "$count conversations found"
        const val RESULTS = "Results"
        fun line(people: String, at: String, count: Int) =
            if (count > 1) "$people · $count messages · $at" else "$people · $at"
        val START = Empty("Search your mail", "Type a word, a name or an address. The filters narrow what is found.")
        val NONE = Empty("Nothing found", "Try fewer words, or clear a filter.")
        const val RECENT = "Recent searches"
        fun again(query: String) = "Search for “$query” again"
    }

    object People {
        const val TITLE = "Contacts"
        fun description(count: Int) =
            if (count == 0) "Nobody here yet." else "${people(count)} you write to, from both of your addresses."
        const val ADD = "New contact"
        const val SEARCH = "Search contacts"
        const val SEARCH_PLACEHOLDER = "Search names and companies"
        const val SHOW = "Show"
        const val ALL = "Everyone"
        const val FAVOURITES = "Favourites"
        const val CLEAR = "Clear filters"
        fun count(shown: Int, total: Int) = if (shown == total) people(shown) else "$shown of ${people(total)}"
        const val LIST = "Contacts"
        const val FAVOURITE = "Favourite"
        val NONE = Empty(
            "No contacts yet",
            "Add the people you write to. Sorrel suggests them as you type and keeps your mail with each of them in one place.",
        )
        val FILTERED = Empty("No one matches", "Try another name or company, or clear the filters to see everyone.")
        fun kind(kind: ContactKind) = when (kind) {
            ContactKind.Work -> "Work"
            ContactKind.Personal -> "Personal"
        }
    }

    object ContactForm {
        const val NEW_TITLE = "New contact"
        const val NEW_DESCRIPTION = "Sorrel suggests them when you write, and gathers the mail you share."
        fun editTitle(name: String) = "Edit $name"
        const val EDIT_DESCRIPTION = "Changes show everywhere their name does."
        const val NAME = "Name"
        const val NAME_PLACEHOLDER = "Their full name"
        const val EMAIL = "Email address"
        const val EMAIL_PLACEHOLDER = "name@example.com"
        const val COMPANY = "Company"
        const val COMPANY_PLACEHOLDER = "Where they work"
        const val ROLE = "Role"
        const val ROLE_PLACEHOLDER = "What they do there"
        const val PHONE = "Phone"
        const val PHONE_PLACEHOLDER = "+44 20 7946 0000"
        const val KIND = "Kind"
        const val CREATE = "Add contact"
        const val SAVE = "Save changes"
        const val CANCEL = "Cancel"
        const val PROBLEMS = "Check these details"
        const val ERROR_NAME = "Give them a name."
        const val ERROR_EMAIL = "Enter their email address, such as name@example.com."
        fun invalid(text: String) = "“$text” is not an email address. Check it for a typo."
        fun taken(name: String) = "$name already has this address."
        fun created(name: String) = "$name is in your contacts"
        fun saved(name: String) = "Changes to $name saved"
    }

    object Person {
        const val BACK = "Back to contacts"
        const val WRITE = "Write a message"
        const val FAVOURITE = "Favourite"
        const val UNFAVOURITE = "Remove from favourites"
        fun favourited(name: String) = "$name is a favourite now"
        fun unfavourited(name: String) = "$name is no longer a favourite"
        const val EDIT = "Edit"
        fun actions(name: String) = "More for $name"
        const val DELETE = "Delete contact"
        fun roleAt(role: String, company: String) = when {
            role.isEmpty() -> company
            company.isEmpty() -> role
            else -> "$role at $company"
        }
        const val DETAILS = "Details"
        const val EMAIL = "Email"
        const val PHONE = "Phone"
        const val COMPANY = "Company"
        const val ROLE = "Role"
        const val KIND = "Kind"
        const val LAST_HEARD = "Last heard from"
        const val NO_PHONE = "No number yet"
        const val NOT_GIVEN = "Not given"
        const val NEVER = "Not yet"
        const val NOTES = "Notes"
        const val NOTES_PLACEHOLDER = "Anything worth remembering: how they like to be reached, who they work with."
        const val NOTES_HELP = "Only you see these. They save as you leave the field."
        const val NOTES_SAVED = "Notes saved"
        fun mailWith(first: String) = "Mail with $first"
        fun noMail(first: String) = "You and $first have not written to each other yet. Write a message to start."
        fun deleteTitle(name: String) = "Delete $name?"
        const val DELETE_BODY =
            "They leave your contacts. The mail you share stays where it is, and you can undo this straight after."
        const val DELETE_CONFIRM = "Delete contact"
        const val DELETE_CANCEL = "Keep them"
        fun deleted(name: String) = "$name deleted"
        fun restored(name: String) = "$name is back in your contacts"
        const val MISSING_PAGE = "Contact"
        const val MISSING_TITLE = "There is no one here"
        const val MISSING_BODY = "They may have been deleted. Everyone else is where you left them."
        const val MISSING_ACTION = "See all contacts"
    }

    object Settings {
        const val TITLE = "Settings"
        const val DESCRIPTION = "Every change applies the moment you make it."
        const val PROFILE = "Profile"
        const val NAME = "Display name"
        const val NAME_HELP = "The name people see on the mail you send."
        const val RENAMED = "Display name saved"
        fun address(account: String) = "$account address"
        fun copy(account: String) = "Copy your ${account.lowercase()} address"
        const val COPIED = "Copied"
        const val APPEARANCE = "Appearance"
        const val THEME = "Theme"
        const val THEME_HELP = "Type, shape and colour, chosen together."
        const val MODE = "Mode"
        const val SYSTEM = "System"
        const val LIGHT = "Light"
        const val DARK = "Dark"
        const val MAIL = "Mail"
        const val UNDO = "Undo send"
        const val UNDO_HELP = "How long a message waits after you tap Send, so you can take it back."
        fun seconds(count: Int) = "$count seconds"
        const val MARK_READ = "Mark as read when opened"
        const val MARK_READ_HELP = "Turn this off to keep a conversation unread until you mark it yourself."
        const val AFTER_ARCHIVE = "After archiving or deleting, open"
        const val AFTER_ARCHIVE_HELP = "Where you land when a conversation leaves the list."
        fun after(choice: AfterArchive) = when (choice) {
            AfterArchive.Next -> "The next conversation"
            AfterArchive.Previous -> "The previous conversation"
            AfterArchive.List -> "The list"
        }
        const val LIVE_REPLIES = "Correspondents answer"
        const val LIVE_REPLIES_HELP =
            "Sorrel is a demo, so a few of the people in it reply to what you send them, a few seconds later. Turn this off for a quiet mailbox."
        const val MORE = "More settings"
        const val LABELS = "Labels"
        const val LABELS_HELP = "Create, rename, recolour and delete labels."
        const val REPLIES = "Signatures and replies"
        const val REPLIES_HELP = "What Sorrel adds to the mail you send, and what it says while you are away."
        const val FILTERS = "Filters"
        const val FILTERS_HELP = "Rules that sort new mail as it arrives."
        const val OPEN = "Open"
        const val DEMO = "Demo"
        const val RESET = "Start again"
        const val RESET_HELP =
            "Puts every conversation, contact, label, filter and setting back as it was when you first signed in."
        const val RESET_ACTION = "Reset the mailbox"
        const val RESET_TITLE = "Reset the mailbox?"
        const val RESET_BODY = "Everything you sent, moved, wrote or changed goes back to how it started. This cannot be undone."
        const val RESET_CANCEL = "Keep my changes"
        const val RESET_DONE = "Your mailbox is back as it started"
        const val SESSION = "Session"
        fun signedInAs(name: String) = "Signed in as $name"
        const val SIGN_OUT_HELP = "Your mailbox stays on this phone, just as you leave it."
        const val SIGN_OUT = "Sign out"
        const val SIGN_OUT_TITLE = "Sign out of Sorrel?"
        const val SIGN_OUT_BODY = "You can come back to your mailbox from the sign-in screen whenever you like."
        const val STAY = "Stay signed in"
        const val BACK = "Settings"
    }

    object LabelSettings {
        const val TITLE = "Labels"
        const val DESCRIPTION = "Labels sort conversations across both of your addresses. A conversation can carry several."
        const val LIST = "Your labels"
        fun menu(name: String) = "Manage the $name label"
        const val RENAME = "Rename"
        const val COLOUR = "Colour"
        const val REMOVE = "Delete label"
        const val ADD = "New label"
        fun tone(tone: LabelTone) = when (tone) {
            LabelTone.Neutral -> "Grey"
            LabelTone.Accent -> "Theme colour"
            LabelTone.Info -> "Blue"
            LabelTone.Success -> "Green"
            LabelTone.Warning -> "Amber"
            LabelTone.Danger -> "Red"
        }
        const val NEW_TITLE = "New label"
        const val NEW_DESCRIPTION = "A short name reads best in a busy list."
        fun renameTitle(name: String) = "Edit $name"
        const val RENAME_DESCRIPTION = "Every conversation with the label shows the change."
        const val NAME = "Name"
        const val NAME_PLACEHOLDER = "Travel, Receipts, Planning…"
        const val PREVIEW = "How it looks"
        const val PREVIEW_FALLBACK = "Your label"
        const val CREATE = "Create label"
        const val SAVE = "Save label"
        const val CANCEL = "Cancel"
        const val ERROR_EMPTY = "Give the label a name."
        fun taken(name: String) = "You already have a label called $name."
        fun deleteTitle(name: String) = "Delete the $name label?"
        fun deleteBody(count: Int, filters: Int) = listOf(
            if (count == 0) "No conversation carries it, so no mail changes."
            else "${conversations(count)} lose the label. The mail itself stays where it is.",
            when (filters) {
                0 -> ""
                1 -> "The filter that applies it is deleted too."
                else -> "The $filters filters that apply it are deleted too."
            },
        ).filter(String::isNotEmpty).joinToString(" ")
        const val DELETE_CONFIRM = "Delete label"
        const val DELETE_CANCEL = "Keep it"
        fun created(name: String) = "Label $name created"
        fun saved(name: String) = "Label $name saved"
        fun deleted(name: String) = "Label $name deleted"
        val EMPTY = Empty("No labels yet", "Make a label for anything you want to find again: a project, a trip, the receipts.")
        fun count(count: Int) = conversations(count)
    }

    object Replies {
        const val TITLE = "Signatures and replies"
        const val DESCRIPTION = "What Sorrel adds to the mail you send, and what it says while you are away."
        const val SIGNATURES = "Signatures"
        fun signatureRow(account: String) = "$account signature"
        const val SIGNATURE_NONE = "No signature yet. New messages from this address end with your words alone."
        const val EDIT = "Edit"
        fun signatureTitle(account: String) = "$account signature"
        fun signatureDescription(email: String) = "Added under every new message you send from $email."
        const val SIGNATURE_LABEL = "Signature"
        const val SIGNATURE_PLACEHOLDER = "Your name, your role, a number people can call"
        const val SIGNATURE_SAVE = "Save signature"
        fun signatureSaved(account: String) = "$account signature saved"
        const val CANCEL = "Cancel"
        const val AWAY = "Out-of-office reply"
        const val AWAY_SWITCH = "Reply while I am away"
        fun awayOn(start: String, end: String) = "On from $start to $end."
        const val AWAY_OFF = "Off. Turn it on and Sorrel answers new mail for you once per conversation."
        fun awayTurnedOn(end: String) = "Out-of-office reply on until $end"
        const val AWAY_TURNED_OFF = "Out-of-office reply off"
        const val DATES = "Dates"
        const val DATES_HELP = "The first and last day you are away. The reply goes out on these days only."
        fun datesChanged(start: String, end: String) = "Away from $start to $end"
        const val REPLY = "The reply"
        const val REPLY_EDIT = "Edit reply"
        const val REPLY_TITLE = "Out-of-office reply"
        const val REPLY_DESCRIPTION = "Everyone who writes to you while you are away gets this, once."
        const val SUBJECT = "Subject"
        const val SUBJECT_PLACEHOLDER = "Away until Monday"
        const val MESSAGE = "Message"
        const val MESSAGE_PLACEHOLDER = "Say when you are back and who can help in the meantime."
        const val REPLY_SAVE = "Save reply"
        const val REPLY_SAVED = "Reply saved"
        const val ERROR_SUBJECT = "Give the reply a subject."
        const val ERROR_MESSAGE = "Write what the reply says."
    }

    object FilterSettings {
        const val TITLE = "Filters"
        const val DESCRIPTION = "Filters sort new mail as it arrives: they label it, star it, archive it or mark it read."
        const val LIST = "Your filters"
        fun field(field: FilterField) = when (field) {
            FilterField.From -> "From"
            FilterField.Subject -> "Subject"
            FilterField.Body -> "Message"
        }
        fun whenText(field: String, text: String) = "$field contains “$text”"
        fun action(action: FilterAction) = when (action) {
            FilterAction.Label -> "Apply a label"
            FilterAction.Star -> "Star it"
            FilterAction.Archive -> "Archive it"
            FilterAction.Read -> "Mark it as read"
        }
        fun then(action: FilterAction, label: String?) = when (action) {
            FilterAction.Label -> if (label == null) "Label (deleted)" else "Label $label"
            FilterAction.Star -> "Star"
            FilterAction.Archive -> "Archive"
            FilterAction.Read -> "Mark as read"
        }
        fun enabled(name: String) = "Use $name"
        fun manage(name: String) = "Manage $name"
        const val EDIT = "Edit"
        const val REMOVE = "Delete filter"
        const val ADD = "New filter"
        const val RUN = "Run on the inbox now"
        const val NEW_TITLE = "New filter"
        const val NEW_DESCRIPTION = "It acts on each new message that matches, as it arrives."
        fun editTitle(name: String) = "Edit $name"
        const val EDIT_DESCRIPTION = "Changes apply to mail that arrives from now on."
        const val NAME = "Name"
        const val NAME_PLACEHOLDER = "Receipts to Finance"
        const val FIELD = "Look in"
        const val TEXT = "Contains"
        const val TEXT_PLACEHOLDER = "payroll"
        const val TEXT_HELP = "Matched without regard to capitals."
        const val ACTION = "Then"
        const val LABEL = "Label"
        const val LABEL_PLACEHOLDER = "Choose a label"
        const val CREATE = "Create filter"
        const val SAVE = "Save filter"
        const val CANCEL = "Cancel"
        const val ERROR_NAME = "Give the filter a name."
        const val ERROR_TEXT = "Say what the message should contain."
        const val ERROR_LABEL = "Choose the label to apply."
        fun deleteTitle(name: String) = "Delete $name?"
        const val DELETE_BODY = "New mail is no longer sorted by it. Mail it already sorted stays as it is."
        const val DELETE_CONFIRM = "Delete filter"
        const val DELETE_CANCEL = "Keep it"
        fun created(name: String) = "Filter $name created"
        fun saved(name: String) = "Filter $name saved"
        fun deleted(name: String) = "Filter $name deleted"
        fun on(name: String) = "$name is on"
        fun off(name: String) = "$name is off. It no longer sorts new mail."
        fun ran(count: Int) =
            if (count == 1) "1 conversation in the inbox sorted" else "${conversations(count)} in the inbox sorted"
        const val NOTHING = "No conversation in the inbox matched a filter"
        const val UNDONE = "The inbox is as it was"
        val EMPTY = Empty(
            "No filters yet",
            "A filter sorts mail for you: send every receipt to a label, or star whatever your manager writes.",
        )
    }
}
