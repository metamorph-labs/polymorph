// One source in a project's library: its facts, its text a paragraph at a time
// with the cited one marked, and the way to remove it; and the sheet that adds
// text files to the library. Written by hand: the reader marks a paragraph, and
// the add sheet reads files as they arrive.

import PolymorphUI
import SwiftUI

struct SourceScreen: View {
  @Environment(AppModel.self) private var app
  let sourceId: String
  /// The cited paragraph, counted from 0.
  let paragraph: Int?
  @State private var deleting = false

  var body: some View {
    if let source = app.workspace.source(sourceId) {
      page(source)
        .task(id: "source:\(source.id)") {
          await app.load("source:\(source.id)", fails: source.fails)
        }
    } else {
      Missing(Words.Reader.goneTitle, Words.Reader.goneBody, back: Words.Load.back) {
        app.router.back()
      }
    }
  }

  private func page(_ source: Source) -> some View {
    let cited = citedIn(app.workspace, source.id)
    let words = source.paragraphs.reduce(0) { $0 + TextKit.wordCount($1) }
    let marked = paragraph.flatMap { source.paragraphs.indices.contains($0) ? $0 : nil }
    let paragraphs = app.heldEmpty ? [] : Array(source.paragraphs.enumerated())
    return PMDetailPage(
      loadStatus: app.status("source:\(source.id)", failed: Words.Reader.failed),
      onRetry: { app.retry("source:\(source.id)", fails: source.fails) },
      title: source.title,
      meta: {
        PMInline(gap: .s2, align: .center, wrap: true) {
          PMBadge(source.kind.label, variant: .outline)
          PMText("\(source.author) · \(source.published)", size: .sm, tone: .secondary)
        }
      },
      actions: {
        PMButton(
          label: Words.Reader.ask, appearance: .solidAccent, icon: .comment,
          onClick: { app.newConversation(source.projectId) })
        PMMenu(
          trigger: {
            PMButton(
              label: Words.Reader.more, appearance: .ghostNeutral, icon: .overflow, iconOnly: true)
          },
          items: [item(Words.Reader.remove, .delete, danger: true) { deleting = true }], align: .end
        )
      },
      aside: {
        PMCard(title: Words.Reader.facts) {
          PMDescriptionList(items: [
            fact(Words.Reader.kind, source.kind.label),
            fact(Words.Reader.author, source.author),
            fact(Words.Reader.published, source.published),
            fact(Words.Reader.origin, source.origin),
            fact(Words.Reader.added, Words.day(source.addedAt)),
            fact(Words.Reader.length, Words.Reader.length(words, source.paragraphs.count)),
            fact(Words.Reader.cited, Words.Reader.citedIn(cited)),
          ])
        }
      },
      onRefresh: { Task { await app.refresh() } },
      refreshing: app.refreshing,
      refreshLabel: Words.Load.refresh
    ) {
      PMStack(gap: .s4) {
        // The passage a citation opened comes first, so it is read without scrolling to it.
        if let marked, !app.heldEmpty {
          PMCard(title: Words.Reader.citedPassage(marked + 1)) { PMText(source.paragraphs[marked]) }
        }
        ForEach(paragraphs, id: \.offset) { index, text in
          PMStack(gap: .s1) {
            PMHeading(Words.Reader.paragraph(index + 1), level: .level3)
            if index == marked {
              PMHighlight(text: text, ranges: [(0, Double(text.count))])
            } else {
              PMText(text)
            }
          }
        }
        PMConfirmDialog(
          title: Words.Reader.deleteTitle(source.title),
          confirmLabel: Words.Reader.deleteConfirm,
          onConfirm: {
            deleting = false
            let removed = app.store.deleteSource(source.id)
            app.router.back()
            app.removed(Words.Reader.removed(source.title), removed)
          },
          description: cited > 0 ? Words.Reader.deleteBodyCited(cited) : Words.Reader.deleteBody,
          tone: .danger, cancelLabel: Words.Reader.keep, open: deleting,
          onOpenChange: { deleting = $0 })
      }
    }
  }

  private func fact(_ term: String, _ detail: String) -> PMDescriptionListItem {
    PMDescriptionListItem(term: term, detail: AnyView(PMText(detail)))
  }
}

/// A file on the add sheet: being read, read, or refused.
private struct Picked: Identifiable {
  var id: String
  var file: PMFile
  var status: PMFileUploadStatus
  var message: String?
  var paragraphs: [String] = []
}

struct AddSourcesRoute: View {
  @Environment(AppModel.self) private var app
  let projectId: String
  @State private var picked: [Picked] = []
  @State private var tried = false

  var body: some View {
    if let project = app.workspace.project(projectId) {
      form(project)
    } else {
      Missing(Words.Project.goneTitle, Words.Project.goneBody, back: Words.Add.cancel) {
        app.router.sheet = nil
      }
    }
  }

  private func read(_ entry: Picked) {
    Task {
      let read = await Files.read(entry.file, words: .library)
      guard let index = picked.firstIndex(where: { $0.id == entry.id }) else { return }
      switch read {
      case .text(let paragraphs):
        picked[index].status = .done
        picked[index].message = Words.Add.ready
        picked[index].paragraphs = paragraphs
      case .refused(let message):
        picked[index].status = .error
        picked[index].message = message
      }
    }
  }

  private func form(_ project: Project) -> some View {
    let ready = picked.filter { $0.status == .done }
    return PMFormPage(
      loadStatus: .ready,
      title: Words.Add.title,
      actions: {
        PMButton(
          label: Words.Add.cancel, appearance: .ghostNeutral, onClick: { app.router.sheet = nil })
        PMButton(
          label: ready.isEmpty ? Words.Add.confirmNone : Words.Add.confirm(ready.count),
          appearance: .solidAccent, type: .submit)
      },
      description: Words.Add.help,
      onSubmit: {
        tried = true
        guard !ready.isEmpty else { return }
        let author = app.me?.name ?? ""
        app.store.addSources(
          ready.map {
            Uploads.source(
              id: app.store.newId("s"), projectId: project.id, name: $0.file.name, author: author,
              at: Date(), paragraphs: $0.paragraphs)
          })
        app.router.sheet = nil
        app.notify(Words.Add.added(ready.count))
      }
    ) {
      PMStack(gap: .s4) {
        PMFileUpload(
          onFilesAdd: { files in
            for file in files {
              let entry = Picked(id: app.store.newId("f"), file: file, status: .uploading)
              picked.append(entry)
              read(entry)
            }
          },
          onReject: { rejections in
            for rejection in rejections {
              picked.append(
                Picked(
                  id: app.store.newId("f"), file: rejection.file, status: .error,
                  message: rejection.reason == .size ? Words.Add.tooBig : Words.Add.wrongType))
            }
          },
          onRemove: { id in picked.removeAll { $0.id == id } },
          files: picked.map {
            PMFileUploadItem(
              id: $0.id, name: $0.file.name, size: $0.file.size, status: $0.status,
              message: $0.message,
              retryable: false)
          },
          accept: Uploads.accept, multiple: true, maxSize: Double(Uploads.maxBytes),
          title: Words.Add.drop, hint: Words.Add.hint,
          messages: PMFileUploadMessages(
            retry: Words.Add.retry, remove: Words.Add.remove, progress: Words.Add.progress,
            announcement: { Words.Add.announce($0.name, $0.message ?? Words.Add.failedState) },
            formatSize: Files.size))
        if tried, ready.isEmpty {
          PMAlert(Words.Add.nothing, tone: .warning)
        }
      }
    }
  }
}
