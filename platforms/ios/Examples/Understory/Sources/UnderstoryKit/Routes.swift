// The app code of each emitted screen: it builds the screen's model from the
// store and hands the store's functions to its actions. The screens themselves
// are emitted from `Screens/*.json` and never edited. Each model is read from
// the store on every draw, so a count, a list or a badge follows a change at once.

import PolymorphTokens
import PolymorphUI
import SwiftUI

private let any = "any"

private func filterWords(_ count: @escaping (Int, Int) -> String) -> PMFilterBarMessages {
  PMFilterBarMessages(
    clear: Words.Filters.clear,
    resultCount: { count(Int($0.shown), Int($0.total ?? $0.shown)) },
    filters: Words.Filters.filters)
}

// MARK: - Sign in

struct SignInRoute: View {
  @Environment(AppModel.self) private var app
  @State private var account: String?

  var body: some View {
    let people = app.seed.people
    let chosen = people.first { $0.id == account } ?? people[0]
    SignInView(
      model: SignInModel(
        loadStatus: .ready,
        title: Words.SignIn.title,
        description: Words.SignIn.description,
        accountsLabel: Words.SignIn.choose,
        accounts: people.map { person in
          PMChoiceCardOption(
            value: person.id, label: person.name,
            description: "\(person.role). \(Words.SignIn.about[person.id] ?? "")")
        },
        account: chosen.id,
        scriptedTitle: Words.SignIn.scriptedTitle,
        scripted: Words.SignIn.scripted,
        continueLabel: Words.SignIn.continue,
        footer: Words.SignIn.footer,
        art: "understory",
        artAlt: Words.SignIn.artAlt),
      actions: SignInActions(
        onAccountChange: { account = $0 },
        onContinue: { app.signIn(chosen.id) }))
  }
}

// MARK: - Projects

struct ProjectsRoute: View {
  @Environment(AppModel.self) private var app
  @Environment(\.dynamicTypeSize) private var size
  @State private var deleting: String?

  var body: some View {
    let workspace = app.workspace
    let now = app.now
    let large = size.isAccessibilitySize
    let doomed = workspace.project(deleting)
    let projects = app.heldEmpty ? [] : workspace.projects
    ProjectsView(
      model: ProjectsModel(
        loadStatus: app.status("projects", empty: projects.isEmpty),
        words: ProjectsWords(),
        description: Words.Projects.description(
          app.me?.name.split(separator: " ").first.map(String.init) ?? ""),
        refreshing: app.refreshing,
        emptyState: PMEmptyStateProps(
          title: Words.Projects.emptyTitle, icon: .folder, description: Words.Projects.emptyBody,
          action: AnyView(
            PMButton(
              label: Words.Projects.create, icon: .add,
              onClick: { app.router.open(.projectForm()) }))),
        projects: projects.sorted {
          (lastActivity(workspace, $0.id) ?? $0.createdAt)
            > (lastActivity(workspace, $1.id) ?? $1.createdAt)
        }.map { project in
          let last = lastActivity(workspace, project.id)
          return ProjectRow(
            id: project.id, name: project.name,
            detail: Words.Projects.counts(
              workspace.sourcesOf(project.id).count,
              workspace.conversations.filter { $0.projectId == project.id }.count,
              workspace.artifacts.filter { $0.projectId == project.id }.count),
            // Meta sits beside the row's menu, so it stays short: when the project was last talked about.
            meta: last.map { Words.ago($0, now) } ?? Words.Projects.quietShort,
            icon: iconOf(project.icon),
            menu: [
              item(Words.Projects.open, .folder) {
                app.router.open(.projectView(projectId: project.id))
              },
              item(Words.Projects.newChat, .comment) {
                app.router.open(.projectView(projectId: project.id))
                app.newConversation(project.id)
              },
              item(Words.Projects.edit, .edit) {
                app.router.open(.projectForm(projectId: project.id))
              },
              item(Words.Projects.remove, .delete, danger: true) { deleting = project.id },
            ],
            menuLabel: Words.Projects.more(project.name))
        }.map { $0.folded(large) },
        deleteOpen: doomed != nil,
        deleteTitle: doomed.map { Words.Project.deleteTitle($0.name) } ?? ""),
      actions: ProjectsActions(
        onRetry: { app.retry("projects") },
        onRefresh: { Task { await app.refresh() } },
        onOpen: { app.router.open(.projectView(projectId: $0)) },
        onCreate: { app.router.open(.projectForm()) },
        onDeleteOpenChange: { if !$0 { deleting = nil } },
        onDelete: {
          guard let project = doomed else { return }
          deleting = nil
          app.removed(Words.Project.deleted(project.name), app.store.deleteProject(project.id))
        })
    )
    .task(id: "projects") { await app.load("projects") }
  }
}

// MARK: - The project form

/// The form in the sheet: a new project, or the name and summary of one.
struct ProjectFormRoute: View {
  @Environment(AppModel.self) private var app
  let projectId: String?
  @State private var name = ""
  @State private var summary = ""
  @State private var tried = false
  @State private var started = false

  var body: some View {
    let held = app.workspace.project(projectId)
    if projectId != nil, held == nil {
      Missing(Words.Project.goneTitle, Words.Project.goneBody, back: Words.ProjectForm.cancel) {
        app.router.sheet = nil
      }
    } else {
      form(held)
        .onAppear {
          guard !started else { return }
          started = true
          name = held?.name ?? ""
          summary = held?.summary ?? ""
        }
    }
  }

  private func form(_ held: Project?) -> some View {
    let clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
    let taken = app.workspace.projects.contains {
      $0.id != projectId && $0.name.caseInsensitiveCompare(clean) == .orderedSame
    }
    let error: String? =
      clean.isEmpty ? Words.ProjectForm.nameRequired : taken ? Words.ProjectForm.nameTaken : nil
    return ProjectFormView(
      model: ProjectFormModel(
        loadStatus: .ready,
        words: ProjectFormWords(),
        title: held == nil ? Words.ProjectForm.newTitle : Words.ProjectForm.editTitle,
        description: held == nil ? Words.ProjectForm.newHelp : Words.ProjectForm.editHelp,
        submitLabel: held == nil ? Words.ProjectForm.create : Words.ProjectForm.save,
        name: name,
        nameError: tried ? error : nil,
        summary: summary),
      actions: ProjectFormActions(
        onCancel: { app.router.sheet = nil },
        onSubmit: {
          tried = true
          guard error == nil else { return }
          let words = summary.trimmingCharacters(in: .whitespacesAndNewlines)
          app.router.sheet = nil
          if let held {
            app.store.editProject(held.id, name: clean, summary: words)
            app.notify(Words.ProjectForm.saved)
          } else {
            let project = app.store.newProject(name: clean, summary: words)
            app.router.open(.projectView(projectId: project.id))
            app.notify(Words.ProjectForm.created(project.name))
          }
        },
        onNameChange: { name = $0 },
        onSummaryChange: { summary = $0 })
    )
  }
}

// MARK: - Artifacts

struct ArtifactsRoute: View {
  @Environment(AppModel.self) private var app
  @Environment(\.dynamicTypeSize) private var size
  @State private var kind = any
  @State private var project = any
  @State private var order = "newest"

  var body: some View {
    let workspace = app.workspace
    let now = app.now
    let large = size.isAccessibilitySize
    let all = app.heldEmpty ? [] : workspace.artifacts
    let filtered = all.filter {
      (kind == any || $0.kind.rawValue == kind) && (project == any || $0.projectId == project)
    }
    let shown: [Artifact] =
      switch order {
      case "title": filtered.sorted { $0.title.lowercased() < $1.title.lowercased() }
      case "versions": filtered.sorted { $0.versions.count > $1.versions.count }
      default: filtered.sorted { ($0.latest?.at ?? .distantPast) > ($1.latest?.at ?? .distantPast) }
      }
    let clear = {
      kind = any
      project = any
    }
    ArtifactsView(
      model: ArtifactsModel(
        loadStatus: app.status("artifacts", empty: shown.isEmpty),
        words: ArtifactsWords(),
        refreshing: app.refreshing,
        emptyState: all.isEmpty
          ? PMEmptyStateProps(
            title: Words.Artifacts.emptyTitle, icon: .artifact,
            description: Words.Artifacts.emptyBody,
            action: AnyView(
              PMButton(
                label: Words.History.goProjects, icon: .folder,
                onClick: { app.router.select(.projects) })))
          : PMEmptyStateProps(
            title: Words.Artifacts.noMatchTitle, icon: .filter,
            description: Words.Artifacts.noMatchBody,
            action: AnyView(PMButton(label: Words.Artifacts.clear, icon: .clear, onClick: clear))),
        isFiltered: kind != any || project != any,
        resultCount: PMFilterResultCount(shown: Double(shown.count), total: Double(all.count)),
        filterMessages: filterWords(Words.Artifacts.count),
        kindOptions: [option(any, Words.Artifacts.anyKind)]
          + ArtifactKind.allCases.map { option($0.rawValue, $0.label) },
        kind: kind,
        projectOptions: [option(any, Words.Artifacts.anyProject)]
          + workspace.projects.map { option($0.id, $0.name) },
        project: project,
        orderOptions: [
          option("newest", Words.Artifacts.newest),
          option("title", Words.Artifacts.titleOrder),
          option("versions", Words.Artifacts.mostVersions),
        ],
        order: order,
        artifacts: shown.map { artifact in
          ArtifactRow(
            id: artifact.id, title: artifact.title,
            detail: Words.Artifacts.row(
              artifact.kind.label, workspace.project(artifact.projectId)?.name ?? ""),
            meta: Words.Artifacts.meta(
              artifact.versions.count, artifact.latest.map { Words.ago($0.at, now) } ?? ""),
            icon: artifact.kind.icon)
        }.map { $0.folded(large) }),
      actions: ArtifactsActions(
        onRetry: { app.retry("artifacts") },
        onRefresh: { Task { await app.refresh() } },
        onClearFilters: clear,
        onKindChange: { kind = $0 ?? any },
        onProjectChange: { project = $0 ?? any },
        onOrderChange: { order = $0 ?? "newest" },
        onOpen: { app.router.open(.artifactView(artifactId: $0)) })
    )
    .task(id: "artifacts") { await app.load("artifacts") }
  }
}

// MARK: - History

struct HistoryRoute: View {
  @Environment(AppModel.self) private var app
  @Environment(\.dynamicTypeSize) private var size
  @State private var query = ""
  @State private var show = "active"
  @State private var project = any
  @State private var renaming: String?
  @State private var renameValue = ""
  @State private var renameTried = false
  @State private var deleting: String?

  var body: some View {
    let workspace = app.workspace
    let now = app.now
    let large = size.isAccessibilitySize
    let conversations = app.heldEmpty ? [] : workspace.conversations
    let scoped = conversations.filter { conversation in
      switch show {
      case "pinned": conversation.pinned && conversation.archivedAt == nil
      case "archived": conversation.archivedAt != nil
      default: conversation.archivedAt == nil
      }
    }
    .filter { project == any || $0.projectId == project }
    .sorted { $0.updatedAt > $1.updatedAt }
    let hits = Search.conversations(scoped, query)
    let trimmed = query.trimmingCharacters(in: .whitespaces)
    let doomed = workspace.conversation(deleting)
    let renamed = workspace.conversation(renaming)
    let clear = {
      query = ""
      show = "active"
      project = any
    }
    HistoryView(
      model: HistoryModel(
        loadStatus: app.status("history", empty: hits.isEmpty),
        words: HistoryWords(),
        refreshing: app.refreshing,
        emptyState: conversations.isEmpty
          ? PMEmptyStateProps(
            title: Words.History.emptyTitle, icon: .comment, description: Words.History.emptyBody,
            action: AnyView(
              PMButton(
                label: Words.History.goProjects, icon: .folder,
                onClick: { app.router.select(.projects) })))
          : PMEmptyStateProps(
            title: trimmed.isEmpty ? Words.History.noMatchScope : Words.History.noMatch(trimmed),
            icon: .search, description: Words.History.noMatchBody,
            action: AnyView(PMButton(label: Words.History.clear, icon: .clear, onClick: clear))),
        isFiltered: !trimmed.isEmpty || show != "active" || project != any,
        resultCount: PMFilterResultCount(
          shown: Double(hits.count), total: Double(conversations.count)),
        filterMessages: filterWords(Words.History.count),
        query: query,
        showOptions: [
          PMSegmentedControlOption(value: "active", label: Words.History.active),
          PMSegmentedControlOption(value: "pinned", label: Words.History.pinned),
          PMSegmentedControlOption(value: "archived", label: Words.History.archived),
        ],
        show: show,
        projectOptions: [option(any, Words.History.anyProject)]
          + workspace.projects.map { option($0.id, $0.name) },
        project: project,
        conversations: hits.map { hit in
          let conversation = hit.conversation
          let state =
            conversation.archivedAt != nil
            ? Words.History.archived : conversation.pinned ? Words.History.pinned : ""
          let rest = Words.History.row(
            workspace.project(conversation.projectId)?.name ?? "", Tree.thread(conversation).count)
          return ConversationRow(
            id: conversation.id,
            title: conversation.title.isEmpty ? Words.Chat.newTitle : conversation.title,
            detail: hit.excerpt.isEmpty
              ? (state.isEmpty ? rest : "\(state) · \(rest)") : hit.excerpt,
            meta: Words.ago(conversation.updatedAt, now),
            icon: conversation.archivedAt != nil
              ? .archive : conversation.pinned ? .pinned : .comment,
            menu: conversationMenu(
              app, conversation,
              onRename: {
                renaming = conversation.id
                renameValue = conversation.title
                renameTried = false
              },
              onDelete: { deleting = conversation.id }),
            menuLabel: Words.History.more(conversation.title))
        }.map { $0.folded(large) },
        renameOpen: renamed != nil,
        renameValue: renameValue,
        renameError: renameTried && renameValue.trimmingCharacters(in: .whitespaces).isEmpty
          ? Words.Rename.conversationRequired : nil,
        deleteOpen: doomed != nil,
        deleteTitle: doomed.map { Words.Conversations.deleteTitle($0.title) } ?? ""),
      actions: HistoryActions(
        onRetry: { app.retry("history") },
        onRefresh: { Task { await app.refresh() } },
        onClearFilters: clear,
        onQueryChange: { query = $0 },
        onShowChange: { show = $0 },
        onProjectChange: { project = $0 ?? any },
        onOpen: { id in
          guard let conversation = workspace.conversation(id) else { return }
          app.router.open(.chat(conversationId: conversation.id, projectId: conversation.projectId))
        },
        onRenameOpenChange: { if !$0 { renaming = nil } },
        onRenameValueChange: { renameValue = $0 },
        onRename: {
          renameTried = true
          let title = renameValue.trimmingCharacters(in: .whitespaces)
          guard let id = renaming, !title.isEmpty else { return }
          app.store.renameConversation(id, title: title)
          renaming = nil
          app.notify(Words.Conversations.renamed)
        },
        onRenameCancel: { renaming = nil },
        onDeleteOpenChange: { if !$0 { deleting = nil } },
        onDelete: {
          guard let conversation = doomed else { return }
          deleting = nil
          app.removed(
            Words.Conversations.deleted(conversation.title),
            app.store.deleteConversation(conversation.id))
        })
    )
    .task(id: "history") { await app.load("history") }
  }
}

/// A conversation's acts: rename, pin or unpin, archive or restore, delete.
@MainActor
func conversationMenu(
  _ app: AppModel, _ conversation: Conversation, onRename: @escaping @MainActor () -> Void,
  onDelete: @escaping @MainActor () -> Void
) -> [PMMenuEntry] {
  let archived = conversation.archivedAt != nil
  let id = conversation.id
  var entries = [item(Words.Chat.rename, .edit, onRename)]
  if !archived {
    entries.append(
      conversation.pinned
        ? item(Words.Chat.unpin, .pinned) {
          app.store.pinConversation(id, pinned: false)
          app.notify(Words.Conversations.unpinned)
        }
        : item(Words.Chat.pin, .pinned) {
          app.store.pinConversation(id, pinned: true)
          app.notify(Words.Conversations.pinned)
        })
  }
  entries.append(
    archived
      ? item(Words.Chat.restore, .undo) {
        app.store.archiveConversation(id, archived: false)
        app.notify(Words.Conversations.restored)
      }
      : item(Words.Chat.archive, .archive) {
        app.store.archiveConversation(id, archived: true)
        app.notify(Words.Conversations.archived(conversation.title), actionLabel: Words.Shell.undo)
        {
          app.store.archiveConversation(id, archived: false)
        }
      })
  entries.append(item(Words.Chat.remove, .delete, danger: true, onDelete))
  return entries
}

// MARK: - Settings

struct SettingsRoute: View {
  @Environment(AppModel.self) private var app
  @State private var instructionsOpen = false
  @State private var draft = ""
  @State private var resetOpen = false

  var body: some View {
    let prefs = app.preferences
    let workspace = app.workspace
    SettingsView(
      model: SettingsModel(
        loadStatus: .ready,
        words: SettingsWords(),
        pairingOptions: AppModel.pairings.map {
          // "desktop_azure" reads "Desktop, azure".
          option(AppModel.key($0), "\($0.system.capitalized), \($0.palette)")
        },
        pairing: app.state.look.pairing,
        mode: app.state.look.mode.rawValue,
        modeOptions: [
          PMSegmentedControlOption(value: ModeChoice.light.rawValue, label: Words.Settings.light),
          PMSegmentedControlOption(value: ModeChoice.dark.rawValue, label: Words.Settings.dark),
          PMSegmentedControlOption(value: ModeChoice.system.rawValue, label: Words.Settings.device),
        ],
        densityOptions: Density.allCases.map {
          option($0.rawValue, Words.Settings.densities[$0] ?? $0.rawValue)
        },
        density: prefs.density.rawValue,
        toneOptions: Tone.allCases.map {
          PMSegmentedControlOption(
            value: $0.rawValue, label: Words.Settings.tones[$0] ?? $0.rawValue)
        },
        tone: prefs.tone.rawValue,
        lengthOptions: Length.allCases.map {
          PMSegmentedControlOption(
            value: $0.rawValue, label: Words.Settings.lengths[$0] ?? $0.rawValue)
        },
        length: prefs.length.rawValue,
        showReasoning: prefs.showReasoning,
        instructionsNote: prefs.instructions.isEmpty
          ? Words.Settings.instructionsEmpty : prefs.instructions,
        instructionsOpen: instructionsOpen,
        instructions: draft,
        signOutNote: Words.Settings.signOutHelp(app.me?.name ?? ""),
        keptNote: Words.Settings.keptHelp(
          workspace.projects.count, workspace.sources.count, workspace.conversations.count,
          workspace.artifacts.count),
        resetOpen: resetOpen),
      actions: SettingsActions(
        onRetry: {},
        onPairingChange: { value in
          if let value { app.store.setLook { $0.pairing = value } }
        },
        onModeChange: { value in app.store.setLook { $0.mode = ModeChoice.of(value) } },
        onDensityChange: { value in app.store.setPreferences { $0.density = Density.of(value) } },
        onToneChange: { value in app.store.setPreferences { $0.tone = Tone.of(value) } },
        onLengthChange: { value in app.store.setPreferences { $0.length = Length.of(value) } },
        onShowReasoningChange: { value in app.store.setPreferences { $0.showReasoning = value } },
        onEditInstructions: {
          draft = prefs.instructions
          instructionsOpen = true
        },
        onInstructionsOpenChange: { instructionsOpen = $0 },
        onInstructionsChange: { draft = String($0.prefix(400)) },
        onSaveInstructions: {
          let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
          app.store.setPreferences { $0.instructions = text }
          instructionsOpen = false
          app.notify(Words.Settings.saved)
        },
        onDiscardInstructions: { instructionsOpen = false },
        onSignOut: {
          app.signOut()
          app.notify(Words.Shell.signedOut)
        },
        onReset: { resetOpen = true },
        onResetOpenChange: { resetOpen = $0 },
        onResetConfirm: {
          resetOpen = false
          app.store.reset()
          app.router.reset()
          app.router.select(.settings)
          app.notify(Words.Settings.resetDone)
        })
    )
  }
}
