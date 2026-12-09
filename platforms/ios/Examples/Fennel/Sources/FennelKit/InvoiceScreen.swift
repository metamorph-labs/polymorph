// One invoice, as the web's invoice page: its status, the step it can take
// next (send a draft, mark a sent one paid or remind the client), its details,
// its lines and total, the note, and what happened to it. The menu holds the
// rest: duplicate, mark unpaid, back to draft, delete a draft (asked first,
// with undo). A missing invoice says so with one way back. Written by hand:
// which actions show follows the invoice's status, and the lines are a table.

import PolymorphUI
import SwiftUI

struct InvoiceScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var deleting = false
  @State private var refreshing = false

  var body: some View {
    Group {
      if let account = app.store.account, let invoice = account.invoice(id) {
        page(account, invoice)
      } else {
        MissingScreen()
      }
    }
    .task { await app.load("invoice") }
  }

  private func page(_ account: Account, _ invoice: Invoice) -> some View {
    let words = app.words.invoice
    let store = app.store
    let today = store.today
    let state = Ledger.state(invoice, today: today)
    let client = account.client(invoice.clientId)
    let currency = account.business.currency
    let name = client?.name ?? ""
    let natural: PMLoadStatus = app.forced == .empty ? .ready : app.shown(.ready, page: "invoice")
    return PMDetailPage(
      loadStatus: natural,
      onRetry: { app.retry() },
      title: words.title(invoice.number),
      meta: {
        PMInline(gap: .s2, align: .center, wrap: true) {
          PMBadge(app.words.status(state), tone: statusTone(state))
          PMText(tone: .secondary) {
            Text("\(name) · \(Format.money(Ledger.total(invoice), currency))")
          }
        }
      },
      actions: {
        switch invoice.status {
        case .draft:
          PMButton(
            label: words.send, appearance: .solidAccent, icon: .send,
            onClick: {
              store.send(invoice.id)
              app.announce(words.sent(name), tone: .success, seconds: 5)
            })
          PMButton(
            label: words.edit, appearance: .outlineNeutral, icon: .edit,
            onClick: { app.router.sheet = .editInvoice(invoice.id) })
        case .sent:
          PMButton(
            label: words.paid, appearance: .solidAccent, icon: .confirm,
            onClick: {
              store.markPaid(invoice.id)
              app.announce(words.markedPaid, tone: .success)
            })
          PMButton(
            label: words.remind, appearance: .outlineNeutral, icon: .mail,
            onClick: {
              store.remind(invoice.id)
              app.announce(words.reminded(name), tone: .success)
            })
        case .paid:
          EmptyView()
        }
        menu(invoice)
      },
      onRefresh: {
        refreshing = true
        Task {
          try? await Task.sleep(for: .seconds(store.loadSeconds))
          refreshing = false
        }
      },
      refreshing: refreshing
    ) {
      PMStack(gap: .s6) {
        if state == .overdue {
          PMAlert(tone: .danger, title: words.overdueTitle) {
            Text(words.overdue(Day.between(invoice.due, today)))
          }
        }
        PMCard(title: words.details, headingLevel: .headingLevel2) {
          PMDescriptionList(items: [
            item(words.client, name),
            item(words.contact, [client?.contact, client?.email].compactMap { $0 }
              .filter { !$0.isEmpty }.joined(separator: " · ")),
            item(words.issued, Format.day(invoice.issued)),
            item(words.due, Format.day(invoice.due)),
            item(words.sentOn, invoice.sentAt.map(Format.day) ?? words.notYet),
            item(words.paidOn, invoice.paidAt.map(Format.day) ?? words.notYet),
          ])
        }
        PMCard(title: words.lines, headingLevel: .headingLevel2) {
          PMStack(gap: .s3) {
            PMTable(caption: words.linesCaption) {
              PMTable.Head {
                PMTable.Row {
                  PMTable.Header { Text(words.description) }
                  PMTable.Header(numeric: true) { Text(words.quantity) }
                  PMTable.Header(numeric: true) { Text(words.amount) }
                }
              }
              PMTableBody {
                ForEach(Array(invoice.lines.enumerated()), id: \.offset) { _, line in
                  PMTable.Row {
                    PMTable.Cell { Text(line.description) }
                    PMTable.Cell(numeric: true) { Text(Format.plain(line.quantity)) }
                    PMTable.Cell(numeric: true) {
                      Text(Format.money(line.quantity * line.rate, currency))
                    }
                  }
                }
              }
              PMTable.Foot {
                PMTable.Row {
                  PMTable.Cell { Text(words.total) }
                  PMTable.Cell { EmptyView() }
                  PMTable.Cell(numeric: true) {
                    Text(Format.money(Ledger.total(invoice), currency))
                  }
                }
              }
            }
            if !invoice.note.isEmpty {
              PMText(size: .sm, tone: .secondary) { Text("\(words.note): \(invoice.note)") }
            }
          }
        }
        PMCard(title: words.history, headingLevel: .headingLevel2) {
          PMTimeline(
            events: invoice.events.reversed().map { event in
              PMTimelineEvent(
                title: words.events[event.kind] ?? "", time: Format.day(event.at),
                tone: event.kind == .paid ? .success : event.kind == .reminded ? .warning : nil)
            }, label: words.historyLabel)
        }
        PMConfirmDialog(
          title: words.deleteTitle(invoice.number), confirmLabel: words.delete,
          onConfirm: {
            deleting = false
            app.deleteInvoice(invoice.id)
          }, description: words.deleteBody, tone: .danger, cancelLabel: app.words.common.cancel,
          open: deleting, onOpenChange: { deleting = $0 })
      }
    }
  }

  private func item(_ term: String, _ detail: String) -> PMDescriptionListItem {
    PMDescriptionListItem(term: term, detail: AnyView(PMText { Text(detail) }))
  }

  private func menu(_ invoice: Invoice) -> some View {
    let words = app.words.invoice
    let store = app.store
    var items: [PMMenuEntry] = [
      .item(
        PMMenuItemEntry(
          label: words.duplicate, icon: .duplicate,
          onSelect: {
            if let copy = store.duplicate(invoice.id) {
              app.router.back()
              app.openInvoice(copy.id)
              app.announce(words.duplicated(copy.number), tone: .success)
            }
          }))
    ]
    switch invoice.status {
    case .paid:
      items.append(
        .item(
          PMMenuItemEntry(
            label: words.reopen, icon: .undo,
            onSelect: {
              store.reopen(invoice.id)
              app.announce(words.reopened)
            })))
    case .sent:
      items.append(
        .item(
          PMMenuItemEntry(
            label: words.unsend, icon: .undo,
            onSelect: {
              store.unsend(invoice.id)
              app.announce(words.unsent)
            })))
    case .draft:
      items.append(.separator)
      items.append(
        .item(
          PMMenuItemEntry(
            label: words.delete, icon: .delete, tone: .danger,
            onSelect: { deleting = true })))
    }
    return PMMenu(
      trigger: {
        PMButton(
          label: words.more, appearance: .outlineNeutral, icon: .overflow, iconOnly: true)
      }, items: items)
  }
}

/// A record that is not there: what is missing, and one way back.
struct MissingScreen: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    let words = app.words.missing
    PMDetailPage(loadStatus: .ready, title: words.title) {
      PMEmptyState(
        title: words.title, icon: .search, description: words.body,
        action: {
          PMButton(
            label: words.action, appearance: .outlineNeutral,
            onClick: { app.router.show(.invoices) })
        })
    }
  }
}
