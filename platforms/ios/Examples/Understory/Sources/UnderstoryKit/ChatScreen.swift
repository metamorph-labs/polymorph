// A conversation with Fern: the thread of the branch being read, each reply's
// reasoning, plan, tools, prose with its citations, approvals and the
// artifacts it wrote, and the composer with its attachments. Written by hand,
// because a reply's parts, its actions and the sheets beside the thread take
// what the spec format has no form for.

import PolymorphUI
import SwiftUI

/// A file in the composer: read, being read, or refused, with its paragraphs once read.
private struct Pending: Identifiable {
  var id: String
  var name: String
  var size: Double
  var status: PMAttachmentStatus
  var message: String?
  var paragraphs: [String] = []
}

struct ChatScreen: View {
  @Environment(AppModel.self) private var app
  let conversationId: String
  let projectId: String

  var body: some View {
    let conversation = app.workspace.conversation(conversationId)
    if let project = app.workspace.project(conversation?.projectId ?? projectId),
      conversation != nil || app.isFresh(conversationId)
    {
      Chat(project: project, conversationId: conversationId)
        .task(id: "chat:\(conversationId)") { await app.load("chat:\(conversationId)") }
    } else {
      Missing(Words.Chat.goneTitle, Words.Chat.goneBody, back: Words.Missing.history) {
        app.router.back()
        app.router.select(.history)
      }
    }
  }
}

private struct Chat: View {
  @Environment(AppModel.self) private var app
  let project: Project
  let conversationId: String
  @State private var pending: [Pending] = []
  @State private var sourcesOf: String?
  @State private var editing: String?
  @State private var editText = ""
  @State private var renaming = false
  @State private var renameValue = ""
  @State private var deleting = false

  var body: some View {
    let workspace = app.workspace
    let conversation = workspace.conversation(conversationId)
    let sources = workspace.sourcesOf(project.id)
    let thread = conversation == nil || app.heldEmpty ? [] : Tree.thread(conversation!)
    let running = conversation.flatMap { Tree.running($0) }
    let archivedAt = conversation?.archivedAt
    PMConversationPage(
      loadStatus: app.status("chat:\(conversationId)"),
      onRetry: { app.retry("chat:\(conversationId)") },
      title: (conversation?.title).flatMap { $0.isEmpty ? nil : $0 } ?? Words.Chat.newTitle,
      thread: {
        // The props init, because a thread whose `children` is given draws them and never its empty
        // slot, and the builder init always gives them.
        PMChatThread(
          props: PMChatThreadProps(
            label: Words.Chat.thread,
            empty: AnyView(
              PMEmptyState(
                title: Words.Chat.emptyTitle(project.name), icon: .comment,
                description: sources.isEmpty
                  ? Words.Chat.emptyBodyNone : Words.Chat.emptyBody(sources.count))),
            streaming: running != nil,
            messages: PMChatThreadMessages(jumpToLatest: Words.Chat.jump),
            children: conversation.flatMap { conversation in
              thread.isEmpty
                ? nil : AnyView(turns(conversation, thread, archived: archivedAt != nil))
            }))
      },
      composer: {
        if let archivedAt {
          PMBanner(
            Words.Chat.archived(Words.day(archivedAt)), tone: .info,
            action: {
              PMButton(
                label: Words.Chat.restoreIt, appearance: .outlineNeutral, icon: .undo,
                onClick: {
                  app.store.archiveConversation(conversationId, archived: false)
                  app.notify(Words.Chat.restored)
                })
            })
        } else {
          composer(thread: thread, running: running != nil)
        }
      },
      description: Words.Chat.description(project.name, sources.count),
      actions: {
        if let conversation {
          PMMenu(
            trigger: {
              PMButton(
                label: Words.Chat.more, appearance: .ghostNeutral, icon: .overflow, iconOnly: true)
            },
            items: conversationMenu(
              app, conversation,
              onRename: {
                renameValue = conversation.title
                renaming = true
              },
              onDelete: { deleting = true }),
            align: .end)
        }
        // The sheets present themselves and take no room where they sit.
        sheets(conversation)
      }
    )
  }

  private func turns(_ conversation: Conversation, _ thread: [Message], archived: Bool) -> some View
  {
    ForEach(thread) { message in
      if message.fromPerson {
        PersonMessage(
          conversation: conversation, message: message, archived: archived,
          onEdit: {
            editText = message.text
            editing = message.id
          })
      } else {
        Reply(
          conversation: conversation, message: message, archived: archived,
          onSources: { sourcesOf = message.id })
      }
    }
  }

  // MARK: The composer

  private func composer(thread: [Message], running: Bool) -> some View {
    let workspace = app.workspace
    let playbook = app.store.playbookOf(project.id)
    let lastArtifact = thread.last.flatMap { last -> Artifact? in
      guard !last.fromPerson, last.status == .complete,
        let ref = last.parts.compactMap(\.asArtifactRef).last
      else { return nil }
      return workspace.artifact(ref.artifactId)
    }
    let suggested: [String] =
      thread.isEmpty
      ? (playbook?.prompts ?? Words.Chat.genericPrompts)
      : lastArtifact.map { Words.Chat.followUps[$0.kind] ?? [] } ?? []
    return PMPromptInput(
      onSubmit: send,
      label: Words.Chat.composer,
      value: app.drafts[conversationId] ?? "",
      onChange: { app.drafts[conversationId] = $0 },
      onStop: { app.store.stop(conversationId) },
      streaming: running,
      placeholder: Words.Chat.placeholder,
      attachments: pending.map {
        PMPromptAttachment(
          id: $0.id, name: $0.name, size: $0.size, status: $0.status, message: $0.message)
      },
      onRemoveAttachment: { id in pending.removeAll { $0.id == id } },
      suggestedPrompts: suggested,
      onAttach: attach,
      onReject: reject,
      accept: Uploads.accept,
      multiple: true,
      maxSize: Double(Uploads.maxBytes),
      leading: { ReplyStyle() },
      messages: PMPromptInputMessages(
        send: Words.Chat.send, stop: Words.Chat.stop, attach: Words.Chat.attach,
        remove: Words.Chat.removeFile, uploading: Words.Chat.reading,
        suggestedPrompts: Words.Chat.suggested))
  }

  private func send(_ text: String) {
    let ready = pending.filter { $0.status == .done }
    let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !words.isEmpty || !ready.isEmpty else { return }
    let at = Date()
    var added: [Source] = []
    let attachments = ready.map { file -> Attachment in
      let sourceId = app.store.newId("s")
      added.append(
        Uploads.source(
          id: sourceId, projectId: project.id, name: file.name, author: app.me?.name ?? "", at: at,
          paragraphs: file.paragraphs))
      return Attachment(id: file.id, name: file.name, size: Int64(file.size), sourceId: sourceId)
    }
    app.store.send(
      Prompt(
        projectId: project.id, conversationId: conversationId, text: words,
        attachments: attachments,
        sources: added))
    app.drafts[conversationId] = ""
    pending = []
  }

  private func attach(_ files: [PMFile]) {
    for file in files {
      let id = app.store.newId("f")
      pending.append(Pending(id: id, name: file.name, size: file.size, status: .uploading))
      Task {
        let read = await Files.read(file)
        guard let index = pending.firstIndex(where: { $0.id == id }) else { return }
        switch read {
        case .text(let paragraphs):
          pending[index].status = .done
          pending[index].paragraphs = paragraphs
        case .refused(let message):
          pending[index].status = .error
          pending[index].message = message
        }
      }
    }
  }

  private func reject(_ rejections: [PMFileRejection]) {
    for rejection in rejections {
      pending.append(
        Pending(
          id: app.store.newId("f"), name: rejection.file.name, size: rejection.file.size,
          status: .error,
          message: rejection.reason == .size ? Words.Chat.tooBig : Words.Chat.wrongType))
    }
  }

  // MARK: The sheets

  @ViewBuilder
  private func sheets(_ conversation: Conversation?) -> some View {
    let workspace = app.workspace
    // The passages a reply rests on, in a sheet from the bottom.
    let citing = conversation?.messages.first { $0.id == sourcesOf }
    PMDrawer(
      title: Words.Passages.title, side: .bottom, open: citing != nil,
      onOpenChange: { if !$0 { sourcesOf = nil } },
      description: citing.map { Words.Passages.description($0.cites.count) },
      closeLabel: Words.Passages.close
    ) {
      if let citing {
        PMSourceList(sources: citations(workspace, citing), label: Words.Passages.title)
          .followsLinks(app)
          .environment(
            \.openURL,
            OpenURLAction { url in
              guard let (sourceId, paragraph) = Links.parse(url.absoluteString) else {
                return .systemAction
              }
              sourcesOf = nil
              app.router.open(.sourceView(sourceId: sourceId, paragraph: paragraph))
              return .handled
            })
      }
    }
    let edited = conversation?.messages.first { $0.id == editing }
    PMDialog(
      title: Words.Turn.editTitle, open: edited != nil, onOpenChange: { if !$0 { editing = nil } },
      description: Words.Turn.editHelp,
      footer: {
        PMInline(gap: .s2, justify: .end, wrap: true) {
          PMButton(
            label: Words.Turn.editCancel, appearance: .outlineNeutral, onClick: { editing = nil })
          PMButton(
            label: Words.Turn.editSend, appearance: .solidAccent,
            disabled: editText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
            onClick: {
              guard let id = editing else { return }
              editing = nil
              app.store.edit(
                conversationId: conversationId, messageId: id,
                text: editText.trimmingCharacters(in: .whitespacesAndNewlines))
            })
        }
      }
    ) {
      PMFormField(label: Words.Turn.editLabel) {
        PMTextarea(rows: 4, value: editText, onChange: { editText = $0 }, autosize: true)
      }
    }
    if let conversation {
      let blank = renameValue.trimmingCharacters(in: .whitespaces).isEmpty
      PMDialog(
        title: Words.Rename.conversation, open: renaming, onOpenChange: { renaming = $0 },
        footer: {
          PMInline(gap: .s2, justify: .end, wrap: true) {
            PMButton(
              label: Words.Rename.cancel, appearance: .outlineNeutral, onClick: { renaming = false }
            )
            PMButton(
              label: Words.Rename.save, appearance: .solidAccent, disabled: blank,
              onClick: {
                renaming = false
                app.store.renameConversation(
                  conversation.id, title: renameValue.trimmingCharacters(in: .whitespaces))
                app.notify(Words.Conversations.renamed)
              })
          }
        }
      ) {
        PMFormField(
          label: Words.Rename.label, error: blank ? Words.Rename.conversationRequired : nil,
          required: true
        ) {
          PMInput(value: renameValue, onChange: { renameValue = $0 })
        }
      }
      PMConfirmDialog(
        title: Words.Conversations.deleteTitle(conversation.title),
        confirmLabel: Words.Conversations.deleteConfirm,
        onConfirm: {
          deleting = false
          let removed = app.store.deleteConversation(conversation.id)
          app.router.back()
          app.removed(Words.Conversations.deleted(conversation.title), removed)
        },
        description: Words.Conversations.deleteBody, tone: .danger,
        cancelLabel: Words.Conversations.keep,
        open: deleting, onOpenChange: { deleting = $0 })
    }
  }
}

// MARK: - Turns

private struct PersonMessage: View {
  @Environment(AppModel.self) private var app
  let conversation: Conversation
  let message: Message
  let archived: Bool
  let onEdit: @MainActor () -> Void

  var body: some View {
    PMChatMessage(
      role: .user, author: app.me?.name ?? Words.Chat.you, time: Words.ago(message.at, app.now),
      actions: {
        PMInline(gap: .s1, align: .center, wrap: true) {
          if !archived {
            PMButton(
              label: Words.Turn.edit, appearance: .ghostNeutral, size: .sm, icon: .edit,
              iconOnly: true,
              onClick: onEdit)
          }
          Versions(conversation: conversation, message: message)
        }
      }
    ) {
      PMStack(gap: .s2) {
        if !message.text.trimmingCharacters(in: .whitespaces).isEmpty { PMText(message.text) }
        if !message.attachments.isEmpty {
          PMInline(gap: .s2, wrap: true) {
            ForEach(message.attachments) { attachment in
              PMAttachmentChip(
                name: attachment.name, size: Double(attachment.size), icon: .document)
            }
          }
        }
      }
    }
  }
}

/// The switcher between the versions of a turn: the one before, where this one stands, the one after.
private struct Versions: View {
  @Environment(AppModel.self) private var app
  let conversation: Conversation
  let message: Message

  var body: some View {
    let standing = Tree.standing(conversation, message)
    if standing.count >= 2 {
      PMButton(
        label: Words.Turn.previous, appearance: .ghostNeutral, size: .sm, icon: .previous,
        iconOnly: true,
        disabled: standing.previous == nil,
        onClick: {
          if let id = standing.previous {
            app.store.showBranch(conversationId: conversation.id, messageId: id)
          }
        })
      PMText(Words.Turn.place(standing.place, standing.count), size: .sm, tone: .secondary)
        .accessibilityLabel(Words.Turn.placeSpoken(standing.place, standing.count))
      PMButton(
        label: Words.Turn.next, appearance: .ghostNeutral, size: .sm, icon: .next, iconOnly: true,
        disabled: standing.next == nil,
        onClick: {
          if let id = standing.next {
            app.store.showBranch(conversationId: conversation.id, messageId: id)
          }
        })
    }
  }
}

private struct Reply: View {
  @Environment(AppModel.self) private var app
  let conversation: Conversation
  let message: Message
  let archived: Bool
  let onSources: @MainActor () -> Void

  var body: some View {
    let cited = citations(app.workspace, message)
    let done = !message.status.running
    let last = message.parts.count - 1
    PMChatMessage(
      role: .assistant, author: Words.assistant, time: Words.ago(message.at, app.now),
      status: status,
      statusMessage: message.status == .stopped
        ? Words.Turn.stopped : message.status == .error ? Words.Turn.failed : nil,
      actions: {
        if done { actions(cited: cited) }
      }
    ) {
      PMStack(gap: .s3) {
        ForEach(Array(message.parts.enumerated()), id: \.offset) { index, part in
          ReplyPart(
            conversation: conversation, message: message, part: part,
            streaming: message.status == .streaming && index == last, cited: cited)
        }
      }
    }
  }

  private var status: PMChatMessageStatus {
    switch message.status {
    case .streaming: .streaming
    case .waiting, .complete: .complete
    case .stopped: .stopped
    case .error: .error
    }
  }

  private func actions(cited: [PMCitationSource]) -> some View {
    let ref = Ref(conversationId: conversation.id, messageId: message.id)
    return PMInline(gap: .s1, align: .center, wrap: true) {
      if !message.spoken.trimmingCharacters(in: .whitespaces).isEmpty {
        PMCopyButton(
          value: message.spoken, label: Words.Turn.copy, copiedLabel: Words.Turn.copied, size: .sm)
      }
      if !archived {
        PMButton(
          label: message.status == .error ? Words.Turn.retry : Words.Turn.regenerate,
          appearance: .ghostNeutral,
          size: .sm, icon: .refresh, iconOnly: true,
          onClick: {
            if let parent = message.parentId {
              app.store.regenerate(conversationId: conversation.id, promptId: parent)
            }
          })
      }
      PMButton(
        label: Words.Turn.helpful, appearance: .ghostNeutral, size: .sm, icon: .helpful,
        iconOnly: true,
        onClick: {
          if message.feedback != "helpful" { app.notify(Words.Turn.thanks) }
          app.store.feedback(ref, "helpful")
        }, pressed: message.feedback == "helpful")
      PMButton(
        label: Words.Turn.unhelpful, appearance: .ghostNeutral, size: .sm, icon: .unhelpful,
        iconOnly: true,
        onClick: {
          if message.feedback != "unhelpful" { app.notify(Words.Turn.thanks) }
          app.store.feedback(ref, "unhelpful")
        }, pressed: message.feedback == "unhelpful")
      if !cited.isEmpty {
        PMButton(
          label: Words.Turn.viewSources, appearance: .ghostNeutral, size: .sm, icon: .cite,
          iconOnly: true,
          onClick: onSources)
      }
      Versions(conversation: conversation, message: message)
    }
  }
}

private struct ReplyPart: View {
  @Environment(AppModel.self) private var app
  let conversation: Conversation
  let message: Message
  let part: Part
  let streaming: Bool
  let cited: [PMCitationSource]

  var body: some View {
    switch part {
    case .reasoning(let reasoning):
      if app.preferences.showReasoning || reasoning.seconds == nil {
        PMReasoningDisclosure(
          label: reasoning.seconds.map { Words.Turn.reasoned($0) } ?? Words.Turn.reasoning,
          streaming: reasoning.seconds == nil
        ) {
          PMText(reasoning.text, size: .sm, tone: .secondary)
        }
      }
    case .plan(let plan):
      PMPlan(
        label: Words.Turn.plan,
        steps: plan.steps.map { step in
          PMPlanStep(
            id: step.id, title: step.title, description: step.description,
            status: PMPlanStatus(rawValue: step.status.rawValue) ?? .pending)
        })
    case .tool(let tool):
      PMToolCall(
        name: tool.name, status: PMToolCallStatus(rawValue: tool.status.rawValue) ?? .done,
        summary: tool.summary, input: tool.input?.member,
        output: {
          if let output = tool.output { PMCodeBlock(output, copyable: false) }
        },
        message: tool.message, icon: iconOf(tool.icon), duration: tool.duration)
    case .text(let text):
      PMMarkdown(text.text, streaming: streaming, sources: cited)
    case .artifactRef(let ref):
      artifact(ref)
    case .approval(let approval):
      let ref = Ref(conversationId: conversation.id, messageId: message.id)
      PMApprovalCard(
        title: approval.title,
        onApprove: { app.store.answer(ref, .approved) },
        onDeny: { app.store.answer(ref, .denied) },
        description: approval.description,
        tone: approval.tone == "warning" ? .warning : .neutral,
        decision: approval.decision.map { $0 == .approved ? .approved : .denied },
        approveLabel: approval.approveLabel, denyLabel: approval.denyLabel
      ) {
        PMCodeBlock(approval.detail, copyable: false)
      }
    }
  }

  @ViewBuilder
  private func artifact(_ ref: Part.ArtifactRef) -> some View {
    if let artifact = app.workspace.artifact(ref.artifactId) {
      let version = artifact.versions.first { $0.number == ref.version } ?? artifact.latest
      PMCard(
        title: artifact.title,
        description: version?.streaming == true
          ? Words.Turn.writing
          : version?.partial == true
            ? Words.Turn.partial : Words.Turn.artifactMeta(artifact.kind.label, ref.version),
        leading: { PMIcon(name: artifact.kind.icon) },
        href: "understory://artifact/\(artifact.id)",
        label: Words.Turn.openArtifact(artifact.title),
        onNavigate: { _ in
          app.router.open(.artifactView(artifactId: artifact.id, version: ref.version))
        }
      ) {
        EmptyView()
      }
    } else {
      PMText(Words.Turn.artifactGone, tone: .secondary)
    }
  }
}

/// How Fern replies, from the composer: the tone, the length and whether reasoning shows. The
/// same preferences as Settings, where the next message reads them.
private struct ReplyStyle: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let prefs = app.preferences
    PMPopover(
      trigger: {
        PMButton(
          label: Words.Chat.style, appearance: .ghostNeutral, size: .sm, icon: .settings,
          iconOnly: true)
      },
      label: Words.Chat.styleTitle
    ) {
      PMStack(gap: .s4) {
        PMText(Words.Chat.styleHelp, size: .sm, tone: .secondary)
        PMFormField(label: Words.Settings.tone) {
          PMSegmentedControl(
            options: Tone.allCases.map {
              PMSegmentedControlOption(
                value: $0.rawValue, label: Words.Settings.tones[$0] ?? $0.rawValue)
            },
            label: Words.Settings.tone, value: prefs.tone.rawValue,
            onChange: { value in app.store.setPreferences { $0.tone = Tone.of(value) } }, size: .sm)
        }
        PMFormField(label: Words.Settings.length) {
          PMSegmentedControl(
            options: Length.allCases.map {
              PMSegmentedControlOption(
                value: $0.rawValue, label: Words.Settings.lengths[$0] ?? $0.rawValue)
            },
            label: Words.Settings.length, value: prefs.length.rawValue,
            onChange: { value in app.store.setPreferences { $0.length = Length.of(value) } },
            size: .sm)
        }
        PMSwitch(
          label: Words.Settings.reasoning, checked: prefs.showReasoning,
          onCheckedChange: { value in app.store.setPreferences { $0.showReasoning = value } })
      }
    }
  }
}
