// The rules Fennel keeps, as the web app keeps them (`apps/landing/src/logic/`):
// what an invoice comes to and whether it is late, the month's numbers, the
// plan's allowance, the first tasks, how strong a password is, and the checks
// every form shares. Nothing here draws or stores.

import Foundation

// MARK: Passwords

public struct Strength: Equatable, Sendable {
  /// 0 for nothing typed, 1 too short or common, up to 4.
  public var score: Int
  public var length: Bool
  public var mixed: Bool
  public var digit: Bool
  public var symbol: Bool
}

public enum Password {
  public static let minLength = 10
  static let common = ["password", "12345678", "qwerty", "letmein", "fennel", "invoice"]

  public static func strength(_ password: String) -> Strength {
    let length = password.count >= minLength
    let mixed =
      password.range(of: "[a-z]", options: .regularExpression) != nil
      && password.range(of: "[A-Z]", options: .regularExpression) != nil
    let digit = password.range(of: "[0-9]", options: .regularExpression) != nil
    let symbol = password.range(of: "[^A-Za-z0-9]", options: .regularExpression) != nil
    var strength = Strength(score: 0, length: length, mixed: mixed, digit: digit, symbol: symbol)
    if password.isEmpty { return strength }
    let lower = password.lowercased()
    if !length || common.contains(where: { lower.contains($0) }) {
      strength.score = 1
      return strength
    }
    let variety = (mixed ? 1 : 0) + (digit ? 1 : 0) + (symbol ? 1 : 0)
    let long = password.count >= 14 ? 1 : 0
    strength.score = min(4, max(2, 1 + variety + long))
    return strength
  }

  /// The web's digest of a password, so the seed's stored digest matches its password. It is not
  /// a cryptographic hash: the demo keeps nothing secret and sends nothing anywhere.
  public static func digest(_ password: String) -> String {
    var a: UInt32 = 0x811c_9dc5
    var b: UInt32 = 0x0100_0193
    for code in password.utf16 {
      a = (a ^ UInt32(code)) &* 0x0100_0193
      b = (b &+ UInt32(code)) &* 0x85eb_ca6b
    }
    return String(format: "%08x%08x", a, b)
  }
}

// MARK: Checks

public enum Check {
  public static func isEmail(_ text: String) -> Bool {
    text.trimmingCharacters(in: .whitespaces)
      .range(of: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$", options: .regularExpression) != nil
  }

  public static func normalEmail(_ text: String) -> String {
    text.trimmingCharacters(in: .whitespaces).lowercased()
  }

  /// A six-digit code from a number between 0 and 1.
  public static func code(_ random: Double) -> String { String(Int(random * 900_000) + 100_000) }

  /// A code as it is read: `482 913`.
  public static func spaced(_ code: String) -> String {
    "\(code.prefix(3)) \(code.dropFirst(3))"
  }

  public static func trimmed(_ text: String) -> String {
    text.trimmingCharacters(in: .whitespacesAndNewlines)
  }
}

// MARK: Invoices

public enum Ledger {
  /// What an invoice's lines come to.
  public static func total(_ lines: [Line]) -> Double {
    (lines.reduce(0) { $0 + $1.quantity * $1.rate } * 100).rounded() / 100
  }

  public static func total(_ invoice: Invoice) -> Double { total(invoice.lines) }

  /// A sent invoice past its due day is overdue.
  public static func state(_ invoice: Invoice, today: String) -> InvoiceState {
    if invoice.status == .sent && Day.between(invoice.due, today) > 0 { return .overdue }
    switch invoice.status {
    case .draft: return .draft
    case .sent: return .sent
    case .paid: return .paid
    }
  }

  /// The next number in the year's run: `2026-015` after `2026-014`.
  public static func nextNumber(_ invoices: [Invoice], today: String) -> String {
    let year = String(today.prefix(4))
    let taken = invoices.filter { $0.number.hasPrefix("\(year)-") }
      .compactMap { Int($0.number.dropFirst(5)) }
    return String(format: "%@-%03d", year, (taken.max() ?? 0) + 1)
  }

  public struct Summary: Equatable, Sendable {
    public var outstanding = 0.0
    public var outstandingCount = 0
    public var overdue = 0.0
    public var overdueCount = 0
    public var paidThisMonth = 0.0
    public var paidLastMonth = 0.0
    /// Mean days from sent to paid over the last 90 days, or nil with none paid.
    public var daysToPay: Int?
    /// Issued in this month, drafts included.
    public var issuedThisMonth = 0
  }

  public static func summarise(_ invoices: [Invoice], today: String) -> Summary {
    let month = Day.month(today)
    let last = Day.addMonths(month, -1)
    var summary = Summary()
    var waits: [Int] = []
    for invoice in invoices {
      let amount = total(invoice)
      if Day.month(invoice.issued) == month { summary.issuedThisMonth += 1 }
      if invoice.status == .sent {
        summary.outstanding += amount
        summary.outstandingCount += 1
        if state(invoice, today: today) == .overdue {
          summary.overdue += amount
          summary.overdueCount += 1
        }
      }
      if invoice.status == .paid, let paidAt = invoice.paidAt {
        if Day.month(paidAt) == month { summary.paidThisMonth += amount }
        if Day.month(paidAt) == last { summary.paidLastMonth += amount }
        if let sentAt = invoice.sentAt, Day.between(paidAt, today) <= 90 {
          waits.append(max(0, Day.between(sentAt, paidAt)))
        }
      }
    }
    if !waits.isEmpty {
      summary.daysToPay = Int((Double(waits.reduce(0, +)) / Double(waits.count)).rounded())
    }
    return summary
  }

  public struct MonthIncome: Equatable, Sendable {
    /// `YYYY-MM`.
    public var month: String
    public var paid: Double
    /// Sent in the month and still unpaid.
    public var waiting: Double
  }

  /// Income for each of the last `count` months, the oldest first.
  public static func income(_ invoices: [Invoice], today: String, count: Int) -> [MonthIncome] {
    let end = Day.month(today)
    return (0..<count).map { index in
      let month = Day.addMonths(end, index - count + 1)
      var paid = 0.0
      var waiting = 0.0
      for invoice in invoices {
        if invoice.status == .paid, let paidAt = invoice.paidAt, Day.month(paidAt) == month {
          paid += total(invoice)
        }
        if invoice.status == .sent && Day.month(invoice.issued) == month {
          waiting += total(invoice)
        }
      }
      return MonthIncome(month: month, paid: paid.rounded(), waiting: waiting.rounded())
    }
  }

  /// The invoices still to be paid, the oldest due day first.
  public static func waiting(_ invoices: [Invoice]) -> [Invoice] {
    invoices.filter { $0.status == .sent }.sorted { $0.due < $1.due }
  }

  public struct ClientTotals: Equatable, Sendable {
    public var client: Client
    public var invoiced: Double
    public var outstanding: Double
    public var count: Int
    /// Invoiced in each of the last six months, the oldest first.
    public var trend: [Double]
  }

  public static func clientTotals(_ account: Account, today: String) -> [ClientTotals] {
    let end = Day.month(today)
    let months = (0..<6).map { Day.addMonths(end, $0 - 5) }
    return account.clients.map { client in
      let theirs = account.invoices.filter { $0.clientId == client.id }
      let billed = theirs.filter { $0.status != .draft }
      return ClientTotals(
        client: client,
        invoiced: billed.reduce(0) { $0 + total($1) },
        outstanding: theirs.filter { $0.status == .sent }.reduce(0) { $0 + total($1) },
        count: theirs.count,
        trend: months.map { month in
          billed.filter { Day.month($0.issued) == month }.reduce(0) { $0 + total($1) }
        })
    }
  }
}

// MARK: Plans

public enum Billing {
  public static func monthlyPrice(_ plan: Plan, _ period: Period) -> Double {
    period == .yearly ? plan.yearly : plan.monthly
  }

  /// What is charged at once: a month, or twelve of the yearly month.
  public static func charge(_ plan: Plan, _ period: Period) -> Double {
    period == .yearly ? plan.yearly * 12 : plan.monthly
  }

  public static func isUpgrade(from: PlanId, to: PlanId) -> Bool {
    let order = PlanId.allCases
    return order.firstIndex(of: to)! > order.firstIndex(of: from)!
  }

  /// Whether the account has never paid for a plan, so its first one starts with free days.
  public static func hasTrial(_ account: Account) -> Bool { account.receipts.isEmpty }

  /// The day the plan next renews, or nil on the free plan.
  public static func renewsOn(_ account: Account) -> String? {
    guard account.plan != .free, let last = account.receipts.last else { return nil }
    return Day.add(Day.of(last.at), last.period == .yearly ? 365 : 30)
  }

  /// How many invoices the plan allows this month, or nil with no limit.
  public static func allowance(_ account: Account, _ plan: Plan, today: String) -> (
    used: Int, limit: Int
  )? {
    guard let limit = plan.invoiceLimit else { return nil }
    return (Ledger.summarise(account.invoices, today: today).issuedThisMonth, limit)
  }
}

// MARK: First tasks

public enum TaskId: String, CaseIterable, Sendable {
  case setup, send, paid, invite, tour
}

public enum Tasks {
  /// The first tasks of an account, each done when the account shows it. Nothing is ticked by hand.
  public static func of(_ account: Account) -> [(id: TaskId, done: Bool)] {
    [
      (.setup, account.setup.finished),
      (.send, account.invoices.contains { $0.status != .draft }),
      (.paid, account.invoices.contains { $0.status == .paid }),
      (.invite, !account.invites.isEmpty),
      (.tour, account.tour == .finished),
    ]
  }
}
