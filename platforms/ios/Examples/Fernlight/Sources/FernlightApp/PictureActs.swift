// What a person does to pictures, wherever they are: one picture's overflow
// Menu and long-press ContextMenu hold the same entries, and the library's
// selection runs the same acts on many. Moving, tagging and the two deletes
// that ask first open their dialogs from here, so every screen asks the same
// questions in the same words.

import PolymorphUI
import SwiftUI

/// An act that asks something first, on the pictures it is for.
enum Acting: Hashable, Identifiable {
  case move([String])
  case tag([String])
  case trash([String])
  case purge([String])

  var id: String {
    switch self {
    case .move(let ids): "move-\(ids.joined(separator: ","))"
    case .tag(let ids): "tag-\(ids.joined(separator: ","))"
    case .trash(let ids): "trash-\(ids.joined(separator: ","))"
    case .purge(let ids): "purge-\(ids.joined(separator: ","))"
    }
  }
}

extension AppModel {
  /// Deletes pictures, asking first when the person's preference says so.
  func delete(_ ids: [String], acting: Binding<Acting?>) {
    if prefs.confirmDelete {
      acting.wrappedValue = .trash(ids)
    } else {
      trash(ids)
    }
  }

  /// The entries of one picture's Menu and ContextMenu. `large` opens it in
  /// the Lightbox; `opened` is false where the picture's own page is shown.
  func entries(
    for picture: Picture, acting: Binding<Acting?>, large: (() -> Void)?, opened: Bool = false
  ) -> [PMMenuEntry] {
    let words = Words.Library.self
    let ids = [picture.id]
    if picture.isDeleted {
      return [
        .item(PMMenuItemEntry(label: words.restore, icon: .undo, onSelect: { self.restore(ids) })),
        .separator,
        .item(
          PMMenuItemEntry(
            label: words.purge, icon: .delete, tone: .danger,
            onSelect: { acting.wrappedValue = .purge(ids) })),
      ]
    }
    var entries: [PMMenuEntry] = []
    if !opened {
      entries.append(
        .item(
          PMMenuItemEntry(
            label: words.open, icon: .forward, onSelect: { self.router.open(.photo(picture.id)) })))
    }
    if let large, !picture.isLost {
      entries.append(.item(PMMenuItemEntry(label: words.large, icon: .fullscreen, onSelect: large)))
    }
    if !picture.isLost {
      entries.append(
        .item(
          PMMenuItemEntry(
            label: words.edit, icon: .edit,
            onSelect: { self.router.sheet = .edit(picture: picture.id, copy: false, ratio: nil) })))
    }
    entries.append(
      .item(
        PMMenuItemEntry(
          label: picture.starred ? words.unstar : words.star, icon: .favorite,
          onSelect: { self.star(ids, !picture.starred) })))
    entries.append(
      .item(
        PMMenuItemEntry(
          label: words.moveTo, icon: .folder, onSelect: { acting.wrappedValue = .move(ids) })))
    entries.append(
      .item(
        PMMenuItemEntry(
          label: words.editTags, icon: .tag, onSelect: { acting.wrappedValue = .tag(ids) })))
    if let album = album(picture.albumId), album.coverId != picture.id, !picture.isLost {
      entries.append(
        .item(
          PMMenuItemEntry(
            label: words.cover, icon: .pinned,
            onSelect: {
              self.patchAlbum(album.id) { $0.coverId = picture.id }
              self.say(words.Toasts.cover(album.name))
            })))
    }
    entries.append(.separator)
    entries.append(
      .item(
        PMMenuItemEntry(
          label: words.delete, icon: .delete, tone: .danger,
          onSelect: { self.delete(ids, acting: acting) })))
    return entries
  }
}

/// The dialogs the acts open: move, tag, and the two deletes.
struct ActingDialogs: View {
  @Environment(AppModel.self) private var app
  @Binding var acting: Acting?
  /// Runs after an act that leaves its pictures somewhere else, such as a
  /// selection that should clear.
  var done: () -> Void = {}
  @State private var album: String?
  @State private var tags: [String] = []

  var body: some View {
    let words = Words.Library.self
    ZStack {
      PMDialog(
        title: words.Move.title(ids(.move).count), open: kind == .move,
        onOpenChange: { if !$0 { acting = nil } }, description: words.Move.description,
        footer: {
          PMInline(gap: .s3, justify: .end, wrap: true) {
            PMButton(label: words.Move.cancel, appearance: .ghostNeutral, onClick: { acting = nil })
            PMButton(
              label: words.Move.confirm, icon: .folder,
              onClick: {
                app.move(ids(.move), to: album == Query.unsorted ? nil : album)
                acting = nil
                done()
              })
          }
        }
      ) {
        PMFormField(label: words.Move.field) {
          PMSelect(
            options: [option(Query.unsorted, words.Move.none)]
              + app.albums.map { option($0.id, $0.name) },
            value: album, onChange: { album = $0 })
        }
      }
      PMDialog(
        title: ids(.tag).count == 1
          ? words.Tag.titleOne(app.picture(ids(.tag).first)?.name ?? "")
          : words.Tag.titleMany(ids(.tag).count),
        open: kind == .tag, onOpenChange: { if !$0 { acting = nil } },
        description: ids(.tag).count == 1 ? words.Tag.descriptionOne : words.Tag.descriptionMany,
        footer: {
          PMInline(gap: .s3, justify: .end, wrap: true) {
            PMButton(label: words.Tag.cancel, appearance: .ghostNeutral, onClick: { acting = nil })
            PMButton(
              label: ids(.tag).count == 1 ? words.Tag.confirm : words.Tag.add, icon: .tag,
              onClick: {
                let chosen = ids(.tag)
                if chosen.count == 1, let id = chosen.first {
                  app.setTags(id, tags)
                  app.say(words.Toasts.tagged(1))
                } else {
                  app.tag(chosen, add: tags)
                }
                acting = nil
                done()
              })
          }
        }
      ) {
        PMFormField(label: words.Tag.field) {
          PMTagInput(
            value: tags, onChange: { tags = $0 }, placeholder: words.Tag.placeholder,
            validate: { $0.count > 24 ? words.Tag.tooLong : nil }, removeLabel: words.Tag.remove)
        }
      }
      PMConfirmDialog(
        title: words.Trash.title(ids(.trash).count), confirmLabel: words.Trash.confirm,
        onConfirm: {
          app.trash(ids(.trash))
          acting = nil
          done()
        }, description: words.Trash.description, tone: .danger, cancelLabel: words.Trash.cancel,
        open: kind == .trash, onOpenChange: { if !$0 { acting = nil } })
      PMConfirmDialog(
        title: words.Purge.title(ids(.purge).count), confirmLabel: words.Purge.confirm,
        onConfirm: {
          let gone = ids(.purge)
          acting = nil
          app.purge(gone)
          done()
        }, description: words.Purge.description, tone: .danger, cancelLabel: words.Purge.cancel,
        open: kind == .purge, onOpenChange: { if !$0 { acting = nil } })
    }
    .onChange(of: acting) { _, next in start(next) }
  }

  private enum Kind { case move, tag, trash, purge }

  private var kind: Kind? {
    switch acting {
    case .move: .move
    case .tag: .tag
    case .trash: .trash
    case .purge: .purge
    case nil: nil
    }
  }

  private func ids(_ wanted: Kind) -> [String] {
    switch (acting, wanted) {
    case (.move(let ids), .move), (.tag(let ids), .tag), (.trash(let ids), .trash),
      (.purge(let ids), .purge):
      ids
    default: []
    }
  }

  /// A dialog starts from the pictures as they are: one picture's album and tags.
  private func start(_ next: Acting?) {
    switch next {
    case .move(let ids):
      let albums = Set(ids.compactMap { app.picture($0)?.albumId })
      album = albums.count == 1 ? albums.first : nil
    case .tag(let ids):
      tags = ids.count == 1 ? app.picture(ids.first)?.tags ?? [] : []
    default: break
    }
  }
}
