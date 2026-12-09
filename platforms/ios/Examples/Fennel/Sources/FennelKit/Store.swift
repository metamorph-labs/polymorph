// Everything a person changes: the accounts with their clients and invoices,
// who is signed in, a code on its way and how the app looks. It starts from the
// seed, is written to a JSON file after every change and read at the next
// launch, as the web app keeps one document in `localStorage`. Which pages have
// loaded once belongs to one launch and is not stored.

import Foundation
import Observation

public enum SignInResult: Equatable, Sendable {
  case signedIn, wrong, providerOnly
}

public enum ResetStart: Equatable, Sendable {
  case sent, unknown, providerOnly
}

@MainActor @Observable
public final class FennelStore {
  public let catalog: Catalog
  public var state: Stored {
    didSet { if state != oldValue { write() } }
  }
  /// Pages that have shown their first load in this launch.
  public var loaded: Set<String> = []
  /// How long a page's first load and a stand-in service's work take.
  public var loadSeconds: Double
  @ObservationIgnored private let storage: URL?
  @ObservationIgnored public var clock: () -> Date
  @ObservationIgnored public var random: () -> Double

  public init(
    catalog: Catalog, storage: URL?, clock: @escaping () -> Date = Date.init,
    random: @escaping () -> Double = { Double.random(in: 0..<1) }, loadSeconds: Double = 0.9
  ) {
    self.catalog = catalog
    self.storage = storage
    self.clock = clock
    self.random = random
    self.loadSeconds = loadSeconds
    let held = storage.flatMap { try? Data(contentsOf: $0) }
      .flatMap { try? JSONDecoder().decode(Stored.self, from: $0) }
    state = held ?? Self.seed(catalog, now: clock())
  }

  /// The document a first launch starts from: Marta's account and nobody signed in.
  public static func seed(_ catalog: Catalog, now: Date) -> Stored {
    Stored(
      version: 1, accounts: [catalog.demoAccount(now: now)], session: nil, pending: nil,
      period: .yearly,
      appearance: Appearance(pairing: "press_carmine", mode: .system, density: .system))
  }

  private func write() {
    guard let storage else { return }
    try? FileManager.default.createDirectory(
      at: storage.deletingLastPathComponent(), withIntermediateDirectories: true)
    if let data = try? JSONEncoder().encode(state) { try? data.write(to: storage) }
  }

  public var now: String { Instant.text(clock()) }
  public var today: String { Day.of(clock()) }
  public var account: Account? { state.account }
  public var signedIn: Bool { state.account != nil }
  public var demoId: String { "acct-marta" }

  func id(_ prefix: String) -> String {
    let stamp = String(Int(clock().timeIntervalSince1970 * 1000), radix: 36)
    let tail = String(Int(random() * 1296), radix: 36)
    return "\(prefix)-\(stamp)\(tail.count < 2 ? "0" + tail : tail)"
  }

  /// Changes the account signed in.
  public func change(_ edit: (inout Account) -> Void) {
    guard let index = state.accounts.firstIndex(where: { $0.id == state.session }) else { return }
    edit(&state.accounts[index])
  }

  public func plan(of account: Account) -> Plan { catalog.plan(account.plan) }

  // MARK: Accounts

  public func account(email: String) -> Account? {
    let email = Check.normalEmail(email)
    return state.accounts.first { $0.email == email }
  }

  /// A new account: on the free plan, with nothing set up and nothing in it.
  func newAccount(
    name: String, email: String, secret: String?, provider: String?, verified: Bool,
    wanted: PlanId?
  ) -> Account {
    Account(
      id: id("acct"), name: name, email: email, role: "", secret: secret, provider: provider,
      verified: verified, createdAt: now,
      business: Business(name: "", kind: .freelancer, country: "PT", currency: .EUR, terms: 30),
      setup: Setup(step: 0, finished: false, pendingPlan: wanted == .free ? nil : wanted),
      plan: .free, period: .monthly, receipts: [], invites: [], tour: .new,
      preferences: Preferences(reminders: true, weeklySummary: true), clients: [], invoices: [])
  }

  /// Whether an address is taken by a confirmed account.
  public func taken(_ email: String) -> Bool {
    account(email: email).map(\.verified) ?? false
  }

  /// Makes an unconfirmed account and sends it a code. An address signed up again before it was
  /// confirmed replaces the unconfirmed account.
  @discardableResult
  public func signUp(name: String, email: String, password: String, wanted: PlanId?) -> String {
    let email = Check.normalEmail(email)
    let account = newAccount(
      name: Check.trimmed(name), email: email, secret: Password.digest(password), provider: nil,
      verified: false, wanted: wanted)
    state.accounts.removeAll { $0.email == email && !$0.verified }
    state.accounts.append(account)
    let code = Check.code(random())
    state.pending = Pending(purpose: .verify, accountId: account.id, code: code, sentAt: now)
    return code
  }

  /// Signs in as the stand-in provider's person, making the account the first time.
  public func continueWithProvider(name: String, email: String, wanted: PlanId?) {
    if let held = account(email: email) {
      state.session = held.id
      return
    }
    let account = newAccount(
      name: name, email: email, secret: nil, provider: "google", verified: true, wanted: wanted)
    state.accounts.append(account)
    state.session = account.id
  }

  public var pendingAccount: Account? {
    state.pending.flatMap { pending in state.accounts.first { $0.id == pending.accountId } }
  }

  /// A new code for the address waiting.
  public func resend() {
    guard var pending = state.pending else { return }
    pending.code = Check.code(random())
    pending.sentAt = now
    state.pending = pending
  }

  /// Confirms the code. Right, the account is confirmed and signed in.
  public func verify(_ code: String) -> Bool {
    guard let pending = state.pending, pending.purpose == .verify, pending.code == code,
      let index = state.accounts.firstIndex(where: { $0.id == pending.accountId })
    else { return false }
    state.accounts[index].verified = true
    state.session = pending.accountId
    state.pending = nil
    return true
  }

  public func signIn(email: String, password: String) -> SignInResult {
    guard let held = account(email: email), held.verified else { return .wrong }
    guard let secret = held.secret else { return .providerOnly }
    guard secret == Password.digest(password) else { return .wrong }
    state.session = held.id
    return .signedIn
  }

  public func signInDemo() {
    if state.accounts.contains(where: { $0.id == demoId }) {
      state.session = demoId
    } else {
      state.accounts.append(catalog.demoAccount(now: clock()))
      state.session = demoId
    }
  }

  public func signOut() {
    state.session = nil
    loaded = []
  }

  public func startReset(_ email: String) -> ResetStart {
    guard let held = account(email: email), held.verified else { return .unknown }
    if held.secret == nil { return .providerOnly }
    state.pending = Pending(
      purpose: .reset, accountId: held.id, code: Check.code(random()), sentAt: now)
    return .sent
  }

  /// Sets the new password when the code is right, and signs in.
  public func finishReset(code: String, password: String) -> Bool {
    guard let pending = state.pending, pending.purpose == .reset, pending.code == code,
      let index = state.accounts.firstIndex(where: { $0.id == pending.accountId })
    else { return false }
    state.accounts[index].secret = Password.digest(password)
    state.session = pending.accountId
    state.pending = nil
    return true
  }

  /// Puts the seed back: every account made on this device is removed and Marta's account is as
  /// it started. How the app looks stays.
  public func reset() {
    let appearance = state.appearance
    state = Self.seed(catalog, now: clock())
    state.appearance = appearance
    loaded = []
  }

  /// Forgets everything stored, the look included, as a fresh install has it.
  public func forget() {
    state = Self.seed(catalog, now: clock())
    loaded = []
  }

  public func deleteAccount() {
    state.accounts.removeAll { $0.id == state.session }
    state.session = nil
    loaded = []
  }

  /// Whether `password` is the signed-in account's.
  public func isPassword(_ password: String) -> Bool {
    account?.secret == Password.digest(password)
  }

  public func setPassword(_ password: String) {
    change { $0.secret = Password.digest(password) }
  }

  // MARK: Plans

  /// Starts a plan. A first paid plan starts with 30 days at no charge, so its receipt is for
  /// nothing; the free plan has no receipt.
  public func changePlan(_ plan: PlanId, _ period: Period) {
    let at = now
    change { account in
      if plan != .free {
        let trial = Billing.hasTrial(account)
        let amount = trial ? 0 : Billing.charge(catalog.plan(plan), period)
        account.receipts.append(
          Receipt(id: "rc-\(Day.of(at))-\(account.receipts.count + 1)", at: at, plan: plan,
            period: period, amount: amount))
      }
      account.plan = plan
      account.period = period
      account.setup.pendingPlan = nil
    }
  }

  // MARK: Invoices

  public func save(_ invoice: Invoice) {
    change { account in
      if let index = account.invoices.firstIndex(where: { $0.id == invoice.id }) {
        account.invoices[index] = invoice
      } else {
        account.invoices.append(invoice)
      }
    }
  }

  /// A new draft, numbered next, issued today and due after the account's terms.
  public func draft(clientId: String, lines: [Line], note: String) -> Invoice {
    let account = self.account
    let issued = today
    return Invoice(
      id: id("inv"), number: Ledger.nextNumber(account?.invoices ?? [], today: issued),
      clientId: clientId, issued: issued, due: Day.add(issued, account?.business.terms ?? 30),
      lines: lines, note: note, status: .draft, sentAt: nil, paidAt: nil,
      events: [InvoiceEvent(at: now, kind: .created)])
  }

  private func step(_ id: String, _ edit: (inout Invoice, String) -> Void) {
    let at = now
    change { account in
      guard let index = account.invoices.firstIndex(where: { $0.id == id }) else { return }
      edit(&account.invoices[index], at)
    }
  }

  public func send(_ id: String) {
    step(id) { invoice, at in
      invoice.status = .sent
      invoice.sentAt = at
      invoice.events.append(InvoiceEvent(at: at, kind: .sent))
    }
  }

  public func markPaid(_ id: String) {
    step(id) { invoice, at in
      invoice.status = .paid
      invoice.paidAt = at
      invoice.events.append(InvoiceEvent(at: at, kind: .paid))
    }
  }

  public func reopen(_ id: String) {
    step(id) { invoice, at in
      invoice.status = .sent
      invoice.paidAt = nil
      invoice.events.append(InvoiceEvent(at: at, kind: .reopened))
    }
  }

  public func unsend(_ id: String) {
    step(id) { invoice, at in
      invoice.status = .draft
      invoice.sentAt = nil
      invoice.events.append(InvoiceEvent(at: at, kind: .edited))
    }
  }

  public func remind(_ id: String) {
    step(id) { invoice, at in invoice.events.append(InvoiceEvent(at: at, kind: .reminded)) }
  }

  /// A new draft with the same client, lines and note, issued today.
  public func duplicate(_ id: String) -> Invoice? {
    guard let invoice = account?.invoice(id) else { return nil }
    let copy = draft(clientId: invoice.clientId, lines: invoice.lines, note: invoice.note)
    save(copy)
    return copy
  }

  /// Deletes an invoice and returns what puts it back where it was.
  public func delete(_ id: String) -> (@MainActor () -> Void)? {
    guard let account, let index = account.invoices.firstIndex(where: { $0.id == id }) else {
      return nil
    }
    let invoice = account.invoices[index]
    change { $0.invoices.remove(at: index) }
    return { [weak self] in
      self?.change { account in
        guard !account.invoices.contains(where: { $0.id == invoice.id }) else { return }
        account.invoices.insert(invoice, at: min(index, account.invoices.count))
      }
    }
  }

  // MARK: Clients

  public func save(_ client: Client) {
    change { account in
      if let index = account.clients.firstIndex(where: { $0.id == client.id }) {
        account.clients[index] = client
      } else {
        account.clients.append(client)
      }
    }
  }

  /// The client named `name`, made the first time it is used.
  public func client(named name: String) -> Client {
    let name = Check.trimmed(name)
    if let held = account?.clients.first(where: { $0.name.lowercased() == name.lowercased() }) {
      return held
    }
    let client = Client(id: id("cl"), name: name, contact: "", email: "", city: "")
    save(client)
    return client
  }

  /// Deletes a client with no invoices and returns what puts it back.
  public func deleteClient(_ id: String) -> (@MainActor () -> Void)? {
    guard let account, let index = account.clients.firstIndex(where: { $0.id == id }),
      !account.invoices.contains(where: { $0.clientId == id })
    else { return nil }
    let client = account.clients[index]
    change { $0.clients.remove(at: index) }
    return { [weak self] in
      self?.change { account in
        guard !account.clients.contains(where: { $0.id == client.id }) else { return }
        account.clients.insert(client, at: min(index, account.clients.count))
      }
    }
  }

  /// Adds a few of the seed's clients and their invoices to the account, as the web's "Load
  /// sample invoices" does. A sample always holds one invoice somebody still owes.
  public func loadSamples() {
    let demo = catalog.demoAccount(now: clock())
    let four = Array(demo.clients.prefix(4))
    let ids = Set(four.map(\.id))
    change { account in
      let clients = four.filter { client in !account.clients.contains { $0.id == client.id } }
      let taken = Set(account.invoices.map(\.number))
      var invoices = demo.invoices.filter { ids.contains($0.clientId) && !taken.contains($0.number) }
        .suffix(8).map { invoice -> Invoice in
          var invoice = invoice
          invoice.id += "-s"
          return invoice
        }
      if !invoices.contains(where: { $0.status == .sent }),
        let owed = invoices.lastIndex(where: { $0.status == .paid })
      {
        invoices[owed].status = .sent
        invoices[owed].paidAt = nil
        invoices[owed].events.removeAll { $0.kind == .paid }
      }
      account.clients += clients
      account.invoices += invoices
    }
  }

  /// Every invoice as CSV, as the web's export writes it: one row an invoice, with a quoted
  /// client name.
  public func csv() -> String {
    guard let account else { return "" }
    let rows = account.invoices.map { invoice in
      [
        invoice.number,
        "\"\((account.client(invoice.clientId)?.name ?? "").replacingOccurrences(of: "\"", with: "\"\""))\"",
        invoice.issued, invoice.due, Ledger.state(invoice, today: today).rawValue,
        String(format: "%.2f", Ledger.total(invoice)),
      ].joined(separator: ",")
    }
    return (["number,client,issued,due,status,total"] + rows).joined(separator: "\n")
  }
}
