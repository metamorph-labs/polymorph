// One project: its conversations, its library of sources and what was written
// from them, in three tabs, with the project's facts below. Written by hand,
// because its tabs, its title edit and its three lists take what the spec
// format has no form for.

import PolymorphUI
import SwiftUI

struct ProjectScreen: View {
  @Environment(AppModel.self) private var app
  let projectId: String
  let tab: ProjectTab
  @State private var deleting = false

  var body: some View {
    if let project = app.workspace.project(projectId) {
      page(project)
        .task(id: "project:\(project.id)") { await app.load("project:\(project.id)") }
    } else {
      Missing(Words.Project.goneTitle, Words.Project.goneBody, back: Words.Missing.projects) {
        app.router.back()
      }
    }
  }

  private func page(_ project: Project) -> some View {
    let workspace = app.workspace
    // Under the empty hold the project shows none of what it holds, its counts included.
    let held = app.heldEmpty
    let sources = held ? [] : workspace.sourcesOf(project.id)
    let conversations = held ? [] : workspace.conversations.filter { $0.projectId == project.id }
    let artifacts = held ? [] : workspace.artifacts.filter { $0.projectId == project.id }
    let words = sources.reduce(0) { total, source in
      total + source.paragraphs.reduce(0) { $0 + TextKit.wordCount($1) }
    }
    return PMDetailPage(
      loadStatus: app.status("project:\(project.id)"),
      onRetry: { app.retry("project:\(project.id)") },
      title: project.name,
      titleEdit: {
        PMInlineEdit(
          value: project.name,
          onCommit: { name in
            let clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !clean.isEmpty, clean != project.name else { return }
            app.store.editProject(project.id, name: clean, summary: project.summary)
            app.notify(Words.ProjectForm.saved)
          },
          label: Words.Project.rename, required: true, maxLength: 80)
      },
      meta: {
        PMText(
          project.summary.isEmpty ? Words.Projects.noSummary : project.summary, tone: .secondary)
      },
      actions: {
        PMButton(
          label: Words.Project.newChat, appearance: .solidAccent, icon: .add,
          onClick: { app.newConversation(project.id) })
        PMMenu(
          trigger: {
            PMButton(
              label: Words.Project.more, appearance: .ghostNeutral, icon: .overflow, iconOnly: true)
          },
          items: [
            item(Words.Library.add, .upload) {
              app.router.open(.addSources(projectId: project.id))
            },
            item(Words.Projects.edit, .edit) {
              app.router.open(.projectForm(projectId: project.id))
            },
            item(Words.Projects.remove, .delete, danger: true) { deleting = true },
          ], align: .end)
      },
      aside: {
        PMCard(title: Words.Project.facts) {
          PMDescriptionList(items: [
            PMDescriptionListItem(
              term: Words.Project.created, detail: AnyView(PMText(Words.day(project.createdAt)))),
            PMDescriptionListItem(
              term: Words.Project.library,
              detail: AnyView(
                PMText(Words.Projects.counts(sources.count, conversations.count, artifacts.count)))),
            PMDescriptionListItem(
              term: Words.Project.words, detail: AnyView(PMText(Words.plural(words, "word")))),
          ])
        }
      },
      onRefresh: { Task { await app.refresh() } },
      refreshing: app.refreshing,
      refreshLabel: Words.Load.refresh
    ) {
      PMTabs(
        tabs: [
          PMTabDescriptor(
            value: ProjectTab.conversations.rawValue, label: Words.Project.conversations,
            count: Double(conversations.count)),
          PMTabDescriptor(
            value: ProjectTab.sources.rawValue, label: Words.Project.sources,
            count: Double(sources.count)),
          PMTabDescriptor(
            value: ProjectTab.artifacts.rawValue, label: Words.Project.artifacts,
            count: Double(artifacts.count)),
        ],
        value: tab.rawValue,
        onChange: { value in
          app.router.replace(
            .projectView(projectId: project.id, tab: ProjectTab(rawValue: value) ?? .conversations))
        }
      ) {
        PMTabs.Content(value: ProjectTab.conversations.rawValue) {
          ProjectConversations(
            project: project, conversations: conversations, noSources: sources.isEmpty)
        }
        PMTabs.Content(value: ProjectTab.sources.rawValue) {
          ProjectLibrary(project: project, sources: sources)
        }
        PMTabs.Content(value: ProjectTab.artifacts.rawValue) {
          ProjectArtifacts(project: project, artifacts: artifacts)
        }
      }
      PMConfirmDialog(
        title: Words.Project.deleteTitle(project.name),
        confirmLabel: Words.Project.deleteConfirm,
        onConfirm: {
          deleting = false
          let removed = app.store.deleteProject(project.id)
          app.router.back()
          app.removed(Words.Project.deleted(project.name), removed)
        },
        description: Words.Project.deleteBody, tone: .danger, cancelLabel: Words.Project.keep,
        open: deleting, onOpenChange: { deleting = $0 })
    }
  }
}

private struct ProjectConversations: View {
  @Environment(AppModel.self) private var app
  let project: Project
  let conversations: [Conversation]
  let noSources: Bool
  @State private var showArchived = false

  var body: some View {
    if conversations.isEmpty {
      PMEmptyState(
        title: Words.Project.noConversations, icon: .comment,
        description: noSources
          ? Words.Project.noConversationsNoSources : Words.Project.noConversationsBody,
        action: {
          if noSources {
            PMButton(
              label: Words.Library.add, appearance: .softAccent, icon: .upload,
              onClick: { app.router.open(.addSources(projectId: project.id)) })
          } else {
            PMButton(
              label: Words.Project.newChat, appearance: .softAccent, icon: .add,
              onClick: { app.newConversation(project.id) })
          }
        })
    } else {
      list
    }
  }

  private var list: some View {
    let now = app.now
    let active = conversations.filter { $0.archivedAt == nil }.sorted {
      $0.pinned != $1.pinned ? $0.pinned : $0.updatedAt > $1.updatedAt
    }
    let archived = conversations.filter { $0.archivedAt != nil }.sorted {
      $0.updatedAt > $1.updatedAt
    }
    return PMStack(gap: .s3) {
      PMList(label: Words.Project.conversations) {
        ForEach(active + (showArchived ? archived : [])) { conversation in
          let state =
            conversation.archivedAt != nil
            ? Words.Project.archived : conversation.pinned ? Words.Project.pinned : ""
          PMList.Item(
            title: conversation.title.isEmpty ? Words.Chat.newTitle : conversation.title,
            description: Words.Project.conversationRow(
              Tree.thread(conversation).count, Words.ago(conversation.updatedAt, now), state),
            onSelect: {
              app.router.open(.chat(conversationId: conversation.id, projectId: project.id))
            },
            leading: {
              PMIcon(
                name: conversation.archivedAt != nil
                  ? .archive : conversation.pinned ? .pinned : .comment)
            })
        }
      }
      if !archived.isEmpty {
        PMButton(
          label: showArchived
            ? Words.Project.hideArchived : Words.Project.showArchived(archived.count),
          appearance: .ghostNeutral, icon: .archive, onClick: { showArchived.toggle() })
      }
    }
  }
}

private let anyKind = "any"

private struct ProjectLibrary: View {
  @Environment(AppModel.self) private var app
  let project: Project
  let sources: [Source]
  @State private var query = ""
  @State private var kind = anyKind

  var body: some View {
    if sources.isEmpty {
      PMEmptyState(
        title: Words.Library.emptyTitle, icon: .document, description: Words.Library.emptyBody,
        action: {
          PMButton(
            label: Words.Library.add, appearance: .softAccent, icon: .upload,
            onClick: { app.router.open(.addSources(projectId: project.id)) })
        })
    } else {
      library
    }
  }

  private var library: some View {
    let shown = Search.sources(sources, query).filter {
      kind == anyKind || $0.kind.rawValue == kind
    }
    var kinds: [SourceKind] = []
    for source in sources where !kinds.contains(source.kind) { kinds.append(source.kind) }
    let clear = {
      query = ""
      kind = anyKind
    }
    return PMStack(gap: .s3) {
      PMSearchInput(
        value: query, onChange: { query = $0 }, placeholder: Words.Library.search,
        clearLabel: Words.Library.clear, ariaLabel: Words.Library.search)
      if kinds.count > 1 {
        PMSelect(
          options: [option(anyKind, Words.Library.anyKind)]
            + kinds.map { option($0.rawValue, $0.label) },
          value: kind, onChange: { kind = $0 ?? anyKind }, ariaLabel: Words.Library.kind)
      }
      PMButton(
        label: Words.Library.add, appearance: .outlineNeutral, icon: .upload,
        onClick: { app.router.open(.addSources(projectId: project.id)) })
      if shown.isEmpty {
        PMEmptyState(
          title: Words.Library.noMatch(
            query.trimmingCharacters(in: .whitespaces).isEmpty
              ? (SourceKind(rawValue: kind)?.label ?? kind)
              : query.trimmingCharacters(in: .whitespaces)),
          icon: .search, description: Words.Library.noMatchBody,
          action: {
            PMButton(
              label: Words.Library.clear, appearance: .softAccent, icon: .clear, onClick: clear)
          })
      } else {
        PMList(label: Words.Library.list) {
          ForEach(shown) { source in
            let cited = citedIn(app.workspace, source.id)
            PMList.Item(
              title: source.title,
              // The citations go in the description: as meta beside the title they took half the
              // row's width on a phone and broke the title over four lines.
              description: [
                Words.Library.row(source.kind.label, source.author, source.paragraphs.count),
                cited > 0 ? Words.Library.cited(cited) : source.published,
              ].joined(separator: " · "),
              onSelect: { app.router.open(.sourceView(sourceId: source.id)) },
              leading: { PMIcon(name: source.kind == .upload ? .upload : .document) })
          }
        }
      }
    }
  }
}

private struct ProjectArtifacts: View {
  @Environment(AppModel.self) private var app
  let project: Project
  let artifacts: [Artifact]

  var body: some View {
    let now = app.now
    if artifacts.isEmpty {
      PMEmptyState(
        title: Words.Project.noArtifacts, icon: .artifact,
        description: Words.Project.noArtifactsBody,
        action: {
          PMButton(
            label: Words.Project.newChat, appearance: .softAccent, icon: .add,
            onClick: { app.newConversation(project.id) })
        })
    } else {
      PMList(label: Words.Project.artifacts) {
        ForEach(
          artifacts.sorted { ($0.latest?.at ?? .distantPast) > ($1.latest?.at ?? .distantPast) }
        ) {
          artifact in
          PMList.Item(
            title: artifact.title,
            description: Words.Project.artifactRow(
              artifact.kind.label, artifact.versions.count,
              artifact.latest.map { Words.ago($0.at, now) } ?? ""),
            onSelect: { app.router.open(.artifactView(artifactId: artifact.id)) },
            leading: { PMIcon(name: artifact.kind.icon) })
        }
      }
    }
  }
}
