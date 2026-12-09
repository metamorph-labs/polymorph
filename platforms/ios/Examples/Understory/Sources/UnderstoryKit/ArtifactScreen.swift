// One artifact, opened from a conversation or the Artifacts tab: the version
// being read in each of its readings, the step between versions, the comparison
// of two, the acts on it, and a field that asks Fern for a change. The web draws
// it in a pane beside the conversation; a phone has no room beside it, so the
// pane fills a screen of its own. Written by hand, because its readings, the
// form drawn from a spec and the sheets take what the spec format has no form
// for.

import PolymorphUI
import SwiftUI

struct ArtifactScreen: View {
  @Environment(AppModel.self) private var app
  let artifactId: String
  /// The version a reference opened, or nil for the newest.
  let opened: Int?

  var body: some View {
    if let artifact = app.workspace.artifact(artifactId), let last = artifact.latest {
      ArtifactPage(artifact: artifact, last: last, opened: opened)
        .id(artifact.id)
        .task(id: "artifact:\(artifact.id)") { await app.load("artifact:\(artifact.id)") }
    } else {
      Missing(Words.Artifact.goneTitle, Words.Artifact.goneBody, back: Words.Load.back) {
        app.router.back()
      }
    }
  }
}

private struct ArtifactPage: View {
  @Environment(AppModel.self) private var app
  let artifact: Artifact
  let last: Version
  let opened: Int?
  // The version being read follows the newest until the person picks one.
  @State private var picked: Int?
  @State private var didPick = false
  @State private var view: String?
  @State private var editing = false
  @State private var editText = ""
  @State private var renaming = false
  @State private var renameValue = ""
  @State private var deleting = false
  @State private var ask = ""
  @State private var asking = false

  var body: some View {
    let conversation = app.workspace.conversation(artifact.conversationId)
    let writing = last.streaming
    let chosen = didPick ? picked : opened
    // A version that is arriving is drawn whatever was picked.
    let version = (writing ? last : artifact.versions.first { $0.number == chosen }) ?? last
    let index = artifact.versions.firstIndex(of: version) ?? artifact.versions.count - 1
    let views = readings(version)
    let shown =
      writing ? views.first?.id : view.flatMap { id in views.contains { $0.id == id } ? id : nil }
    let next = last.number + 1
    PMConversationPage(
      loadStatus: app.status("artifact:\(artifact.id)"),
      onRetry: { app.retry("artifact:\(artifact.id)") },
      title: artifact.title,
      thread: {
        PMArtifactPane(
          title: Words.Artifact.heading(version.number, artifact.versions.count),
          kind: paneKind,
          meta: Words.Artifact.note(Words.Artifact.by(version.by), version.note),
          streaming: writing,
          streamingLabel: Words.Artifact.writing,
          actions: {
            PMButton(
              label: Words.Artifact.previous, appearance: .ghostNeutral, size: .sm, icon: .previous,
              iconOnly: true,
              disabled: writing || index <= 0,
              onClick: { pick(artifact.versions[index - 1].number) })
            PMButton(
              label: Words.Artifact.next, appearance: .ghostNeutral, size: .sm, icon: .next,
              iconOnly: true,
              disabled: writing || index >= artifact.versions.count - 1,
              onClick: { pick(artifact.versions[index + 1].number) })
            PMCopyButton(
              value: version.text, label: Words.Artifact.copy, copiedLabel: Words.Artifact.copied,
              size: .sm,
              disabled: writing)
            PMMenu(
              trigger: {
                PMButton(
                  label: Words.Artifact.more, appearance: .ghostNeutral, size: .sm, icon: .overflow,
                  iconOnly: true)
              },
              items: menu(conversation, version: version, writing: writing, next: next), align: .end
            )
          },
          views: views,
          viewsLabel: Words.Artifact.views,
          view: shown,
          onViewChange: { view = $0 }
        ) {
          EmptyView()
        }
      },
      // The pane takes the height; asking for a change opens its own sheet, where the field and its
      // suggestions have room.
      composer: {
        PMButton(
          label: Words.Artifact.askLabel, appearance: .outlineNeutral, icon: .send,
          disabled: writing || conversation == nil || conversation?.archivedAt != nil,
          onClick: { asking = true })
      },
      description: [artifact.kind.label, conversation.map { Words.Artifact.writtenIn($0.title) }]
        .compactMap { $0 }.joined(separator: " · "),
      actions: {
        // The sheets present themselves and take no room where they sit.
        sheets(conversation, version: version, next: next)
      }
    )
  }

  private var paneKind: PMArtifactPaneKind {
    switch artifact.kind {
    case .document: .document
    case .code: .code
    case .table, .chart: .data
    case .screen: .preview
    }
  }

  private func pick(_ number: Int) {
    picked = number
    didPick = true
  }

  private func followNewest() {
    picked = nil
    didPick = true
  }

  private func send(_ text: String, change: Bool) {
    let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !words.isEmpty, let conversation = app.workspace.conversation(artifact.conversationId)
    else { return }
    app.store.send(
      Prompt(
        projectId: artifact.projectId, conversationId: conversation.id, text: words,
        about: PromptContext(artifactId: artifact.id, change: change ? true : nil)))
    followNewest()
    app.notify(Words.Artifact.asked, actionLabel: Words.Artifact.conversation) {
      app.router.open(.chat(conversationId: conversation.id, projectId: conversation.projectId))
    }
  }

  // MARK: Readings

  private func readings(_ version: Version) -> [PMArtifactView] {
    let compare = PMArtifactView(
      id: "compare", label: Words.Artifact.compare,
      content: AnyView(Compare(artifact: artifact, current: version.number)))
    func partial<Content: View>(_ content: Content) -> AnyView {
      AnyView(
        PMStack(gap: .s3) {
          if version.partial { PMAlert(Words.Artifact.partial, tone: .warning) }
          content
        })
    }
    switch artifact.kind {
    case .document:
      return [
        PMArtifactView(
          id: "read", label: Words.Artifact.read,
          content: partial(PMMarkdown(version.text, streaming: version.streaming))),
        compare,
      ]
    case .code:
      return [
        PMArtifactView(
          id: "code", label: Words.Artifact.code,
          content: partial(
            PMCodeBlock(
              version.text, language: version.meta.language, label: version.meta.language,
              copyable: false))),
        compare,
      ]
    case .table:
      return [
        PMArtifactView(
          id: "table", label: Words.Artifact.table, content: partial(SheetTable(artifact, version))),
        PMArtifactView(
          id: "data", label: Words.Artifact.data, content: AnyView(SheetData(artifact, version))),
        compare,
      ]
    case .chart:
      return [
        PMArtifactView(
          id: "chart", label: Words.Artifact.chart, content: partial(SheetChart(artifact, version))),
        PMArtifactView(
          id: "table", label: Words.Artifact.table, content: AnyView(SheetTable(artifact, version))),
        compare,
      ]
    case .screen:
      return [
        PMArtifactView(
          id: "screen", label: Words.Artifact.screen,
          content: partial(
            LiveForm(artifact: artifact, version: version) { send($0, change: false) })),
        PMArtifactView(
          id: "spec", label: Words.Artifact.spec,
          content: AnyView(
            PMCodeBlock(version.text, language: "json", label: "json", copyable: false))),
        compare,
      ]
    }
  }

  // MARK: Acts

  private func menu(_ conversation: Conversation?, version: Version, writing: Bool, next: Int)
    -> [PMMenuEntry]
  {
    var entries: [PMMenuEntry] = []
    if let conversation {
      entries.append(
        item(Words.Artifact.conversation, .comment) {
          app.router.open(.chat(conversationId: conversation.id, projectId: conversation.projectId))
        })
    }
    if !writing {
      entries.append(
        item(Words.Artifact.editTitle, .edit) {
          editText = version.text
          editing = true
        })
    }
    if !writing, version.number != last.number {
      entries.append(
        item(Words.Artifact.restore(version.number), .undo) {
          app.store.saveVersion(
            artifact.id, text: version.text, note: Words.Artifact.restoredNote(version.number),
            meta: version.meta)
          followNewest()
          app.notify(Words.Artifact.restored(version.number, next))
        })
    }
    entries.append(
      item(Words.Artifact.rename, .edit) {
        renameValue = artifact.title
        renaming = true
      })
    entries.append(item(Words.Artifact.remove, .delete, danger: true) { deleting = true })
    return entries
  }

  @ViewBuilder
  private func sheets(_ conversation: Conversation?, version: Version, next: Int) -> some View {
    PMDialog(
      title: Words.Artifact.askLabel, open: asking, onOpenChange: { asking = $0 },
      description: Words.Artifact.askHint
    ) {
      PMPromptInput(
        onSubmit: { text in
          asking = false
          send(text, change: true)
          ask = ""
        },
        label: Words.Artifact.askLabel,
        value: ask,
        onChange: { ask = $0 },
        onStop: { if let conversation { app.store.stop(conversation.id) } },
        streaming: conversation.flatMap { Tree.running($0) } != nil,
        placeholder: Words.Artifact.askPlaceholder,
        suggestedPrompts: Words.Chat.followUps[artifact.kind] ?? [],
        messages: PMPromptInputMessages(
          send: Words.Chat.send, stop: Words.Chat.stop, attach: Words.Chat.attach,
          remove: Words.Chat.removeFile, uploading: Words.Chat.reading,
          suggestedPrompts: Words.Chat.suggested))
    }
    let unchanged =
      editText == version.text || editText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    PMDialog(
      title: Words.Artifact.editTitle, open: editing, onOpenChange: { editing = $0 },
      description: Words.Artifact.editHelp,
      footer: {
        PMInline(gap: .s2, justify: .end, wrap: true) {
          PMButton(
            label: Words.Artifact.discard, appearance: .outlineNeutral, onClick: { editing = false }
          )
          PMButton(
            label: Words.Artifact.save(next), appearance: .solidAccent, disabled: unchanged,
            onClick: {
              editing = false
              app.store.saveVersion(
                artifact.id, text: editText, note: Words.Artifact.editNote, meta: version.meta)
              followNewest()
              app.notify(Words.Artifact.saved(next))
            })
        }
      }
    ) {
      PMFormField(label: Words.Artifact.editLabel) {
        PMTextarea(rows: 14, value: editText, onChange: { editText = $0 })
      }
    }
    let blank = renameValue.trimmingCharacters(in: .whitespaces).isEmpty
    PMDialog(
      title: Words.Rename.artifact, open: renaming, onOpenChange: { renaming = $0 },
      footer: {
        PMInline(gap: .s2, justify: .end, wrap: true) {
          PMButton(
            label: Words.Rename.cancel, appearance: .outlineNeutral, onClick: { renaming = false })
          PMButton(
            label: Words.Rename.save, appearance: .solidAccent, disabled: blank,
            onClick: {
              renaming = false
              app.store.renameArtifact(
                artifact.id, title: renameValue.trimmingCharacters(in: .whitespaces))
              app.notify(Words.Artifact.renamed)
            })
        }
      }
    ) {
      PMFormField(
        label: Words.Rename.label, error: blank ? Words.Rename.artifactRequired : nil,
        required: true
      ) {
        PMInput(value: renameValue, onChange: { renameValue = $0 })
      }
    }
    PMConfirmDialog(
      title: Words.Artifact.deleteTitle(artifact.title),
      confirmLabel: Words.Artifact.deleteConfirm,
      onConfirm: {
        deleting = false
        let removed = app.store.deleteArtifact(artifact.id)
        app.router.back()
        app.removed(Words.Artifact.deleted(artifact.title), removed)
      },
      description: Words.Artifact.deleteBody, tone: .danger, cancelLabel: Words.Artifact.keep,
      open: deleting, onOpenChange: { deleting = $0 })
  }
}

// MARK: - Readings of a sheet

/// A sheet as a table. iOS draws Table as a list of records on a phone.
private struct SheetTable: View {
  let artifact: Artifact
  let version: Version

  init(_ artifact: Artifact, _ version: Version) {
    self.artifact = artifact
    self.version = version
  }

  var body: some View {
    let sheet = TextKit.readSheet(version.text, streaming: version.streaming)
    if sheet.columns.isEmpty {
      PMText(Words.Artifact.tableWaiting, size: .sm, tone: .secondary)
    } else {
      PMTable(caption: Words.Artifact.rows(artifact.title)) {
        PMTable.Head {
          PMTable.Row {
            ForEach(Array(sheet.columns.enumerated()), id: \.offset) { index, column in
              PMTable.Header(numeric: sheet.numeric[index]) { PMText(column) }
            }
          }
        }
        PMTableBody {
          ForEach(Array(sheet.rows.enumerated()), id: \.offset) { _, row in
            PMTable.Row {
              ForEach(Array(row.enumerated()), id: \.offset) { index, cell in
                PMTable.Cell(numeric: sheet.numeric.indices.contains(index) && sheet.numeric[index])
                {
                  PMText(cell)
                }
              }
            }
          }
        }
      }
    }
  }
}

private struct SheetChart: View {
  let artifact: Artifact
  let version: Version

  init(_ artifact: Artifact, _ version: Version) {
    self.artifact = artifact
    self.version = version
  }

  var body: some View {
    let sheet = TextKit.readSheet(version.text, streaming: version.streaming)
    let keys = sheet.columns.enumerated().filter { $0.offset > 0 && sheet.numeric[$0.offset] }
    let data: [[String: PMChartValue?]] = sheet.rows.map { row in
      var entry: [String: PMChartValue?] = ["x": .text(row.first ?? "")]
      for (index, column) in keys {
        entry[column] =
          row.indices.contains(index) ? Double(row[index]).map { PMChartValue.number($0) } : nil
      }
      return entry
    }
    let waiting = data.isEmpty || keys.isEmpty
    let series =
      waiting
      ? [PMChartSeries(key: "none", label: Words.Artifact.tableWaiting)]
      : keys.map { PMChartSeries(key: $0.element, label: $0.element) }
    let x = PMChartXAxis(key: "x", label: sheet.columns.first ?? "")
    let y = PMChartYAxis(label: version.meta.unit ?? "")
    let line = version.meta.form == "line"
    PMStack(gap: .s2) {
      if line {
        PMLineChart(
          data: data, series: series, x: x, label: artifact.title, y: y, markers: true,
          loading: waiting)
      } else {
        PMBarChart(data: data, series: series, x: x, label: artifact.title, y: y, loading: waiting)
      }
      PMText(
        Words.Artifact.drawnAs(line ? Words.Artifact.formLine : Words.Artifact.formBar), size: .sm,
        tone: .secondary)
    }
  }
}

/// A sheet's rows as data: each row an object, its numbers numbers.
private struct SheetData: View {
  let artifact: Artifact
  let version: Version

  init(_ artifact: Artifact, _ version: Version) {
    self.artifact = artifact
    self.version = version
  }

  var body: some View {
    let sheet = TextKit.readSheet(version.text, streaming: version.streaming)
    let data = PMJSONValue.array(
      sheet.rows.map { row in
        .object(
          sheet.columns.enumerated().map { index, column in
            let cell = row.indices.contains(index) ? row[index] : ""
            let number = sheet.numeric[index] ? Double(cell) : nil
            return PMJSONMember(column, number.map { .number($0) } ?? .string(cell))
          })
      })
    PMJsonTree(data: data, label: Words.Artifact.rows(artifact.title), defaultDepth: 2)
  }
}

/// The form drawn from the version's spec. A press on its button shows what it handed over, and
/// can send it to Fern.
private struct LiveForm: View {
  let artifact: Artifact
  let version: Version
  let onAnswers: @MainActor (String) -> Void
  @State private var sent: FormAnswers?

  var body: some View {
    PMStack(gap: .s4) {
      PMText(Words.Artifact.live, size: .sm, tone: .secondary)
      if version.streaming {
        PMCodeBlock(version.text, language: "json", label: "json", copyable: false)
      } else {
        FormSpecView(text: version.text) { sent = $0 }
          .id(version.number)
      }
      if let answers = sent {
        PMCard(title: Words.Artifact.sent) {
          PMStack(gap: .s3) {
            PMText(Words.Artifact.sentHelp, size: .sm, tone: .secondary)
            PMJsonTree(data: answers.values.member, label: Words.Artifact.values, defaultDepth: 1)
            PMInline(gap: .s2, wrap: true) {
              PMButton(
                label: Words.Artifact.send, appearance: .solidAccent, size: .sm, icon: .send,
                onClick: {
                  onAnswers(answers.prompt(artifact.title))
                  sent = nil
                })
              PMButton(
                label: Words.Artifact.sendDiscard, appearance: .ghostNeutral, size: .sm,
                onClick: { sent = nil })
            }
          }
        }
      }
    }
    .onChange(of: version.number) { sent = nil }
  }
}

/// The text two versions are compared by: a chart's form counts as part of it.
func comparable(_ artifact: Artifact, _ version: Version) -> String {
  artifact.kind == .chart
    ? "drawn as: \(version.meta.form ?? "bar")\n\(version.text)" : version.text
}

/// Two versions, compared line by line.
private struct Compare: View {
  let artifact: Artifact
  let current: Int
  @State private var from: Int?
  @State private var to: Int?

  var body: some View {
    let numbers = artifact.versions.map(\.number)
    if artifact.versions.count < 2 {
      PMEmptyState(title: Words.Artifact.oneTitle, icon: .diff, description: Words.Artifact.oneBody)
    } else {
      let shownTo =
        to.flatMap { numbers.contains($0) ? $0 : nil }
        ?? (numbers.contains(current) ? current : numbers.last!)
      let toIndex = numbers.firstIndex(of: shownTo)!
      let shownFrom =
        from.flatMap { numbers.contains($0) ? $0 : nil }
        ?? (toIndex > 0
          ? numbers[toIndex - 1] : toIndex + 1 < numbers.count ? numbers[toIndex + 1] : shownTo)
      let options = artifact.versions.map {
        option(
          String($0.number), Words.Artifact.version($0.number, Words.Artifact.by($0.by), $0.note))
      }
      let before = comparable(artifact, artifact.versions.first { $0.number == shownFrom }!)
      let after = comparable(artifact, artifact.versions.first { $0.number == shownTo }!)
      PMStack(gap: .s4) {
        PMFormField(label: Words.Artifact.compareFrom) {
          PMSelect(
            options: options, value: String(shownFrom),
            onChange: { value in from = value.flatMap(Int.init) ?? from })
        }
        PMFormField(label: Words.Artifact.compareTo) {
          PMSelect(
            options: options, value: String(shownTo),
            onChange: { value in to = value.flatMap(Int.init) ?? to })
        }
        if before == after {
          PMAlert(Words.Artifact.same, tone: .info)
        } else {
          PMDiff(
            before: before, after: after, display: .lines,
            label: Words.Artifact.compareLabel(artifact.title),
            context: 2)
        }
      }
    }
  }
}
