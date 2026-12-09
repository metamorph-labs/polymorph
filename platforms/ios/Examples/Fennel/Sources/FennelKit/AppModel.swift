// The app around the store: where the person is (the welcome's stack before
// signing in, setup, the tab and the screens pushed on each tab, the sheet up),
// the pairing and mode they wear, what each list is narrowed by, and the one
// Toast the app shows.

import Observation
import PolymorphTokens
import PolymorphUI
import SwiftUI

/// The four tabs of the bar.
public enum Tab: Int, CaseIterable, Hashable, Sendable {
  case home, invoices, clients, account

  var icon: PMIconRole {
    switch self {
    case .home: .home
    case .invoices: .document
    case .clients: .team
    case .account: .user
    }
  }
}

/// A screen pushed over the welcome before anybody is signed in.
public enum Entry: Hashable, Sendable {
  case signUp, verify, signIn, reset
}

/// A screen pushed over a tab's first one.
public enum Destination: Hashable, Sendable {
  case invoice(String)
  case plan
  case password
}

/// A sheet over the screen shown.
public enum Sheet: Hashable, Identifiable, Sendable {
  /// A new invoice, for a client when one is named.
  case newInvoice(String?)
  case editInvoice(String)
  case newClient
  case client(String)
  /// Starting a paid plan; `fromSetup` finishes setup after it.
  case checkout(PlanId, Period, fromSetup: Bool)
  case export

  public var id: String {
    switch self {
    case .newInvoice(let client): "new-invoice-\(client ?? "")"
    case .editInvoice(let id): "edit-\(id)"
    case .newClient: "new-client"
    case .client(let id): "client-\(id)"
    case .checkout(let plan, let period, let setup): "checkout-\(plan)-\(period)-\(setup)"
    case .export: "export"
    }
  }
}

/// Where the app is.
@MainActor @Observable
public final class Router {
  /// The welcome's stack, before signing in.
  public var entry: [Entry] = []
  public var tab: Tab = .home
  public var stacks: [Tab: [Destination]] = [:]
  public var sheet: Sheet?

  /// The screen pushed `depth` screens above `tab`'s first one, as the binding a page's
  /// `navigationDestination(item:)` reads. The system's Back sets it to nil, which pops it and
  /// every screen above it.
  func pushed(_ depth: Int, on tab: Tab) -> Binding<Destination?> {
    Binding(
      get: { self.stack(tab).indices.contains(depth) ? self.stack(tab)[depth] : nil },
      set: { next in
        var stack = Array(self.stack(tab).prefix(depth))
        if let next { stack.append(next) }
        self.stacks[tab] = stack
      })
  }

  public func stack(_ tab: Tab) -> [Destination] { stacks[tab] ?? [] }
  public func depth(of tab: Tab) -> Int { stack(tab).count }

  public func open(_ destination: Destination) {
    stacks[tab, default: []].append(destination)
  }

  public func back() {
    if !stack(tab).isEmpty { stacks[tab]?.removeLast() }
  }

  public func show(_ tab: Tab, _ stack: [Destination] = []) {
    self.tab = tab
    stacks[tab] = stack
  }

  public func home() {
    stacks = [:]
    tab = .home
    sheet = nil
  }
}

/// A Toast the app is showing. A new `id` shows the card again.
public struct Notice: Identifiable {
  public var id: Int
  public var title: String
  public var tone: PMToastTone
  public var action: PMToastAction?
  public var seconds: Double
}

public struct InvoicesFilter: Equatable, Sendable {
  public var query = ""
  /// An `InvoiceState`'s raw value, or `all`.
  public var status = "all"
  public var client: String?
}

@MainActor @Observable
public final class AppModel {
  public let store: FennelStore
  public let router = Router()
  public let words = Words.shared

  /// A load state every data screen shows in place of its own. A launch sets it; the failed
  /// state's retry clears it.
  public var forced: PMLoadStatus?
  public private(set) var notice: Notice?

  public var invoicesFilter = InvoicesFilter()
  public var clientsQuery = ""
  /// Setup is shown over the product while this is set: after making an account, and after
  /// signing in to an account that has not finished it. "Finish later" clears it.
  public var inSetup = false
  /// The plan the person pressed on the welcome before making an account.
  public var wanted: PlanId?
  /// The tour of Home is open.
  public var touring = false
  /// The first-tasks list was hidden on Home, after all five were done.
  public var tasksHidden = false

  public init(store: FennelStore) {
    self.store = store
  }

  // MARK: The theme

  static func key(_ theme: PMTheme) -> String { "\(theme.system)_\(theme.palette)" }

  public var theme: PMTheme {
    PMTheme.catalogue.first { Self.key($0) == store.state.appearance.pairing } ?? .press_carmine
  }

  public var colorScheme: ColorScheme? {
    switch store.state.appearance.mode {
    case .system: theme.preferredColorScheme
    case .light: .light
    case .dark: .dark
    }
  }

  // MARK: Loading

  /// The state a data screen shows: the forced one while one is set, loading on its first visit
  /// of a launch, and its own after.
  public func shown(_ natural: PMLoadStatus, page: String) -> PMLoadStatus {
    if let forced { return forced }
    return store.loaded.contains(page) ? natural : .loading
  }

  /// Marks a page loaded after its first load's wait.
  public func load(_ page: String) async {
    guard !store.loaded.contains(page) else { return }
    if store.loadSeconds > 0 { try? await Task.sleep(for: .seconds(store.loadSeconds)) }
    store.loaded.insert(page)
  }

  public func retry() { forced = nil }

  // MARK: The Toast

  public func announce(
    _ title: String, tone: PMToastTone = .neutral, action: PMToastAction? = nil,
    seconds: Double = 4
  ) {
    notice = Notice(
      id: (notice?.id ?? 0) + 1, title: title, tone: tone, action: action, seconds: seconds)
  }

  public func dismissNotice(_ id: Int? = nil) {
    if id == nil || notice?.id == id { notice = nil }
  }

  // MARK: Coming and going

  /// After an account is opened: setup when it is not finished, else Home.
  public func entered() {
    router.entry = []
    router.home()
    inSetup = !(store.account?.setup.finished ?? true)
    tasksHidden = false
  }

  public func signOut() {
    store.signOut()
    router.home()
    router.entry = []
    inSetup = false
    touring = false
    announce(words.shell.signedOut)
  }

  /// Leaves setup for Home, where it waits to be resumed.
  public func finishLater() {
    inSetup = false
    router.home()
    announce(words.setup.saved)
  }

  public func resumeSetup() {
    router.sheet = nil
    inSetup = true
  }

  /// Setup's last step: a paid plan passes through the checkout first.
  public func finishSetup(plan: PlanId, period: Period) {
    if plan == .free {
      completeSetup()
    } else {
      router.sheet = .checkout(plan, period, fromSetup: true)
    }
  }

  public func completeSetup() {
    store.change { account in
      account.setup.finished = true
      account.setup.step = 4
      account.setup.pendingPlan = nil
    }
    inSetup = false
    router.home()
    announce(words.setup.done, tone: .success)
  }

  // MARK: Invoices

  /// Opens the editor for a new invoice, unless Starter's five are used this month.
  public func newInvoice(client: String? = nil) {
    guard let account = store.account else { return }
    if let allowance = Billing.allowance(account, store.plan(of: account), today: store.today),
      allowance.used >= allowance.limit
    {
      announce(
        words.invoices.limit, tone: .warning,
        action: PMToastAction(label: words.home.seePlans) { [weak self] in
          self?.router.show(.account, [.plan])
        }, seconds: 6)
      return
    }
    router.sheet = .newInvoice(client)
  }

  public func openInvoice(_ id: String) {
    if router.stack(router.tab).last == .invoice(id) { return }
    router.open(.invoice(id))
  }

  /// Deletes a draft and offers to put it back.
  public func deleteInvoice(_ id: String) {
    guard let number = store.account?.invoice(id)?.number, let restore = store.delete(id) else {
      return
    }
    router.back()
    announce(
      words.invoice.deleted(number),
      action: PMToastAction(label: words.common.undo) { restore() }, seconds: 7)
  }

  // MARK: Clients

  /// Opens the form for a new client, unless Starter's three are used.
  public func newClient() {
    guard let account = store.account else { return }
    if account.plan == .free && account.clients.count >= 3 {
      announce(
        words.clients.limit, tone: .warning,
        action: PMToastAction(label: words.home.seePlans) { [weak self] in
          self?.router.show(.account, [.plan])
        }, seconds: 6)
      return
    }
    router.sheet = .newClient
  }

  /// The invoice list narrowed to one client.
  public func invoices(of client: String) {
    router.sheet = nil
    invoicesFilter = InvoicesFilter(client: client)
    router.show(.invoices)
  }

  // MARK: The tour

  public func startTour() {
    router.show(.home)
    touring = true
  }

  public func endTour(_ end: PMTourEnd) {
    touring = false
    store.change { $0.tour = end == .finished ? .finished : .skipped }
    announce(end == .finished ? words.home.tourFinished : words.home.tourSkipped)
  }
}
