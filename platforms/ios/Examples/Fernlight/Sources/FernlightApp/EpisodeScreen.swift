// One episode of Tideline Postcards: its title and summary to edit in place,
// its state, its player, and five parts in Tabs: the chapters, the show notes,
// the transcript, the takes, and the release with its checklist. The web
// app keeps the release in its aside; a phone's aside is under the whole page,
// so the release is a part of its own here. The cover and who is on the
// episode stay in the aside. Scheduling, publishing and deleting can be undone.

import PolymorphUI
import SwiftUI

/// Where the episode's player is, shared by the parts that mark what is heard.
struct Hearing: Equatable {
  var seconds = 0.0
  var playing = false
  /// Whether anything has been heard, so the first chapter is not marked before play.
  var started: Bool { playing || seconds > 0 }
}

struct EpisodeScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  let part: EpisodePart
  @State private var tab: String?
  @State private var hearing = Hearing()
  @State private var scheduling = false
  @State private var deleting = false
  @State private var covering = false
  @State private var casting = false

  var body: some View {
    if let episode = app.episode(id) {
      page(episode)
    } else {
      MissingPage(
        title: Words.Episode.missingTitle, body: Words.Episode.missingBody,
        action: Words.Episode.openEpisodes, onAction: { app.router.show(.episodes) })
    }
  }

  private func page(_ episode: Episode) -> some View {
    let words = Words.Episode.self
    let total = episode.seconds
    let shownTab = tab ?? part.rawValue
    return PMDetailPage(
      loadStatus: app.shown("episode", .ready),
      onRetry: { app.retry() },
      title: episode.title,
      titleEdit: {
        PMInlineEdit(
          value: episode.title,
          onCommit: { title in
            app.patchEpisode(episode.id) { $0.title = title.trimmingCharacters(in: .whitespaces) }
          },
          label: words.titleLabel, required: true, maxLength: 80,
          messages: PMInlineEditMessages(
            edit: words.renameEdit, save: words.renameSave, cancel: words.cancelEdit))
      },
      meta: {
        PMInline(gap: .s3, align: .center, wrap: true) {
          StateBadge(state: episode.state)
          PMText(words.number(episode.number), size: .sm, tone: .secondary)
          PMText(app.name(episode.hostId), size: .sm, tone: .secondary)
          if total > 0 {
            PMText(words.length(Format.length(total)), size: .sm, tone: .secondary)
          }
          PMText(
            "\(words.updated) \(Format.dayTime(episode.updatedAt))", size: .sm, tone: .secondary)
        }
      },
      actions: { actions(episode) },
      aside: { aside(episode) }
    ) {
      PMStack(gap: .s6) {
        PMFormField(label: words.summaryLabel) {
          PMInlineEdit(
            value: episode.summary,
            onCommit: { summary in
              app.patchEpisode(episode.id) {
                $0.summary = summary.trimmingCharacters(in: .whitespaces)
              }
            },
            label: words.summaryLabel, placeholder: words.summaryPlaceholder, maxLength: 200,
            messages: PMInlineEditMessages(
              edit: words.summaryEdit, save: words.save, cancel: words.cancelEdit))
        }
        PMCard(title: words.audio) {
          Listen(episode: episode, hearing: $hearing, onTakes: { tab = EpisodePart.takes.rawValue })
        }
        PMTabs(
          tabs: [
            PMTabDescriptor(
              value: "chapters", label: words.chapters, count: Double(episode.chapters.count)),
            PMTabDescriptor(value: "notes", label: words.notes),
            PMTabDescriptor(value: "transcript", label: words.transcript),
            PMTabDescriptor(value: "takes", label: words.takes, count: Double(episode.takes.count)),
            PMTabDescriptor(value: "release", label: words.release),
          ],
          value: shownTab, onChange: { tab = $0 }
        ) {
          PMTabs.Content(value: "chapters") {
            ChaptersPart(episode: episode, hearing: hearing, total: total)
          }
          PMTabs.Content(value: "notes") { NotesPart(episode: episode) }
          PMTabs.Content(value: "transcript") {
            TranscriptPart(episode: episode, hearing: hearing, total: total)
          }
          PMTabs.Content(value: "takes") { TakesPart(episode: episode) }
          PMTabs.Content(value: "release") {
            ReleasePart(episode: episode, onSchedule: { scheduling = true })
          }
        }
        ScheduleDialog(episode: episode, open: $scheduling)
        CoverDialog(episode: episode, open: $covering)
        PeopleDialog(episode: episode, open: $casting)
        PMConfirmDialog(
          title: words.removeTitle(episode.title), confirmLabel: words.removeConfirm,
          onConfirm: {
            deleting = false
            app.router.back()
            app.deleteEpisode(episode.id)
          },
          description: episode.state == .published
            ? "\(words.removeBody) \(words.removePublished)" : words.removeBody,
          tone: .danger, cancelLabel: words.removeCancel, open: deleting,
          onOpenChange: { deleting = $0 })
      }
    }
    .task { await app.visit("episode") }
  }

  // MARK: Parts

  @ViewBuilder
  private func actions(_ episode: Episode) -> some View {
    let release = Words.Release.self
    let blocked = Show.blocker(episode) != nil
    let publish = PMMenuEntry.item(
      PMMenuItemEntry(
        label: release.publish, icon: .send, disabled: blocked,
        onSelect: { app.publish(episode.id) }))
    let draft = PMMenuEntry.item(
      PMMenuItemEntry(
        label: release.unpublish, icon: .undo, onSelect: { app.unpublish(episode.id) }))
    PMInline(gap: .s2, align: .center, wrap: true) {
      if episode.state != .published {
        PMSplitButton(
          label: episode.state == .scheduled ? release.reschedule : release.schedule,
          entries: episode.state == .scheduled ? [publish, draft] : [publish],
          menuLabel: release.menu, onClick: { scheduling = true }, icon: .calendar,
          disabled: blocked)
      }
      PMMenu(
        trigger: {
          PMButton(
            label: Words.Episode.more, appearance: .ghostNeutral, icon: .overflow, iconOnly: true)
        },
        items: [
          .item(
            PMMenuItemEntry(
              label: Words.Episode.duplicate, icon: .duplicate,
              onSelect: {
                if let made = app.duplicate(episode.id) { app.router.replace(with: .episode(made)) }
              }))
        ] + (episode.state == .published ? [draft] : []) + [
          .separator,
          .item(
            PMMenuItemEntry(
              label: Words.Episode.delete, icon: .delete, tone: .danger,
              onSelect: { deleting = true })),
        ], align: .end)
    }
  }

  private func aside(_ episode: Episode) -> some View {
    let words = Words.Episode.self
    let cover = app.picture(episode.coverId)
    return PMStack(gap: .s4) {
      PMCard(title: words.cover) {
        PMStack(gap: .s3, align: .start) {
          if let cover {
            PMImage(
              src: app.src(cover), alt: cover.alt.isEmpty ? cover.name : cover.alt, aspectRatio: 1,
              fit: .cover, onClick: { app.router.open(.photo(cover.id)) })
            PMText(cover.name)
          } else {
            PMText(words.noCover, size: .sm, tone: .secondary)
          }
          PMInline(gap: .s2, wrap: true) {
            PMButton(
              label: cover == nil ? words.chooseCover : words.changeCover,
              appearance: .outlineNeutral, size: .sm, onClick: { covering = true })
            if cover != nil {
              PMButton(
                label: words.removeCover, appearance: .ghostNeutral, size: .sm,
                onClick: { app.patchEpisode(episode.id) { $0.coverId = nil } })
            }
          }
        }
      }
      PMCard(title: words.people) {
        PMStack(gap: .s3, align: .start) {
          PMDescriptionList(items: [
            PMDescriptionListItem(
              term: words.host,
              detail: AnyView(
                PMInline(gap: .s2, align: .center) {
                  PMAvatar(name: app.name(episode.hostId), size: .sm)
                  PMText(app.name(episode.hostId))
                })),
            PMDescriptionListItem(
              term: words.guests,
              detail: AnyView(
                PMText(
                  episode.guests.isEmpty ? words.noGuests : episode.guests.joined(separator: ", ")))
            ),
          ])
          PMButton(
            label: words.changePeople, appearance: .outlineNeutral, size: .sm,
            onClick: { casting = true })
        }
      }
    }
  }
}

/// An episode's state as a Badge, in the tone the list uses.
struct StateBadge: View {
  let state: EpisodeState

  var body: some View {
    PMBadge(
      Words.Episodes.states[state],
      tone: state == .published ? .success : state == .scheduled ? .info : .neutral)
  }
}

// MARK: - The player

/// The episode's player, or what stands in its place: an empty state with no
/// audio, a spinner while the sound is made, and the seeded failure with its retry.
struct Listen: View {
  @Environment(AppModel.self) private var app
  let episode: Episode
  @Binding var hearing: Hearing
  let onTakes: () -> Void
  @State private var src: String?

  var body: some View {
    let words = Words.Episode.self
    if let take = episode.audio {
      if app.failsFirst(episode.id) {
        PMAlert(
          words.failedBody, tone: .danger, title: words.failedTitle,
          action: {
            PMButton(
              label: words.retry, appearance: .softAccent, size: .sm, icon: .refresh,
              onClick: { app.failed(episode.id) })
          })
      } else if let src, !src.isEmpty {
        PMStack(gap: .s3) {
          PMAudioPlayer(
            src: src, label: words.playerLabel(episode.title), duration: take.seconds,
            messages: PMAudioPlayerMessages(
              play: words.play, pause: words.pause, scrubber: words.scrubber,
              position: words.position, failed: words.failed),
            onPlay: { hearing.playing = true },
            onEnded: { hearing.playing = false },
            onPositionChange: { hearing.seconds = $0 })
          PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
            PMText(words.from(take.name), size: .sm, tone: .secondary)
            if hearing.started,
              let chapter = Show.chapter(at: hearing.seconds, in: episode.chapters)
            {
              PMText(words.nowChapter(chapter.title), size: .sm, tone: .secondary)
            }
          }
        }
      } else {
        PMInline(gap: .s3, align: .center) {
          PMSpinner(label: words.preparing)
          PMText(words.preparing, tone: .secondary)
        }
        .task(id: take) { await prepare(take) }
      }
    } else {
      PMEmptyState(
        title: words.noneTitle, icon: .record, headingLevel: .headingLevel3, description: words.noneBody,
        action: { PMButton(label: words.noneAction, appearance: .softAccent, onClick: onTakes) })
    }
  }

  /// Makes the take's sound file, after the wait a fetch would take.
  private func prepare(_ take: Take) async {
    let media = app.media
    if app.pace > .zero { try? await Task.sleep(for: app.pace) }
    let url = await Task.detached { media.sound(of: take) }.value
    src = url?.absoluteString ?? ""
  }
}

// MARK: - Release

struct ReleasePart: View {
  @Environment(AppModel.self) private var app
  let episode: Episode
  let onSchedule: () -> Void

  var body: some View {
    let words = Words.Release.self
    let blocker = Show.blocker(episode)
    PMStack(gap: .s5) {
      PMCard(title: words.card) {
        PMStack(gap: .s4, align: .start) {
          PMDescriptionList(items: facts)
          if let blocker, episode.state != .published {
            PMAlert(blocker == .audio ? words.blockedAudio : words.blockedTitle, tone: .info)
          }
          PMInline(gap: .s2, wrap: true) {
            switch episode.state {
            case .draft:
              PMButton(
                label: words.schedule, appearance: .softAccent, icon: .calendar,
                disabled: blocker != nil, onClick: onSchedule)
              PMButton(
                label: words.publish, appearance: .outlineNeutral, icon: .send,
                disabled: blocker != nil, onClick: { app.publish(episode.id) })
            case .scheduled:
              PMButton(
                label: words.reschedule, appearance: .softAccent, icon: .calendar,
                onClick: onSchedule)
              PMButton(
                label: words.publish, appearance: .outlineNeutral, icon: .send,
                disabled: blocker != nil, onClick: { app.publish(episode.id) })
              PMButton(
                label: words.unpublish, appearance: .ghostNeutral, icon: .undo,
                onClick: { app.unpublish(episode.id) })
            case .published:
              PMButton(
                label: words.unpublish, appearance: .outlineNeutral, icon: .undo,
                onClick: { app.unpublish(episode.id) })
            }
          }
        }
      }
      PMCard(title: words.checklist) {
        PMStack(gap: .s4) {
          PMProgress(value: Show.progress(episode), label: words.progress)
          PMText(
            words.done(episode.done.count, ChecklistStep.allCases.count), size: .sm,
            tone: .secondary)
          PMStack(gap: .s2) {
            ForEach(ChecklistStep.allCases, id: \.self) { step in
              PMCheckbox(
                label: words.steps[step],
                checked: episode.done.contains(step) ? .checked : .unchecked,
                onCheckedChange: { checked in
                  app.patchEpisode(episode.id) { held in
                    held.done = ChecklistStep.allCases.filter {
                      $0 == step ? checked == .checked : held.done.contains($0)
                    }
                  }
                })
            }
          }
        }
      }
    }
  }

  private var facts: [PMDescriptionListItem] {
    let words = Words.Release.self
    switch episode.state {
    case .scheduled:
      guard let at = episode.publishAt else { return [] }
      return [
        PMDescriptionListItem(term: words.goesOut, detail: AnyView(PMText(Format.dayTime(at)))),
        PMDescriptionListItem(
          term: words.inTime,
          detail: AnyView(
            PMCountdown(
              until: Format.iso(at), label: words.countdown, largestUnit: .day,
              onEnd: { app.arrive(episode.id) }))),
      ]
    case .published:
      return [
        PMDescriptionListItem(
          term: words.wentOut,
          detail: AnyView(PMText(episode.publishedAt.map(Format.dayTime) ?? ""))),
        PMDescriptionListItem(
          term: words.plays, detail: AnyView(PMText(Format.count(episode.plays)))),
      ]
    case .draft:
      return [
        PMDescriptionListItem(term: words.goesOut, detail: AnyView(PMText(words.notScheduled)))
      ]
    }
  }
}

/// When a scheduled episode goes out: a date and a time, which must not have passed.
struct ScheduleDialog: View {
  @Environment(AppModel.self) private var app
  let episode: Episode
  @Binding var open: Bool
  @State private var date: PMCalendarDate?
  @State private var time: PMTime?
  @State private var tried = false

  var body: some View {
    let words = Words.Release.self
    let at = moment
    let past = at.map { $0 <= app.now } ?? false
    PMDialog(
      title: words.dialogTitle, open: open,
      onOpenChange: { next in
        open = next
      },
      description: words.dialogAbout,
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(label: words.cancel, appearance: .ghostNeutral, onClick: { open = false })
          PMButton(
            label: words.confirm,
            onClick: {
              tried = true
              guard let at, !past else { return }
              app.schedule(episode.id, at: at)
              open = false
            })
        }
      }
    ) {
      PMStack(gap: .s5) {
        PMFormField(
          label: words.date, error: tried && date == nil ? words.dateRequired : nil, required: true
        ) {
          PMDatePicker(
            value: date, onChange: { date = $0 }, minValue: calendarDate(app.now), locale: "en-GB",
            messages: PMDatePickerMessages(
              previousMonth: words.previousMonth, nextMonth: words.nextMonth,
              showCalendar: words.showCalendar, clear: words.clear, chooseDate: words.chooseDate))
        }
        PMFormField(
          label: words.time, description: words.timeHelp,
          error: tried && time == nil ? words.timeRequired : tried && past ? words.past : nil,
          required: true
        ) {
          PMTimeInput(value: time, onChange: { time = $0 }, hourCycle: .hourCycle24, locale: "en-GB")
        }
        if let at, !past {
          PMText(words.preview(Format.dayTime(at)), tone: .secondary)
        }
      }
    }
    .onChange(of: open) { _, next in if next { start() } }
  }

  /// The form starts at the episode's time, or tomorrow at nine.
  private func start() {
    tried = false
    let calendar = Calendar.current
    let base =
      episode.publishAt
      ?? calendar.date(
        bySettingHour: 9, minute: 0, second: 0,
        of: calendar.date(byAdding: .day, value: 1, to: app.now) ?? app.now) ?? app.now
    date = calendarDate(base)
    let parts = calendar.dateComponents([.hour, .minute], from: base)
    time = PMTime(
      hour: Double(parts.hour ?? 9), minute: Double(parts.minute ?? 0), second: 0, millisecond: 0)
  }

  private func calendarDate(_ date: Date) -> PMCalendarDate {
    let parts = Calendar.current.dateComponents([.year, .month, .day], from: date)
    return PMCalendarDate(
      year: Double(parts.year ?? 2026), month: Double(parts.month ?? 1), day: Double(parts.day ?? 1)
    )
  }

  private var moment: Date? {
    guard let date, let time else { return nil }
    return Calendar.current.date(
      from: DateComponents(
        year: Int(date.year), month: Int(date.month), day: Int(date.day), hour: Int(time.hour),
        minute: Int(time.minute)))
  }
}

/// Any picture of the library as the episode's cover.
struct CoverDialog: View {
  @Environment(AppModel.self) private var app
  let episode: Episode
  @Binding var open: Bool
  @State private var coverId: String?

  var body: some View {
    let words = Words.Episode.self
    let cover = app.picture(coverId)
    PMDialog(
      title: words.chooseCover, open: open, onOpenChange: { open = $0 },
      description: words.coverAbout,
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(label: words.cancel, appearance: .ghostNeutral, onClick: { open = false })
          PMButton(
            label: words.useCover, disabled: coverId == nil,
            onClick: {
              app.patchEpisode(episode.id) { $0.coverId = coverId }
              open = false
            })
        }
      }
    ) {
      PMStack(gap: .s4) {
        PMFormField(label: words.coverField) {
          PMCombobox(
            options: app.live.map { PMComboboxOption(value: $0.id, label: $0.name) },
            value: coverId, onChange: { coverId = $0 }, emptyMessage: words.coverEmpty,
            clearable: true, placeholder: words.coverPlaceholder)
        }
        if let cover {
          PMImage(src: app.src(cover), alt: cover.name, aspectRatio: 16.0 / 9, fit: .cover)
        }
      }
    }
    .onChange(of: open) { _, next in if next { coverId = episode.coverId } }
  }
}

/// Who hosts the episode, one of the team, and who its guests are, anyone named.
struct PeopleDialog: View {
  @Environment(AppModel.self) private var app
  let episode: Episode
  @Binding var open: Bool
  @State private var hostId: String?
  @State private var guests: [String] = []

  var body: some View {
    let words = Words.Episode.self
    PMDialog(
      title: words.changePeople, open: open, onOpenChange: { open = $0 },
      description: words.peopleAbout,
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(label: words.cancel, appearance: .ghostNeutral, onClick: { open = false })
          PMButton(
            label: words.save, disabled: hostId == nil,
            onClick: {
              guard let hostId else { return }
              app.patchEpisode(episode.id) {
                $0.hostId = hostId
                $0.guests = guests
              }
              app.say(Words.Episode.saved)
              open = false
            })
        }
      }
    ) {
      PMStack(gap: .s5) {
        PMFormField(label: words.host, required: true) {
          PMCombobox(
            options: app.people.map {
              PMComboboxOption(value: $0.id, label: $0.name, description: $0.role)
            },
            value: hostId, onChange: { hostId = $0 }, emptyMessage: words.hostEmpty)
        }
        PMFormField(label: words.guests, description: words.guestsHelp) {
          PMTagInput(
            value: guests,
            onChange: {
              guests = $0.map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
            },
            placeholder: words.guestPlaceholder, max: 6, removeLabel: Words.Episodes.removeGuest)
        }
      }
    }
    .onChange(of: open) { _, next in
      if next {
        hostId = episode.hostId
        guests = episode.guests
      }
    }
  }
}
