// A client, new or held: the emitted FormPage's model and actions, in a sheet.
// A name already used by another client is refused. A held client shows what
// they were invoiced, opens their invoices, and, with none, can be deleted
// with undo.

import PolymorphUI
import SwiftUI

struct ClientRoute: View {
  @Environment(AppModel.self) private var app
  let id: String?
  @State private var name = ""
  @State private var contact = ""
  @State private var email = ""
  @State private var city = ""
  @State private var tried = false
  @State private var started = false
  @State private var deleting = false

  private var faults: [(field: String, text: String)] {
    let words = app.words.client
    var faults: [(String, String)] = []
    let trimmed = Check.trimmed(name)
    if trimmed.isEmpty {
      faults.append(("name", words.nameMissing))
    } else if app.store.account?.clients.contains(where: {
      $0.id != id && $0.name.lowercased() == trimmed.lowercased()
    }) ?? false {
      faults.append(("name", words.nameTaken))
    }
    if !Check.trimmed(email).isEmpty, !Check.isEmail(email) {
      faults.append(("email", words.emailInvalid))
    }
    return faults
  }

  var body: some View {
    let words = app.words.client
    let store = app.store
    let account = store.account
    let held = id.flatMap { account?.client($0) }
    let totals =
      held.flatMap { client in
        account.flatMap { Ledger.clientTotals($0, today: store.today).first { $0.client.id == client.id } }
      }
    let currency = account?.business.currency ?? .EUR
    let shown = tried ? faults : []
    ClientView(
      model: ClientModel(
        loadStatus: .ready, words: words,
        title: held.map { words.edit($0.name) } ?? words.new,
        name: name, nameError: shown.first { $0.field == "name" }?.text,
        contact: contact, email: email, emailError: shown.first { $0.field == "email" }?.text,
        city: city, faulty: !shown.isEmpty, summary: words.summary(shown.count),
        errors: shown.map { PMErrorSummaryError(label: $0.text, fieldId: $0.field) },
        held: held != nil,
        totals: [
          PMDescriptionListItem(
            term: words.invoiced,
            detail: AnyView(PMText { Text(Format.money(totals?.invoiced ?? 0, currency)) })),
          PMDescriptionListItem(
            term: words.outstanding,
            detail: AnyView(PMText { Text(Format.money(totals?.outstanding ?? 0, currency)) })),
        ],
        seeInvoices: words.invoices(totals?.count ?? 0),
        locked: (totals?.count ?? 0) > 0,
        deleteTitle: words.deleteTitle(held?.name ?? ""), deleting: deleting),
      actions: ClientActions(
        onNameChange: { name = $0 }, onContactChange: { contact = $0 },
        onEmailChange: { email = $0 }, onCityChange: { city = $0 },
        onSeeInvoices: { if let id { app.invoices(of: id) } },
        onDeletingChange: { deleting = $0 },
        onDelete: {
          deleting = false
          guard let id, let restore = store.deleteClient(id) else { return }
          app.router.sheet = nil
          app.announce(
            words.deleted(held?.name ?? ""),
            action: PMToastAction(label: app.words.common.undo) { restore() }, seconds: 7)
        },
        onCancel: { app.router.sheet = nil },
        onSave: save))
    .onAppear {
      guard !started else { return }
      started = true
      if let held {
        name = held.name
        contact = held.contact
        email = held.email
        city = held.city
      }
    }
  }

  private func save() {
    tried = true
    guard faults.isEmpty else { return }
    let store = app.store
    let client = Client(
      id: id ?? store.id("cl"), name: Check.trimmed(name), contact: Check.trimmed(contact),
      email: Check.trimmed(email), city: Check.trimmed(city))
    store.save(client)
    app.router.sheet = nil
    app.announce(app.words.client.saved, tone: .success)
  }
}
