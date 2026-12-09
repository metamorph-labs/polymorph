// The app code of each emitted screen: it builds the screen's model from the
// store and hands the store's functions to its actions. The screens themselves
// are emitted from `Screens/*.json` and never edited.

package dev.polymorph.examples.understory

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMSegmentedControlOption

/* Sign in ----------------------------------------------------------------------- */

@Composable
fun SignInRoute(app: Understory) {
    val people = app.seed.people
    var account by rememberSaveable { mutableStateOf(people.first().id) }
    val chosen = people.firstOrNull { it.id == account } ?: people.first()
    SignInScreen(
        model = SignInModel(
            loadStatus = PMLoadStatus.Ready,
            title = Words.SignIn.TITLE,
            description = Words.SignIn.DESCRIPTION,
            accountsLabel = Words.SignIn.CHOOSE,
            accounts = people.map { person ->
                PMChoiceCardOption(value = person.id, label = person.name, description = "${person.role}. ${Words.SignIn.ABOUT[person.id] ?: ""}".trim())
            },
            account = chosen.id,
            scriptedTitle = Words.SignIn.SCRIPTED_TITLE,
            scripted = Words.SignIn.SCRIPTED,
            continueLabel = Words.SignIn.CONTINUE,
            footer = Words.SignIn.FOOTER,
            art = Art.FOREST,
            artAlt = Words.SignIn.ART_ALT,
        ),
        actions = object : SignInActions {
            override fun onAccountChange(value: String) {
                account = value
            }

            override fun onContinue() = app.signIn(chosen.id)
        },
    )
}

/* Projects ---------------------------------------------------------------------- */

@Composable
fun ProjectsRoute(app: Understory) {
    val state by app.store.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    var deleting by rememberSaveable { mutableStateOf<String?>(null) }
    val workspace = state.workspace
    val me = state.person(state.me)
    val now = app.now
    val doomed = workspace.project(deleting)
    ProjectsScreen(
        model = ProjectsModel(
            loadStatus = loadStatus(app, "projects", empty = workspace.projects.isEmpty()),
            words = ProjectsWords(),
            description = Words.Projects.description(me?.name?.substringBefore(' ') ?: ""),
            refreshing = refreshing,
            emptyState = PMEmptyStateProps(
                title = Words.Projects.EMPTY_TITLE,
                description = Words.Projects.EMPTY_BODY,
                icon = PMIconRole.Folder,
                action = { PMButton(label = Words.Projects.CREATE, icon = PMIconRole.Add, onClick = { app.router.open(Destination.ProjectForm()) }) },
            ),
            projects = workspace.projects.sortedByDescending { project -> lastActivity(workspace, project.id) ?: project.createdAt }.map { project ->
                val last = lastActivity(workspace, project.id)
                ProjectRow(
                    id = project.id,
                    name = project.name,
                    detail = Words.Projects.counts(
                        workspace.sourcesOf(project.id).size,
                        workspace.conversations.count { it.projectId == project.id },
                        workspace.artifacts.count { it.projectId == project.id },
                    ),
                    // Meta sits beside the row's menu, so it stays short: when the project was last talked about.
                    meta = last?.let { Words.ago(it, now) } ?: Words.Projects.QUIET_SHORT,
                    icon = iconOf(project.icon),
                    menuLabel = Words.Projects.more(project.name),
                    menu = listOf(
                        item(Words.Projects.OPEN, PMIconRole.Folder) { app.router.open(Destination.ProjectView(project.id)) },
                        item(Words.Projects.NEW_CHAT, PMIconRole.Comment) {
                            app.router.open(Destination.ProjectView(project.id))
                            app.newConversation(project.id)
                        },
                        item(Words.Projects.EDIT, PMIconRole.Edit) { app.router.open(Destination.ProjectForm(project.id)) },
                        item(Words.Projects.REMOVE, PMIconRole.Delete, danger = true) { deleting = project.id },
                    ),
                )
            },
            deleteOpen = doomed != null,
            deleteTitle = doomed?.let { Words.Project.deleteTitle(it.name) } ?: "",
        ),
        actions = object : ProjectsActions {
            override fun onRetry() = app.loads.retry("projects")
            override fun onRefresh() = app.refresh()
            override fun onOpen(projectId: String) = app.router.open(Destination.ProjectView(projectId))
            override fun onCreate() = app.router.open(Destination.ProjectForm())
            override fun onDeleteOpenChange(open: Boolean) {
                if (!open) deleting = null
            }

            override fun onDelete() {
                val project = doomed ?: return
                deleting = null
                app.removed(Words.Project.deleted(project.name), app.store.deleteProject(project.id))
            }
        },
    )
}

/** When a project was last talked about: its latest conversation's last change. */
fun lastActivity(workspace: Workspace, projectId: String) =
    workspace.conversations.filter { it.projectId == projectId }.maxOfOrNull { it.updatedAt }

fun item(label: String, icon: PMIconRole, danger: Boolean = false, onSelect: () -> Unit): PMMenuEntry =
    PMMenuEntry.Item(PMMenuItemEntry(label = label, icon = icon, tone = if (danger) PMMenuItemEntryTone.Danger else null, onSelect = onSelect))

/* The project form -------------------------------------------------------------------- */

@Composable
fun ProjectFormRoute(app: Understory, projectId: String?) {
    val state by app.store.state.collectAsState()
    val held = state.workspace.project(projectId)
    if (projectId != null && held == null) {
        Missing(Words.Project.GONE_TITLE, Words.Project.GONE_BODY, Words.Missing.PROJECTS) { app.router.back() }
        return
    }
    var name by rememberSaveable(projectId) { mutableStateOf(held?.name ?: "") }
    var summary by rememberSaveable(projectId) { mutableStateOf(held?.summary ?: "") }
    var tried by rememberSaveable(projectId) { mutableStateOf(false) }
    val clean = name.trim()
    val taken = state.workspace.projects.any { it.id != projectId && it.name.equals(clean, ignoreCase = true) }
    val error = when {
        clean.isEmpty() -> Words.ProjectForm.NAME_REQUIRED
        taken -> Words.ProjectForm.NAME_TAKEN
        else -> null
    }
    ProjectFormScreen(
        model = ProjectFormModel(
            loadStatus = PMLoadStatus.Ready,
            words = ProjectFormWords(),
            title = if (held == null) Words.ProjectForm.NEW_TITLE else Words.ProjectForm.EDIT_TITLE,
            description = if (held == null) Words.ProjectForm.NEW_HELP else Words.ProjectForm.EDIT_HELP,
            submitLabel = if (held == null) Words.ProjectForm.CREATE else Words.ProjectForm.SAVE,
            name = name,
            nameError = error.takeIf { tried },
            summary = summary,
        ),
        actions = object : ProjectFormActions {
            override fun onBack() {
                app.router.back()
            }

            override fun onSubmit() {
                tried = true
                if (error != null) return
                if (held == null) {
                    val project = app.store.newProject(clean, summary.trim())
                    app.router.replace(Destination.ProjectView(project.id))
                    app.notify(Words.ProjectForm.created(project.name))
                } else {
                    app.store.editProject(held.id, clean, summary.trim())
                    app.router.back()
                    app.notify(Words.ProjectForm.SAVED)
                }
            }

            override fun onNameChange(value: String) {
                name = value
            }

            override fun onSummaryChange(value: String) {
                summary = value
            }
        },
    )
}

/* Artifacts ---------------------------------------------------------------------- */

private const val ANY = "any"

private fun filterWords(count: (Int, Int) -> String) = PMFilterBarMessages(
    clear = Words.Filters.CLEAR,
    filters = Words.Filters.FILTERS,
    resultCount = { count(it.shown.toInt(), (it.total ?: it.shown).toInt()) },
)

@Composable
fun ArtifactsRoute(app: Understory) {
    val state by app.store.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    var kind by rememberSaveable { mutableStateOf(ANY) }
    var project by rememberSaveable { mutableStateOf(ANY) }
    var order by rememberSaveable { mutableStateOf("newest") }
    val workspace = state.workspace
    val now = app.now
    val all = workspace.artifacts
    val shown = all
        .filter { kind == ANY || it.kind.value == kind }
        .filter { project == ANY || it.projectId == project }
        .let { list ->
            when (order) {
                "title" -> list.sortedBy { it.title.lowercase() }
                "versions" -> list.sortedByDescending { it.versions.size }
                else -> list.sortedByDescending { it.latest?.at }
            }
        }
    val filtered = kind != ANY || project != ANY
    ArtifactsScreen(
        model = ArtifactsModel(
            loadStatus = loadStatus(app, "artifacts", empty = shown.isEmpty()),
            words = ArtifactsWords(),
            refreshing = refreshing,
            emptyState = if (all.isEmpty()) {
                PMEmptyStateProps(
                    title = Words.Artifacts.EMPTY_TITLE,
                    description = Words.Artifacts.EMPTY_BODY,
                    icon = PMIconRole.Artifact,
                    action = { PMButton(label = Words.History.GO_PROJECTS, icon = PMIconRole.Folder, onClick = { app.router.select(Tab.Projects) }) },
                )
            } else {
                PMEmptyStateProps(
                    title = Words.Artifacts.NO_MATCH_TITLE,
                    description = Words.Artifacts.NO_MATCH_BODY,
                    icon = PMIconRole.Filter,
                    action = {
                        PMButton(label = Words.Artifacts.CLEAR, icon = PMIconRole.Clear, onClick = {
                            kind = ANY
                            project = ANY
                        })
                    },
                )
            },
            isFiltered = filtered,
            resultCount = PMFilterResultCount(shown = shown.size.toDouble(), total = all.size.toDouble()),
            filterMessages = filterWords(Words.Artifacts::count),
            kindOptions = listOf(option(ANY, Words.Artifacts.ANY_KIND)) + ArtifactKind.entries.map { option(it.value, it.label) },
            kind = kind,
            projectOptions = listOf(option(ANY, Words.Artifacts.ANY_PROJECT)) + workspace.projects.map { option(it.id, it.name) },
            project = project,
            orderOptions = listOf(
                option("newest", Words.Artifacts.NEWEST),
                option("title", Words.Artifacts.TITLE_ORDER),
                option("versions", Words.Artifacts.MOST_VERSIONS),
            ),
            order = order,
            artifacts = shown.map { artifact ->
                ArtifactRow(
                    id = artifact.id,
                    title = artifact.title,
                    detail = Words.Artifacts.row(artifact.kind.label, workspace.project(artifact.projectId)?.name ?: ""),
                    meta = Words.Artifacts.meta(artifact.versions.size, artifact.latest?.let { Words.ago(it.at, now) } ?: ""),
                    icon = artifact.kind.icon(),
                )
            },
        ),
        actions = object : ArtifactsActions {
            override fun onRetry() = app.loads.retry("artifacts")
            override fun onRefresh() = app.refresh()
            override fun onClearFilters() {
                kind = ANY
                project = ANY
            }

            override fun onKindChange(value: String?) {
                kind = value ?: ANY
            }

            override fun onProjectChange(value: String?) {
                project = value ?: ANY
            }

            override fun onOrderChange(value: String?) {
                order = value ?: "newest"
            }

            override fun onOpen(artifactId: String) = app.router.open(Destination.ArtifactView(artifactId))
        },
    )
}

/* History ---------------------------------------------------------------------------- */

@Composable
fun HistoryRoute(app: Understory) {
    val state by app.store.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    var query by rememberSaveable { mutableStateOf("") }
    var show by rememberSaveable { mutableStateOf("active") }
    var project by rememberSaveable { mutableStateOf(ANY) }
    var renaming by rememberSaveable { mutableStateOf<String?>(null) }
    var renameValue by rememberSaveable { mutableStateOf("") }
    var renameTried by rememberSaveable { mutableStateOf(false) }
    var deleting by rememberSaveable { mutableStateOf<String?>(null) }
    val workspace = state.workspace
    val now = app.now
    val scoped = workspace.conversations
        .filter { conversation ->
            when (show) {
                "pinned" -> conversation.pinned && conversation.archivedAt == null
                "archived" -> conversation.archivedAt != null
                else -> conversation.archivedAt == null
            }
        }
        .filter { project == ANY || it.projectId == project }
        .sortedByDescending { it.updatedAt }
    val hits = Search.conversations(scoped, query)
    val filtered = query.isNotBlank() || show != "active" || project != ANY
    val doomed = workspace.conversation(deleting)
    val renamed = workspace.conversation(renaming)
    fun clear() {
        query = ""
        show = "active"
        project = ANY
    }
    HistoryScreen(
        model = HistoryModel(
            loadStatus = loadStatus(app, "history", empty = hits.isEmpty()),
            words = HistoryWords(),
            refreshing = refreshing,
            emptyState = if (workspace.conversations.isEmpty()) {
                PMEmptyStateProps(
                    title = Words.History.EMPTY_TITLE,
                    description = Words.History.EMPTY_BODY,
                    icon = PMIconRole.Comment,
                    action = { PMButton(label = Words.History.GO_PROJECTS, icon = PMIconRole.Folder, onClick = { app.router.select(Tab.Projects) }) },
                )
            } else {
                PMEmptyStateProps(
                    title = if (query.isBlank()) Words.History.NO_MATCH_SCOPE else Words.History.noMatch(query.trim()),
                    description = Words.History.NO_MATCH_BODY,
                    icon = PMIconRole.Search,
                    action = { PMButton(label = Words.History.CLEAR, icon = PMIconRole.Clear, onClick = ::clear) },
                )
            },
            isFiltered = filtered,
            resultCount = PMFilterResultCount(shown = hits.size.toDouble(), total = workspace.conversations.size.toDouble()),
            filterMessages = filterWords(Words.History::count),
            query = query,
            showOptions = listOf(
                PMSegmentedControlOption("active", Words.History.ACTIVE),
                PMSegmentedControlOption("pinned", Words.History.PINNED),
                PMSegmentedControlOption("archived", Words.History.ARCHIVED),
            ),
            show = show,
            projectOptions = listOf(option(ANY, Words.History.ANY_PROJECT)) + workspace.projects.map { option(it.id, it.name) },
            project = project,
            conversations = hits.map { (conversation, excerpt) ->
                val state = when {
                    conversation.archivedAt != null -> Words.History.ARCHIVED
                    conversation.pinned -> Words.History.PINNED
                    else -> ""
                }
                val rest = Words.History.row(workspace.project(conversation.projectId)?.name ?: "", Tree.thread(conversation).size)
                ConversationRow(
                    id = conversation.id,
                    title = conversation.title.ifBlank { Words.Chat.NEW_TITLE },
                    detail = excerpt.ifBlank { if (state.isEmpty()) rest else "$state · $rest" },
                    meta = Words.ago(conversation.updatedAt, now),
                    icon = when {
                        conversation.archivedAt != null -> PMIconRole.Archive
                        conversation.pinned -> PMIconRole.Pinned
                        else -> PMIconRole.Comment
                    },
                    menuLabel = Words.History.more(conversation.title),
                    menu = conversationMenu(app, conversation, onRename = {
                        renaming = conversation.id
                        renameValue = conversation.title
                        renameTried = false
                    }, onDelete = { deleting = conversation.id }),
                )
            },
            renameOpen = renamed != null,
            renameValue = renameValue,
            renameError = Words.Rename.CONVERSATION_REQUIRED.takeIf { renameTried && renameValue.isBlank() },
            deleteOpen = doomed != null,
            deleteTitle = doomed?.let { Words.Conversations.deleteTitle(it.title) } ?: "",
        ),
        actions = object : HistoryActions {
            override fun onRetry() = app.loads.retry("history")
            override fun onRefresh() = app.refresh()
            override fun onClearFilters() = clear()
            override fun onQueryChange(value: String) {
                query = value
            }

            override fun onShowChange(value: String) {
                show = value
            }

            override fun onProjectChange(value: String?) {
                project = value ?: ANY
            }

            override fun onOpen(conversationId: String) {
                val conversation = workspace.conversation(conversationId) ?: return
                app.router.open(Destination.Chat(conversation.id, conversation.projectId))
            }

            override fun onRenameOpenChange(open: Boolean) {
                if (!open) renaming = null
            }

            override fun onRenameValueChange(value: String) {
                renameValue = value
            }

            override fun onRename() {
                renameTried = true
                val id = renaming ?: return
                if (renameValue.isBlank()) return
                app.store.renameConversation(id, renameValue.trim())
                renaming = null
                app.notify(Words.Conversations.RENAMED)
            }

            override fun onRenameCancel() {
                renaming = null
            }

            override fun onDeleteOpenChange(open: Boolean) {
                if (!open) deleting = null
            }

            override fun onDelete() {
                val conversation = doomed ?: return
                deleting = null
                app.removed(Words.Conversations.deleted(conversation.title), app.store.deleteConversation(conversation.id))
            }
        },
    )
}

/** A conversation's acts: rename, pin or unpin, archive or restore, delete. */
fun conversationMenu(app: Understory, conversation: Conversation, onRename: () -> Unit, onDelete: () -> Unit): List<PMMenuEntry> {
    val archived = conversation.archivedAt != null
    return listOfNotNull(
        item(Words.Chat.RENAME, PMIconRole.Edit, onSelect = onRename),
        if (archived) {
            null
        } else if (conversation.pinned) {
            item(Words.Chat.UNPIN, PMIconRole.Pinned) {
                app.store.pinConversation(conversation.id, false)
                app.notify(Words.Conversations.UNPINNED)
            }
        } else {
            item(Words.Chat.PIN, PMIconRole.Pinned) {
                app.store.pinConversation(conversation.id, true)
                app.notify(Words.Conversations.PINNED)
            }
        },
        if (archived) {
            item(Words.Chat.RESTORE, PMIconRole.Undo) {
                app.store.archiveConversation(conversation.id, false)
                app.notify(Words.Conversations.RESTORED)
            }
        } else {
            item(Words.Chat.ARCHIVE, PMIconRole.Archive) {
                app.store.archiveConversation(conversation.id, true)
                app.notify(Words.Conversations.archived(conversation.title), Words.Shell.UNDO) { app.store.archiveConversation(conversation.id, false) }
            }
        },
        item(Words.Chat.REMOVE, PMIconRole.Delete, danger = true, onSelect = onDelete),
    )
}

/* Settings ------------------------------------------------------------------------------ */

@Composable
fun SettingsRoute(app: Understory) {
    val state by app.store.state.collectAsState()
    var instructionsOpen by rememberSaveable { mutableStateOf(false) }
    var draft by rememberSaveable { mutableStateOf("") }
    var resetOpen by rememberSaveable { mutableStateOf(false) }
    val prefs = state.preferences
    val me = state.person(state.me)
    val workspace = state.workspace
    val options = remember { Pairings.options }
    SettingsScreen(
        model = SettingsModel(
            loadStatus = PMLoadStatus.Ready,
            words = SettingsWords(),
            pairingOptions = options,
            pairing = state.look.pairing,
            mode = when (state.look.mode) {
                ModeChoice.System -> PMModePreference.System
                ModeChoice.Light -> PMModePreference.Light
                ModeChoice.Dark -> PMModePreference.Dark
            },
            modeMessages = PMModeSwitchMessages(light = Words.Settings.LIGHT, dark = Words.Settings.DARK, system = Words.Settings.DEVICE),
            densityOptions = Density.entries.map { option(it.value, Words.Settings.DENSITIES.getValue(it)) },
            density = prefs.density.value,
            toneOptions = Tone.entries.map { PMSegmentedControlOption(it.value, Words.Settings.TONES.getValue(it)) },
            tone = prefs.tone.value,
            lengthOptions = Length.entries.map { PMSegmentedControlOption(it.value, Words.Settings.LENGTHS.getValue(it)) },
            length = prefs.length.value,
            showReasoning = prefs.showReasoning,
            instructionsNote = prefs.instructions.ifBlank { Words.Settings.INSTRUCTIONS_EMPTY },
            instructionsOpen = instructionsOpen,
            instructions = draft,
            signOutNote = Words.Settings.signOutHelp(me?.name ?: ""),
            keptNote = Words.Settings.keptHelp(
                workspace.projects.size,
                workspace.sources.size,
                workspace.conversations.size,
                workspace.artifacts.size,
            ),
            resetOpen = resetOpen,
        ),
        actions = object : SettingsActions {
            override fun onRetry() = Unit
            override fun onPairingChange(value: String?) {
                value?.let { pairing -> app.store.setLook { it.copy(pairing = pairing) } }
            }

            override fun onModeChange(value: PMModePreference) {
                val mode = when (value) {
                    PMModePreference.System -> ModeChoice.System
                    PMModePreference.Light -> ModeChoice.Light
                    PMModePreference.Dark -> ModeChoice.Dark
                }
                app.store.setLook { it.copy(mode = mode) }
            }

            override fun onDensityChange(value: String?) = app.store.setPreferences { it.copy(density = Density.of(value)) }
            override fun onToneChange(value: String) = app.store.setPreferences { it.copy(tone = Tone.of(value)) }
            override fun onLengthChange(value: String) = app.store.setPreferences { it.copy(length = Length.of(value)) }
            override fun onShowReasoningChange(checked: Boolean) = app.store.setPreferences { it.copy(showReasoning = checked) }
            override fun onEditInstructions() {
                draft = prefs.instructions
                instructionsOpen = true
            }

            override fun onInstructionsOpenChange(open: Boolean) {
                instructionsOpen = open
            }

            override fun onInstructionsChange(value: String) {
                draft = value.take(400)
            }

            override fun onSaveInstructions() {
                app.store.setPreferences { it.copy(instructions = draft.trim()) }
                instructionsOpen = false
                app.notify(Words.Settings.SAVED)
            }

            override fun onDiscardInstructions() {
                instructionsOpen = false
            }

            override fun onSignOut() {
                app.signOut()
                app.notify(Words.Shell.SIGNED_OUT)
            }

            override fun onReset() {
                resetOpen = true
            }

            override fun onResetOpenChange(open: Boolean) {
                resetOpen = open
            }

            override fun onResetConfirm() {
                resetOpen = false
                app.store.reset()
                app.router.reset()
                app.router.select(Tab.Settings)
                app.notify(Words.Settings.RESET_DONE)
            }
        },
    )
}
