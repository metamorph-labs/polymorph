// Adding pictures, in a sheet: FileUpload opens the system's file picker,
// each file is read on the phone, measured for its size and its palette and
// held until "Add" puts the batch in the library, in the album, with the tags
// and the star chosen beside it. A file that is not a picture, too large, or
// past twenty is refused with the reason in its row.

import PolymorphUI
import SwiftUI

/// One file of the batch, as it is read.
struct Pending: Identifiable, Hashable, Sendable {
  var id: String
  var name: String
  var bytes: Int
  var status: PMFileUploadStatus
  var message: String?
  var data: Data?
  var read: ReadPictureFacts?
}

/// What reading a picture found, kept beside its bytes until it is added.
struct ReadPictureFacts: Hashable, Sendable {
  var width: Int
  var height: Int
  var type: String
  var palette: [String]
}

struct AddRoute: View {
  @Environment(AppModel.self) private var app
  let album: String?
  @State private var files: [Pending] = []
  @State private var albumId: String?
  @State private var tags: [String] = []
  @State private var starred = false
  @State private var tried = false
  @State private var started = false

  var body: some View {
    let words = Words.Upload.self
    let ready = files.filter { $0.status == .done }
    let reading = files.contains { $0.status == .uploading }
    let errors = faults(ready: ready, reading: reading)
    PMFormPage(
      loadStatus: .ready,
      title: words.title,
      actions: {
        PMInline(gap: .s3, wrap: true) {
          PMButton(label: words.add(ready.count), icon: .upload, type: .submit)
          PMButton(
            label: words.cancel, appearance: .ghostNeutral, onClick: { app.router.sheet = nil })
        }
      },
      description: words.description,
      onSubmit: submit
    ) {
      PMStack(gap: .s5) {
        if tried && !errors.isEmpty {
          PMErrorSummary(title: words.errorsTitle, errors: errors)
        }
        PMFormField(
          label: words.label, error: tried ? errors.first?.label : nil, required: true,
          id: "files"
        ) {
          PMFileUpload(
            onRetry: { id in retry(id) },
            onFilesAdd: receive,
            onReject: reject,
            onRemove: { id in files.removeAll { $0.id == id } },
            files: files.map {
              PMFileUploadItem(
                id: $0.id, name: $0.name, size: Double($0.bytes), status: $0.status,
                message: $0.message, retryable: $0.status == .error && $0.data == nil ? true : nil)
            },
            accept: "image/png,image/jpeg,image/heic,image/webp,image/gif",
            multiple: true,
            maxSize: Double(app.prefs.maxMegabytes * 1_000_000),
            title: words.dropTitle, hint: words.hint(app.prefs.maxMegabytes),
            messages: PMFileUploadMessages(
              retry: words.retry, remove: words.remove, progress: words.progress,
              announcement: { item in
                item.status == .error
                  ? words.announceError(item.name, item.message ?? "")
                  : words.announceDone(item.name)
              },
              formatSize: { Format.bytes(Int($0)) }))
        }
        PMStack(gap: .s4) {
          PMHeading(words.whereTitle, level: .level2, size: .md)
          PMFormField(label: words.album, description: words.albumHelp) {
            PMSelect(
              options: app.albums.map { option($0.id, $0.name) },
              emptyOption: words.albumPlaceholder, value: albumId, onChange: { albumId = $0 })
          }
          PMFormField(label: words.tags, description: words.tagsHelp) {
            PMTagInput(
              value: tags, onChange: { tags = $0 }, placeholder: words.tagPlaceholder,
              validate: { $0.count > 24 ? Words.Library.Tag.tooLong : nil },
              removeLabel: Words.Library.Tag.remove)
          }
          PMCheckbox(
            label: words.star, checked: starred ? .checked : .unchecked,
            onCheckedChange: { starred = $0 == .checked })
        }
      }
    }
    .onAppear {
      guard !started else { return }
      started = true
      albumId = album
    }
  }

  private func faults(ready: [Pending], reading: Bool) -> [PMErrorSummaryError] {
    let words = Words.Upload.self
    if reading { return [PMErrorSummaryError(label: words.wait, fieldId: "files")] }
    if ready.isEmpty { return [PMErrorSummaryError(label: words.required, fieldId: "files")] }
    return []
  }

  // MARK: Reading

  private func receive(_ added: [PMFile]) {
    let words = Words.Upload.self
    for file in added {
      let id = app.newId("file")
      if files.count >= 20 {
        files.append(
          Pending(
            id: id, name: file.name, bytes: Int(file.size), status: .error,
            message: words.refusedCount))
        continue
      }
      files.append(Pending(id: id, name: file.name, bytes: Int(file.size), status: .uploading))
      read(id, from: file.url)
    }
  }

  private func reject(_ rejected: [PMFileRejection]) {
    let words = Words.Upload.self
    for rejection in rejected {
      let message: String =
        switch rejection.reason {
        case .type: words.refusedType
        case .size:
          words.refusedSize(Format.bytes(Int(rejection.file.size)), app.prefs.maxMegabytes)
        case .count: words.refusedCount
        }
      files.append(
        Pending(
          id: app.newId("file"), name: rejection.file.name, bytes: Int(rejection.file.size),
          status: .error, message: message))
    }
  }

  /// Reads a file off the main actor and measures it.
  private func read(_ id: String, from url: URL) {
    Task {
      let outcome = await Task.detached {
        () -> (Data?, Result<ReadPicture, ReadPicture.Refusal>?) in
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let data = try? Data(contentsOf: url) else { return (nil, nil) }
        return (data, ReadPicture.read(data))
      }.value
      guard let index = files.firstIndex(where: { $0.id == id }) else { return }
      let words = Words.Upload.self
      switch outcome {
      case (let data?, .success(let read)):
        files[index].data = data
        files[index].bytes = data.count
        files[index].read = ReadPictureFacts(
          width: read.width, height: read.height, type: read.type, palette: read.palette)
        files[index].status = .done
        files[index].message = nil
      case (_?, .failure(let refusal)):
        files[index].status = .error
        files[index].message = refusal == .type ? words.refusedType : words.refusedDecode
      default:
        files[index].status = .error
        files[index].message = words.refusedRead
      }
    }
  }

  private func retry(_ id: String) {
    files.removeAll { $0.id == id }
  }

  // MARK: Adding

  private func submit() {
    tried = true
    let ready = files.filter { $0.status == .done }
    guard !files.contains(where: { $0.status == .uploading }), !ready.isEmpty else { return }
    let now = app.now
    var taken = app.pictures.map(\.name)
    var added: [Picture] = []
    var seen = Set<String>()
    let clean = tags.map(Library.cleanTag).filter { !$0.isEmpty && seen.insert($0).inserted }
    for file in ready {
      guard let data = file.data, let read = file.read else { continue }
      let blob = app.newId("blob")
      guard app.media.keep(data, as: blob) else { continue }
      let name = Library.freeName(Library.name(fromFile: file.name), taken: taken)
      taken.append(name)
      let version = Version(
        id: app.newId("v"), source: .blob(blob), width: read.width, height: read.height,
        bytes: data.count, type: read.type, palette: read.palette, at: now, by: app.meId,
        note: Words.Library.add)
      added.append(
        Picture(
          id: app.newId("pic"), name: name, alt: "", albumId: albumId, tags: clean,
          starred: starred,
          addedBy: app.meId, addedAt: now, takenAt: now, deletedAt: nil, versions: [version]))
    }
    app.add(added)
    app.router.sheet = nil
  }
}
