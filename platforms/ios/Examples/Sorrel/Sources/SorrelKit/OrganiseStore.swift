// The three pages Settings opens: labels, filters, and signatures and
// replies. Each list is an emitted screen; the dialogs that make, change and
// delete a record are written here, because what they hold is the route's
// own state while the person types.

import PolymorphUI
import SwiftUI

/// One label as the list draws it.
struct LabelRow: Hashable {
  var id: String
  var name: String
  var count: String
  var tone: String
}

/// One filter as the list draws it.
struct FilterRow: Hashable {
  var id: String
  var name: String
  var line: String
  var state: String
}

// MARK: - Labels

struct LabelsRoute: View {
  @Environment(AppModel.self) private var app
  /// The label open in the dialog: an id, `""` for a new one, or nil when it is closed.
  @State private var editing: String?
  @State private var deleting: MailLabel?

  private var words: LabelsWords { app.words.labels }

  var body: some View {
    let store = app.store
    let counts = Dictionary(
      grouping: store.conversations.filter { $0.place != .trash }.flatMap(\.labels), by: { $0 }
    ).mapValues(\.count)
    LabelsView(
      model: LabelsModel(
        loadStatus: app.shown(store.loaded ? (store.labels.isEmpty ? .empty : .ready) : .loading),
        words: words,
        rows: store.labels.map {
          LabelRow(
            id: $0.id, name: $0.name, count: words.count(counts[$0.id] ?? 0),
            tone: words.tones[$0.tone] ?? "")
        },
        emptyState: PMEmptyStateProps(
          title: words.emptyTitle, icon: .tag, description: words.emptyDescription,
          action: AnyView(
            PMButton(
              label: words.add, appearance: .softAccent, icon: .add, onClick: { editing = "" })))),
      actions: LabelsActions(
        onOpen: { editing = $0 }, onAdd: { editing = "" }, onRetry: { app.retry() })
    )
    .task { store.load() }
    .background {
      LabelDialog(
        label: editing.flatMap(store.label), open: editing != nil,
        onClose: { editing = nil },
        onDelete: { label in
          editing = nil
          deleting = label
        }
      )
      .id(editing ?? "closed")
    }
    .background {
      let label = deleting
      PMConfirmDialog(
        title: words.deleteTitle(label?.name ?? ""),
        confirmLabel: words.remove,
        onConfirm: {
          guard let label else { return }
          deleting = nil
          store.deleteLabel(label.id)
          app.announce(words.deleted(label.name), tone: .success)
        },
        description: label.map { held in
          words.deleteBody(
            counts[held.id] ?? 0, filters: store.filters.filter { $0.labelId == held.id }.count)
        },
        tone: .danger,
        cancelLabel: words.deleteCancel,
        open: label != nil,
        onOpenChange: { if !$0 { deleting = nil } })
    }
  }
}

/// A new label's name and colour, or changes to one. A name another label has is refused as it
/// is typed, and an empty one when it is saved.
struct LabelDialog: View {
  @Environment(AppModel.self) private var app
  let label: MailLabel?
  let open: Bool
  let onClose: () -> Void
  let onDelete: (MailLabel) -> Void
  @State private var name: String?
  @State private var tone: LabelTone?
  @State private var empty = false

  private var words: LabelsWords { app.words.labels }

  var body: some View {
    let store = app.store
    let typed = name ?? label?.name ?? ""
    let chosen = tone ?? label?.tone ?? .info
    let clean = typed.trimmingCharacters(in: .whitespaces)
    let clash = store.labels.first {
      $0.id != label?.id && $0.name.lowercased() == clean.lowercased()
    }
    let error = clash.map { words.errorTaken($0.name) } ?? (empty ? words.errorEmpty : nil)
    PMDialog(
      title: label.map { words.renameTitle($0.name) } ?? words.newTitle,
      open: open,
      onOpenChange: { if !$0 { onClose() } },
      description: label == nil ? words.newDescription : words.renameDescription,
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          if let label {
            PMButton(
              label: words.remove, appearance: .ghostDanger, icon: .delete,
              onClick: { onDelete(label) })
          }
          PMButton(label: words.cancel, appearance: .outlineNeutral, onClick: onClose)
          PMButton(
            label: label == nil ? words.create : words.save, appearance: .solidAccent,
            icon: .confirm,
            onClick: {
              guard !clean.isEmpty, clash == nil else {
                empty = clean.isEmpty
                return
              }
              if var label {
                let renamed = label.name != clean
                label.name = clean
                label.tone = chosen
                store.save(label)
                if renamed { app.announce(words.renamed(clean), tone: .success) }
              } else {
                store.save(MailLabel(id: store.newId("label"), name: clean, tone: chosen))
                app.announce(words.created(clean), tone: .success)
              }
              onClose()
            })
        }
      }
    ) {
      PMStack(gap: .s4) {
        PMFormField(label: words.name, error: error, required: true, id: "label-name") {
          PMInput(
            value: typed,
            onChange: {
              name = $0
              empty = false
            }, placeholder: words.namePlaceholder, maxLength: 40)
        }
        PMFormField(label: words.tone, id: "label-tone") {
          PMSelect(
            options: LabelTone.allCases.map {
              .option(PMSelectOption(value: $0.rawValue, label: words.tones[$0] ?? ""))
            },
            value: chosen.rawValue,
            onChange: { next in if let next { tone = LabelTone(rawValue: next) } })
        }
        PMInline(gap: .s3, align: .center) {
          PMText(words.preview, size: .sm, tone: .secondary)
          PMBadge(clean.isEmpty ? words.previewFallback : clean, tone: chosen.badge)
        }
      }
    }
  }
}

// MARK: - Filters

struct FiltersRoute: View {
  @Environment(AppModel.self) private var app
  @State private var editing: String?
  @State private var deleting: MailFilter?

  private var words: FiltersWords { app.words.filters }

  var body: some View {
    let store = app.store
    FiltersView(
      model: FiltersModel(
        loadStatus: app.shown(store.loaded ? (store.filters.isEmpty ? .empty : .ready) : .loading),
        words: words,
        rows: store.filters.map { filter in
          FilterRow(
            id: filter.id, name: filter.name, line: line(filter),
            state: filter.enabled ? words.stateOn : words.stateOff)
        },
        emptyState: PMEmptyStateProps(
          title: words.emptyTitle, icon: .filter, description: words.emptyDescription,
          action: AnyView(
            PMButton(
              label: words.add, appearance: .softAccent, icon: .add, onClick: { editing = "" }))),
        hasFilters: !store.filters.isEmpty),
      actions: FiltersActions(
        onOpen: { editing = $0 },
        onAdd: { editing = "" },
        onRun: {
          let count = store.runFilters()
          if count == 0 {
            app.announce(words.nothing)
          } else {
            app.announce(
              words.ran(count),
              action: PMToastAction(label: words.undo) {
                store.undo()
                app.announce(words.undone, seconds: 2.5)
              }, seconds: 8)
          }
        }, onRetry: { app.retry() })
    )
    .task { store.load() }
    .background {
      FilterDialog(
        filter: editing.flatMap { id in store.filters.first { $0.id == id } }, open: editing != nil,
        onClose: { editing = nil },
        onDelete: { filter in
          editing = nil
          deleting = filter
        }
      )
      .id(editing ?? "closed")
    }
    .background {
      let filter = deleting
      PMConfirmDialog(
        title: words.deleteTitle(filter?.name ?? ""),
        confirmLabel: words.remove,
        onConfirm: {
          guard let filter else { return }
          deleting = nil
          store.deleteFilter(filter.id)
          app.announce(words.deleted(filter.name), tone: .success)
        },
        description: words.deleteBody,
        tone: .danger,
        cancelLabel: words.deleteCancel,
        open: filter != nil,
        onOpenChange: { if !$0 { deleting = nil } })
    }
  }

  /// "From contains “payroll” · Label Finance".
  private func line(_ filter: MailFilter) -> String {
    let when = words.when(words.fields[filter.field] ?? "", filter.contains)
    let then: String =
      filter.action == .label
      ? (filter.labelId.flatMap(app.store.label).map { words.thenLabel($0.name) }
        ?? words.thenNoLabel)
      : (words.then[filter.action] ?? "")
    return "\(when) · \(then)"
  }
}

/// A new filter, or changes to one: what it looks in, what it looks for and what it does.
struct FilterDialog: View {
  @Environment(AppModel.self) private var app
  let filter: MailFilter?
  let open: Bool
  let onClose: () -> Void
  let onDelete: (MailFilter) -> Void
  @State private var held: MailFilter?
  @State private var tried = false

  private var words: FiltersWords { app.words.filters }

  var body: some View {
    let store = app.store
    let current =
      held ?? filter
      ?? MailFilter(
        id: "", name: "", field: .from, contains: "", action: .label,
        labelId: store.labels.first?.id, enabled: true)
    let nameError = tried && current.name.trimmingCharacters(in: .whitespaces).isEmpty
    let textError = tried && current.contains.trimmingCharacters(in: .whitespaces).isEmpty
    let labelError =
      tried && current.action == .label && current.labelId.flatMap(store.label) == nil
    let edit = { (change: (inout MailFilter) -> Void) in
      var next = current
      change(&next)
      held = next
    }
    PMDialog(
      title: filter.map { words.editTitle($0.name) } ?? words.newTitle,
      open: open,
      onOpenChange: { if !$0 { onClose() } },
      description: filter == nil ? words.newDescription : words.editDescription,
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          if let filter {
            PMButton(
              label: words.remove, appearance: .ghostDanger, icon: .delete,
              onClick: { onDelete(filter) })
          }
          PMButton(label: words.cancel, appearance: .outlineNeutral, onClick: onClose)
          PMButton(
            label: filter == nil ? words.create : words.save, appearance: .solidAccent,
            icon: .confirm,
            onClick: {
              var next = current
              next.name = next.name.trimmingCharacters(in: .whitespaces)
              next.contains = next.contains.trimmingCharacters(in: .whitespaces)
              guard !next.name.isEmpty, !next.contains.isEmpty,
                next.action != .label || next.labelId.flatMap(store.label) != nil
              else {
                tried = true
                return
              }
              if next.action != .label { next.labelId = nil }
              if next.id.isEmpty {
                next.id = store.newId("filter")
                store.save(next)
                app.announce(words.created(next.name), tone: .success)
              } else {
                store.save(next)
                app.announce(words.saved(next.name), tone: .success)
              }
              onClose()
            })
        }
      }
    ) {
      PMStack(gap: .s4) {
        PMFormField(
          label: words.name, error: nameError ? words.errorName : nil, required: true,
          id: "filter-name"
        ) {
          PMInput(
            value: current.name, onChange: { value in edit { $0.name = value } },
            placeholder: words.namePlaceholder)
        }
        PMFormField(label: words.field, id: "filter-field") {
          PMSelect(
            options: FilterField.allCases.map {
              .option(PMSelectOption(value: $0.rawValue, label: words.fields[$0] ?? ""))
            },
            value: current.field.rawValue,
            onChange: { next in
              if let field = next.flatMap(FilterField.init(rawValue:)) { edit { $0.field = field } }
            })
        }
        PMFormField(
          label: words.text, description: words.textHelp,
          error: textError ? words.errorText : nil, required: true, id: "filter-text"
        ) {
          PMInput(
            value: current.contains, onChange: { value in edit { $0.contains = value } },
            placeholder: words.textPlaceholder)
        }
        PMFormField(label: words.action, id: "filter-action") {
          PMSelect(
            options: FilterAction.allCases.map {
              .option(PMSelectOption(value: $0.rawValue, label: words.actions[$0] ?? ""))
            },
            value: current.action.rawValue,
            onChange: { next in
              if let action = next.flatMap(FilterAction.init(rawValue:)) {
                edit { $0.action = action }
              }
            })
        }
        if current.action == .label {
          PMFormField(
            label: words.label, error: labelError ? words.errorLabel : nil, required: true,
            id: "filter-label"
          ) {
            PMSelect(
              options: store.labels.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
              placeholder: words.labelPlaceholder,
              value: current.labelId,
              onChange: { next in edit { $0.labelId = next } })
          }
        }
        PMSwitch(
          label: words.enabled, checked: current.enabled,
          onCheckedChange: { on in edit { $0.enabled = on } })
      }
    }
  }
}

// MARK: - Signatures and replies

struct RepliesRoute: View {
  @Environment(AppModel.self) private var app
  @State private var signature: AccountId?
  @State private var reply = false

  private var words: RepliesWords { app.words.replies }

  var body: some View {
    let store = app.store
    let preferences = store.preferences
    let away = preferences.outOfOffice
    let clock = store.clock
    let excerpt = { (id: AccountId) in
      let held = preferences.signature(id)
      return RichText.isEmpty(held) ? words.signatureNone : RichText.excerpt(held, length: 80)
    }
    RepliesView(
      model: RepliesModel(
        loadStatus: app.shown(store.loaded ? .ready : .loading),
        words: words,
        workSignature: excerpt(.work),
        personalSignature: excerpt(.personal),
        away: away.on,
        awayLine: away.on
          ? words.awayOn(clock.longDay(away.start), clock.longDay(away.end)) : words.awayOff,
        dates: PMDateRange(
          start: clock.calendarDate(away.start), end: clock.calendarDate(away.end)),
        replyLine: away.subject),
      actions: RepliesActions(
        onEditWork: { signature = .work },
        onEditPersonal: { signature = .personal },
        onAwayChange: { on in
          store.update { $0.outOfOffice.on = on }
          app.announce(
            on ? words.awayTurnedOn(clock.longDay(away.end)) : words.awayTurnedOff, tone: .success)
        },
        onDatesChange: { range in
          guard let range else { return }
          let start = clock.date(range.start)
          let end = clock.date(range.end)
          store.update {
            $0.outOfOffice.start = start
            $0.outOfOffice.end = end
          }
          app.announce(words.datesChanged(clock.longDay(start), clock.longDay(end)), seconds: 3)
        },
        onEditReply: { reply = true }, onRetry: { app.retry() })
    )
    .task { store.load() }
    .background {
      SignatureDialog(account: signature, onClose: { signature = nil })
        .id(signature?.rawValue ?? "closed")
    }
    .background {
      ReplyDialog(open: reply, onClose: { reply = false })
        .id(reply)
    }
  }
}

/// One address's signature, written as plain paragraphs.
struct SignatureDialog: View {
  @Environment(AppModel.self) private var app
  let account: AccountId?
  let onClose: () -> Void
  @State private var text: String?

  var body: some View {
    let words = app.words.replies
    let store = app.store
    let email = account.flatMap { store.persona?.account($0).email } ?? ""
    let held = account.map { RichText.plainText(store.preferences.signature($0)) } ?? ""
    PMDialog(
      title: account == .personal ? words.editPersonal : words.editWork,
      open: account != nil,
      onOpenChange: { if !$0 { onClose() } },
      description: words.signatureDescription(email),
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(label: words.cancel, appearance: .outlineNeutral, onClick: onClose)
          PMButton(
            label: words.signatureSave, appearance: .solidAccent, icon: .confirm,
            onClick: {
              guard let account else { return }
              let written = RichText.document(text ?? held)
              store.update { $0.signatures[account.rawValue] = written }
              app.announce(
                words.signatureSaved(store.persona?.account(account).label ?? ""), tone: .success)
              onClose()
            })
        }
      }
    ) {
      PMFormField(
        label: account == .personal ? words.personalSignature : words.workSignature,
        id: "signature"
      ) {
        PMTextarea(
          rows: 5, value: text ?? held, onChange: { text = $0 },
          placeholder: words.signaturePlaceholder, autosize: true)
      }
    }
  }
}

/// The out-of-office reply's subject and words.
struct ReplyDialog: View {
  @Environment(AppModel.self) private var app
  let open: Bool
  let onClose: () -> Void
  @State private var subject: String?
  @State private var message: String?
  @State private var tried = false

  var body: some View {
    let words = app.words.replies
    let store = app.store
    let away = store.preferences.outOfOffice
    let typedSubject = subject ?? away.subject
    let typedMessage = message ?? away.message
    let subjectEmpty = typedSubject.trimmingCharacters(in: .whitespaces).isEmpty
    let messageEmpty = typedMessage.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    PMDialog(
      title: words.replyTitle,
      open: open,
      onOpenChange: { if !$0 { onClose() } },
      description: words.replyDescription,
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(label: words.cancel, appearance: .outlineNeutral, onClick: onClose)
          PMButton(
            label: words.replySave, appearance: .solidAccent, icon: .confirm,
            onClick: {
              guard !subjectEmpty, !messageEmpty else {
                tried = true
                return
              }
              store.update {
                $0.outOfOffice.subject = typedSubject.trimmingCharacters(in: .whitespaces)
                $0.outOfOffice.message = typedMessage.trimmingCharacters(
                  in: .whitespacesAndNewlines)
              }
              app.announce(words.replySaved, tone: .success)
              onClose()
            })
        }
      }
    ) {
      PMStack(gap: .s4) {
        PMFormField(
          label: words.subject, error: tried && subjectEmpty ? words.errorSubject : nil,
          required: true, id: "reply-subject"
        ) {
          PMInput(
            value: typedSubject, onChange: { subject = $0 }, placeholder: words.subjectPlaceholder)
        }
        PMFormField(
          label: words.message, error: tried && messageEmpty ? words.errorMessage : nil,
          required: true, id: "reply-message"
        ) {
          PMTextarea(
            rows: 5, value: typedMessage, onChange: { message = $0 },
            placeholder: words.messagePlaceholder, autosize: true)
        }
      }
    }
  }
}
