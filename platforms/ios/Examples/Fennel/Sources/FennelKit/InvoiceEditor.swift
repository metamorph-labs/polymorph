// Making or editing an invoice, in a sheet, as the web's editor drawer: the
// client (picked, or named to add them), the days of issue and due, the lines
// with their quantity and rate, a note, and the total as it is typed. Leaving
// with unsaved changes asks first. Written by hand: the lines are a list the
// person grows and shrinks.

import PolymorphUI
import SwiftUI

extension PMCalendarDate {
  init(day: String) {
    let parts = day.split(separator: "-").compactMap { Double($0) }
    self.init(year: parts[0], month: parts[1], day: parts[2])
  }

  var text: String { String(format: "%04d-%02d-%02d", Int(year), Int(month), Int(day)) }
}

/// A line as the editor holds it, with an id that stays while lines are removed.
struct DraftLine: Equatable, Identifiable {
  var id = UUID()
  var description = ""
  var quantity: Double? = 1
  var rate: Double?
}

struct InvoiceEditor: View {
  @Environment(AppModel.self) private var app
  let id: String?
  let client: String?
  @State private var clientId: String?
  @State private var clientText = ""
  @State private var search = ""
  @State private var issued: String?
  @State private var due: String?
  @State private var lines: [DraftLine] = [DraftLine()]
  @State private var note = ""
  @State private var tried = false
  @State private var started = false
  @State private var first: [String] = []
  @State private var discarding = false

  private var words: EditorWords { app.words.editor }

  private var faults: [(field: String, text: String)] {
    var faults: [(String, String)] = []
    if clientId == nil && Check.trimmed(clientText).isEmpty {
      faults.append(("client", words.clientMissing))
    }
    if issued == nil { faults.append(("issued", words.issuedMissing)) }
    if due == nil {
      faults.append(("due", words.dueMissing))
    } else if let issued, let due, due < issued {
      faults.append(("due", words.dueEarly))
    }
    for (index, line) in lines.enumerated() {
      if Check.trimmed(line.description).isEmpty {
        faults.append(("line-\(index)", words.lineMissing(index + 1)))
      } else if (line.quantity ?? 0) <= 0 || (line.rate ?? 0) <= 0 {
        faults.append(("line-\(index)", words.lineZero(index + 1)))
      }
    }
    return faults
  }

  private func fault(_ field: String) -> String? {
    tried ? faults.first { $0.field == field }?.text : nil
  }

  /// What the form holds, to tell whether anything changed since it opened.
  private var snapshot: [String] {
    [clientId ?? "", clientText, issued ?? "", due ?? "", note]
      + lines.map { "\($0.description)|\($0.quantity ?? 0)|\($0.rate ?? 0)" }
  }

  var body: some View {
    let store = app.store
    let account = store.account
    let currency = account?.business.currency ?? .EUR
    let editing = id.flatMap { account?.invoice($0) }
    let total = Ledger.total(
      lines.map { Line(description: $0.description, quantity: $0.quantity ?? 0, rate: $0.rate ?? 0) }
    )
    PMFormPage(
      loadStatus: .ready,
      title: editing.map { words.edit($0.number) } ?? words.new,
      actions: {
        PMButton(label: words.cancel, appearance: .outlineNeutral, onClick: cancel)
        PMButton(
          label: editing == nil ? words.save : words.saveChanges, appearance: .solidAccent,
          type: .submit)
      },
      description: words.description,
      onSubmit: save
    ) {
      PMStack(gap: .s5) {
        if tried, !faults.isEmpty {
          PMErrorSummary(
            title: words.summary(faults.count),
            errors: faults.map { PMErrorSummaryError(label: $0.text, fieldId: $0.field) })
        }
        PMFormField(
          label: words.client, description: words.clientDescription, error: fault("client"),
          required: true, id: "client"
        ) {
          PMCombobox(
            options: (account?.clients ?? []).sorted { $0.name < $1.name }.map {
              PMComboboxOption(value: $0.id, label: $0.name)
            },
            value: clientId,
            onChange: { picked in
              clientId = picked
              if let picked, let found = account?.client(picked) {
                clientText = found.name
              } else {
                clientText = search
              }
            },
            // The search text is the list's own. With no client chosen it is the name of a new
            // client: the text kept by Return, or nothing once the list closes.
            inputValue: search,
            onInputChange: { text in
              search = text
              if clientId == nil { clientText = text }
            },
            allowsCustomValue: true, emptyMessage: words.clientEmpty,
            placeholder: words.clientPlaceholder, invalid: fault("client") != nil)
        }
        PMFormField(label: words.issued, error: fault("issued"), required: true, id: "issued") {
          PMDatePicker(
            value: issued.map { PMCalendarDate(day: $0) },
            onChange: { issued = $0?.text }, locale: "en-GB", invalid: fault("issued") != nil)
        }
        PMFormField(label: words.due, error: fault("due"), required: true, id: "due") {
          PMDatePicker(
            value: due.map { PMCalendarDate(day: $0) },
            onChange: { due = $0?.text }, locale: "en-GB", invalid: fault("due") != nil)
        }
        PMHeading(words.lines, level: .level2, size: .md)
        ForEach(Array(lines.enumerated()), id: \.element.id) { index, line in
          PMCard(
            title: words.line(index + 1), headingLevel: .headingLevel3,
            trailing: {
              if lines.count > 1 {
                PMButton(
                  label: words.remove(index + 1), appearance: .ghostDanger, size: .sm,
                  icon: .delete, iconOnly: true,
                  onClick: { lines.removeAll { $0.id == line.id } })
              }
            }
          ) {
            PMStack(gap: .s3) {
              PMFormField(
                label: words.description2, error: fault("line-\(index)"), id: "line-\(index)"
              ) {
                PMInput(
                  value: line.description,
                  onChange: { text in update(line.id) { $0.description = text } })
              }
              PMGrid(columns: .columns2, gap: .s3) {
                PMFormField(label: words.quantity) {
                  PMNumberInput(
                    value: line.quantity,
                    onChange: { value in update(line.id) { $0.quantity = value } }, min: 0,
                    step: 1)
                }
                PMFormField(label: words.rate) {
                  PMNumberInput(
                    value: line.rate,
                    onChange: { value in update(line.id) { $0.rate = value } }, min: 0,
                    step: 10,
                    format: PMNumberFormat(currency: currency.rawValue, style: .currency))
                }
              }
            }
          }
        }
        PMButton(
          label: words.add, appearance: .outlineNeutral, icon: .add,
          onClick: { lines.append(DraftLine()) })
        PMFormField(label: words.note, description: words.noteDescription) {
          PMTextarea(rows: 3, value: note, onChange: { note = $0 })
        }
        PMDescriptionList(items: [
          PMDescriptionListItem(
            term: words.total,
            detail: AnyView(PMText(size: .md) { Text(Format.money(total, currency)) }))
        ])
        PMConfirmDialog(
          title: words.discardTitle, confirmLabel: words.discard,
          onConfirm: {
            discarding = false
            app.router.sheet = nil
          }, description: words.discardBody, tone: .danger, cancelLabel: words.keep,
          open: discarding, onOpenChange: { discarding = $0 })
      }
    }
    .interactiveDismissDisabled(snapshot != first)
    .onAppear(perform: start)
  }

  private func update(_ id: UUID, _ edit: (inout DraftLine) -> Void) {
    guard let index = lines.firstIndex(where: { $0.id == id }) else { return }
    edit(&lines[index])
  }

  private func start() {
    guard !started else { return }
    started = true
    let store = app.store
    if let id, let invoice = store.account?.invoice(id) {
      clientId = invoice.clientId
      clientText = store.account?.client(invoice.clientId)?.name ?? ""
      issued = invoice.issued
      due = invoice.due
      lines = invoice.lines.map {
        DraftLine(description: $0.description, quantity: $0.quantity, rate: $0.rate)
      }
      note = invoice.note
    } else {
      issued = store.today
      due = Day.add(store.today, store.account?.business.terms ?? 30)
      if let client, let found = store.account?.client(client) {
        clientId = client
        clientText = found.name
      }
    }
    first = snapshot
  }

  private func cancel() {
    if snapshot != first {
      discarding = true
    } else {
      app.router.sheet = nil
    }
  }

  private func save() {
    tried = true
    guard faults.isEmpty, let issued, let due else { return }
    let store = app.store
    let owner = clientId ?? store.client(named: clientText).id
    let saved = lines.map {
      Line(description: Check.trimmed($0.description), quantity: $0.quantity ?? 0, rate: $0.rate ?? 0)
    }
    if let id, var invoice = store.account?.invoice(id) {
      invoice.clientId = owner
      invoice.issued = issued
      invoice.due = due
      invoice.lines = saved
      invoice.note = Check.trimmed(note)
      invoice.events.append(InvoiceEvent(at: store.now, kind: .edited))
      store.save(invoice)
      app.router.sheet = nil
      app.announce(words.saved, tone: .success)
    } else {
      var invoice = store.draft(clientId: owner, lines: saved, note: Check.trimmed(note))
      invoice.issued = issued
      invoice.due = due
      store.save(invoice)
      app.router.sheet = nil
      app.openInvoice(invoice.id)
      app.announce(words.created(invoice.number), tone: .success)
    }
  }
}
