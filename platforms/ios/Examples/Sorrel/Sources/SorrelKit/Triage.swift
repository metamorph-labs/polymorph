// What a person does to conversations, as a row's long press, the thread's
// toolbar and the selection's bar all offer it: the menu of acts for one or
// several conversations, and the three dialogs an act can open (a snooze's
// moment, the labels, a delete for good). Each act changes the store and says
// what it did in a Toast with an Undo, through `AppModel.triage`.

import PolymorphUI
import SwiftUI

extension AppModel {
  /// Every act a menu offers for these conversations. `after` runs after an act that takes them
  /// out of the list shown, so the thread can move on.
  func triageEntries(_ conversations: [Conversation], after leaving: (() -> Void)? = nil)
    -> [PMMenuEntry]
  {
    let words = words.mail
    let ids = conversations.map(\.id)
    guard !ids.isEmpty else { return [] }
    let now = store.clock.now
    let leave = { (change: Change) in
      self.triage(ids, change)
      leaving?()
    }
    let place = conversations.count == 1 ? conversations[0].place : nil
    let unread = conversations.contains(where: Mailbox.isUnread)
    let starred = conversations.allSatisfy(\.starred)
    let snoozed = conversations.contains { Mailbox.isSnoozed($0, now: now) }
    var entries: [PMMenuEntry] = []
    if place == .archive || place == .trash {
      entries.append(item(words.toInbox, .inbox) { leave(.move(.inbox)) })
    } else {
      entries.append(item(words.archive, .archive) { leave(.move(.archive)) })
    }
    entries.append(item(unread ? words.read : words.markUnread, .mail) {
      self.triage(ids, .read(unread))
    })
    entries.append(item(starred ? words.unstar : words.star, .favorite) {
      self.triage(ids, .star(!starred))
    })
    if snoozed {
      entries.append(item(words.unsnooze, .time) { leave(.snooze(nil)) })
    } else {
      entries.append(item(words.snooze, .time) { self.snoozing = ids })
    }
    entries.append(item(words.label, .tag) { self.labelling = ids })
    entries.append(
      .submenu(
        PMMenuSubmenuEntry(
          label: words.moveTo, icon: .folder,
          items: Place.allCases.filter { $0 != place }.map { target in
            .item(
              PMMenuItemEntry(label: words.places[target] ?? target.rawValue) {
                leave(.move(target))
              })
          })))
    entries.append(.separator)
    if place == .trash {
      entries.append(
        .item(PMMenuItemEntry(label: words.forever, icon: .delete, tone: .danger) {
          self.purging = ids
        }))
    } else {
      entries.append(
        .item(PMMenuItemEntry(label: words.remove, icon: .delete, tone: .danger) {
          leave(.move(.trash))
        }))
    }
    return entries
  }

  private func item(_ label: String, _ icon: PMIconRole, _ run: @escaping @MainActor () -> Void)
    -> PMMenuEntry
  {
    .item(PMMenuItemEntry(label: label, icon: icon, onSelect: run))
  }
}

/// The dialogs a triage act opens, for whichever screen is in front.
struct TriageDialogs: View {
  @Environment(AppModel.self) private var app
  /// Runs after an act that takes the conversations out of the list shown.
  var leaving: (() -> Void)?

  var body: some View {
    Group {
      SnoozeDialog(leaving: leaving)
      LabelsOnDialog()
      PurgeDialog(leaving: leaving)
    }
  }
}

/// A snooze: a preset, or a date and a time still to come.
struct SnoozeDialog: View {
  @Environment(AppModel.self) private var app
  var leaving: (() -> Void)?

  var body: some View {
    let words = app.words.mail
    WhenDialog(
      title: words.snoozeTitle, presets: words.presets, confirm: words.applySnooze, icon: .time,
      open: !app.snoozing.isEmpty, onClose: { app.snoozing = [] },
      onPick: { until in
        let ids = app.snoozing
        app.snoozing = []
        app.triage(ids, .snooze(until))
        leaving?()
      })
  }
}

/// The labels on some conversations. A tick applies a label to every one of them at once.
struct LabelsOnDialog: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let words = app.words.mail
    let store = app.store
    let ids = app.labelling
    let held = ids.compactMap(store.conversation)
    let on = store.labels.filter { label in
      !held.isEmpty && held.allSatisfy { $0.labels.contains(label.id) }
    }.map(\.id)
    PMDialog(
      title: held.count == 1 ? words.labelsOf(held[0].subject) : words.labelsTitle,
      open: !ids.isEmpty,
      onOpenChange: { if !$0 { app.labelling = [] } },
      footer: {
        PMInline(justify: .end) {
          PMButton(
            label: words.labelsDone, appearance: .solidAccent, onClick: { app.labelling = [] })
        }
      }
    ) {
      if store.labels.isEmpty {
        PMText(words.noLabels, tone: .secondary)
      } else {
        PMCheckboxGroup(
          options: store.labels.map { PMCheckboxGroupOption(value: $0.id, label: $0.name) },
          value: on,
          onChange: { next in
            for label in store.labels {
              let wanted = next.contains(label.id)
              if wanted != on.contains(label.id) {
                app.triage(ids, .label(label.id, on: wanted))
              }
            }
          },
          ariaLabel: words.labelsTitle)
      }
    }
  }
}

/// A delete for good, asked first.
struct PurgeDialog: View {
  @Environment(AppModel.self) private var app
  var leaving: (() -> Void)?

  var body: some View {
    let words = app.words.mail
    let ids = app.purging
    PMConfirmDialog(
      title: words.foreverTitle(max(ids.count, 1)),
      confirmLabel: words.forever,
      onConfirm: {
        app.purging = []
        app.store.purge(ids)
        app.announce(words.purged(ids.count), tone: .success)
        leaving?()
      },
      description: words.foreverDescription,
      tone: .danger,
      cancelLabel: words.foreverCancel,
      open: !ids.isEmpty,
      onOpenChange: { if !$0 { app.purging = [] } })
  }
}
