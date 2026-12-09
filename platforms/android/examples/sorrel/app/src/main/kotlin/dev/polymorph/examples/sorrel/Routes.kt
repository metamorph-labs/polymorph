// The routes: each builds an emitted screen's model from the store and
// implements its actions. The emitted screens hold no state; what a screen
// keeps only while it is open (a query, a sheet's fields, a question) lives in
// its route.

package dev.polymorph.examples.sorrel

import android.content.ClipData
import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.LocalClipboard
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCheckedState
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMDateRange
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFile
import dev.polymorph.ui.PMFileRejection
import dev.polymorph.ui.PMFileRejectionReason
import dev.polymorph.ui.PMFileUploadItem
import dev.polymorph.ui.PMFileUploadMessages
import dev.polymorph.ui.PMFileUploadStatus
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMMultiSelectOption
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
import kotlinx.coroutines.launch

private fun option(value: String, label: String) = PMSelectOptionEntry.Option(PMSelectOption(value = value, label = label))

private fun Words.Empty.props(icon: PMIconRole) = PMEmptyStateProps(title = title, description = description, icon = icon)

/** A record that is not there: the page names its kind, the empty state says what happened to it. */
@Composable
private fun Missing(page: String, title: String, body: String, back: String, onBack: () -> Unit, action: String, onAction: () -> Unit) {
    PMDetailPage(loadStatus = PMLoadStatus.Ready, title = page, backLabel = back, onBack = onBack) {
        PMEmptyState(
            title = title,
            description = body,
            icon = PMIconRole.Search,
            action = { PMButton(label = action, appearance = PMButtonAppearance.SoftAccent, onClick = onAction) },
        )
    }
}

/* Sign-in ------------------------------------------------------------------ */

@Composable
fun SignInRoute(app: Sorrel) {
    val state by app.store.state.collectAsState()
    var persona by rememberSaveable { mutableStateOf(state.personaId ?: app.data.personas.first().id) }
    SignInScreen(
        model = SignInModel(
            loadStatus = PMLoadStatus.Ready,
            words = Words.SignIn,
            personas = app.data.personas.mapIndexed { index, it ->
                PMChoiceCardOption(
                    value = it.id,
                    label = it.name,
                    description = if (index == 0) Words.SignIn.full(it.role) else Words.SignIn.empty(it.role),
                    icon = PMIconRole.User,
                )
            },
            persona = persona,
        ),
        actions = object : SignInActions {
            override fun onPersonaChange(value: String) {
                persona = value
            }

            override fun onContinue() {
                app.router.reset()
                app.store.resume(persona)
            }
        },
    )
}

/* Compose ------------------------------------------------------------------ */

/** The largest file a message carries, as the web's composer allows. */
private const val MAX_FILE = 10.0 * 1024 * 1024

@Composable
fun ComposeRoute(app: Sorrel, draftId: String) {
    val state by app.store.state.collectAsState()
    val draft = state.drafts.firstOrNull { it.id == draftId }
    var tried by remember(draftId) { mutableStateOf(false) }
    var discardOpen by remember(draftId) { mutableStateOf(false) }
    var scheduling by remember(draftId) { mutableStateOf(false) }
    var refused by remember(draftId) { mutableStateOf<String?>(null) }
    val status = loadStatus(app, "compose")
    val leave = {
        app.store.dropIfUntouched(draftId)
        app.back()
    }
    BackHandler(onBack = leave)
    if (draft == null) {
        Missing(Words.Compose.MISSING_PAGE, Words.Compose.MISSING_TITLE, Words.Compose.MISSING_BODY, Words.Compose.BACK, { app.back() }, Words.Compose.TO_DRAFTS) {
            app.router.show(Root.Mail(View.Of(Folder.Drafts)))
        }
        return
    }
    val persona = app.store.persona()
    val subjectOf = state.conversations.firstOrNull { it.id == draft.conversationId }?.subject
    val about = when {
        subjectOf == null -> null
        draft.mode == DraftMode.Forward -> Words.Compose.forwardOf(subjectOf)
        else -> Words.Compose.replyTo(subjectOf)
    }
    val problem = Writing.sendProblem(draft).takeIf { tried }
    val parties = state.contacts.map { Party(it.name, it.email) } + draft.to + draft.cc
    fun recipients(values: List<String>): List<Party> {
        val bad = values.filterNot(Writing::isAddress)
        refused = bad.firstOrNull()?.let(Words.Compose::invalidAddress)
        return Writing.distinct(values.filter(Writing::isAddress).map { Writing.partyOf(it, state.contacts) })
    }
    fun send(sendAt: Long?) {
        tried = true
        if (Writing.sendProblem(draft) != null) return
        val messageId = "m-${draft.id}"
        app.store.send(draft.id, sendAt) ?: return
        app.back()
        if (sendAt == null) {
            app.notify(Words.Compose.SENDING, action = Words.Done.UNDO) {
                app.store.unsend(messageId)?.let { id ->
                    app.notify(Words.Compose.UNDONE)
                    app.openDraft(id)
                }
            }
        } else {
            app.notify(Words.Compose.scheduled(app.store.whenText.ahead(sendAt)), action = Words.Done.UNDO) {
                app.store.unsend(messageId)?.let { id ->
                    app.notify(Words.Compose.CANCELLED)
                    app.openDraft(id)
                }
            }
        }
    }
    ComposeScreen(
        model = ComposeModel(
            loadStatus = status,
            words = Words.Compose,
            title = if (draft.mode == DraftMode.New) Words.Compose.TITLE else Words.Compose.mode(draft.mode),
            description = listOfNotNull(about, Words.Compose.saved(app.store.whenText.time(draft.savedAt))).joinToString(". "),
            from = draft.account.key,
            fromOptions = persona?.accounts?.values?.map { option(it.id.key, "${it.label} · ${it.email}") }.orEmpty(),
            contacts = Writing.distinct(parties).map { PMMultiSelectOption(value = it.email, label = it.name, description = it.email) },
            to = draft.to.map { it.email },
            toError = refused ?: Words.Compose.NO_RECIPIENT.takeIf { problem == SendProblem.NoRecipient },
            cc = draft.cc.map { it.email },
            subject = draft.subject,
            subjectError = Words.Compose.NO_SUBJECT.takeIf { problem == SendProblem.NoSubject },
            body = draft.text,
            files = draft.attachments.map { PMFileUploadItem(id = it.id, name = it.name, size = it.size.toDouble(), status = PMFileUploadStatus.Done) },
            fileMessages = PMFileUploadMessages(
                retry = Words.Compose.ATTACH,
                remove = { "Remove $it" },
                progress = { "$it is attaching" },
                announcement = { "${it.name} attached" },
                formatSize = { sizeText(it.toLong()) },
            ),
            maxSize = MAX_FILE,
            sendEntries = listOf(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Compose.SEND_LATER, icon = PMIconRole.Time, onSelect = { scheduling = true }))),
            discardOpen = discardOpen,
        ),
        actions = object : ComposeActions {
            override fun onBack() = leave()
            override fun onRetry() = app.loads.retry("compose")
            override fun onFromChange(value: String?) {
                val account = value?.let(AccountId::of) ?: return
                app.store.editDraft(draftId) { it.copy(account = account) }
            }
            override fun onToChange(value: List<String>) = app.store.editDraft(draftId) { it.copy(to = recipients(value)) }
            override fun onCcChange(value: List<String>) = app.store.editDraft(draftId) { it.copy(cc = recipients(value)) }
            override fun onSubjectChange(value: String) = app.store.editDraft(draftId) { it.copy(subject = value) }
            override fun onBodyChange(value: String) = app.store.editDraft(draftId) { it.copy(text = value) }
            override fun onFilesAdd(files: List<PMFile>) = app.store.editDraft(draftId) { held ->
                held.copy(
                    attachments = held.attachments + files.map {
                        Attachment(id = app.store.newId("a"), name = it.name, kind = Writing.kindOf(it.name), size = it.size.toLong())
                    },
                )
            }
            override fun onFilesReject(rejections: List<PMFileRejection>) {
                rejections.firstOrNull { it.reason == PMFileRejectionReason.Size }?.let { app.notify(Words.Compose.tooLarge(it.file.name), success = false) }
            }
            override fun onFileRemove(id: String) = app.store.editDraft(draftId) { held -> held.copy(attachments = held.attachments.filter { it.id != id }) }
            override fun onSend() = send(null)
            override fun onDiscardAsk() {
                discardOpen = true
            }
            override fun onDiscardOpenChange(open: Boolean) {
                discardOpen = open
            }
            override fun onDiscard() {
                discardOpen = false
                app.store.discardDraft(draftId)
                app.back()
                app.notify(Words.Compose.DISCARDED)
            }
        },
    )
    if (scheduling) {
        WhenSheet(
            app = app,
            title = Words.Compose.SCHEDULE_TITLE,
            presetLabel = Words.Compose::schedulePreset,
            customLabel = Words.Compose.SCHEDULE_CUSTOM,
            applyLabel = Words.Compose.SCHEDULE_APPLY,
            onPick = {
                scheduling = false
                send(it)
            },
            onClose = { scheduling = false },
        )
    }
}

/* Search ------------------------------------------------------------------- */

@Composable
fun SearchRoute(app: Sorrel) {
    val state by app.store.state.collectAsState()
    var query by rememberSaveable { mutableStateOf("") }
    var from by rememberSaveable { mutableStateOf<String?>(null) }
    var label by rememberSaveable { mutableStateOf<String?>(null) }
    var attachment by rememberSaveable { mutableStateOf(false) }
    val filters = SearchFilters(from = from, labelId = label, attachment = attachment)
    val searching = query.isNotBlank() || filters.isFiltered
    val hits = if (searching) Search.search(state.conversations, query, filters) else emptyList()
    val me = state.preferences?.name.orEmpty()
    val recent = state.recentSearches.map { RecentRow(it, Words.Find.found(Search.search(state.conversations, it, SearchFilters()).size)) }
    val empty = if (searching) hits.isEmpty() else recent.isEmpty()
    SearchScreen(
        model = SearchModel(
            loadStatus = loadStatus(app, "search", empty = empty),
            words = Words.Find,
            query = query,
            from = from,
            fromOptions = state.contacts.sortedBy { it.name }.map { option(it.email, it.name) },
            label = label,
            labelOptions = state.labels.map { option(it.id, it.name) },
            attachment = if (attachment) PMCheckedState.Checked else PMCheckedState.Unchecked,
            filtered = filters.isFiltered,
            emptyState = (if (searching) Words.Find.NONE else Words.Find.START).props(PMIconRole.Search),
            found = Words.Find.found(hits.size),
            searching = searching,
            hits = hits.map { hit ->
                val conversation = hit.conversation
                HitRow(
                    id = conversation.id,
                    people = Words.Rows.people(Mailbox.correspondents(conversation, me), Mailbox.delivered(conversation).size),
                    text = listOf(conversation.subject.ifBlank { Words.Rows.NO_SUBJECT }, hit.excerpt).filter(String::isNotBlank).joinToString(" — "),
                    at = app.store.whenText.row(hit.message.at, state.now),
                    face = hit.message.from.name,
                )
            },
            recent = recent,
        ),
        actions = object : SearchActions {
            override fun onBack() {
                app.back()
            }
            override fun onRetry() = app.loads.retry("search")
            override fun onQueryChange(value: String) {
                query = value
            }
            override fun onSearch() = app.store.searched(query)
            override fun onFromChange(value: String?) {
                from = value
            }
            override fun onLabelChange(value: String?) {
                label = value
            }
            override fun onAttachmentChange(checked: PMCheckedState) {
                attachment = checked == PMCheckedState.Checked
            }
            override fun onClear() {
                from = null
                label = null
                attachment = false
            }
            override fun onOpen(id: String) {
                app.store.searched(query)
                app.openThread(id)
            }
            override fun onRecent(query: String) {
                // The parameter is the recent search pressed; the field takes it.
                setQuery(query)
            }
            private fun setQuery(value: String) {
                onQueryChange(value)
                app.store.searched(value)
            }
        },
    )
}

/* Contacts ----------------------------------------------------------------- */

private const val EVERYONE = "all"
private const val FAVOURITES = "favourites"

@Composable
fun ContactsRoute(app: Sorrel) {
    val state by app.store.state.collectAsState()
    var query by rememberSaveable { mutableStateOf("") }
    var show by rememberSaveable { mutableStateOf(EVERYONE) }
    val words = Search.wordsOf(query)
    val all = state.contacts.sortedBy { it.name.lowercase() }
    val shown = all.filter { contact ->
        (show == EVERYONE || contact.favourite) &&
            words.all { word -> listOf(contact.name, contact.company, contact.email).any { it.lowercase().contains(word) } }
    }
    val status = loadStatus(app, "contacts", empty = shown.isEmpty())
    // Held empty with no query or filter, the screen is the one a person with no contacts sees.
    val none = all.isEmpty() || (status == PMLoadStatus.Empty && shown.isNotEmpty())
    ContactsScreen(
        model = ContactsModel(
            loadStatus = status,
            words = Words.People,
            description = Words.People.description(if (none) 0 else all.size),
            query = query,
            show = show,
            showOptions = listOf(PMSegmentedControlOption(EVERYONE, Words.People.ALL), PMSegmentedControlOption(FAVOURITES, Words.People.FAVOURITES)),
            emptyState = (if (none) Words.People.NONE else Words.People.FILTERED).props(PMIconRole.Team),
            count = if (none) Words.People.count(0, 0) else Words.People.count(shown.size, all.size),
            contacts = shown.map {
                ContactRow(
                    id = it.id,
                    name = it.name,
                    description = Words.Person.roleAt(it.role, it.company).ifBlank { it.email },
                    kind = Words.People.kind(it.kind),
                    favourite = it.favourite,
                )
            },
        ),
        actions = object : ContactsActions {
            override fun onRetry() = app.loads.retry("contacts")
            override fun onAdd() = app.router.open(Destination.PersonForm(null))
            override fun onQueryChange(value: String) {
                query = value
            }
            override fun onShowChange(value: String) {
                show = value
            }
            override fun onOpen(id: String) = app.router.open(Destination.Person(id))
        },
    )
}

@Composable
fun ContactRoute(app: Sorrel, contactId: String) {
    val state by app.store.state.collectAsState()
    val contact = state.contacts.firstOrNull { it.id == contactId }
    var notes by remember(contactId) { mutableStateOf(contact?.notes.orEmpty()) }
    var deleteOpen by remember(contactId) { mutableStateOf(false) }
    if (contact == null) {
        Missing(Words.Person.MISSING_PAGE, Words.Person.MISSING_TITLE, Words.Person.MISSING_BODY, Words.Person.BACK, { app.back() }, Words.Person.MISSING_ACTION) {
            app.router.show(Root.Contacts)
        }
        return
    }
    val first = contact.name.substringBefore(' ')
    val shared = state.conversations
        .filter { conversation -> conversation.place != Place.Trash && conversation.messages.any { message -> (listOf(message.from) + message.to + message.cc).any { it.email.equals(contact.email, ignoreCase = true) } } }
        .sortedByDescending(Mailbox::latestAt)
    val lastHeard = shared.flatMap { it.messages }.filter { it.from.email.equals(contact.email, ignoreCase = true) }.maxOfOrNull { it.at }
    ContactScreen(
        model = ContactModel(
            loadStatus = loadStatus(app, "contact"),
            words = Words.Person,
            name = contact.name,
            roleAt = Words.Person.roleAt(contact.role, contact.company),
            email = contact.email,
            phone = contact.phone.ifBlank { Words.Person.NO_PHONE },
            company = contact.company.ifBlank { Words.Person.NOT_GIVEN },
            role = contact.role.ifBlank { Words.Person.NOT_GIVEN },
            kind = Words.People.kind(contact.kind),
            lastHeard = lastHeard?.let { app.store.whenText.full(it) } ?: Words.Person.NEVER,
            favourite = contact.favourite,
            favouriteLabel = if (contact.favourite) Words.Person.UNFAVOURITE else Words.Person.FAVOURITE,
            menuLabel = Words.Person.actions(contact.name),
            menu = listOf(
                PMMenuEntry.Item(PMMenuItemEntry(label = Words.Person.EDIT, icon = PMIconRole.Edit, onSelect = { app.router.open(Destination.PersonForm(contactId)) })),
                PMMenuEntry.Item(PMMenuItemEntry(label = Words.Person.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = { deleteOpen = true })),
            ),
            notes = notes,
            mailTitle = Words.Person.mailWith(first),
            hasMail = shared.isNotEmpty(),
            noMail = Words.Person.noMail(first),
            threads = shared.map {
                ThreadRow(
                    id = it.id,
                    subject = it.subject.ifBlank { Words.Rows.NO_SUBJECT },
                    text = Mailbox.snippet(it),
                    at = app.store.whenText.row(Mailbox.latestAt(it), state.now),
                )
            },
            deleteTitle = Words.Person.deleteTitle(contact.name),
            deleteOpen = deleteOpen,
        ),
        actions = object : ContactActions {
            override fun onBack() {
                app.back()
            }
            override fun onRetry() = app.loads.retry("contact")
            override fun onWrite() = app.openDraft(app.store.newDraft(listOf(Party(contact.name, contact.email))))
            override fun onFavourite() {
                app.store.saveContact(contact.copy(favourite = !contact.favourite))
                app.notify(if (contact.favourite) Words.Person.unfavourited(contact.name) else Words.Person.favourited(contact.name))
            }
            override fun onNotesChange(value: String) {
                notes = value
            }
            override fun onNotesCommit() {
                if (notes == contact.notes) return
                app.store.saveContact(contact.copy(notes = notes))
                app.notify(Words.Person.NOTES_SAVED)
            }
            override fun onOpenThread(id: String) = app.openThread(id)
            override fun onDeleteOpenChange(open: Boolean) {
                deleteOpen = open
            }
            override fun onDelete() {
                deleteOpen = false
                app.store.deleteContact(contactId)
                app.back()
                app.notify(Words.Person.deleted(contact.name), action = Words.Done.UNDO) {
                    if (app.store.undo()) app.notify(Words.Person.restored(contact.name))
                }
            }
        },
    )
}

@Composable
fun ContactFormRoute(app: Sorrel, contactId: String?) {
    val state by app.store.state.collectAsState()
    val held = contactId?.let { id -> state.contacts.firstOrNull { it.id == id } }
    var name by rememberSaveable(contactId) { mutableStateOf(held?.name.orEmpty()) }
    var email by rememberSaveable(contactId) { mutableStateOf(held?.email.orEmpty()) }
    var company by rememberSaveable(contactId) { mutableStateOf(held?.company.orEmpty()) }
    var role by rememberSaveable(contactId) { mutableStateOf(held?.role.orEmpty()) }
    var phone by rememberSaveable(contactId) { mutableStateOf(held?.phone.orEmpty()) }
    var kind by rememberSaveable(contactId) { mutableStateOf(held?.kind?.key ?: ContactKind.Work.key) }
    var tried by rememberSaveable(contactId) { mutableStateOf(false) }
    if (contactId != null && held == null) {
        Missing(Words.Person.MISSING_PAGE, Words.Person.MISSING_TITLE, Words.Person.MISSING_BODY, Words.ContactForm.CANCEL, { app.back() }, Words.Person.MISSING_ACTION) {
            app.router.show(Root.Contacts)
        }
        return
    }
    val clean = email.trim()
    val owner = state.contacts.firstOrNull { it.id != contactId && it.email.equals(clean, ignoreCase = true) }
    val nameError = Words.ContactForm.ERROR_NAME.takeIf { name.isBlank() }
    val emailError = when {
        clean.isEmpty() -> Words.ContactForm.ERROR_EMAIL
        !Writing.isAddress(clean) -> Words.ContactForm.invalid(clean)
        owner != null -> Words.ContactForm.taken(owner.name)
        else -> null
    }
    ContactFormScreen(
        model = ContactFormModel(
            loadStatus = loadStatus(app, "contact-form"),
            words = Words.ContactForm,
            title = held?.let { Words.ContactForm.editTitle(it.name) } ?: Words.ContactForm.NEW_TITLE,
            description = if (held == null) Words.ContactForm.NEW_DESCRIPTION else Words.ContactForm.EDIT_DESCRIPTION,
            submitLabel = if (held == null) Words.ContactForm.CREATE else Words.ContactForm.SAVE,
            name = name,
            nameError = nameError.takeIf { tried },
            email = email,
            emailError = emailError.takeIf { tried },
            company = company,
            role = role,
            phone = phone,
            kind = kind,
            kindOptions = ContactKind.entries.map { PMSegmentedControlOption(it.key, Words.People.kind(it)) },
        ),
        actions = object : ContactFormActions {
            override fun onBack() {
                app.back()
            }
            override fun onRetry() = app.loads.retry("contact-form")
            override fun onNameChange(value: String) {
                name = value
            }
            override fun onEmailChange(value: String) {
                email = value
            }
            override fun onCompanyChange(value: String) {
                company = value
            }
            override fun onRoleChange(value: String) {
                role = value
            }
            override fun onPhoneChange(value: String) {
                phone = value
            }
            override fun onKindChange(value: String) {
                kind = value
            }
            override fun onSubmit() {
                tried = true
                if (nameError != null || emailError != null) return
                val contact = Contact(
                    id = held?.id ?: app.store.newId("p"),
                    name = name.trim(),
                    email = clean,
                    company = company.trim(),
                    role = role.trim(),
                    phone = phone.trim(),
                    notes = held?.notes.orEmpty(),
                    favourite = held?.favourite ?: false,
                    kind = ContactKind.of(kind),
                )
                app.store.saveContact(contact)
                if (held == null) {
                    app.router.replace(Destination.Person(contact.id))
                    app.notify(Words.ContactForm.created(contact.name))
                } else {
                    app.back()
                    app.notify(Words.ContactForm.saved(contact.name))
                }
            }
        },
    )
}

/* Settings ----------------------------------------------------------------- */

private val UNDO_SECONDS = listOf(5, 10, 20, 30)

@Composable
fun SettingsRoute(app: Sorrel) {
    val state by app.store.state.collectAsState()
    val preferences = state.preferences ?: return
    val persona = app.store.persona()
    val clipboard = LocalClipboard.current
    val scope = rememberCoroutineScope()
    var resetOpen by remember { mutableStateOf(false) }
    var signOutOpen by remember { mutableStateOf(false) }
    SettingsScreen(
        model = SettingsModel(
            loadStatus = loadStatus(app, "settings"),
            words = Words.Settings,
            name = preferences.name,
            addresses = persona?.accounts?.values?.map {
                AddressRow(email = it.email, label = Words.Settings.address(it.label), copyLabel = Words.Settings.copy(it.label))
            }.orEmpty(),
            pairing = state.pairing,
            pairingOptions = Pairings.options,
            mode = when (state.mode) {
                ModeChoice.System -> PMModePreference.System
                ModeChoice.Light -> PMModePreference.Light
                ModeChoice.Dark -> PMModePreference.Dark
            },
            modeMessages = PMModeSwitchMessages(light = Words.Settings.LIGHT, dark = Words.Settings.DARK, system = Words.Settings.SYSTEM),
            undo = preferences.undoSeconds.toString(),
            undoOptions = UNDO_SECONDS.map { option(it.toString(), Words.Settings.seconds(it)) },
            markRead = preferences.markReadOnOpen,
            afterArchive = preferences.afterArchive.key,
            afterArchiveOptions = AfterArchive.entries.map { option(it.key, Words.Settings.after(it)) },
            liveReplies = preferences.liveReplies,
            resetOpen = resetOpen,
            signedInAs = Words.Settings.signedInAs(persona?.name ?: preferences.name),
            signOutOpen = signOutOpen,
        ),
        actions = object : SettingsActions {
            override fun onRetry() = app.loads.retry("settings")
            override fun onNameCommit(value: String) {
                if (value.isBlank()) return
                app.store.preferences { it.copy(name = value.trim()) }
                app.notify(Words.Settings.RENAMED)
            }
            override fun onCopy(email: String) {
                scope.launch {
                    clipboard.setClipEntry(ClipEntry(ClipData.newPlainText(email, email)))
                    app.notify(Words.Settings.COPIED)
                }
            }
            override fun onPairingChange(value: String?) {
                value?.let(app.store::setPairing)
            }
            override fun onModeChange(value: PMModePreference) = app.store.setMode(
                when (value) {
                    PMModePreference.System -> ModeChoice.System
                    PMModePreference.Light -> ModeChoice.Light
                    PMModePreference.Dark -> ModeChoice.Dark
                },
            )
            override fun onUndoChange(value: String?) {
                val seconds = value?.toIntOrNull() ?: return
                app.store.preferences { it.copy(undoSeconds = seconds) }
            }
            override fun onMarkReadChange(next: Boolean) = app.store.preferences { it.copy(markReadOnOpen = next) }
            override fun onAfterArchiveChange(value: String?) {
                val choice = value?.let(AfterArchive::of) ?: return
                app.store.preferences { it.copy(afterArchive = choice) }
            }
            override fun onLiveRepliesChange(next: Boolean) = app.store.preferences { it.copy(liveReplies = next) }
            override fun onLabels() = app.router.open(Destination.Labels)
            override fun onReplies() = app.router.open(Destination.Replies)
            override fun onFilters() = app.router.open(Destination.Filters)
            override fun onResetOpenChange(open: Boolean) {
                resetOpen = open
            }
            override fun onResetAsk() {
                resetOpen = true
            }
            override fun onReset() {
                resetOpen = false
                app.store.reset()
                app.router.reset()
                app.notify(Words.Settings.RESET_DONE)
            }
            override fun onSignOutOpenChange(open: Boolean) {
                signOutOpen = open
            }
            override fun onSignOutAsk() {
                signOutOpen = true
            }
            override fun onSignOut() {
                signOutOpen = false
                app.signOut()
            }
        },
    )
}

/* Labels ------------------------------------------------------------------- */

@Composable
fun LabelsRoute(app: Sorrel) {
    val state by app.store.state.collectAsState()
    // The label the sheet edits: null while it is shut, a blank id for a new one.
    var editing by remember { mutableStateOf<String?>(null) }
    var name by remember { mutableStateOf("") }
    var tone by remember { mutableStateOf(LabelTone.Accent) }
    var tried by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf<Label?>(null) }
    val held = state.labels.firstOrNull { it.id == editing }
    val clean = name.trim()
    val nameError = when {
        clean.isEmpty() -> Words.LabelSettings.ERROR_EMPTY
        state.labels.any { it.id != editing && it.name.equals(clean, ignoreCase = true) } -> Words.LabelSettings.taken(clean)
        else -> null
    }
    fun edit(label: Label?) {
        editing = label?.id ?: ""
        name = label?.name.orEmpty()
        tone = label?.tone ?: LabelTone.Accent
        tried = false
    }
    LabelsScreen(
        model = LabelsModel(
            loadStatus = loadStatus(app, "labels", empty = state.labels.isEmpty()),
            words = Words.LabelSettings,
            emptyState = Words.LabelSettings.EMPTY.props(PMIconRole.Tag),
            backLabel = Words.Settings.BACK,
            labels = state.labels.map { label ->
                LabelRow(
                    id = label.id,
                    name = label.name,
                    count = Words.LabelSettings.count(state.conversations.count { label.id in it.labels }),
                    tone = label.tone.badge(),
                    toneName = Words.LabelSettings.tone(label.tone),
                    menuLabel = Words.LabelSettings.menu(label.name),
                    menu = listOf(
                        PMMenuEntry.Item(PMMenuItemEntry(label = Words.LabelSettings.RENAME, icon = PMIconRole.Edit, onSelect = { edit(label) })),
                        PMMenuEntry.Item(PMMenuItemEntry(label = Words.LabelSettings.REMOVE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = { deleting = label })),
                    ),
                )
            },
            editOpen = editing != null,
            editTitle = held?.let { Words.LabelSettings.renameTitle(it.name) } ?: Words.LabelSettings.NEW_TITLE,
            editDescription = if (held == null) Words.LabelSettings.NEW_DESCRIPTION else Words.LabelSettings.RENAME_DESCRIPTION,
            saveLabel = if (held == null) Words.LabelSettings.CREATE else Words.LabelSettings.SAVE,
            name = name,
            nameError = nameError.takeIf { tried },
            tone = tone.key,
            toneOptions = LabelTone.entries.map { PMRadioOption(it.key, Words.LabelSettings.tone(it)) },
            preview = clean.ifEmpty { Words.LabelSettings.PREVIEW_FALLBACK },
            previewTone = tone.badge(),
            deleteOpen = deleting != null,
            deleteTitle = deleting?.let { Words.LabelSettings.deleteTitle(it.name) }.orEmpty(),
            deleteBody = deleting?.let { label ->
                Words.LabelSettings.deleteBody(state.conversations.count { label.id in it.labels }, state.filters.count { it.labelId == label.id })
            }.orEmpty(),
        ),
        actions = object : LabelsActions {
            override fun onBack() {
                app.back()
            }
            override fun onRetry() = app.loads.retry("labels")
            override fun onAdd() = edit(null)
            override fun onEditOpenChange(open: Boolean) {
                if (!open) editing = null
            }
            override fun onCancel() {
                editing = null
            }
            override fun onNameChange(value: String) {
                name = value
            }
            override fun onToneChange(value: String) {
                tone = LabelTone.of(value)
            }
            override fun onSave() {
                tried = true
                if (nameError != null) return
                val label = Label(id = held?.id ?: app.store.newId("l"), name = clean, tone = tone)
                app.store.saveLabel(label)
                editing = null
                app.notify(if (held == null) Words.LabelSettings.created(clean) else Words.LabelSettings.saved(clean))
            }
            override fun onDeleteOpenChange(open: Boolean) {
                if (!open) deleting = null
            }
            override fun onDelete() {
                val label = deleting ?: return
                deleting = null
                app.store.deleteLabel(label.id)
                app.notify(Words.LabelSettings.deleted(label.name))
            }
        },
    )
}

/* Signatures and replies --------------------------------------------------- */

@Composable
fun RepliesRoute(app: Sorrel) {
    val state by app.store.state.collectAsState()
    val preferences = state.preferences ?: return
    val persona = app.store.persona()
    val away = preferences.outOfOffice
    val whenText = app.store.whenText
    var signing by remember { mutableStateOf<AccountId?>(null) }
    var signature by remember { mutableStateOf("") }
    var replying by remember { mutableStateOf(false) }
    var subject by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    var tried by remember { mutableStateOf(false) }
    val signingAccount = signing?.let { persona?.accounts?.get(it) }
    RepliesScreen(
        model = RepliesModel(
            loadStatus = loadStatus(app, "replies"),
            words = Words.Replies,
            backLabel = Words.Settings.BACK,
            signatures = persona?.accounts?.values?.map { account ->
                val text = preferences.signatures[account.id].orEmpty()
                SignatureRow(
                    account = account.id.key,
                    label = Words.Replies.signatureRow(account.label),
                    preview = text.lines().firstOrNull { it.isNotBlank() } ?: Words.Replies.SIGNATURE_NONE,
                    editLabel = Words.Replies.signatureTitle(account.label),
                )
            }.orEmpty(),
            awayOn = away.on,
            awaySummary = if (away.on) Words.Replies.awayOn(whenText.day(away.start), whenText.day(away.end)) else Words.Replies.AWAY_OFF,
            dates = PMDateRange(away.start.calendar(), away.end.calendar()),
            today = whenText.date(state.now).calendar(),
            replySubject = away.subject,
            signatureOpen = signing != null,
            signatureTitle = signingAccount?.let { Words.Replies.signatureTitle(it.label) }.orEmpty(),
            signatureDescription = signingAccount?.let { Words.Replies.signatureDescription(it.email) }.orEmpty(),
            signature = signature,
            replyOpen = replying,
            subject = subject,
            subjectError = Words.Replies.ERROR_SUBJECT.takeIf { tried && subject.isBlank() },
            message = message,
            messageError = Words.Replies.ERROR_MESSAGE.takeIf { tried && message.isBlank() },
        ),
        actions = object : RepliesActions {
            override fun onBack() {
                app.back()
            }
            override fun onRetry() = app.loads.retry("replies")
            override fun onSignatureEdit(account: String) {
                val id = AccountId.of(account)
                signing = id
                signature = preferences.signatures[id].orEmpty()
            }
            override fun onAwayChange(next: Boolean) {
                app.store.preferences { it.copy(outOfOffice = it.outOfOffice.copy(on = next)) }
                app.notify(if (next) Words.Replies.awayTurnedOn(whenText.day(away.end)) else Words.Replies.AWAY_TURNED_OFF)
            }
            override fun onDatesChange(value: PMDateRange?) {
                val range = value ?: return
                val start = range.start.local()
                val end = range.end.local()
                app.store.preferences { it.copy(outOfOffice = it.outOfOffice.copy(start = start, end = end)) }
                app.notify(Words.Replies.datesChanged(whenText.day(start), whenText.day(end)))
            }
            override fun onReplyEdit() {
                subject = away.subject
                message = away.message
                tried = false
                replying = true
            }
            override fun onSignatureOpenChange(open: Boolean) {
                if (!open) signing = null
            }
            override fun onSignatureChange(value: String) {
                signature = value
            }
            override fun onSignatureSave() {
                val account = signing ?: return
                app.store.preferences { it.copy(signatures = it.signatures + (account to signature.trim())) }
                signing = null
                app.notify(Words.Replies.signatureSaved(persona?.accounts?.get(account)?.label.orEmpty()))
            }
            override fun onSignatureCancel() {
                signing = null
            }
            override fun onReplyOpenChange(open: Boolean) {
                replying = open
            }
            override fun onSubjectChange(value: String) {
                subject = value
            }
            override fun onMessageChange(value: String) {
                message = value
            }
            override fun onReplySave() {
                tried = true
                if (subject.isBlank() || message.isBlank()) return
                app.store.preferences { it.copy(outOfOffice = it.outOfOffice.copy(subject = subject.trim(), message = message.trim())) }
                replying = false
                app.notify(Words.Replies.REPLY_SAVED)
            }
            override fun onReplyCancel() {
                replying = false
            }
        },
    )
}

/* Filters ------------------------------------------------------------------ */

@Composable
fun FiltersRoute(app: Sorrel) {
    val state by app.store.state.collectAsState()
    var editing by remember { mutableStateOf<String?>(null) }
    var name by remember { mutableStateOf("") }
    var field by remember { mutableStateOf(FilterField.From) }
    var text by remember { mutableStateOf("") }
    var action by remember { mutableStateOf(FilterAction.Label) }
    var labelId by remember { mutableStateOf<String?>(null) }
    var tried by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf<Filter?>(null) }
    val held = state.filters.firstOrNull { it.id == editing }
    val nameError = Words.FilterSettings.ERROR_NAME.takeIf { name.isBlank() }
    val textError = Words.FilterSettings.ERROR_TEXT.takeIf { text.isBlank() }
    val labelError = Words.FilterSettings.ERROR_LABEL.takeIf { action == FilterAction.Label && state.labels.none { it.id == labelId } }
    fun edit(filter: Filter?) {
        editing = filter?.id ?: ""
        name = filter?.name.orEmpty()
        field = filter?.field ?: FilterField.From
        text = filter?.contains.orEmpty()
        action = filter?.action ?: FilterAction.Label
        labelId = filter?.labelId
        tried = false
    }
    FiltersScreen(
        model = FiltersModel(
            loadStatus = loadStatus(app, "filters", empty = state.filters.isEmpty()),
            words = Words.FilterSettings,
            backLabel = Words.Settings.BACK,
            emptyState = Words.FilterSettings.EMPTY.props(PMIconRole.Filter),
            filters = state.filters.map { filter ->
                FilterRow(
                    id = filter.id,
                    name = filter.name,
                    rule = "${Words.FilterSettings.whenText(Words.FilterSettings.field(filter.field), filter.contains)} → " +
                        Words.FilterSettings.then(filter.action, state.labels.firstOrNull { it.id == filter.labelId }?.name),
                    enabled = filter.enabled,
                    enabledLabel = Words.FilterSettings.enabled(filter.name),
                    menuLabel = Words.FilterSettings.manage(filter.name),
                    menu = listOf(
                        PMMenuEntry.Item(PMMenuItemEntry(label = Words.FilterSettings.EDIT, icon = PMIconRole.Edit, onSelect = { edit(filter) })),
                        PMMenuEntry.Item(PMMenuItemEntry(label = Words.FilterSettings.REMOVE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = { deleting = filter })),
                    ),
                )
            },
            editOpen = editing != null,
            editTitle = held?.let { Words.FilterSettings.editTitle(it.name) } ?: Words.FilterSettings.NEW_TITLE,
            editDescription = if (held == null) Words.FilterSettings.NEW_DESCRIPTION else Words.FilterSettings.EDIT_DESCRIPTION,
            saveLabel = if (held == null) Words.FilterSettings.CREATE else Words.FilterSettings.SAVE,
            name = name,
            nameError = nameError.takeIf { tried },
            field = field.key,
            fieldOptions = FilterField.entries.map { option(it.key, Words.FilterSettings.field(it)) },
            text = text,
            textError = textError.takeIf { tried },
            action = action.key,
            actionOptions = FilterAction.entries.map { option(it.key, Words.FilterSettings.action(it)) },
            labelling = action == FilterAction.Label,
            label = labelId,
            labelOptions = state.labels.map { option(it.id, it.name) },
            labelError = labelError.takeIf { tried },
            deleteOpen = deleting != null,
            deleteTitle = deleting?.let { Words.FilterSettings.deleteTitle(it.name) }.orEmpty(),
        ),
        actions = object : FiltersActions {
            override fun onBack() {
                app.back()
            }
            override fun onRetry() = app.loads.retry("filters")
            override fun onAdd() = edit(null)
            override fun onRun() {
                val count = app.store.runFilters()
                if (count == 0) {
                    app.notify(Words.FilterSettings.NOTHING, success = false)
                } else {
                    app.notify(Words.FilterSettings.ran(count), action = Words.Done.UNDO) {
                        if (app.store.undo()) app.notify(Words.FilterSettings.UNDONE)
                    }
                }
            }
            override fun onEnabledChange(id: String, next: Boolean) {
                val filter = state.filters.firstOrNull { it.id == id } ?: return
                app.store.saveFilter(filter.copy(enabled = next))
                app.notify(if (next) Words.FilterSettings.on(filter.name) else Words.FilterSettings.off(filter.name))
            }
            override fun onEditOpenChange(open: Boolean) {
                if (!open) editing = null
            }
            override fun onCancel() {
                editing = null
            }
            override fun onNameChange(value: String) {
                name = value
            }
            override fun onFieldChange(value: String?) {
                value?.let { field = FilterField.of(it) }
            }
            override fun onTextChange(value: String) {
                text = value
            }
            override fun onActionChange(value: String?) {
                value?.let { action = FilterAction.of(it) }
            }
            override fun onLabelChange(value: String?) {
                labelId = value
            }
            override fun onSave() {
                tried = true
                if (nameError != null || textError != null || labelError != null) return
                val filter = Filter(
                    id = held?.id ?: app.store.newId("f"),
                    name = name.trim(),
                    field = field,
                    contains = text.trim(),
                    action = action,
                    labelId = labelId.takeIf { action == FilterAction.Label },
                    enabled = held?.enabled ?: true,
                )
                app.store.saveFilter(filter)
                editing = null
                app.notify(if (held == null) Words.FilterSettings.created(filter.name) else Words.FilterSettings.saved(filter.name))
            }
            override fun onDeleteOpenChange(open: Boolean) {
                if (!open) deleting = null
            }
            override fun onDelete() {
                val filter = deleting ?: return
                deleting = null
                app.store.deleteFilter(filter.id)
                app.notify(Words.FilterSettings.deleted(filter.name))
            }
        },
    )
}
