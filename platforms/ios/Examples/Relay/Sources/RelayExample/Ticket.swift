// Relay's own types, which the emitted screens name: a ticket, the queue's
// four numbers, and a reply in a ticket's thread. The specs declare them under
// `./tickets`, the app's module, so the emitted files use them by name and
// import nothing for them.

import PolymorphUI

/// One conversation in the queue.
struct Ticket: Hashable, Sendable {
  enum Status: String, CaseIterable, Sendable {
    case open, waiting, solved
  }

  enum Priority: String, CaseIterable, Sendable {
    case low, normal, high, urgent
  }

  let id: String
  let subject: String
  let requester: String
  let status: Status
  let priority: Priority
  /// When it last changed, already formatted for the queue.
  let updated: String
}

/// One message in a ticket's thread: the customer's, or an agent's reply.
struct Reply: Hashable, Sendable {
  let id: String
  let author: String
  let body: String
  /// A note only the team sees, which the customer is never sent.
  let isInternal: Bool
}

extension Reply {
  /// A short thread, for previews and the example's renders.
  static let samples: [Reply] = [
    Reply(
      id: "R-1", author: "dana@northwind.example",
      body: "We were charged twice for the March invoice.", isInternal: false),
    Reply(
      id: "R-2", author: "Rowan Ellis", body: "Both charges are on the card statement.",
      isInternal: true),
    Reply(
      id: "R-3", author: "Rowan Ellis", body: "The second charge is refunded today.",
      isInternal: false),
  ]
}

/// The queue's four numbers: the summary band above the filters. The store
/// derives them from every ticket, not from the filtered view, so the band
/// keeps its numbers while a filter matches nothing.
struct QueueStats {
  var open: PMStatProps
  var urgent: PMStatProps
  var response: PMStatProps
  var solved: PMStatProps
}

extension QueueStats {
  /// The four numbers of `tickets`.
  init(_ tickets: [Ticket]) {
    let count = { (keep: (Ticket) -> Bool) in String(tickets.filter(keep).count) }
    open = PMStatProps(label: "Open", value: count { $0.status == .open })
    urgent = PMStatProps(
      label: "Urgent", value: count { $0.priority == .urgent && $0.status != .solved })
    // The service reports no response times, so the example shows one week's.
    response =
      tickets.isEmpty
      ? PMStatProps(label: "First response", value: "—")
      : PMStatProps(
        label: "First response", value: "1h 04m",
        trend: PMStatTrend(direction: .down, label: "12 min faster"))
    solved = PMStatProps(label: "Solved", value: count { $0.status == .solved })
  }
}

extension Ticket {
  /// A morning's queue, for previews and the example's renders.
  static let samples: [Ticket] = [
    Ticket(
      id: "T-1042", subject: "Refund for a duplicate charge", requester: "dana@northwind.example",
      status: .open, priority: .urgent, updated: "4 min ago"),
    Ticket(
      id: "T-1041", subject: "Cannot sign in on mobile", requester: "lee@contoso.example",
      status: .open, priority: .high, updated: "18 min ago"),
    Ticket(
      id: "T-1039", subject: "Webhook retries stop after the first 5xx",
      requester: "ops@fabrikam.example", status: .waiting, priority: .normal, updated: "1 h ago"),
    Ticket(
      id: "T-1036", subject: "Invoice address is wrong", requester: "ap@tailspin.example",
      status: .solved, priority: .low, updated: "Yesterday"),
  ]
}
