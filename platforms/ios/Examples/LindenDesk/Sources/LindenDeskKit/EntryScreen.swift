// A waiting-list entry, pushed from the list: what the person asked for, the
// free times that fit it, booking the one chosen, which takes them off the
// list, and taking them off without booking. Written by hand, as the app's
// other pushed records are: a detail page's header holds the record's own
// actions and its body is two sections whose content is built per entry. An
// entry that has gone, booked or taken off, draws an EmptyState under the
// page's title.

import PolymorphUI
import SwiftUI

struct EntryScreen: View {
  @Environment(Desk.self) private var desk
  let id: String
  /// The time chosen, by its key; the first time that fits until one is chosen.
  @State private var chosen: String?
  /// The entry as it was when it was booked or taken off, drawn while the page goes back.
  @State private var leaving: WaitlistEntry?

  var body: some View {
    Group {
      if let entry = desk.entry(id) ?? leaving {
        page(entry)
      } else {
        missing
      }
    }
    .task { await desk.load("entry") }
  }

  private func page(_ entry: WaitlistEntry) -> some View {
    let name = desk.patientName(entry.patientId)
    let slots = desk.isLoaded("entry") ? desk.times(for: entry) : []
    let pick = slots.first { $0.key == chosen } ?? slots.first
    return PMDetailPage(
      loadStatus: desk.shown(desk.isLoaded("entry") ? .ready : .loading),
      onRetry: { desk.retry() },
      title: name,
      meta: {
        PMText(
          Words.waiting.item(desk.serviceName(entry.serviceId), desk.waited(entry)), size: .sm,
          tone: .secondary)
      },
      actions: {
        if desk.forced == nil && desk.isLoaded("entry") {
        if desk.patient(entry.patientId) != nil {
          PMButton(
            label: Words.waiting.record, appearance: .outlineNeutral, icon: .user,
            onClick: { desk.router.open(.patient(entry.patientId)) })
        }
        PMConfirmDialog(
          title: Words.waiting.removeTitle(name), confirmLabel: Words.waiting.removeConfirm,
          onConfirm: {
            leaving = entry
            desk.takeOff(entry: entry.id)
            desk.router.back()
          },
          description: Words.waiting.removeBody, tone: .danger,
          cancelLabel: Words.waiting.removeCancel,
          trigger: {
            PMButton(label: Words.waiting.remove, appearance: .outlineDanger, icon: .delete)
          })
        }
      }
    ) {
      PMStack(gap: .s6) {
        PMCard(title: Words.waiting.wants, headingLevel: .headingLevel2) {
          PMDescriptionList(items: wants(entry))
        }
        PMCard(title: Words.waiting.times, headingLevel: .headingLevel2) {
          if let pick {
            PMStack(gap: .s5) {
              PMText(Words.waiting.timesHelp, size: .sm, tone: .secondary)
              PMChoiceCard(
                options: slots.map(option), label: Words.waiting.timesList, value: pick.key,
                onChange: { chosen = $0 }, columns: .columns1)
              PMButton(
                label: Words.waiting.offer, icon: .confirm, onClick: { book(entry, at: pick) },
                ariaLabel: Words.waiting.offerLabel(when(pick)))
            }
          } else {
            PMEmptyState(
              title: Words.waiting.noTimes, icon: .calendar, headingLevel: .headingLevel3,
              description: Words.waiting.noTimesBody)
          }
        }
      }
    }
  }

  /// What the person asked for, as the list's terms.
  private func wants(_ entry: WaitlistEntry) -> [PMDescriptionListItem] {
    typealias terms = Words.waiting.terms
    let parts: PMContent =
      entry.parts.isEmpty
      ? AnyView(Text(verbatim: Words.waiting.anyTime))
      : AnyView(
        PMInline(gap: .s2, wrap: true) {
          ForEach(entry.parts, id: \.self) { part in
            PMBadge(Words.dayPart(part), tone: .neutral)
          }
        })
    var items = [
      PMDescriptionListItem(term: terms.service, detail: text(desk.serviceName(entry.serviceId))),
      PMDescriptionListItem(
        term: terms.clinic, detail: text(desk.clinic(entry.clinicId)?.name ?? Words.common.clinic)),
      PMDescriptionListItem(
        term: terms.staff,
        detail: text(entry.staffId.map { desk.personName($0) } ?? Words.common.anyone)),
      PMDescriptionListItem(term: terms.parts, detail: parts),
      PMDescriptionListItem(
        term: terms.note, detail: text(entry.note.isEmpty ? Words.waiting.noNote : entry.note)),
      PMDescriptionListItem(term: terms.added, detail: text(desk.format.date(entry.added))),
    ]
    if let patient = desk.patient(entry.patientId) {
      items.append(PMDescriptionListItem(term: terms.phone, detail: text(Format.phone(patient.phone))))
    }
    return items
  }

  private func text(_ value: String) -> PMContent {
    AnyView(Text(verbatim: value))
  }

  /// A time as its card and the Button's spoken name say it: the day, and the span.
  private func when(_ slot: Slot) -> String {
    Words.waiting.slot(
      desk.format.day(slot.day, today: desk.today), desk.format.span(slot.start, slot.minutes))
  }

  private func option(_ slot: Slot) -> PMChoiceCardOption {
    PMChoiceCardOption(value: slot.key, label: when(slot), description: desk.personName(slot.staffId))
  }

  /// Books the time and goes back to the list, where the notice offers Undo.
  private func book(_ entry: WaitlistEntry, at slot: Slot) {
    leaving = entry
    guard desk.book(entry: entry, at: slot) != nil else {
      leaving = nil
      chosen = nil
      desk.announce(Words.waiting.noRoom, tone: .warning)
      return
    }
    desk.router.back()
  }

  /// The entry has gone: booked, or taken off the list.
  private var missing: some View {
    PMDetailPage(loadStatus: .ready, title: Words.waiting.title) {
      PMEmptyState(
        title: Words.waiting.missingTitle, icon: .time, description: Words.waiting.missingBody,
        action: {
          PMButton(
            label: Words.waiting.missingAction, appearance: .softAccent,
            onClick: { desk.router.back() })
        })
    }
  }
}
