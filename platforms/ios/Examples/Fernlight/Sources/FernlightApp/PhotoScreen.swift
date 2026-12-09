// One picture: the picture, which opens large in the Lightbox, its name to
// rename in place, its star, the editor by a SplitButton whose menu crops to a
// square or to 16:9 or edits a copy, and the same acts as the library's Menu.
// Its details are what it shows, its tags and its file; its versions compare
// the last two and restore any older one. Previous and Next step through the
// library as the filter left it.

import PolymorphUI
import SwiftUI

struct PhotoScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var tab = "details"
  @State private var acting: Acting?
  @State private var large = false
  @State private var largeIndex = 0.0
  @State private var compare = "both"

  var body: some View {
    if let picture = app.picture(id) {
      page(picture)
    } else {
      MissingPage(
        title: Words.Photo.missingTitle, body: Words.Photo.missingBody,
        action: Words.Photo.openLibrary, onAction: { app.router.show(.library) })
    }
  }

  private func page(_ picture: Picture) -> some View {
    let words = Words.Photo.self
    let live = !picture.isDeleted
    let library = Library.find(app.pictures, Query())
    let around = Library.neighbours(library, picture.id)
    let shown = library.filter { !$0.isLost }
    let openLarge: () -> Void = {
      largeIndex = Double(shown.firstIndex { $0.id == picture.id } ?? 0)
      large = true
    }
    return PMDetailPage(
      loadStatus: .ready,
      title: picture.name,
      titleEdit: {
        PMInlineEdit(
          value: picture.name, onCommit: { app.rename(picture.id, $0) }, label: words.renameLabel,
          required: true, maxLength: 80, disabled: !live,
          messages: PMInlineEditMessages(
            edit: words.renameEdit, save: words.renameSave, cancel: words.cancel))
      },
      meta: { meta(picture) },
      actions: { actions(picture, openLarge: openLarge) },
      aside: { aside(picture) }
    ) {
      main(picture, shown: shown, around: around, openLarge: openLarge)
    }
  }

  private func main(
    _ picture: Picture, shown: [Picture],
    around: (previous: Picture?, next: Picture?, index: Int?), openLarge: @escaping () -> Void
  ) -> some View {
    let words = Words.Photo.self
    let version = picture.current
    let click: (() -> Void)? = picture.isLost ? nil : openLarge
    return PMStack(gap: .s5) {
      notices(picture)
      PMImage(
        src: app.src(picture), alt: picture.alt.isEmpty ? picture.name : picture.alt,
        aspectRatio: max(4.0 / 3, Double(version.width) / Double(max(1, version.height))),
        fit: .contain, onClick: click)
      // A phone has no J and K, so the pictures beside this one are a row under it.
      PMInline(gap: .s2, align: .center, justify: .between) {
        PMButton(
          label: words.previous, appearance: .ghostNeutral, size: .sm, icon: .previous,
          disabled: around.previous == nil,
          onClick: {
            if let previous = around.previous { app.router.replace(with: .photo(previous.id)) }
          })
        PMButton(
          label: words.next, appearance: .ghostNeutral, size: .sm, trailingIcon: .next,
          disabled: around.next == nil,
          onClick: { if let next = around.next { app.router.replace(with: .photo(next.id)) } })
      }
      PMTabs(
        tabs: [
          PMTabDescriptor(value: "details", label: words.details),
          PMTabDescriptor(
            value: "versions", label: words.versions, count: Double(picture.versions.count)),
        ],
        value: tab, onChange: { tab = $0 }
      ) {
        PMTabs.Content(value: "details") { details(picture) }
        PMTabs.Content(value: "versions") { versions(picture) }
      }
      ActingDialogs(acting: $acting)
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

  private func actions(
    _ picture: Picture, openLarge: @escaping () -> Void
  ) -> some View {
    let words = Words.Photo.self
    let live = !picture.isDeleted
    let lost = picture.isLost
    return PMInline(gap: .s2, align: .center, wrap: true) {
      PMButton(
        label: picture.starred ? words.unstar : words.star, appearance: .outlineNeutral,
        icon: .favorite, disabled: !live,
        onClick: { app.star([picture.id], !picture.starred) }, pressed: picture.starred)
      PMSplitButton(
        label: words.edit,
        entries: [
          .item(
            PMMenuItemEntry(
              label: words.square, onSelect: { edit(picture, ratio: .square) })),
          .item(
            PMMenuItemEntry(
              label: words.wide, onSelect: { edit(picture, ratio: .wide) })),
          .separator,
          .item(
            PMMenuItemEntry(
              label: words.copy, icon: .duplicate,
              onSelect: {
                app.router.sheet = .edit(picture: picture.id, copy: true, ratio: nil)
              })),
        ],
        menuLabel: words.editMenu, onClick: { edit(picture, ratio: nil) }, icon: .edit,
        disabled: !live || lost)
      PMMenu(
        trigger: {
          PMButton(
            label: words.more, appearance: .ghostNeutral, icon: .overflow, iconOnly: true)
        },
        items: app.entries(
          for: picture, acting: $acting, large: lost ? nil : openLarge, opened: true),
        align: .end)
    }
  }

  private func edit(_ picture: Picture, ratio: Ratio?) {
    app.router.sheet = .edit(picture: picture.id, copy: false, ratio: ratio)
  }

  // MARK: Parts

  private func meta(_ picture: Picture) -> some View {
    let words = Words.Photo.self
    let album = app.album(picture.albumId)
    return PMInline(gap: .s3, align: .center, wrap: true) {
      if picture.starred { PMBadge(words.starred, tone: .accent, icon: .favorite) }
      if let album {
        PMButton(
          label: album.name, appearance: .ghostAccent, size: .sm, icon: .duplicate,
          onClick: { app.router.open(.album(album.id)) })
      } else {
        PMBadge(words.noAlbum, variant: .outline)
      }
      PMText(
        "\(app.name(picture.addedBy)) · \(words.addedOn(Format.day(picture.addedAt)))", size: .sm,
        tone: .secondary)
    }
  }

  @ViewBuilder
  private func notices(_ picture: Picture) -> some View {
    let words = Words.Photo.self
    if picture.isDeleted {
      PMAlert(
        words.deletedBody, tone: .warning, title: words.deletedTitle,
        action: {
          PMButton(
            label: words.restoreIt, appearance: .softAccent, size: .sm,
            onClick: { app.restore([picture.id]) })
        },
        secondaryAction: {
          PMButton(
            label: words.purgeIt, appearance: .ghostDanger, size: .sm,
            onClick: { acting = .purge([picture.id]) })
        })
    }
    if picture.isLost {
      PMAlert(
        words.lostBody, tone: .danger, title: words.lostTitle,
        action: {
          PMButton(
            label: words.lostAdd, appearance: .softAccent, size: .sm,
            onClick: { app.router.sheet = .add(album: picture.albumId) })
        },
        secondaryAction: {
          if !picture.isDeleted {
            PMButton(
              label: words.lostDelete, appearance: .ghostDanger, size: .sm,
              onClick: { app.trash([picture.id]) })
          }
        })
    }
  }

  private func details(_ picture: Picture) -> some View {
    let words = Words.Photo.self
    let version = picture.current
    let live = !picture.isDeleted
    let megapixels = String(format: "%.1f", Double(version.width * version.height) / 1_000_000)
    let file: String =
      switch version.source {
      case .art: words.fileArt
      case .blob: words.fileBlob
      case .missing: words.fileMissing
      }
    return PMStack(gap: .s5) {
      PMFormField(label: words.describe, description: words.describeHelp) {
        PMInlineEdit(
          value: picture.alt, onCommit: { app.describe(picture.id, $0) }, label: words.describe,
          placeholder: words.describePlaceholder, maxLength: 200, disabled: !live,
          messages: PMInlineEditMessages(
            edit: words.describeEdit, save: words.describeSave, cancel: words.cancel))
      }
      PMFormField(label: words.tags, description: words.tagsHelp) {
        PMTagInput(
          value: picture.tags, onChange: { app.setTags(picture.id, $0) },
          placeholder: words.tagPlaceholder,
          validate: { $0.count > 24 ? Words.Library.Tag.tooLong : nil }, max: 12, disabled: !live,
          removeLabel: Words.Library.Tag.remove)
      }
      PMCollapsible(label: words.technical) {
        PMDescriptionList(items: [
          PMDescriptionListItem(term: words.file, detail: AnyView(PMText(file))),
          PMDescriptionListItem(
            term: words.pixels, detail: AnyView(PMText(words.megapixels(megapixels)))),
          PMDescriptionListItem(
            term: words.id,
            detail: AnyView(
              PMInline(gap: .s2, align: .center, wrap: true) {
                PMCode(picture.id)
                PMCopyButton(
                  value: picture.id, label: words.copyId, copiedLabel: words.copied, size: .sm)
              })),
        ])
      }
    }
  }

  private func aside(_ picture: Picture) -> some View {
    let words = Words.Photo.self
    let version = picture.current
    let album = app.album(picture.albumId)
    let covers = app.episodes.filter { $0.coverId == picture.id }
    return PMStack(gap: .s4) {
      PMCard(title: words.details) {
        PMDescriptionList(items: [
          PMDescriptionListItem(
            term: words.size, detail: AnyView(PMText(Format.bytes(version.bytes)))),
          PMDescriptionListItem(
            term: words.dimensions,
            detail: AnyView(PMText(Format.size(version.width, version.height)))),
          PMDescriptionListItem(
            term: words.shape, detail: AnyView(PMText(Format.ratio(version.width, version.height)))),
          PMDescriptionListItem(term: words.type, detail: AnyView(PMCode(version.type))),
          PMDescriptionListItem(
            term: words.taken, detail: AnyView(PMText(Format.day(picture.takenAt)))),
          PMDescriptionListItem(
            term: words.added, detail: AnyView(PMText(Format.day(picture.addedAt)))),
          PMDescriptionListItem(term: words.by, detail: AnyView(PMText(app.name(picture.addedBy)))),
          PMDescriptionListItem(
            term: words.album, detail: AnyView(PMText(album?.name ?? words.noAlbum))),
        ])
      }
      PMCard(title: words.palette) {
        if version.palette.isEmpty {
          PMText(words.noPalette, size: .sm, tone: .secondary)
        } else {
          PMStack(gap: .s3) {
            PMText(words.paletteAbout, size: .sm, tone: .secondary)
            ForEach(version.palette, id: \.self) { colour in
              Swatch(colour: colour)
            }
          }
        }
      }
      if !covers.isEmpty {
        PMCard(title: words.usedBy) {
          PMStack(gap: .s2, align: .start) {
            ForEach(covers) { episode in
              PMButton(
                label: words.episode(episode.number, episode.title), appearance: .ghostAccent,
                size: .sm, onClick: { app.router.open(.episode(episode.id)) })
            }
          }
        }
      }
    }
  }

  @ViewBuilder
  private func versions(_ picture: Picture) -> some View {
    let words = Words.Photo.self
    let count = picture.versions.count
    let current = picture.current
    if count < 2 {
      PMEmptyState(
        title: words.onlyTitle, icon: .duplicate, headingLevel: .headingLevel3,
        description: words.onlyBody,
        action: {
          if !picture.isDeleted && !picture.isLost {
            PMButton(
              label: words.onlyAction, appearance: .softAccent,
              onClick: { edit(picture, ratio: nil) })
          }
        })
    } else {
      let before = picture.versions[count - 2]
      PMStack(gap: .s5) {
        PMStack(gap: .s3) {
          PMText(current.note, tone: .secondary)
          PMSegmentedControl(
            options: [
              PMSegmentedControlOption(value: "before", label: words.before),
              PMSegmentedControlOption(value: "after", label: words.after),
              PMSegmentedControlOption(value: "both", label: words.both),
            ],
            label: words.compare, value: compare, onChange: { compare = $0 }, size: .sm)
        }
        switch compare {
        case "before": frame(picture, before, words.beforeOf(count - 1))
        case "after": frame(picture, current, words.afterOf(count))
        default:
          PMGrid(columns: .columns2, gap: .s4) {
            frame(picture, before, words.beforeOf(count - 1))
            frame(picture, current, words.afterOf(count))
          }
        }
        PMList(label: words.everyVersion) {
          ForEach(Array(picture.versions.enumerated().reversed()), id: \.element.id) {
            index, version in
            PMList.Item(
              title: words.version(index + 1), description: version.note,
              meta: words.versionLine(
                app.firstName(version.by), Format.day(version.at), Format.bytes(version.bytes)),
              trailing: {
                if version.id == current.id {
                  PMBadge(words.current, tone: .accent)
                } else {
                  PMButton(
                    label: words.restoreOf(index + 1), appearance: .ghostNeutral, size: .sm,
                    icon: .undo, iconOnly: true, disabled: picture.isDeleted,
                    onClick: { app.restoreVersion(picture.id, version.id) })
                }
              })
          }
        }
      }
    }
  }

  private func frame(_ picture: Picture, _ version: Version, _ caption: String) -> some View {
    PMStack(gap: .s2) {
      PMImage(
        src: app.media.src(of: version), alt: caption,
        aspectRatio: max(4.0 / 3, Double(version.width) / Double(max(1, version.height))),
        fit: .contain)
      PMText(
        "\(caption) · \(Format.size(version.width, version.height))", size: .sm, tone: .secondary)
    }
  }
}

/// One colour a picture holds: a flat square of it, its hex, and a control that copies the hex.
struct Swatch: View {
  let colour: String

  var body: some View {
    PMInline(gap: .s2, align: .center) {
      PMImage(src: Media.swatch(colour), alt: "", width: 24, height: 24)
      PMCode(colour)
      PMCopyButton(
        value: colour, label: Words.Library.copyColour(colour), copiedLabel: Words.Library.copied,
        size: .sm)
    }
  }
}
