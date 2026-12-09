// The editor for one picture, in a sheet: a crop shape, then ImageEditor's
// own framing by drag and pinch, a quarter turn, a mirror and a reset. What it
// exports is measured for its size and its palette and kept on the phone, as
// a new version of the picture or as a copy beside it. A drawing seeded with
// the demo is drawn to pixels first, because the editor opens pixels.

import PolymorphUI
import SwiftUI

struct EditScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  let copy: Bool
  let ratio: Ratio?
  @State private var chosen: Ratio?
  @State private var saveAs: String?
  @State private var size: Int?
  @State private var failed = false
  @State private var src: String?

  var body: some View {
    let words = Words.Editor.self
    if let picture = app.picture(id) {
      if picture.isDeleted || picture.isLost {
        MissingPage(
          title: picture.isDeleted ? words.deletedTitle : words.lostTitle,
          body: picture.isDeleted ? words.deletedBody : words.lostBody,
          action: words.toPicture, onAction: { app.router.sheet = nil })
      } else {
        editor(picture)
      }
    } else {
      MissingPage(
        title: Words.Photo.missingTitle, body: Words.Photo.missingBody,
        action: Words.Photo.openLibrary,
        onAction: {
          app.router.sheet = nil
          app.router.show(.library)
        })
    }
  }

  private func editor(_ picture: Picture) -> some View {
    let words = Words.Editor.self
    let version = picture.current
    let crop = chosen ?? ratio ?? app.prefs.ratio
    let mode = saveAs ?? (copy ? "copy" : "version")
    let edge = size ?? app.prefs.exportSize
    return PMDetailPage(
      loadStatus: src == nil ? .loading : .ready,
      title: words.title(picture.name),
      aside: {
        PMStack(gap: .s4) {
          PMCard {
            PMStack(gap: .s5) {
              PMChoiceCard(
                options: [
                  PMChoiceCardOption(
                    value: "version", label: words.version, description: words.versionAbout),
                  PMChoiceCardOption(
                    value: "copy", label: words.copy, description: words.copyAbout),
                ],
                label: words.saveAs, value: mode, onChange: { saveAs = $0 }, columns: .columns1)
              PMFormField(label: words.size, description: words.sizeHelp) {
                PMSelect(
                  options: [1080, 1600, 2400].map { option(String($0), Words.Settings.pixels($0)) },
                  value: String(edge), onChange: { size = $0.flatMap { Int($0) } })
              }
            }
          }
          PMCard {
            PMCollapsible(label: words.guide, defaultOpen: true) {
              PMStack(gap: .s3) {
                PMText(words.guideBody, size: .sm, tone: .secondary)
                PMText(words.straighten, size: .sm, tone: .secondary)
              }
            }
          }
        }
      }
    ) {
      PMStack(gap: .s5) {
        if failed {
          PMAlert(words.failed, tone: .danger, onDismiss: { failed = false })
        }
        PMFormField(label: words.crop, description: words.cropHelp) {
          PMSelect(
            options: Ratio.allCases.map { option($0.rawValue, words.ratios[$0] ?? $0.rawValue) },
            value: crop.rawValue,
            onChange: { value in if let value { chosen = Ratio(rawValue: value) } })
        }
        PMImageEditor(
          onConfirm: { data in save(picture, data, crop: crop, asCopy: mode == "copy") },
          src: src,
          aspectRatio: crop.value ?? Double(version.width) / Double(max(1, version.height)),
          flip: true, reset: true, grid: true, exportSize: Double(edge),
          exportType: version.type == "image/jpeg" ? .imageJpeg : .imagePng,
          onCancel: { app.router.sheet = nil },
          messages: PMImageEditorMessages(
            title: words.dropTitle, browse: words.browse, rotate: words.rotate, flip: words.flip,
            reset: words.reset, zoom: words.zoom, cancel: words.cancel,
            confirm: mode == "copy" ? words.confirmCopy : words.confirmVersion, alt: words.alt,
            stage: words.stage, loadError: words.loadError))
      }
    }
    .task(id: version.id) {
      src = app.media.editable(version)?.absoluteString ?? ""
    }
  }

  private func save(_ picture: Picture, _ data: Data, crop: Ratio, asCopy: Bool) {
    failed = false
    guard case .success(let read) = ReadPicture.read(data) else {
      failed = true
      return
    }
    let blob = app.newId("edit")
    guard app.media.keep(data, as: blob) else {
      failed = true
      return
    }
    let words = Words.Editor.self
    let version = Version(
      id: app.newId("\(picture.id)-e"), source: .blob(blob), width: read.width,
      height: read.height, bytes: data.count, type: read.type, palette: read.palette, at: app.now,
      by: app.meId,
      note: crop == .free ? words.reframed : words.cropped(crop.rawValue))
    if asCopy {
      if let made = app.addCopy(of: picture.id, version) {
        app.router.sheet = nil
        let router = app.router
        if router.stack(router.tab).last == .photo(picture.id) {
          router.replace(with: .photo(made))
        } else {
          router.open(.photo(made))
        }
      }
    } else {
      app.addVersion(picture.id, version)
      app.router.sheet = nil
    }
  }
}
