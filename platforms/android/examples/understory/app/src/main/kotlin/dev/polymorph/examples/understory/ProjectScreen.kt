// One project: its conversations, its library of sources and what was written
// from them, in three tabs, with the project's facts below. Written by hand,
// because its tabs, its title edit and its three lists take what the spec format
// has no form for.

package dev.polymorph.examples.understory

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInlineEdit
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuAlign
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTabDescriptor
import dev.polymorph.ui.PMTabs
import dev.polymorph.ui.PMTabsContent
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

@Composable
fun ProjectRoute(app: Understory, at: Destination.ProjectView) {
    val state by app.store.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val workspace = state.workspace
    val project = workspace.project(at.projectId)
    if (project == null) {
        Missing(Words.Project.GONE_TITLE, Words.Project.GONE_BODY, Words.Missing.PROJECTS) { app.router.back() }
        return
    }
    var deleting by rememberSaveable(project.id) { mutableStateOf(false) }
    val now = app.now
    // Under the empty hold the project shows none of what it holds, its counts included.
    val held = heldEmpty(app)
    val sources = if (held) emptyList() else workspace.sourcesOf(project.id)
    val conversations = if (held) emptyList() else workspace.conversations.filter { it.projectId == project.id }
    val artifacts = if (held) emptyList() else workspace.artifacts.filter { it.projectId == project.id }
    val status = loadStatus(app, "project:${project.id}")
    val tab = at.tab
    PMDetailPage(
        loadStatus = status,
        onRetry = { app.loads.retry("project:${project.id}") },
        title = project.name,
        backLabel = Words.Project.BACK,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        refreshLabel = Words.Load.REFRESH,
        titleEdit = {
            PMInlineEdit(
                value = project.name,
                label = Words.Project.RENAME,
                required = true,
                maxLength = 80.0,
                onCommit = { name -> if (name.isNotBlank()) app.store.editProject(project.id, name.trim(), project.summary) },
            )
        },
        meta = { PMText(text = project.summary.ifBlank { Words.Projects.NO_SUMMARY }, tone = PMTextTone.Secondary) },
        actions = {
            PMButton(label = Words.Project.NEW_CHAT, appearance = PMButtonAppearance.SolidAccent, icon = PMIconRole.Add, onClick = { app.newConversation(project.id) })
            PMMenu(
                align = PMMenuAlign.End,
                trigger = { PMButton(label = Words.Project.MORE, appearance = PMButtonAppearance.GhostNeutral, icon = PMIconRole.Overflow, iconOnly = true) },
                items = listOf(
                    item(Words.Library.ADD, PMIconRole.Upload) { app.router.open(Destination.AddSources(project.id)) },
                    item(Words.Projects.EDIT, PMIconRole.Edit) { app.router.open(Destination.ProjectForm(project.id)) },
                    item(Words.Projects.REMOVE, PMIconRole.Delete, danger = true) { deleting = true },
                ),
            )
        },
        aside = {
            PMCard(title = Words.Project.FACTS) {
                PMDescriptionList(
                    items = listOf(
                        PMDescriptionListItem(Words.Project.CREATED) { PMText(text = Words.day(project.createdAt)) },
                        PMDescriptionListItem(Words.Project.LIBRARY) { PMText(text = Words.Projects.counts(sources.size, conversations.size, artifacts.size)) },
                        PMDescriptionListItem(Words.Project.WORDS) {
                            PMText(text = Words.plural(sources.sumOf { source -> source.paragraphs.sumOf { TextKit.wordCount(it) } }, "word"))
                        },
                    ),
                )
            }
        },
    ) {
        PMTabs(
            tabs = listOf(
                PMTabDescriptor(ProjectTab.Conversations.name, Words.Project.CONVERSATIONS, count = conversations.size.toDouble()),
                PMTabDescriptor(ProjectTab.Sources.name, Words.Project.SOURCES, count = sources.size.toDouble()),
                PMTabDescriptor(ProjectTab.Artifacts.name, Words.Project.ARTIFACTS, count = artifacts.size.toDouble()),
            ),
            value = tab.name,
            onChange = { value -> app.router.replace(at.copy(tab = ProjectTab.valueOf(value))) },
        ) {
            PMTabsContent(value = ProjectTab.Conversations.name) {
                Conversations(app, project, conversations, sources.isEmpty(), now)
            }
            PMTabsContent(value = ProjectTab.Sources.name) {
                Library(app, project, sources)
            }
            PMTabsContent(value = ProjectTab.Artifacts.name) {
                ProjectArtifacts(app, project, artifacts, now)
            }
        }
    }
    PMConfirmDialog(
        title = Words.Project.deleteTitle(project.name),
        description = Words.Project.DELETE_BODY,
        confirmLabel = Words.Project.DELETE_CONFIRM,
        cancelLabel = Words.Project.KEEP,
        tone = PMConfirmDialogTone.Danger,
        open = deleting,
        onOpenChange = { deleting = it },
        onConfirm = {
            deleting = false
            val removed = app.store.deleteProject(project.id)
            app.router.back()
            app.removed(Words.Project.deleted(project.name), removed)
        },
    )
}

@Composable
private fun Conversations(app: Understory, project: Project, conversations: List<Conversation>, noSources: Boolean, now: java.time.Instant) {
    var showArchived by rememberSaveable(project.id) { mutableStateOf(false) }
    if (conversations.isEmpty()) {
        PMEmptyState(
            title = Words.Project.NO_CONVERSATIONS,
            description = if (noSources) Words.Project.NO_CONVERSATIONS_NO_SOURCES else Words.Project.NO_CONVERSATIONS_BODY,
            icon = PMIconRole.Comment,
            action = {
                if (noSources) {
                    PMButton(label = Words.Library.ADD, appearance = PMButtonAppearance.SoftAccent, icon = PMIconRole.Upload, onClick = { app.router.open(Destination.AddSources(project.id)) })
                } else {
                    PMButton(label = Words.Project.NEW_CHAT, appearance = PMButtonAppearance.SoftAccent, icon = PMIconRole.Add, onClick = { app.newConversation(project.id) })
                }
            },
        )
        return
    }
    val active = conversations.filter { it.archivedAt == null }.sortedWith(compareByDescending<Conversation> { it.pinned }.thenByDescending { it.updatedAt })
    val archived = conversations.filter { it.archivedAt != null }.sortedByDescending { it.updatedAt }
    PMStack(gap = PMSpaceStep.S3) {
        PMList(label = Words.Project.CONVERSATIONS) {
            (active + if (showArchived) archived else emptyList()).forEach { conversation ->
                val state = when {
                    conversation.archivedAt != null -> Words.Project.ARCHIVED
                    conversation.pinned -> Words.Project.PINNED
                    else -> ""
                }
                PMListItem(
                    title = conversation.title.ifBlank { Words.Chat.NEW_TITLE },
                    description = Words.Project.conversationRow(Tree.thread(conversation).size, Words.ago(conversation.updatedAt, now), state),
                    leading = {
                        PMIcon(
                            name = when {
                                conversation.archivedAt != null -> PMIconRole.Archive
                                conversation.pinned -> PMIconRole.Pinned
                                else -> PMIconRole.Comment
                            },
                        )
                    },
                    onSelect = { app.router.open(Destination.Chat(conversation.id, project.id)) },
                )
            }
        }
        if (archived.isNotEmpty()) {
            PMButton(
                label = if (showArchived) Words.Project.HIDE_ARCHIVED else Words.Project.showArchived(archived.size),
                appearance = PMButtonAppearance.GhostNeutral,
                icon = PMIconRole.Archive,
                onClick = { showArchived = !showArchived },
            )
        }
    }
}

private const val ANY = "any"

@Composable
private fun Library(app: Understory, project: Project, sources: List<Source>) {
    var query by rememberSaveable(project.id) { mutableStateOf("") }
    var kind by rememberSaveable(project.id) { mutableStateOf(ANY) }
    val state by app.store.state.collectAsState()
    if (sources.isEmpty()) {
        PMEmptyState(
            title = Words.Library.EMPTY_TITLE,
            description = Words.Library.EMPTY_BODY,
            icon = PMIconRole.Document,
            action = { PMButton(label = Words.Library.ADD, appearance = PMButtonAppearance.SoftAccent, icon = PMIconRole.Upload, onClick = { app.router.open(Destination.AddSources(project.id)) }) },
        )
        return
    }
    val shown = Search.sources(sources, query).filter { kind == ANY || it.kind.value == kind }
    val kinds = sources.map { it.kind }.distinct()
    PMStack(gap = PMSpaceStep.S3) {
        PMSearchInput(ariaLabel = Words.Library.SEARCH, placeholder = Words.Library.SEARCH, clearLabel = Words.Library.CLEAR, value = query, onChange = { query = it })
        if (kinds.size > 1) {
            PMSelect(
                ariaLabel = Words.Library.KIND,
                options = listOf(option(ANY, Words.Library.ANY_KIND)) + kinds.map { option(it.value, it.label) },
                value = kind,
                onChange = { kind = it ?: ANY },
            )
        }
        PMButton(label = Words.Library.ADD, appearance = PMButtonAppearance.OutlineNeutral, icon = PMIconRole.Upload, onClick = { app.router.open(Destination.AddSources(project.id)) })
        if (shown.isEmpty()) {
            PMEmptyState(
                title = Words.Library.noMatch(query.trim().ifEmpty { kind }),
                description = Words.Library.NO_MATCH_BODY,
                icon = PMIconRole.Search,
                action = {
                    PMButton(label = Words.Library.CLEAR, appearance = PMButtonAppearance.SoftAccent, icon = PMIconRole.Clear, onClick = {
                        query = ""
                        kind = ANY
                    })
                },
            )
        } else {
            PMList(label = Words.Library.LIST) {
                shown.forEach { source ->
                    val cited = citedIn(state.workspace, source.id)
                    PMListItem(
                        title = source.title,
                        description = Words.Library.row(source.kind.label, source.author, source.paragraphs.size),
                        meta = if (cited > 0) Words.Library.cited(cited) else source.published,
                        leading = { PMIcon(name = if (source.kind == SourceKind.Upload) PMIconRole.Upload else PMIconRole.Document) },
                        onSelect = { app.router.open(Destination.SourceView(source.id)) },
                    )
                }
            }
        }
    }
}

/** How many conversations cite a source. */
fun citedIn(workspace: Workspace, sourceId: String): Int =
    workspace.conversations.count { conversation -> conversation.messages.any { message -> message.cites.any { it.sourceId == sourceId } } }

@Composable
private fun ProjectArtifacts(app: Understory, project: Project, artifacts: List<Artifact>, now: java.time.Instant) {
    if (artifacts.isEmpty()) {
        PMEmptyState(
            title = Words.Project.NO_ARTIFACTS,
            description = Words.Project.NO_ARTIFACTS_BODY,
            icon = PMIconRole.Artifact,
            action = { PMButton(label = Words.Project.NEW_CHAT, appearance = PMButtonAppearance.SoftAccent, icon = PMIconRole.Add, onClick = { app.newConversation(project.id) }) },
        )
        return
    }
    PMList(label = Words.Project.ARTIFACTS) {
        artifacts.sortedByDescending { it.latest?.at }.forEach { artifact ->
            PMListItem(
                title = artifact.title,
                description = Words.Project.artifactRow(artifact.kind.label, artifact.versions.size, artifact.latest?.let { Words.ago(it.at, now) } ?: ""),
                leading = { PMIcon(name = artifact.kind.icon()) },
                onSelect = { app.router.open(Destination.ArtifactView(artifact.id)) },
            )
        }
    }
}
