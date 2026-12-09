// What Fennel holds, as the web app holds it (`apps/landing/src/data/types.ts`):
// accounts with their clients and invoices, who is signed in, a code on its way,
// and how the app looks. Every instant is an ISO string in UTC and every day a
// `YYYY-MM-DD` string, so the logic reads them as the web's does.

import Foundation

public enum PlanId: String, Codable, CaseIterable, Sendable {
  case free, solo, studio
}

public enum Period: String, Codable, CaseIterable, Sendable {
  case monthly, yearly
}

public enum Currency: String, Codable, CaseIterable, Sendable {
  case EUR, GBP, USD
}

public enum BusinessKind: String, Codable, CaseIterable, Sendable {
  case freelancer, studio, agency
}

public enum InvoiceStatus: String, Codable, Sendable {
  case draft, sent, paid
}

/// What a list shows: a sent invoice past its due day is overdue.
public enum InvoiceState: String, CaseIterable, Sendable {
  case draft, sent, overdue, paid
}

public enum Density: String, Codable, CaseIterable, Sendable {
  case system, compact, standard, comfortable
}

public enum Mode: String, Codable, CaseIterable, Sendable {
  case system, light, dark
}

public struct Line: Codable, Equatable, Hashable, Sendable {
  public var description: String
  public var quantity: Double
  /// The price of one, in the account's currency.
  public var rate: Double

  public init(description: String, quantity: Double, rate: Double) {
    self.description = description
    self.quantity = quantity
    self.rate = rate
  }
}

public struct InvoiceEvent: Codable, Equatable, Hashable, Sendable {
  public enum Kind: String, Codable, Sendable {
    case created, edited, sent, reminded, paid, reopened
  }

  public var at: String
  public var kind: Kind
}

public struct Invoice: Codable, Equatable, Identifiable, Sendable {
  public var id: String
  /// The number on the document, such as `2026-014`.
  public var number: String
  public var clientId: String
  public var issued: String
  public var due: String
  public var lines: [Line]
  public var note: String
  public var status: InvoiceStatus
  public var sentAt: String?
  public var paidAt: String?
  public var events: [InvoiceEvent]
}

public struct Client: Codable, Equatable, Identifiable, Sendable {
  public var id: String
  public var name: String
  public var contact: String
  public var email: String
  public var city: String
}

public struct Business: Codable, Equatable, Sendable {
  public var name: String
  public var kind: BusinessKind
  /// An ISO 3166 code.
  public var country: String
  public var currency: Currency
  /// Days a client has to pay.
  public var terms: Int
}

public struct Receipt: Codable, Equatable, Identifiable, Sendable {
  public var id: String
  public var at: String
  public var plan: PlanId
  public var period: Period
  public var amount: Double
}

public struct Preferences: Codable, Equatable, Sendable {
  public var reminders: Bool
  public var weeklySummary: Bool
}

public struct Setup: Codable, Equatable, Sendable {
  /// The step the person reached, counted from 0.
  public var step: Int
  public var finished: Bool
  /// The plan picked in the last step and not yet started.
  public var pendingPlan: PlanId?
}

public enum TourState: String, Codable, Sendable {
  case new, skipped, finished
}

public struct Account: Codable, Equatable, Identifiable, Sendable {
  public var id: String
  public var name: String
  public var email: String
  public var role: String
  /// A digest of the password. A provider account has none.
  public var secret: String?
  public var provider: String?
  public var verified: Bool
  public var createdAt: String
  public var business: Business
  public var setup: Setup
  public var plan: PlanId
  public var period: Period
  public var receipts: [Receipt]
  public var invites: [String]
  public var tour: TourState
  public var preferences: Preferences
  public var clients: [Client]
  public var invoices: [Invoice]

  public func client(_ id: String) -> Client? { clients.first { $0.id == id } }
  public func invoice(_ id: String) -> Invoice? { invoices.first { $0.id == id } }
}

/// A code on its way to an address, for a new account or a new password.
public struct Pending: Codable, Equatable, Sendable {
  public enum Purpose: String, Codable, Sendable {
    case verify, reset
  }

  public var purpose: Purpose
  public var accountId: String
  public var code: String
  public var sentAt: String
}

/// How the app looks: the same on every account, as the device has one person.
public struct Appearance: Codable, Equatable, Sendable {
  /// A catalogue pairing as `system_palette`.
  public var pairing: String
  public var mode: Mode
  public var density: Density
}

/// Everything a person changes, kept in one file.
public struct Stored: Codable, Equatable, Sendable {
  public var version: Int
  public var accounts: [Account]
  public var session: String?
  public var pending: Pending?
  /// The billing period the welcome's prices were last shown in.
  public var period: Period
  public var appearance: Appearance

  public var account: Account? { accounts.first { $0.id == session } }
}

// MARK: What the app knows and never changes

public struct Plan: Codable, Equatable, Sendable {
  public var id: PlanId
  public var name: String
  /// The price of one month when billed monthly.
  public var monthly: Double
  /// The price of one month when billed for a year at once.
  public var yearly: Double
  /// Invoices a month, or nil for no limit.
  public var invoiceLimit: Int?
  public var seats: Int
}

public enum Cell: Codable, Equatable, Sendable {
  case mark(Bool)
  case text(String)

  public init(from decoder: Decoder) throws {
    let value = try decoder.singleValueContainer()
    if let flag = try? value.decode(Bool.self) {
      self = .mark(flag)
    } else {
      self = .text(try value.decode(String.self))
    }
  }

  public func encode(to encoder: Encoder) throws {
    var value = encoder.singleValueContainer()
    switch self {
    case .mark(let flag): try value.encode(flag)
    case .text(let text): try value.encode(text)
    }
  }
}

public struct CompareRow: Codable, Equatable, Sendable {
  public var feature: String
  public var about: String?
  public var cells: [String: Cell]
}

public struct CompareGroup: Codable, Equatable, Sendable {
  public var title: String
  public var rows: [CompareRow]
}

public struct Country: Codable, Equatable, Sendable {
  public var code: String
  public var name: String
  public var currency: Currency
}

public struct Feature: Codable, Equatable, Sendable {
  public var id: String
  public var name: String
  public var title: String
  public var body: String
  public var points: [String]
  public var picture: String
}

public struct Quote: Codable, Equatable, Sendable {
  public var id: String
  public var text: String
  public var person: String
  public var role: String
}

public struct Faq: Codable, Equatable, Sendable {
  public var id: String
  public var question: String
  public var answer: String
}

public struct Number: Codable, Equatable, Sendable {
  public var label: String
  public var value: String
  public var description: String
}

/// The bundled `data.json`: the web's seed and content, with every instant as minutes before a
/// fixed moment and every day as days before it.
public struct Catalog: Sendable {
  public var demoEmail: String
  public var demoPassword: String
  /// Marta's account as the seed holds it, offsets and all, resolved by `demoAccount(now:)`.
  fileprivate var demoJSON: Holder
  public var plans: [Plan]
  public var comparison: [CompareGroup]
  public var countries: [Country]
  public var features: [Feature]
  public var quotes: [Quote]
  public var faqs: [Faq]
  public var numbers: [Number]

  public func plan(_ id: PlanId) -> Plan { plans.first { $0.id == id } ?? plans[0] }

  public func country(_ code: String) -> Country? { countries.first { $0.code == code } }

  /// Marta's account with every offset resolved against `now`: an instant is that many minutes
  /// before noon of today, a day that many days before today, so the seed keeps its shape.
  public func demoAccount(now: Date) -> Account {
    let today = Day.of(now)
    let noon = Day.date(today).addingTimeInterval(12 * 3600)
    let resolved = Catalog.resolve(demoJSON.value, today: today, noon: noon)
    guard let data = try? JSONSerialization.data(withJSONObject: resolved),
      var account = try? JSONDecoder().decode(Account.self, from: data)
    else { fatalError("The seed's account does not decode.") }
    account.receipts = account.receipts.map { receipt in
      var receipt = receipt
      receipt.id = "rc-\(Day.of(receipt.at))"
      return receipt
    }
    return account
  }

  private static func resolve(_ value: Any, today: String, noon: Date) -> Any {
    if let list = value as? [Any] { return list.map { resolve($0, today: today, noon: noon) } }
    guard let object = value as? [String: Any] else { return value }
    var out: [String: Any] = [:]
    for (key, item) in object {
      if key.hasSuffix("DaysAgo"), let days = item as? Int {
        out[String(key.dropLast(7))] = Day.add(today, -days)
      } else if key.hasSuffix("Ago") {
        let name = String(key.dropLast(3))
        if let minutes = item as? Int {
          out[name] = Instant.text(noon.addingTimeInterval(-Double(minutes) * 60))
        } else {
          out[name] = NSNull()
        }
      } else {
        out[key] = resolve(item, today: today, noon: noon)
      }
    }
    return out
  }

  public static func decode(_ data: Data) throws -> Catalog {
    struct File: Decodable {
      struct Demo: Decodable {
        var email: String
        var password: String
      }
      var demo: Demo
      var plans: [Plan]
      var comparison: [CompareGroup]
      var countries: [Country]
      var features: [Feature]
      var quotes: [Quote]
      var faqs: [Faq]
      var numbers: [Number]
    }
    let file = try JSONDecoder().decode(File.self, from: data)
    let raw = try JSONSerialization.jsonObject(with: data) as? [String: Any]
    guard let account = (raw?["demo"] as? [String: Any])?["account"] else {
      throw CocoaError(.coderValueNotFound)
    }
    return Catalog(
      demoEmail: file.demo.email, demoPassword: file.demo.password,
      demoJSON: Holder(value: account), plans: file.plans, comparison: file.comparison,
      countries: file.countries, features: file.features, quotes: file.quotes,
      faqs: file.faqs, numbers: file.numbers)
  }
}

/// The seed's account as JSON, which never changes after decoding.
fileprivate struct Holder: @unchecked Sendable {
  let value: Any
}
