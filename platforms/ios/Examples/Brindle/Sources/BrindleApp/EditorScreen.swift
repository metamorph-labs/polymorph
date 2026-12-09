// The editor, in the sheet over the tabs: a FormPage with the title, the page
// as text in the app's markup with a preview beside it in Tabs, how to format
// it, and its sources. RichTextInput is absent on iOS, so the page is written
// in a Textarea, in the marks the help table lists, and drawn in the preview
// as the page will read. The draft is kept a moment after each change.
// Publishing asks for a note and shows what changed as a Diff.

import PolymorphUI
import SwiftUI

struct EditorScreen: View {
  @Environment(AppModel.self) private var app
  /// The page edited, or `nil` for the new page the new-page form started.
  let pageId: String?
  @State private var title = ""
  @State private var text = ""
  @State private var sources: [Source] = []
  @State private var spaceId = "handbook"
  @State private var parentId: String?
  @State private var tab = "write"
  @State private var started = false
  @State private var dirty = false
  @State private var tried = false
  @State private var publishing = false
  @State private var note = ""
  @State private var noteTried = false
  @State private var discarding = false
  @State private var adding = false
  @State private var source = Source(id: "", title: "", origin: "", snippet: "")
  @State private var sourceTried = false

  private var key: String { pageId ?? "new" }
  private var page: Page? { app.page(pageId) }

  var body: some View {
    if let page, !page.isLive {
      PMFormPage(loadStatus: .ready, title: Words.Edit.editTitle(page.title), actions: { EmptyView() }) {
        PMEmptyState(
          title: Words.Edit.archivedTitle, icon: .archive, description: Words.Edit.archivedBody,
          action: {
            PMButton(
              label: Words.Edit.close, appearance: .outlineNeutral,
              onClick: { app.router.editor = nil })
          })
      }
    } else {
      form
        .onAppear(perform: start)
        .task(id: "\(title)\u{1F}\(text)\u{1F}\(sources.count)") {
          guard dirty else { return }
          try? await Task.sleep(for: .milliseconds(600))
          guard !Task.isCancelled else { return }
          keep()
        }
    }
  }

  private var missingTitle: Bool { title.trimmingCharacters(in: .whitespaces).isEmpty }
  private var missingText: Bool { text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

  private var form: some View {
    let doc = Markup.read(text, people: app.people, sources: sources)
    return PMFormPage(
      loadStatus: .ready,
      title: page.map { Words.Edit.editTitle($0.title) } ?? Words.Edit.newTitle,
      actions: {
        PMButton(
          label: Words.Edit.close, appearance: .ghostNeutral,
          onClick: {
            if dirty { keep() }
            app.router.editor = nil
          })
        PMButton(
          label: page == nil ? Words.Edit.publishNew : Words.Edit.publish, icon: .confirm,
          type: .submit)
      },
      description: page == nil ? Words.Edit.newDescription : Words.Edit.editDescription,
      onSubmit: submit
    ) {
      PMStack(gap: .s6) {
        PMFormField(
          label: Words.Edit.title, error: tried && missingTitle ? Words.Edit.titleMissing : nil,
          required: true, id: "title"
        ) {
          PMInput(
            value: title, onChange: { value in change { title = value } },
            placeholder: Words.Edit.titlePlaceholder, maxLength: 120)
        }
        PMTabs(
          tabs: [
            PMTabDescriptor(value: "write", label: Words.Edit.write, icon: .edit),
            PMTabDescriptor(value: "preview", label: Words.Edit.preview, icon: .visible),
          ], value: tab, onChange: { tab = $0 }
        ) {
          PMTabs.Content(value: "write") {
            PMFormField(
              label: Words.Edit.body, description: status(doc),
              error: tried && missingText ? Words.Edit.bodyMissing : nil, id: "body"
            ) {
              PMTextarea(
                rows: 14, value: text, onChange: { value in change { text = value } },
                placeholder: Words.Edit.bodyPlaceholder, autosize: true)
            }
          }
          PMTabs.Content(value: "preview") {
            if doc.isEmpty {
              PMText(Words.Edit.previewEmpty, tone: .secondary)
            } else {
              PageBody(doc: doc, sources: sources)
            }
          }
        }
        PMCollapsible(label: Words.Edit.helpLabel) {
          PMStack(gap: .s3) {
            PMText(Words.Edit.helpIntro, size: .sm, tone: .secondary)
            PMTable(caption: Words.Edit.helpCaption) {
              PMTable.Row {
                PMTable.Header { Text(verbatim: Words.Edit.helpFor) }
                PMTable.Header { Text(verbatim: Words.Edit.helpType) }
              }
              ForEach(Words.Edit.helpRows, id: \.0) { row in
                PMTable.Row {
                  PMTable.Cell { Text(verbatim: row.0) }
                  PMTable.Cell { Text(verbatim: row.1) }
                }
              }
            }
          }
        }
        sourcesPanel
        dialogs(doc)
      }
    }
  }

  /// Whether the draft is kept, and how long the page is.
  private func status(_ doc: Doc) -> String {
    let kept = dirty ? Words.Edit.kept : Words.Edit.clean
    return doc.isEmpty ? kept : "\(kept). \(Words.Edit.words(doc.wordCount, doc.readingMinutes))"
  }

  private var sourcesPanel: some View {
    PMStack(gap: .s3) {
      PMHeading(Words.Edit.sources, level: .level2, size: .md)
      PMText(Words.Edit.sourcesNote, size: .sm, tone: .secondary)
      if sources.isEmpty {
        PMText(Words.Edit.sourcesNone, size: .sm, tone: .secondary)
      } else {
        PMList(label: Words.Edit.sources) {
          ForEach(Array(sources.enumerated()), id: \.element.id) { index, held in
            PMList.Item(
              title: "[\(index + 1)] \(held.title)", description: held.origin,
              trailing: {
                PMButton(
                  label: Words.Edit.removeSource(held.title), appearance: .ghostNeutral, size: .sm,
                  icon: .close, iconOnly: true,
                  onClick: { change { sources.removeAll { $0.id == held.id } } })
              })
          }
        }
      }
      PMInline {
        PMButton(
          label: Words.Edit.addSource, appearance: .outlineNeutral, icon: .add,
          onClick: {
            source = Source(id: "", title: "", origin: "", snippet: "")
            sourceTried = false
            adding = true
          })
      }
    }
  }

  @ViewBuilder
  private func dialogs(_ doc: Doc) -> some View {
    let missingSource = source.title.trimmingCharacters(in: .whitespaces).isEmpty
    PMDialog(
      title: Words.Edit.addSource, open: adding, onOpenChange: { adding = $0 },
      description: Words.Edit.sourceDescription,
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(label: Words.Edit.cancel, appearance: .ghostNeutral, onClick: { adding = false })
          PMButton(
            label: Words.Edit.sourceSave,
            onClick: {
              sourceTried = true
              guard !missingSource else { return }
              var held = source
              held.id = "s-\(Int(Date().timeIntervalSince1970 * 1000) % 1_000_000)-\(sources.count + 1)"
              change { sources.append(held) }
              adding = false
              app.say(Words.Edit.Toasts.sourceAdded, tone: .info)
            })
        }
      }
    ) {
      PMStack(gap: .s4) {
        PMFormField(
          label: Words.Edit.sourceName, error: sourceTried && missingSource ? Words.Edit.sourceName : nil,
          required: true
        ) {
          PMInput(value: source.title, onChange: { source.title = $0 }, autoFocus: true)
        }
        PMFormField(label: Words.Edit.sourceOrigin, description: Words.Edit.sourceOriginHelp) {
          PMInput(value: source.origin, onChange: { source.origin = $0 })
        }
        PMFormField(label: Words.Edit.sourceSnippet) {
          PMTextarea(rows: 3, value: source.snippet, onChange: { source.snippet = $0 }, autosize: true)
        }
      }
    }
    if let page {
      let before = Doc.asLines(title: page.title, page.body.withoutAnnotations)
      let after = Doc.asLines(title: title, doc)
      let counts = Doc.lineChanges(before, after)
      PMDialog(
        title: Words.Edit.publishTitle, open: publishing, onOpenChange: { publishing = $0 },
        description: Words.Edit.publishDescription,
        footer: {
          PMInline(gap: .s3, justify: .end, wrap: true) {
            PMButton(
              label: Words.Edit.keepEditing, appearance: .ghostNeutral,
              onClick: { publishing = false })
            PMButton(
              label: Words.Edit.confirm, icon: .confirm,
              onClick: {
                noteTried = true
                let clean = note.trimmingCharacters(in: .whitespaces)
                guard !clean.isEmpty else { return }
                publishing = false
                app.publish(
                  page.id, title: title.trimmingCharacters(in: .whitespaces), text: text,
                  sources: sources, note: clean)
                app.router.editor = nil
              })
          }
        }
      ) {
        PMStack(gap: .s4) {
          PMFormField(
            label: Words.Edit.note,
            error: noteTried && note.trimmingCharacters(in: .whitespaces).isEmpty
              ? Words.Edit.noteMissing : nil, required: true
          ) {
            PMInput(
              value: note, onChange: { note = $0 }, placeholder: Words.Edit.notePlaceholder,
              maxLength: 120)
          }
          PMText(Words.Edit.summary(counts.added, counts.removed), size: .sm, tone: .secondary)
          if counts.added + counts.removed > 0 {
            PMCollapsible(label: Words.Edit.changes) {
              PMDiff(
                before: before, after: after, display: .lines, label: Words.Edit.changes, context: 2,
                messages: diffMessages)
            }
          }
        }
      }
    }
    PMConfirmDialog(
      title: Words.Edit.discardTitle, confirmLabel: Words.Edit.discard,
      onConfirm: {
        discarding = false
        app.discardDraft(key)
        app.router.editor = nil
      }, description: page == nil ? Words.Edit.discardBodyNew : Words.Edit.discardBody,
      tone: .danger, cancelLabel: Words.Edit.keep,
      trigger: {
        PMButton(
          label: Words.Edit.discard, appearance: .ghostDanger, icon: .delete,
          disabled: app.draft(key) == nil && !dirty, onClick: { discarding = true })
      }, open: discarding, onOpenChange: { discarding = $0 })
  }

  // MARK: The draft

  /// Reads the draft, or the page, once.
  private func start() {
    guard !started else { return }
    started = true
    if let draft = app.draft(key) {
      title = draft.title
      text = draft.text
      sources = draft.sources
      spaceId = draft.spaceId ?? app.prefs.homeSpace
      parentId = draft.parentId
    } else if let page {
      title = page.title
      text = Markup.write(page.body, sources: page.sources)
      sources = page.sources
      spaceId = page.spaceId
      parentId = page.parentId
    }
  }

  private func change(_ edit: () -> Void) {
    edit()
    dirty = true
  }

  private func keep() {
    app.saveDraft(
      key,
      Draft(
        title: title, text: text, sources: sources, savedAt: Date(),
        spaceId: page == nil ? spaceId : nil, parentId: page == nil ? parentId : nil))
  }

  private func submit() {
    tried = true
    guard !missingTitle, !missingText else { return }
    if page == nil {
      let id = app.create(
        space: spaceId, parent: parentId, title: title.trimmingCharacters(in: .whitespaces),
        text: text, sources: sources)
      app.router.editor = nil
      app.router.open(.page(id))
    } else {
      note = ""
      noteTried = false
      publishing = true
    }
  }
}

/// The words Diff draws, from the history's words.
let diffMessages = PMDiffMessages(
  from: Words.History.diffFrom, to: Words.History.diffTo, added: Words.History.diffAdded,
  removed: Words.History.diffRemoved, unchanged: { Words.History.diffUnchanged(Int($0)) })
