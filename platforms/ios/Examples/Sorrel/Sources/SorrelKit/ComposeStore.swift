// The composer: the emitted screen's model and actions, read from the draft
// the sheet holds and written back to it as the person types, so a draft is
// never lost. Send checks the draft first and says what stops it; Send later
// opens the dialog of moments still to come.

import PolymorphUI
import SwiftUI

/// A file a draft carries, as the composer shows it.
struct ComposeFile: Hashable {
  var id: String
  var name: String
  var size: Double
  var icon: PMIconRole
  var removeLabel: String
}

let attachmentIcon: [AttachmentKind: PMIconRole] = [
  .picture: .visible, .pdf: .document, .sheet: .table, .document: .document, .archive: .folder,
  .calendar: .calendar,
]

struct ComposeRoute: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var text: String?
  @State private var showCc = false
  @State private var problem: Compose.Problem?
  @State private var discarding = false
  @State private var later = false
  @State private var gone = false

  private var words: ComposeWords { app.words.compose }

  var body: some View {
    if let draft = app.store.draft(id) {
      ComposeView(model: model(draft), actions: actions(draft))
        .background {
          WhenDialog(
            title: words.scheduleTitle, presets: words.schedulePresets, confirm: words.schedule,
            icon: .send, open: later, onClose: { later = false },
            onPick: { at in
              later = false
              send(draft, at: at)
            })
        }
        .onAppear {
          if text == nil { text = RichText.plainText(draft.body) }
          if !draft.cc.isEmpty { showCc = true }
        }
        .onDisappear { leaving() }
    }
  }

  private func model(_ draft: Draft) -> ComposeModel {
    let store = app.store
    let persona = store.persona
    let subject = draft.subject.trimmingCharacters(in: .whitespaces)
    let answered = draft.conversationId.flatMap(store.conversation)?.subject
    let description: String =
      switch draft.mode {
      case .new: words.description
      case .forward: words.forwardOf(answered ?? subject)
      case .reply, .replyAll: words.replyTo(answered ?? subject)
      }
    let problems: [PMErrorSummaryError] =
      switch problem {
      case .noRecipient: [PMErrorSummaryError(label: words.noRecipient, fieldId: "to")]
      case .noSubject: [PMErrorSummaryError(label: words.noSubject, fieldId: "subject")]
      case nil: []
      }
    let people = store.contacts.sorted { $0.name < $1.name }.map { contact in
      PMMultiSelectOption(
        value: contact.email.lowercased(), label: contact.name,
        description: contact.company.isEmpty
          ? contact.email : "\(contact.email) · \(contact.company)")
    }
    // Someone on the draft who is not a contact is still a choice, so the field can name them.
    let strangers = Compose.distinct(draft.to + draft.cc)
      .filter { party in !people.contains { $0.value == party.email.lowercased() } }
      .map { PMMultiSelectOption(value: $0.email.lowercased(), label: $0.name) }
    let files = draft.attachments.map {
      ComposeFile(
        id: $0.id, name: $0.name, size: $0.size, icon: attachmentIcon[$0.kind] ?? .document,
        removeLabel: words.remove($0.name))
    }
    return ComposeModel(
      loadStatus: .ready,
      words: words,
      title: draft.mode == .new
        ? (subject.isEmpty ? words.title : subject) : (words.modes[draft.mode] ?? words.title),
      description: description,
      from: draft.account.rawValue,
      froms: AccountId.allCases.compactMap { id in
        persona.map {
          let account = $0.account(id)
          return .option(
            PMSelectOption(value: id.rawValue, label: "\(account.label) · \(account.email)"))
        }
      },
      people: people + strangers,
      to: draft.to.map { $0.email.lowercased() },
      toError: problem == .noRecipient ? words.noRecipient : nil,
      cc: draft.cc.map { $0.email.lowercased() },
      showCc: showCc,
      subject: draft.subject,
      subjectError: problem == .noSubject ? words.noSubject : nil,
      body: text ?? RichText.plainText(draft.body),
      files: files, hasFiles: !files.isEmpty,
      hasProblems: problem != nil, problems: problems,
      sendEntries: [
        .item(PMMenuItemEntry(label: words.sendLater, icon: .time) { later = true })
      ],
      discarding: discarding)
  }

  private func actions(_ draft: Draft) -> ComposeActions {
    let store = app.store
    let edit = { (change: (inout Draft) -> Void) in
      guard var held = store.draft(id) else { return }
      change(&held)
      store.save(held)
    }
    let parties = { (emails: [String]) in
      emails.map { Compose.party($0, contacts: store.contacts) }
    }
    return ComposeActions(
      onFromChange: { next in
        if let account = next.flatMap(AccountId.init(rawValue:)) { edit { $0.account = account } }
      },
      onToChange: { emails in
        edit { $0.to = parties(emails) }
        if problem == .noRecipient { problem = nil }
      },
      onCcChange: { emails in edit { $0.cc = parties(emails) } },
      onShowCc: { showCc = true },
      validate: { raw in
        Compose.isAddress(raw) ? raw.trimmingCharacters(in: .whitespaces).lowercased() : nil
      },
      onSubjectChange: { subject in
        edit { $0.subject = subject }
        if problem == .noSubject { problem = nil }
      },
      onBodyChange: { next in
        text = next
        edit { $0.body = RichText.document(next) }
      },
      onRemoveFile: { file in edit { $0.attachments.removeAll { $0.id == file } } },
      onSend: { if let held = store.draft(id) { send(held, at: nil) } },
      onClose: { app.router.sheet = nil },
      onDiscardingChange: { discarding = $0 },
      onDiscard: { discarding = true },
      onConfirmDiscard: {
        discarding = false
        gone = true
        store.discard(id)
        app.router.sheet = nil
        app.announce(words.discarded, seconds: 3)
      }, onRetry: { app.retry() })
  }

  private func send(_ draft: Draft, at: Date?) {
    if let stopped = app.send(draft, at: at) {
      problem = stopped
    } else {
      gone = true
    }
  }

  /// The sheet closing with the draft unsent: a draft nobody wrote in goes, any other stays.
  private func leaving() {
    guard !gone, let draft = app.store.draft(id) else { return }
    let signature = app.store.preferences.signature(draft.account)
    if Compose.isUntouched(draft, signature: signature) {
      app.store.discard(id)
    } else {
      app.announce(words.kept, seconds: 2.5)
    }
  }
}

/// A moment still to come: one of the presets, or a date and a time. Snoozing and sending later
/// both ask with it.
struct WhenDialog: View {
  @Environment(AppModel.self) private var app
  let title: String
  let presets: [Preset.Kind: String]
  let confirm: String
  let icon: PMIconRole
  let open: Bool
  let onClose: () -> Void
  let onPick: (Date) -> Void
  @State private var choice = ""
  @State private var date: PMCalendarDate?
  @State private var time: PMTime?
  @State private var error: String?

  var body: some View {
    let words = app.words.mail
    let clock = app.store.clock.later()
    let held = When.presets(clock)
    PMDialog(
      title: title,
      open: open,
      onOpenChange: { if !$0 { onClose() } },
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(label: words.cancel, appearance: .outlineNeutral, onClick: onClose)
          PMButton(
            label: confirm, appearance: .solidAccent, icon: icon,
            onClick: { pick(held, clock: clock) })
        }
      }
    ) {
      PMStack(gap: .s4) {
        PMRadioGroup(
          options: held.map {
            PMRadioOption(
              value: $0.kind.rawValue,
              label: "\(presets[$0.kind] ?? "") · \(clock.whenText($0.at))")
          } + [PMRadioOption(value: "custom", label: words.custom)],
          value: choice,
          onChange: {
            choice = $0
            error = nil
          },
          ariaLabel: title)
        if choice == "custom" {
          PMFormField(label: words.date, error: error) {
            PMDatePicker(
              value: date, onChange: { date = $0 }, minValue: clock.calendarDate(clock.today))
          }
          PMFormField(label: words.time) {
            PMTimeInput(value: time, onChange: { time = $0 })
          }
        }
      }
    }
    .onChange(of: open, initial: true) { _, open in
      guard open else { return }
      choice = held.first?.kind.rawValue ?? "custom"
      date = clock.calendarDate(clock.day(1))
      time = PMTime(hour: 8, minute: 0, second: 0, millisecond: 0)
      error = nil
    }
  }

  private func pick(_ held: [Preset], clock: MailClock) {
    let at: Date? =
      choice == "custom"
      ? When.moment(date, time, clock: clock)
      : held.first { $0.kind.rawValue == choice }?.at
    guard let at else {
      error = app.words.mail.past
      return
    }
    onPick(at)
  }
}
