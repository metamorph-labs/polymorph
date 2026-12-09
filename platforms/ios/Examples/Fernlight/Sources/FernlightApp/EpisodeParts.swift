// The parts of an episode under its Tabs: the chapters, the show notes with
// their files, the transcript, and the takes with the recorder. The chapter
// and the line being heard are marked as the episode plays. A press on one
// does not move the player there: AudioPlayer on iOS takes no position from
// the app.

import PolymorphUI
import SwiftUI

// MARK: - Chapters

struct ChaptersPart: View {
  @Environment(AppModel.self) private var app
  let episode: Episode
  let hearing: Hearing
  let total: Double
  @State private var form = false
  @State private var editing: Chapter?

  var body: some View {
    let words = Words.Chapters.self
    let chapters = episode.chapters.sorted { $0.start < $1.start }
    let playing =
      total > 0 && hearing.started ? Show.chapter(at: hearing.seconds, in: chapters)?.id : nil
    let covered = chapters.reduce(0) { $0 + $1.duration }
    PMStack(gap: .s4) {
      if chapters.isEmpty {
        PMEmptyState(
          title: words.emptyTitle, icon: .listBulleted, headingLevel: .headingLevel3, description: words.emptyBody,
          action: { add })
      } else {
        PMText(words.hint, size: .sm, tone: .secondary)
        PMList(label: words.list) {
          ForEach(chapters) { chapter in
            PMList.Item(
              title: chapter.title,
              description: words.at(Format.clock(chapter.start), Format.length(chapter.duration)),
              meta: playing == chapter.id ? words.playing : nil, current: playing == chapter.id,
              trailing: {
                PMInline(gap: .s1) {
                  PMButton(
                    label: words.edit(chapter.title), appearance: .ghostNeutral, size: .sm,
                    icon: .edit, iconOnly: true,
                    onClick: {
                      editing = chapter
                      form = true
                    })
                  PMButton(
                    label: words.remove(chapter.title), appearance: .ghostNeutral, size: .sm,
                    icon: .delete, iconOnly: true,
                    onClick: {
                      app.patchEpisodeUndoably(episode.id) { held in
                        held.chapters.removeAll { $0.id == chapter.id }
                      }
                      app.say(words.removed(chapter.title), undoable: true)
                    })
                }
              })
          }
        }
        PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
          if total > 0 {
            PMText(
              words.covered(Format.length(covered), Format.length(total)), size: .sm,
              tone: .secondary)
          }
          add
        }
      }
      ChapterDrawer(
        open: $form, chapter: editing,
        others: episode.chapters.filter { $0.id != editing?.id }, total: total,
        onSave: { next in
          app.patchEpisode(episode.id) { held in
            held.chapters = (held.chapters.filter { $0.id != next.id } + [next])
              .sorted { $0.start < $1.start }
          }
          app.say(words.saved)
        })
    }
  }

  private var add: some View {
    PMButton(
      label: Words.Chapters.add, appearance: .softAccent, icon: .add,
      onClick: {
        editing = nil
        form = true
      })
  }
}

/// A chapter's title, start and length, in a Drawer: a sheet on a phone.
struct ChapterDrawer: View {
  @Environment(AppModel.self) private var app
  @Binding var open: Bool
  let chapter: Chapter?
  let others: [Chapter]
  let total: Double
  let onSave: (Chapter) -> Void
  @State private var title = ""
  @State private var start: Double?
  @State private var duration: Double?
  @State private var tried = false

  var body: some View {
    let words = Words.Chapters.self
    let next = Chapter(
      id: chapter?.id ?? "", title: title.trimmingCharacters(in: .whitespaces), start: start ?? 0,
      duration: duration ?? 0)
    let fault = Show.fault(next, among: others, total: total)
    let shown = tried ? fault : nil
    PMDrawer(
      title: chapter == nil ? words.addTitle : words.editTitle, side: .bottom, open: open,
      onOpenChange: { open = $0 },
      description: total > 0 ? words.about(Format.length(total)) : words.aboutNoAudio,
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(label: words.cancel, appearance: .ghostNeutral, onClick: { open = false })
          PMButton(
            label: chapter == nil ? words.addConfirm : words.save,
            onClick: {
              tried = true
              guard fault == nil else { return }
              var made = next
              if made.id.isEmpty { made.id = app.newId("chapter") }
              onSave(made)
              open = false
            })
        }
      }, closeLabel: words.close
    ) {
      PMStack(gap: .s5) {
        PMFormField(
          label: words.name, error: shown == .title ? words.faults[.title] : nil, required: true
        ) {
          PMInput(
            value: title, onChange: { title = $0 }, placeholder: words.namePlaceholder,
            maxLength: 60)
        }
        PMFormField(
          label: words.start, description: words.startHelp,
          error: shown == .overlap ? words.faults[.overlap] : nil
        ) {
          PMDurationInput(
            value: start, onChange: { start = $0 }, units: [.minutes, .seconds], min: 0,
            messages: PMDurationInputMessages(empty: words.empty))
        }
        PMFormField(
          label: words.length, description: words.lengthHelp,
          error: shown == .length || shown == .pastEnd ? words.faults[shown!] : nil
        ) {
          PMDurationInput(
            value: duration, onChange: { duration = $0 }, units: [.minutes, .seconds], min: 0,
            messages: PMDurationInputMessages(empty: words.empty))
        }
      }
    }
    .onChange(of: open) { _, next in
      guard next else { return }
      title = chapter?.title ?? ""
      start = chapter?.start ?? Show.afterChapters(others)
      duration = chapter?.duration ?? 5
      tried = false
    }
  }
}

// MARK: - Notes

struct NotesPart: View {
  @Environment(AppModel.self) private var app
  let episode: Episode
  @State private var editing = false
  @State private var draft = ""
  @State private var reading: [PMFileUploadItem] = []

  /// The largest file an episode takes, in bytes.
  static let largest = 5_000_000

  var body: some View {
    let words = Words.Notes.self
    PMStack(gap: .s6) {
      if editing {
        PMStack(gap: .s3) {
          PMFormField(label: words.label, description: words.help) {
            PMTextarea(
              rows: 8, value: draft, onChange: { draft = $0 }, placeholder: words.placeholder,
              autosize: true)
          }
          PMInline(gap: .s3, wrap: true) {
            PMButton(
              label: words.save, icon: .confirm,
              onClick: {
                let notes = Markup.read(draft)
                app.patchEpisode(episode.id) { $0.notes = notes }
                editing = false
                app.say(words.saved)
              })
            PMButton(label: words.cancel, appearance: .ghostNeutral, onClick: { editing = false })
          }
        }
      } else if Markup.isEmpty(episode.notes) {
        PMEmptyState(
          title: words.emptyTitle, icon: .document, headingLevel: .headingLevel3,
          description: words.emptyBody,
          action: {
            PMButton(label: words.write, appearance: .softAccent, icon: .edit, onClick: edit)
          })
      } else {
        PMStack(gap: .s4, align: .start) {
          PMRichTextContent(
            value: episode.notes, headingLevel: .headingLevel3, onNavigate: { app.router.go($0) })
          PMButton(label: words.edit, appearance: .outlineNeutral, icon: .edit, onClick: edit)
        }
      }
      PMStack(gap: .s3) {
        PMHeading(words.files, level: .level3, size: .md)
        PMText(words.filesAbout, size: .sm, tone: .secondary)
        if episode.files.isEmpty {
          PMText(words.noFiles, size: .sm, tone: .secondary)
        } else {
          PMInline(gap: .s2, wrap: true) {
            ForEach(episode.files) { file in
              PMAttachmentChip(
                name: file.name, size: Double(file.bytes),
                onRemove: {
                  app.patchEpisodeUndoably(episode.id) { held in
                    held.files.removeAll { $0.id == file.id }
                  }
                  app.say(words.removed(file.name), undoable: true)
                }, removeLabel: words.removeFile(file.name))
            }
          }
        }
        PMFileUpload(
          onRetry: { id in reading.removeAll { $0.id == id } },
          onFilesAdd: { files in files.forEach(attach) },
          onReject: { rejected in
            for rejection in rejected {
              reading.append(
                PMFileUploadItem(
                  id: app.newId("file"), name: rejection.file.name, size: rejection.file.size,
                  status: .error, message: words.tooBig(Format.bytes(Int(rejection.file.size)))))
            }
          },
          onRemove: { id in reading.removeAll { $0.id == id } },
          files: reading, maxSize: Double(Self.largest), title: words.attachTitle,
          hint: words.attachHint,
          messages: PMFileUploadMessages(
            retry: words.retry, remove: words.removeFile, progress: words.progress,
            announcement: { item in
              item.status == .error
                ? words.refused(item.name, item.message ?? "") : words.attached(item.name)
            },
            formatSize: { Format.bytes(Int($0)) }),
          ariaLabel: words.attach)
      }
    }
  }

  private func edit() {
    draft = Markup.text(episode.notes)
    editing = true
  }

  private func attach(_ file: PMFile) {
    let id = app.newId("file")
    reading.append(PMFileUploadItem(id: id, name: file.name, size: file.size, status: .uploading))
    let url = file.url
    Task {
      let data = await Task.detached { () -> Data? in
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        return try? Data(contentsOf: url)
      }.value
      if let data, app.media.keep(data, as: id) {
        reading.removeAll { $0.id == id }
        app.patchEpisode(episode.id) {
          $0.files.append(Attachment(id: id, name: file.name, bytes: data.count))
        }
        app.say(Words.Notes.attached(file.name))
      } else if let index = reading.firstIndex(where: { $0.id == id }) {
        reading[index].status = .error
        reading[index].message = Words.Notes.unreadable
      }
    }
  }
}

// MARK: - Transcript

struct TranscriptPart: View {
  @Environment(AppModel.self) private var app
  let episode: Episode
  let hearing: Hearing
  let total: Double
  @State private var mode = "read"

  var body: some View {
    let words = Words.Transcript.self
    let lines = episode.transcript.sorted { $0.start < $1.start }
    let spoken = total > 0 && hearing.started ? Show.line(at: hearing.seconds, in: lines)?.id : nil
    if lines.isEmpty {
      PMEmptyState(
        title: words.emptyTitle, icon: .comment, headingLevel: .headingLevel3, description: words.emptyBody
      )
    } else {
      ScrollViewReader { reader in
        PMStack(gap: .s4) {
          PMStack(gap: .s3) {
            PMSegmentedControl(
              options: [
                PMSegmentedControlOption(value: "read", label: words.read),
                PMSegmentedControlOption(value: "edit", label: words.edit),
              ],
              label: words.mode, value: mode, onChange: { mode = $0 }, size: .sm)
            PMSwitch(
              label: words.follow, checked: app.prefs.follow,
              onCheckedChange: { next in app.setPrefs { $0.follow = next } })
          }
          if mode == "read" {
            PMStack(gap: .s3) {
              PMText(words.hint, size: .sm, tone: .secondary)
              PMList(label: words.label) {
                ForEach(lines) { line in
                  PMList.Item(
                    title: line.text,
                    description: words.line(line.speaker, Format.clock(line.start)),
                    meta: spoken == line.id ? words.speaking : nil, current: spoken == line.id
                  )
                  .id(line.id)
                }
              }
            }
          } else {
            PMStack(gap: .s4) {
              ForEach(lines) { line in
                let label = words.lineLabel(line.speaker, Format.clock(line.start))
                PMFormField(label: label) {
                  PMInlineEdit(
                    value: line.text,
                    onCommit: { text in
                      app.patchEpisode(episode.id) { held in
                        if let index = held.transcript.firstIndex(where: { $0.id == line.id }) {
                          held.transcript[index].text = text.trimmingCharacters(in: .whitespaces)
                        }
                      }
                      app.say(words.saved)
                    },
                    label: label, required: true, maxLength: 240,
                    messages: PMInlineEditMessages(
                      edit: words.editLine, save: words.save, cancel: words.cancel))
                }
              }
            }
          }
        }
        .onChange(of: spoken) { _, next in
          guard let next, app.prefs.follow, hearing.playing, mode == "read" else { return }
          reader.scrollTo(next, anchor: .center)
        }
      }
    }
  }
}

// MARK: - Takes

struct TakesPart: View {
  @Environment(AppModel.self) private var app
  let episode: Episode
  @State private var recorder: Recorder?
  @State private var trimming: Take?
  @State private var trimOpen = false

  var body: some View {
    let words = Words.Takes.self
    let recorder = recorder ?? Recorder(saved: { _, _ in })
    PMStack(gap: .s6) {
      PMCard(title: words.recordTitle, headingLevel: .headingLevel3) {
        PMStack(gap: .s4) {
          PMText(words.recordAbout, size: .sm, tone: .secondary)
          if let fault = recorder.fault {
            PMAlert(
              fault == .denied ? words.deniedBody : words.failedBody,
              tone: fault == .failed ? .danger : .warning,
              title: fault == .denied ? words.deniedTitle : words.failedTitle,
              onDismiss: { recorder.fault = nil }, dismissLabel: words.dismiss)
          }
          PMInline(gap: .s4, align: .center, wrap: true) {
            PMRecordButton(
              label: words.start, stopLabel: words.stop, recording: recorder.status == .recording,
              elapsed: recorder.elapsed, level: recorder.level, locale: "en-GB",
              onStart: { recorder.start() }, onStop: { recorder.stop() },
              disabled: recorder.status == .asking || recorder.status == .saving)
            PMText(status(recorder), size: .sm, tone: .secondary)
          }
        }
      }
      PMStack(gap: .s3) {
        PMHeading(words.list, level: .level3, size: .md)
        if episode.takes.isEmpty {
          PMEmptyState(
            title: words.emptyTitle, icon: .record, headingLevel: .headingLevel4,
            description: words.emptyBody)
        } else {
          ForEach(episode.takes.reversed()) { take in
            TakeCard(
              episode: episode, take: take,
              onTrim: {
                trimming = take
                trimOpen = true
              })
          }
        }
      }
      if let trimming {
        TrimDrawer(
          open: $trimOpen, take: episode.takes.first { $0.id == trimming.id } ?? trimming,
          onSave: { trim in
            app.patchTake(episode.id, trimming.id) { $0.trim = trim }
            app.say(
              trim.map { Words.Takes.trimmedTo(Format.length($0.end - $0.start)) }
                ?? Words.Takes.wasReset)
          })
      }
    }
    .onAppear {
      if self.recorder == nil {
        let id = episode.id
        self.recorder = Recorder(saved: { [app] data, seconds in
          app.addTake(to: id, file: data, seconds: seconds)
        })
      }
    }
  }

  private func status(_ recorder: Recorder) -> String {
    let words = Words.Takes.self
    switch recorder.status {
    case .asking: return words.asking
    case .recording: return words.recording
    case .saving: return words.saving
    case .idle: return recorder.full ? words.limit : words.idle
    }
  }
}

/// One take: its name to rename in place, what it is, who recorded it, its
/// player, and what can be done with it.
struct TakeCard: View {
  @Environment(AppModel.self) private var app
  let episode: Episode
  let take: Take
  let onTrim: () -> Void
  @State private var src: String?

  var body: some View {
    let words = Words.Takes.self
    let chosen = episode.audioTakeId == take.id
    PMCard(as: .article) {
      PMStack(gap: .s4) {
        PMInlineEdit(
          value: take.name,
          onCommit: { name in
            app.patchTake(episode.id, take.id) {
              $0.name = name.trimmingCharacters(in: .whitespaces)
            }
            app.say(words.renamed)
          },
          label: words.renameLabel, required: true, maxLength: 40,
          messages: PMInlineEditMessages(
            edit: words.renameEdit, save: words.renameSave, cancel: words.cancel))
        PMInline(gap: .s2, align: .center, wrap: true) {
          if chosen { PMBadge(words.isAudio, tone: .accent) }
          if take.trim != nil { PMBadge(words.trimmed, variant: .outline) }
          PMText(
            "\(words.by(app.name(take.by))) · \(Format.dayTime(take.at)) · \(Format.length(take.seconds))",
            size: .sm, tone: .secondary)
        }
        if let src {
          if src.isEmpty {
            PMAlert(Words.Episode.failed, tone: .warning)
          } else {
            PMAudioPlayer(
              src: src, label: words.player(take.name), duration: take.seconds,
              messages: PMAudioPlayerMessages(
                play: Words.Episode.play, pause: Words.Episode.pause,
                scrubber: Words.Episode.scrubber, position: Words.Episode.position,
                failed: Words.Episode.failed))
          }
        } else {
          PMInline(gap: .s2, align: .center) {
            PMSpinner(label: words.preparing)
            PMText(words.preparing, size: .sm, tone: .secondary)
          }
        }
        PMInline(gap: .s2, align: .center, wrap: true) {
          PMButton(
            label: words.use, appearance: .softAccent, size: .sm, disabled: chosen,
            onClick: { app.useTake(episode.id, take.id) })
          PMButton(
            label: words.trim, appearance: .outlineNeutral, size: .sm, icon: .time, onClick: onTrim)
          PMMenu(
            trigger: {
              PMButton(
                label: words.more(take.name), appearance: .ghostNeutral, size: .sm,
                icon: .overflow, iconOnly: true)
            },
            items: [
              .item(
                PMMenuItemEntry(
                  label: words.delete, icon: .delete, tone: .danger,
                  onSelect: { app.deleteTake(episode.id, take.id) }))
            ], align: .end)
        }
      }
    }
    .task(id: take) {
      src = nil
      let media = app.media
      let made = take
      let url = await Task.detached { media.sound(of: made) }.value
      src = url?.absoluteString ?? ""
    }
  }
}

/// The part of a take to keep, by a two-ended Slider or by typing each end.
struct TrimDrawer: View {
  @Binding var open: Bool
  let take: Take
  let onSave: (Trim?) -> Void
  @State private var start = 0.0
  @State private var end = 1.0

  var body: some View {
    let words = Words.Takes.self
    let whole = max(1, take.sound.seconds.rounded(.down))
    PMDrawer(
      title: words.trimTitle(take.name), side: .bottom, open: open, onOpenChange: { open = $0 },
      description: words.trimAbout(Format.length(take.sound.seconds)),
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(label: words.cancel, appearance: .ghostNeutral, onClick: { open = false })
          PMButton(
            label: words.keepAll, appearance: .outlineNeutral, disabled: take.trim == nil,
            onClick: {
              onSave(nil)
              open = false
            })
          PMButton(
            label: words.saveTrim,
            onClick: {
              onSave(start == 0 && end == whole ? nil : Trim(start: start, end: end))
              open = false
            })
        }
      }
    ) {
      PMStack(gap: .s5) {
        PMFormField(label: words.range) {
          PMSlider(
            value: (start, end), onChange: { set($0.0, $0.1, whole) }, min: 0, max: whole, step: 1,
            showValue: true, formatValue: { Format.clock($0) })
        }
        PMFormField(label: words.from) {
          PMDurationInput(
            value: start, onChange: { set($0 ?? 0, end, whole) }, units: [.minutes, .seconds],
            min: 0, max: whole - 1, messages: PMDurationInputMessages(empty: Words.Chapters.empty))
        }
        PMFormField(label: words.to) {
          PMDurationInput(
            value: end, onChange: { set(start, $0 ?? whole, whole) }, units: [.minutes, .seconds],
            min: 1, max: whole, messages: PMDurationInputMessages(empty: Words.Chapters.empty))
        }
        PMText(words.kept(Format.length(end - start)), tone: .secondary)
      }
    }
    .onChange(of: open) { _, next in
      if next { set(take.trim?.start ?? 0, take.trim?.end ?? whole, whole) }
    }
    .onAppear { if open { set(take.trim?.start ?? 0, take.trim?.end ?? whole, whole) } }
  }

  private func set(_ from: Double, _ to: Double, _ whole: Double) {
    let held = Show.clampTrim(start: from, end: to, seconds: whole)
    start = held.start
    end = held.end
  }
}
