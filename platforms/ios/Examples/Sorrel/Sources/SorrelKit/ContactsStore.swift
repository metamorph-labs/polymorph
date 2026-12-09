// Contacts: the list, one contact's page and the form that adds or changes
// one, each an emitted screen given its model and actions here.

import PolymorphUI
import SwiftUI

/// One contact as the list draws them.
struct ContactRow: Hashable {
  var id: String
  var name: String
  var line: String
  var meta: String?
  var favourite: Bool
}

/// One conversation shared with a contact.
struct ThreadRow: Hashable {
  var id: String
  var subject: String
  var line: String
  var meta: String
}

extension MailStore {
  /// When each address last sent the person mail, by lower-cased address.
  func lastHeard() -> [String: Date] {
    var heard: [String: Date] = [:]
    for conversation in conversations {
      for message in conversation.messages where message.state == .received {
        let email = message.from.email.lowercased()
        if heard[email].map({ $0 < message.at }) ?? true { heard[email] = message.at }
      }
    }
    return heard
  }

  /// The conversations a contact is in, newest first, the trash left out.
  func conversations(with email: String) -> [Conversation] {
    let email = email.lowercased()
    return conversations.filter { conversation in
      conversation.place != .trash
        && conversation.messages.contains { message in
          ([message.from] + message.to + message.cc).contains { $0.email.lowercased() == email }
        }
    }.sorted { Mailbox.latestAt($0) > Mailbox.latestAt($1) }
  }
}

struct ContactsRoute: View {
  @Environment(AppModel.self) private var app

  private var words: ContactsWords { app.words.contacts }

  var body: some View {
    ContactsView(model: model, actions: actions)
      .task { app.store.load() }
  }

  private var model: ContactsModel {
    let store = app.store
    let heard = store.lastHeard()
    let query = app.contactsQuery.trimmingCharacters(in: .whitespaces).lowercased()
    let shown = store.contacts.filter { contact in
      let found =
        query.isEmpty
        || [contact.name, contact.email, contact.company].contains {
          $0.lowercased().contains(query)
        }
      let kept =
        switch app.contactsShow {
        case "favourites": contact.favourite
        case "work": contact.kind == .work
        case "personal": contact.kind == .personal
        default: true
        }
      return found && kept && (app.contactsCompany.map { $0 == contact.company } ?? true)
    }.sorted { $0.name.localizedCompare($1.name) == .orderedAscending }
    let filtered = !query.isEmpty || app.contactsShow != "all" || app.contactsCompany != nil
    let companies = Set(store.contacts.map(\.company).filter { !$0.isEmpty }).sorted()
    let status: PMLoadStatus = store.loaded ? (shown.isEmpty ? .empty : .ready) : .loading
    return ContactsModel(
      loadStatus: app.shown(status),
      words: words,
      description: words.description(store.contacts.count),
      query: app.contactsQuery,
      show: app.contactsShow,
      shows: [
        ("all", words.everyone), ("work", words.kinds[.work] ?? ""),
        ("personal", words.kinds[.personal] ?? ""), ("favourites", words.favourites),
      ].map { .option(PMSelectOption(value: $0.0, label: $0.1)) },
      company: app.contactsCompany,
      companies: companies.map { .option(PMSelectOption(value: $0, label: $0)) },
      rows: shown.map { contact in
        ContactRow(
          id: contact.id, name: contact.name,
          line: [words.roleAt(contact.role, contact.company), contact.email]
            .filter { !$0.isEmpty }.joined(separator: " · "),
          meta: heard[contact.email.lowercased()].map { store.clock.rowTime($0) },
          favourite: contact.favourite)
      },
      emptyState: filtered
        ? PMEmptyStateProps(
          title: words.filteredTitle, icon: .search, description: words.filteredDescription,
          action: AnyView(
            PMButton(
              label: words.clear, appearance: .outlineNeutral,
              onClick: {
                app.contactsQuery = ""
                app.contactsShow = "all"
                app.contactsCompany = nil
              })))
        : PMEmptyStateProps(
          title: words.noneTitle, icon: .team, description: words.noneDescription,
          action: AnyView(
            PMButton(
              label: words.add, appearance: .softAccent, icon: .add,
              onClick: { app.router.sheet = .newContact }))))
  }

  private var actions: ContactsActions {
    ContactsActions(
      onQueryChange: { app.contactsQuery = $0 },
      onShowChange: { app.contactsShow = $0 ?? "all" },
      onCompanyChange: { app.contactsCompany = $0 },
      onOpen: { app.router.open(.contact($0)) },
      onAdd: { app.router.sheet = .newContact }, onRetry: { app.retry() })
  }
}

struct ContactRoute: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var notes: String?
  @State private var deleting = false

  private var words: ContactsWords { app.words.contacts }

  var body: some View {
    let store = app.store
    if let contact = store.contact(id) {
      ContactView(model: model(contact), actions: actions(contact))
    } else if store.loaded {
      MissingScreen(
        title: words.missingTitle, description: words.missingBody, action: words.missingAction,
        onAction: { app.router.show(.contacts) })
    } else {
      PMDetailPage(loadStatus: app.shown(.loading), onRetry: { app.retry() }, title: "") {
        EmptyView()
      }
      .task { store.load() }
    }
  }

  private func model(_ contact: Contact) -> ContactModel {
    let store = app.store
    let first = contact.name.split(separator: " ").first.map(String.init) ?? contact.name
    let heard = store.lastHeard()[contact.email.lowercased()]
    let mail = app.words.mail
    let me = store.persona?.name ?? ""
    let detail = { (text: String) in AnyView(PMText(text)) }
    return ContactModel(
      loadStatus: app.shown(.ready),
      words: words,
      name: contact.name,
      line: words.roleAt(contact.role, contact.company).isEmpty
        ? contact.email : words.roleAt(contact.role, contact.company),
      kind: words.kinds[contact.kind] ?? "",
      menu: [
        .item(
          PMMenuItemEntry(
            label: contact.favourite ? words.unfavourite : words.favourite, icon: .favorite
          ) {
            var next = contact
            next.favourite.toggle()
            store.save(next)
            app.announce(
              next.favourite
                ? words.favourited(contact.name) : words.unfavourited(contact.name), tone: .success)
          }),
        .separator,
        .item(
          PMMenuItemEntry(label: words.delete, icon: .delete, tone: .danger) { deleting = true }),
      ],
      menuLabel: words.actions(contact.name),
      details: [
        PMDescriptionListItem(term: words.termEmail, detail: detail(contact.email)),
        PMDescriptionListItem(
          term: words.termPhone,
          detail: detail(contact.phone.isEmpty ? words.noPhone : contact.phone)),
        PMDescriptionListItem(
          term: words.termCompany,
          detail: detail(contact.company.isEmpty ? words.notGiven : contact.company)),
        PMDescriptionListItem(
          term: words.termRole, detail: detail(contact.role.isEmpty ? words.notGiven : contact.role)
        ),
        PMDescriptionListItem(
          term: words.termKind, detail: detail(words.kinds[contact.kind] ?? "")),
        PMDescriptionListItem(
          term: words.termLastHeard,
          detail: detail(heard.map { store.clock.fullTime($0) } ?? words.never)),
      ],
      notesLabel: words.notesLabel(contact.name),
      notes: notes ?? contact.notes,
      notesChanged: notes.map { $0 != contact.notes } ?? false,
      mailTitle: words.mailWith(first),
      hasMail: !store.conversations(with: contact.email).isEmpty,
      noMail: words.noMail(first),
      threads: store.conversations(with: contact.email).prefix(listWindow).map { conversation in
        ThreadRow(
          id: conversation.id,
          subject: conversation.subject.isEmpty ? mail.noSubject : conversation.subject,
          line: mail.messagesCount(
            Mailbox.correspondents(conversation, me: me, meWord: mail.me),
            conversation.messages.count),
          meta: store.clock.rowTime(Mailbox.latestAt(conversation)))
      },
      deleting: deleting,
      deleteTitle: words.deleteTitle(contact.name))
  }

  private func actions(_ contact: Contact) -> ContactActions {
    let store = app.store
    return ContactActions(
      onWrite: { app.compose(to: [Party(name: contact.name, email: contact.email)]) },
      onEdit: { app.router.sheet = .editContact(contact.id) },
      onNotesChange: { notes = $0 },
      onSaveNotes: {
        var next = contact
        next.notes = (notes ?? contact.notes).trimmingCharacters(in: .whitespacesAndNewlines)
        store.save(next)
        notes = nil
        app.announce(words.notesSaved, tone: .success)
      },
      onOpenThread: { app.router.open(.thread($0)) },
      onDeletingChange: { deleting = $0 },
      onConfirmDelete: {
        deleting = false
        store.deleteContact(contact.id)
        app.router.back()
        app.announce(
          words.deleted(contact.name),
          action: PMToastAction(label: words.undo) {
            store.undo()
            app.announce(words.restored(contact.name), tone: .success)
          }, seconds: 8)
      }, onRetry: { app.retry() })
  }
}

struct ContactFormRoute: View {
  @Environment(AppModel.self) private var app
  /// The contact being changed, or nil for a new one.
  let id: String?
  @State private var held: Contact?
  @State private var tried = false

  private var words: ContactsWords { app.words.contacts }

  var body: some View {
    let contact =
      held ?? app.store.contact(id ?? "")
      ?? Contact(
        id: "", name: "", email: "", company: "", role: "", phone: "", notes: "",
        favourite: false, kind: .work)
    ContactFormView(model: model(contact), actions: actions(contact))
  }

  private func problems(_ contact: Contact) -> (name: String?, email: String?) {
    let name = contact.name.trimmingCharacters(in: .whitespaces)
    let email = contact.email.trimmingCharacters(in: .whitespaces)
    let taken = app.store.contacts.first {
      $0.id != contact.id && $0.email.lowercased() == email.lowercased()
    }
    let emailProblem: String? =
      email.isEmpty
      ? words.errorEmail
      : !Compose.isAddress(email)
        ? words.errorInvalid(email) : taken.map { words.errorTaken($0.name) }
    return (name.isEmpty ? words.errorName : nil, emailProblem)
  }

  private func model(_ contact: Contact) -> ContactFormModel {
    let found = problems(contact)
    // A clash with another contact shows as it is typed; a missing field once Save is pressed.
    let nameError = tried ? found.name : nil
    let email = contact.email.trimmingCharacters(in: .whitespaces).lowercased()
    let clash = app.store.contacts.contains {
      $0.id != contact.id && $0.email.lowercased() == email
    }
    let emailError = tried || clash ? found.email : nil
    let errors = [
      nameError.map { PMErrorSummaryError(label: $0, fieldId: "name") },
      emailError.map { PMErrorSummaryError(label: $0, fieldId: "email") },
    ].compactMap { $0 }
    let editing = id != nil
    return ContactFormModel(
      loadStatus: .ready,
      words: words,
      title: editing ? words.editTitle(app.store.contact(id ?? "")?.name ?? "") : words.newTitle,
      description: editing ? words.editDescription : words.newDescription,
      submitLabel: editing ? words.save : words.create,
      name: contact.name, nameError: nameError,
      email: contact.email, emailError: emailError,
      company: contact.company, role: contact.role, phone: contact.phone,
      kind: contact.kind.rawValue,
      kinds: ContactKind.allCases.map {
        PMSegmentedControlOption(value: $0.rawValue, label: words.kinds[$0] ?? "")
      },
      hasErrors: tried && errors.count > 1, errors: errors)
  }

  private func actions(_ contact: Contact) -> ContactFormActions {
    let edit = { (change: (inout Contact) -> Void) in
      var next = contact
      change(&next)
      held = next
    }
    return ContactFormActions(
      onNameChange: { value in edit { $0.name = value } },
      onEmailChange: { value in edit { $0.email = value } },
      onCompanyChange: { value in edit { $0.company = value } },
      onRoleChange: { value in edit { $0.role = value } },
      onPhoneChange: { value in edit { $0.phone = value } },
      onKindChange: { value in edit { $0.kind = ContactKind(rawValue: value) ?? .work } },
      onSubmit: {
        let found = problems(contact)
        guard found.name == nil, found.email == nil else {
          tried = true
          return
        }
        var next = contact
        next.name = contact.name.trimmingCharacters(in: .whitespaces)
        next.email = contact.email.trimmingCharacters(in: .whitespaces)
        let store = app.store
        if next.id.isEmpty {
          next.id = store.newId("contact")
          store.save(next)
          app.router.sheet = nil
          app.announce(words.created(next.name), tone: .success)
        } else {
          store.save(next)
          app.router.sheet = nil
          app.announce(words.saved(next.name), tone: .success)
        }
      },
      onCancel: { app.router.sheet = nil }, onRetry: { app.retry() })
  }
}
