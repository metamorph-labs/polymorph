// One album: its name and description, its accent, who made it, its cover,
// chosen from its own pictures, and its pictures as the library's cards. It is
// edited in a sheet, and deleted with undo; its pictures stay in the library.

import PolymorphUI
import SwiftUI

struct AlbumScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var editing = false
  @State private var removing = false
  @State private var choosing = false
  @State private var acting: Acting?
  @State private var large = false
  @State private var largeIndex = 0.0

  var body: some View {
    if let album = app.album(id) {
      page(album)
    } else {
      MissingPage(
        title: Words.Albums.missingTitle, body: Words.Albums.missingBody,
        action: Words.Tabs.albums, onAction: { app.router.show(.albums) })
    }
  }

  private func page(_ album: Album) -> some View {
    let words = Words.Albums.self
    let pictures = app.forced == .empty ? [] : app.pictures(in: album.id)
    let shown = pictures.filter { !$0.isLost }
    return PMDetailPage(
      loadStatus: app.shown("album", .ready),
      onRetry: { app.retry() },
      title: album.name,
      meta: {
        PMStack(gap: .s3) {
          if !album.description.isEmpty {
            PMText(album.description, tone: .secondary)
          }
          PMInline(gap: .s4, align: .center, wrap: true) {
            PMInline(gap: .s2, align: .center) {
              PMText(words.accent, size: .sm, tone: .secondary)
              PMImage(src: Media.swatch(album.accent), alt: "", width: 20, height: 20)
              PMCode(album.accent)
            }
            PMText(words.count(pictures.count), size: .sm, tone: .secondary)
            PMText(
              "\(words.made(app.name(album.createdBy))) · \(Format.day(album.createdAt))",
              size: .sm,
              tone: .secondary)
          }
        }
      },
      actions: {
        PMInline(gap: .s2, align: .center, wrap: true) {
          PMButton(
            label: words.edit, appearance: .softAccent, icon: .edit, onClick: { editing = true })
          PMMenu(
            trigger: {
              PMButton(
                label: words.more, appearance: .ghostNeutral, icon: .overflow, iconOnly: true)
            },
            items: [
              .item(
                PMMenuItemEntry(
                  label: words.add, icon: .upload,
                  onSelect: { app.router.sheet = .add(album: album.id) })),
              .item(
                PMMenuItemEntry(
                  label: words.inLibrary, icon: .folder,
                  onSelect: {
                    app.query = Query()
                    app.query.album = album.id
                    app.libraryPage = 1
                    app.router.show(.library)
                  })),
              .separator,
              .item(
                PMMenuItemEntry(
                  label: words.delete, icon: .delete, tone: .danger, onSelect: { removing = true })),
            ], align: .end)
        }
      },
      onRefresh: { Task { await app.refresh() } }
    ) {
      PMStack(gap: .s6) {
        cover(album, pictures: pictures)
        PMStack(gap: .s3) {
          PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
            PMHeading(words.pictures, level: .level2, size: .md)
            PMButton(
              label: words.add, appearance: .softAccent, size: .sm, icon: .upload,
              onClick: { app.router.sheet = .add(album: album.id) })
          }
          if pictures.isEmpty {
            PMEmptyState(
              title: words.emptyTitle, icon: .upload, headingLevel: .headingLevel3,
              description: words.emptyBody,
              action: {
                PMButton(
                  label: words.emptyLibrary, appearance: .outlineNeutral,
                  onClick: { app.router.show(.library) })
              })
          } else {
            PMGrid(columns: .columns3, gap: .s4) {
              ForEach(pictures) { picture in
                PictureCard(
                  picture: picture,
                  entries: app.entries(
                    for: picture, acting: $acting,
                    large: {
                      largeIndex = Double(shown.firstIndex { $0.id == picture.id } ?? 0)
                      large = true
                    }))
              }
            }
          }
        }
        ActingDialogs(acting: $acting)
        AlbumForm(open: $editing, albumId: album.id)
        PMConfirmDialog(
          title: words.removeTitle(album.name), confirmLabel: words.removeConfirm,
          onConfirm: {
            removing = false
            app.router.back()
            app.deleteAlbum(album.id)
          }, description: words.removeBody(pictures.count), tone: .danger,
          cancelLabel: words.removeCancel, open: removing, onOpenChange: { removing = $0 })
        PMLightbox(
          images: shown.map {
            PMLightboxImage(src: app.src($0), alt: $0.alt.isEmpty ? $0.name : $0.alt)
          },
          label: Words.Library.lightbox, index: largeIndex, onIndexChange: { largeIndex = $0 },
          open: large, onOpenChange: { large = $0 },
          messages: PMLightboxMessages(
            close: Words.Library.close, previous: Words.Library.previous, next: Words.Library.next,
            position: { Words.Library.position(Int($0), Int($1)) }))
      }
    }
    .task { await app.visit("album") }
  }

  private func cover(_ album: Album, pictures: [Picture]) -> some View {
    let words = Words.Albums.self
    let candidates = pictures.filter { !$0.isLost }
    let current = app.picture(album.coverId)
    return PMStack(gap: .s3) {
      PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
        PMHeading(words.cover, level: .level2, size: .md)
        PMPopover(
          trigger: {
            PMButton(label: words.changeCover, appearance: .outlineNeutral, size: .sm, icon: .edit)
          }, label: words.coverLabel, open: choosing, onOpenChange: { choosing = $0 }
        ) {
          if candidates.isEmpty {
            PMText(words.coverEmpty, size: .sm, tone: .secondary)
          } else {
            PMGrid(columns: .columns3, gap: .s2) {
              ForEach(candidates) { picture in
                PMImage(
                  src: app.src(picture), alt: words.coverPick(picture.name), aspectRatio: 1,
                  fit: .cover,
                  onClick: {
                    choosing = false
                    app.setCover(album.id, picture.id)
                  })
              }
            }
          }
        }
      }
      if let current {
        PMImage(
          src: app.src(current), alt: current.alt.isEmpty ? current.name : current.alt,
          aspectRatio: 16.0 / 9, fit: .cover,
          onClick: { app.router.open(.photo(current.id)) })
      } else {
        PMText(words.noCover, tone: .secondary)
      }
    }
  }
}
